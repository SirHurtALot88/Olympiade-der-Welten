  // ================== SPEED-SCHACH: NERVEN UND STOERER (28.12.) ==================
  // Chris 27.12.: „keine Maschinen“, sondern ein echter Wettkampf mit Entscheidungen und Schwaechen. Anschluss an den Dirty-Sport-
  // Baustein (20-07, unveraendert). Laeuft NUR mit Umschlag `formatByDisciplineId.dirtySport="neu"`; ohne ihn passiert hier nichts.
  // Schach hat keine Laufwege in der Rechnung: die Szenen werden beim Bau des Spiels entschieden (Zufall nur aus der Kette des Kerns),
  // das Bild (46-13) spielt sie ab, waehrend die Partien stehen (der Schiri haelt die Uhren an).
  //  - Wer wartet (Brett nicht in der laufenden Welle), kann hingehen und ablenken; ein Kollege des Gestoerten kann dazwischengehen.
  //  - Am Brett kann einer mit wenig Skrupel an der Uhr tricksen.
  //  - Wer eine Partie verliert und sich nicht im Griff hat, wirft das Brett um (nur mit Stempel `frust`).
  //  - KOSTEN stehen in den Durchgaengen selbst (Punkte bzw. Uhr), VOR der Brettauswertung: gezeigt = gebucht.
  //  - IMPACT: wer ablenkt, trickst oder dazwischengeht, bekommt einen Teil des erwartbar Verhinderten in seinen Wert, nie in Brettpunkte.
  const SCH_DS=Object.freeze({
    max:3, proWelle:1, grund:0.24, lustFaktor:0.55, maxChance:0.85,
    ablenken:Object.freeze({zuege:2, anteil:0.35, dauerS:5.2}),
    uhr:Object.freeze({sekunden:25, dauerS:4.2}),
    umwerfen:Object.freeze({zuege:2, anteil:0.25, dauerS:5}),
    hoechstensS:15, ruhigTakt:0.55, nah:Object.freeze({max:6, abstandS:9, dauerS:1.6}), impact:0.6, dazwischen:0.3, duell:0.4, uhrGrund:0.12, uhrLust:0.6, wutAb:52
  });
  let SCH_DS_EXPLIZIT=null, SCH_DS_PROBE=null, SCH_DS_PLAN=null, SCH_DS_AKTIV=null;
  const schDsAn=()=>SCH_DS_EXPLIZIT!=null?SCH_DS_EXPLIZIT:dsAn();
  const schDsWerte=()=>SCH_DS_PROBE?{...SCH_DS,...SCH_DS_PROBE}:SCH_DS;
  function schachDsNeu(){ SCH_DS_PLAN=null; SCH_DS_AKTIV=null; }

  // `paare`[i] = [Weiss (Seite 0), Schwarz] am Brett i, alle Durchgaenge fertig gerechnet, Brett noch nicht ausgewertet.
  function schachDsRechnen(art,paare){
    SCH_DS_PLAN=null; SCH_DS_AKTIV=null;
    if(!schDsAn()||!paare.length)return;
    const W=schDsWerte(), NB=bnBlockN(art), P=bnBloecke(art);
    const alle=paare.flat();
    let summe=0, n=0; for(const u of alle)for(const r of u.runden)if(r){ summe+=r.punkte; n++; }
    const mittel=n?summe/n:0;
    const d=dsNeu({saat:"schach-ds|"+alle.map(u=>u.id).join(",")+"|"+Math.round(summe), ort:()=>({x:0,y:0}), frei:()=>true, haeufigkeit:1, frust:dsFrustAn()});
    for(const u of alle){ const p=(u.side===1?OPP:SQUAD).find(x=>x&&x.n===u.n); dsFigur(d,u,{name:u.n, seite:u.side, p}); }
    const F=(u)=>dsVon(d,u);
    const events=[], benutzt=new Set();
    let gesamtS=0;
    const passt=(s)=>events.length<W.max&&gesamtS+s<=W.hoechstensS;
    const nimm=(e)=>{ events.push(e); gesamtS+=e.dauer; benutzt.add(e.wer); };
    const chance=(lust)=>Math.max(0,Math.min(W.maxChance,W.grund+W.lustFaktor*(lust-50)/40));
    const bester=(liste,f)=>{ let b=null,v=-1e9; for(const u of liste){ const x=f(u)+d.rr()*8; if(x>v){ v=x; b=u; } } return b; };
    // Die Zuege `zuege` ab Durchgang ri (in derselben Partie) kosten `anteil` ihrer Punkte; zurueck: was wirklich verloren ging.
    const kostet=(u,ri,zuege,anteil)=>{
      let weg=0; const ende=(bnBlockVon(art,ri)+1)*NB;
      for(let i=ri;i<Math.min(ri+zuege,ende,u.runden.length);i++){
        const r=u.runden[i]; if(!r)continue;
        const neu=Math.round(r.punkte*(1-anteil)); weg+=r.punkte-neu; r.punkte=neu; r.gestoert=true;
      }
      return weg;
    };
    // Die Uhr verliert `s` Sekunden ab Durchgang ri; laeuft sie damit ab, faellt das Blaettchen wie in 40-21 (Restzuege 0 Punkte).
    const uhrWeg=(u,ri,s)=>{
      const k=bnBlockVon(art,ri), ende=Math.min((k+1)*NB,u.runden.length);
      let gefallen=u.flaggJePartie?u.flaggJePartie[k]!=null:!!u.geflaggt;
      for(let i=ri;i<ende;i++){
        const r=u.runden[i]; if(!r||r.uhr==null)continue;
        r.uhr=Math.max(0,Math.round((r.uhr-s)*10)/10);
        if(!gefallen&&r.uhr<=0){
          gefallen=true; r.flagg=true;
          if(!u.geflaggt){ u.geflaggt=true; u.flaggZug=i; }
          if(u.flaggJePartie)u.flaggJePartie[k]=i;
          if(BUEHNE_FLAGS.speedSchachUhr>=2)for(let j=i+1;j<ende;j++)if(u.runden[j])u.runden[j].punkte=0;
        }
      }
    };
    const gut=(u,punkte)=>punkte>0?Math.round(punkte*W.impact*10)/10:0;
    const vorname=(u)=>String(u.n||"?").split(" ")[0];
    const karteWort=(k)=>k==="verwarnung"?"Gelb":k==="zeitstrafe"?"Gelb":k==="platzverweis"?"Rot":k==="ermahnung"?"Ermahnung":null;
    const paarZahl=paare.length, wellen=Math.ceil(paarZahl/2);
    for(let w=0;w<wellen;w++){
      const sitzt=paare.slice(w*2,w*2+2).flat();
      const wartet=alle.filter(u=>!sitzt.includes(u)&&!benutzt.has(u));
      const zuhaus=(u)=>paare.findIndex(p=>p.includes(u));
      let genommen=0;
      // 1) ABLENKEN: einer der Wartenden hat Lust auf Streit.
      const stoerer=wartet.length?bester(wartet,u=>F(u).lust):null;
      if(stoerer&&passt(W.ablenken.dauerS)&&d.rr()<chance(F(stoerer).lust)){
        const gegner=sitzt.filter(u=>u.side!==stoerer.side);
        const ziel=bester(gegner,u=>(u.eig||0));
        if(ziel){
          const brett=zuhaus(ziel);
          const ri=2+dsZug(d,[0,NB*P-5])|0;
          const kollegen=alle.filter(u=>u.side===ziel.side&&u!==ziel&&!sitzt.includes(u)&&!benutzt.has(u));
          const helfer=kollegen.length?bester(kollegen,u=>dsWert(d,u,"beschuetzen")+chaWert(F(u).p,"TEA")*0.5):null;
          const geht=!!helfer&&d.rr()<W.dazwischen+Math.max(0,(chaWert(F(helfer).p,"TEA")-50)/100);
          const abgewehrt=geht&&d.rr()<dsChance(d,helfer,stoerer,"rangelei");
          const wirkt=!abgewehrt&&d.rr()<dsChance(d,stoerer,ziel,"trick")+0.15;
          const duell=geht&&F(helfer).lust>=W.wutAb&&d.rr()<W.duell;
          const karte=d.rr()<0.75?dsUrteil(d,stoerer,"heimlich",ziel,{grund:"trick",gewirkt:wirkt}):null;
          let weg=0, bonus=[];
          if(wirkt){ weg=kostet(ziel,ri,W.ablenken.zuege,W.ablenken.anteil); if(weg>0)bonus.push({u:stoerer,pkt:gut(stoerer,weg)}); }
          else if(geht&&abgewehrt)bonus.push({u:helfer,pkt:gut(helfer,mittel*W.ablenken.zuege*W.ablenken.anteil)});
          d.ereignisse.push({art:"trick", wer:stoerer.n, gegen:ziel.n, ausgang:wirkt?"gelungen":"erwischt", retter:geht?helfer.n:null});
          nimm({art:"ablenken", brett, ri, wer:stoerer, ziel, helfer:geht?helfer:null, wirkt, abgewehrt, duell, karte, weg, bonus, dauer:W.ablenken.dauerS,
            zeile:vorname(stoerer)+" lenkt "+vorname(ziel)+" am Brett "+(brett+1)+" ab"+(geht?", "+vorname(helfer)+" geht dazwischen":"")+".",
            ausgang:wirkt?vorname(ziel)+" verliert den Faden":geht?vorname(helfer)+" schickt "+vorname(stoerer)+" weg":vorname(ziel)+" lässt sich nicht ablenken",
            urteil:karteWort(karte)});
          genommen++;
        }
      }
      // 2) UHR-TRICK: einer am Brett nimmt es mit den Regeln nicht so genau.
      if(genommen<W.proWelle&&passt(W.uhr.dauerS)){
        const t=bester(sitzt.filter(u=>!benutzt.has(u)),u=>dsDreckLust(F(u))*100);
        const g=t&&paare[zuhaus(t)][t.side===0?1:0];
        if(t&&g&&g.runden[0]&&g.runden[0].uhr!=null&&d.rr()<W.uhrGrund+W.uhrLust*dsDreckLust(F(t))){
          const brett=zuhaus(t), ri=3+dsZug(d,[0,NB*P-6])|0;
          const wirkt=d.rr()<dsChance(d,t,g,"trick");
          const karte=!wirkt||d.rr()<0.35?dsUrteil(d,t,"heimlich",g,{grund:"trick",gewirkt:wirkt}):null;
          uhrWeg(wirkt?g:t,ri,wirkt?W.uhr.sekunden:W.uhr.sekunden*0.6);
          d.ereignisse.push({art:"trick", wer:t.n, gegen:g.n, ausgang:wirkt?"gelungen":"erwischt"});
          nimm({art:"uhr", brett, ri, wer:t, ziel:g, wirkt, karte, bonus:wirkt?[{u:t,pkt:gut(t,mittel*0.8)}]:[], dauer:W.uhr.dauerS,
            zeile:vorname(t)+" greift an die Uhr von "+vorname(g)+".",
            ausgang:wirkt?vorname(g)+" verliert "+W.uhr.sekunden+" Sekunden":vorname(g)+" merkt es, "+vorname(t)+" zahlt mit eigener Zeit",
            urteil:karteWort(karte)});
          genommen++;
        }
      }
      // 3) BRETT UMWERFEN: nach einer verlorenen Partie, wer sich nicht im Griff hat.
      if(d.frustAn&&genommen<W.proWelle&&passt(W.umwerfen.dauerS)){
        let best=null;
        for(const [a,b] of paare.slice(w*2,w*2+2)){
          if(!a||!b)continue;
          for(let k=0;k<P;k++){
            let v=0; for(let i=k*NB;i<(k+1)*NB;i++)v+=(a.runden[i]?a.runden[i].punkte:0)-(b.runden[i]?b.runden[i].punkte:0);
            const fa=a.flaggJePartie?a.flaggJePartie[k]:null, fb=b.flaggJePartie?b.flaggJePartie[k]:null;
            const verlierer=(fa!=null)!==(fb!=null)?(fa!=null?a:b):v<0?a:v>0?b:null;
            if(!verlierer||benutzt.has(verlierer))continue;
            const lust=F(verlierer).reizbar+d.rr()*14;
            if(!best||lust>best.lust)best={u:verlierer,k,lust,brett:zuhaus(verlierer),gegner:verlierer===a?b:a};
          }
        }
        if(best&&best.lust>=W.wutAb&&d.rr()<chance(best.lust)){
          const u=best.u, ri=(best.k+1)*NB;
          const freunde=alle.filter(x=>x.side===u.side&&x!==u&&!sitzt.includes(x)&&!benutzt.has(x));
          const helfer=freunde.length?bester(freunde,x=>chaWert(F(x).p,"TEA")+chaWert(F(x).p,"NER")*0.5):null;
          const ruhig=!!helfer&&chaWert(F(helfer).p,"TEA")+d.rr()*40>=60;
          const karte=dsUrteil(d,u,"dreckig",best.gegner,{grund:"stoss",gewirkt:true});
          const weg=best.k+1<P&&!ruhig?kostet(u,ri,W.umwerfen.zuege,W.umwerfen.anteil):0;
          d.ereignisse.push({art:"ausbruch", wer:u.n, gegen:best.gegner.n, retter:ruhig?helfer.n:null});
          nimm({art:"umwerfen", brett:best.brett, ri, wer:u, ziel:best.gegner, helfer:ruhig?helfer:null, wirkt:weg>0, karte, weg, bonus:ruhig?[{u:helfer,pkt:gut(helfer,mittel*0.5)}]:[], dauer:W.umwerfen.dauerS,
            zeile:vorname(u)+" wirft nach der verlorenen Partie das Brett um!",
            ausgang:ruhig?vorname(helfer)+" holt "+vorname(u)+" wieder runter":weg>0?vorname(u)+" kommt nicht zur Ruhe":vorname(u)+" tobt",
            urteil:karteWort(karte)});
        }
      }
    }
    SCH_DS_PLAN={events, karten:d.karten.map(k=>({...k})), ereignisse:d.ereignisse, gesamtS, gezeigt:new Set(), umgeworfen:new Map(), nah:null, nahZahl:0, nahSchon:new Set()};
  }
  // Nach jeder Enthuellung: ist vor dem naechsten betroffenen Zug eine Szene faellig, stehen die Partien fuer ihre Dauer.
  function schachDsTick(u){
    const S=SCH_DS_PLAN; if(!S||u.brett==null)return;
    for(let i=0;i<S.events.length;i++){
      const e=S.events[i];
      if(S.gezeigt.has(i)||e.brett!==u.brett)continue;
      const a=e.wer.brett===e.brett?e.wer:e.ziel, g=TEILNEHMER.find(x=>x.brett===a.brett&&x.side!==a.side);
      if(!g||Math.min(a.aktuell,g.aktuell)<e.ri-1)continue;
      S.gezeigt.add(i);
      SCH_DS_AKTIV={e, t0:buehneT}; S.nah=null;
      if(e.art==="umwerfen")S.umgeworfen.set(e.brett,bnBlockVon(BB(),e.ri-1));
      buehneBlockPauseBis=Math.max(buehneBlockPauseBis,buehneT+e.dauer);
      for(const b of e.bonus)b.u.summe=Math.round(((b.u.summe||0)+b.pkt)*10)/10;
      feed(e.wer.side,e.zeile,false,undefined,"sabotage");
      feed(e.wer.side,e.ausgang+(e.urteil?" · Schiri: "+e.urteil:"")+".",false,undefined,e.urteil?"schiri":"sabotage");
      return;
    }
    schDsNahPruefen(S,u);
  }
  // Was der letzte Zug von `u` zeigt (nur aus Enthuelltem): Fehlgriff (die Fuehrung kippt), Zeitnot, Zoegern; sonst null = ruhig.
  function schDsLage(u){
    const art=BB(), r=u.runden[u.aktuell]; if(!r)return null;
    const lokal=bnLokal(art,u.aktuell), v=u.verlauf?u.verlauf[u.aktuell]:0, vor=u.aktuell>0&&u.verlauf?u.verlauf[u.aktuell-1]:0;
    if(lokal>=4&&r.ereignis===art.failWort&&Math.sign(v)!==Math.sign(vor)&&Math.abs(v)>=40)return "fehlgriff";
    if(r.uhr!=null&&r.uhr>0&&r.uhr<SCHACH_ZEITNOT_S)return "zeitnot";
    if(r.knapp&&lokal>=5)return "zoegern";
    return null;
  }
  // Ein paar Mal je Spiel haelt die Buehne kurz an, damit die Kamera auf Gesicht und Hand gehen kann.
  function schDsNahPruefen(S,u){
    const W=schDsWerte().nah, art=schDsLage(u); if(!art||S.nahZahl>=W.max)return;
    if(S.nah&&buehneT-S.nah.t0<W.abstandS)return;
    const key=u.id+"|"+art; if(S.nahSchon.has(key))return;
    if([...S.nahSchon].filter(k=>k.endsWith("|"+art)).length>=(art==="zoegern"?2:3))return;
    S.nahSchon.add(key); S.nahZahl++;
    S.nah={u, art, t0:buehneT, dauer:W.dauerS, uhr:u.runden[u.aktuell].uhr};
    buehneBlockPauseBis=Math.max(buehneBlockPauseBis,buehneT+W.dauerS);
  }
  // SPIELZEIT (hoechstens 3 Minuten): ruhige Zuege laufen im Schnelldurchlauf, die letzten Zuege und alles Spannende in normalem Takt.
  function schDsTakt(){
    if(!SCH_DS_PLAN||buehneZeiger<1)return 1;
    const u=buehneQueue[buehneZeiger-1]; if(!u||u.aktuell<0)return 1;
    return schDsLage(u)||bnLokal(BB(),u.aktuell)>=bnBlockN(BB())-1?1:schDsWerte().ruhigTakt;
  }
  function schachDsBilanz(){
    const S=SCH_DS_PLAN; if(!S)return null;
    return {gesamtS:S.gesamtS, nah:S.nahZahl, karten:S.karten, events:S.events.map(e=>({art:e.art, brett:e.brett, ri:e.ri, wer:e.wer.n, ziel:e.ziel.n, helfer:e.helfer?e.helfer.n:null, wirkt:e.wirkt, duell:!!e.duell, urteil:e.urteil, weg:e.weg||0, dauer:e.dauer}))};
  }
  function sondenSchachDs(){ return {
    schachDirtySport:(an,werte)=>{ const vorher=SCH_DS_EXPLIZIT; SCH_DS_EXPLIZIT=an==null?null:!!an; SCH_DS_PROBE=werte||null; return vorher; },
    schachDirtySportStand:()=>schachDsBilanz(),
    schachDsBau:(saat)=>{ build(saat); draw(); return schachDsBilanz(); },
    schachDirtySportNah:()=>{ const n=schDsNah(); return n?{art:n.art, brett:n.u.brett}:null; },
    schachDirtySportSzene:()=>SCH_DS_AKTIV&&buehneT-SCH_DS_AKTIV.t0<SCH_DS_AKTIV.e.dauer?{art:SCH_DS_AKTIV.e.art, q:buehneT-SCH_DS_AKTIV.t0, brett:SCH_DS_AKTIV.e.brett}:null
  }; }

  const schDsNah=()=>{ const n=SCH_DS_PLAN&&SCH_DS_PLAN.nah; return n&&!done&&buehneT>=n.t0&&buehneT-n.t0<n.dauer?n:null; };
  // <hash-aus> ---------------- Bild (nur Anzeige): die Szenen und die Nerven am Brett, gezeichnet von 46-13 ----------------
  const schDsRampe=(x,a,b)=>Math.max(0,Math.min(1,(x-a)/(b-a)));
  // Die laufende Szene mit Zeit `q` und Kamera-Naehe `k` (0..1), sonst null.
  function schDsSzene(){
    const A=SCH_DS_AKTIV; if(!A)return null;
    const q=buehneT-A.t0, D=A.e.dauer;
    if(q<0||q>=D||done)return null;
    return {e:A.e, q, k:Math.min(schDsRampe(q,0,0.7),schDsRampe(D-q,0,0.6))};
  }
  // Steht diese Figur gerade nicht an ihrem gewohnten Platz (sie laeuft als Stoerer oder Helfer herum)?
  const schDsUnterwegs=(sz,u)=>!!sz&&((sz.e.art==="ablenken"&&sz.e.wer===u)||sz.e.helfer===u);
  const schDsZwischen=(a,b,t)=>[a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t];
  // Umgeworfene Bretter bleiben liegen, bis die naechste Partie beginnt.
  const schDsLiegt=(brett,partie)=>!!SCH_DS_PLAN&&SCH_DS_PLAN.umgeworfen.get(brett)===partie;
  // Alle Sprechblasen einer Szene: was sich ueberdecken wuerde, rueckt nach oben.
  function schDsBlasen(liste){
    const belegt=[];
    ctx.font="800 15px 'Barlow Condensed',sans-serif";
    for(const [x,y0,text,rand] of liste.slice().sort((a,b)=>b[1]-a[1])){
      const w=ctx.measureText(text).width+16; let y=y0;
      for(let n=0;n<6&&belegt.some(b=>Math.abs(b.x-x)<(b.w+w)/2+4&&Math.abs(b.y-y)<34);n++)y-=34;
      belegt.push({x,y,w}); schDsBlase(x,y,text,rand);
    }
  }
  // Sprechblase ueber einem Kopf (Weltmass, waechst mit der Kamera).
  function schDsBlase(x,y,text,rand){
    ctx.font="800 15px 'Barlow Condensed',sans-serif";
    const w=ctx.measureText(text).width+16;
    ctx.fillStyle="rgba(250,246,234,.96)"; ctx.fillRect(x-w/2,y-12,w,23); ctx.strokeStyle=rand||"#1a1d27"; ctx.lineWidth=2; ctx.strokeRect(x-w/2,y-12,w,23);
    ctx.beginPath(); ctx.moveTo(x-6,y+11); ctx.lineTo(x,y+19); ctx.lineTo(x+6,y+11); ctx.closePath(); ctx.fillStyle="rgba(250,246,234,.96)"; ctx.fill();
    ctx.fillStyle="#111"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText(text,x,y);
  }
  // Figur mit einer Pose der vorhandenen Bewegungen (walk, angriff, treffer).
  function schDsFigur(u,x,y,k8,ring,pose,prog){
    const alt={art:u.vizArt, prog:u.vizArtProg};
    if(pose){ u.vizArt=pose; u.vizArtProg=Math.max(0,Math.min(0.999,prog||0)); }
    try{ sciFigur(u,x,y,k8,ring); }
    finally{ if(alt.art===undefined)delete u.vizArt; else u.vizArt=alt.art; if(alt.prog===undefined)delete u.vizArtProg; else u.vizArtProg=alt.prog; }
  }
  // Wo die Laeufer stehen: `heim` Figur -> Warteplatz, `ziel` Platz des Gestoerten, `seite` 0 Weiss (vorn links) oder 1 (hinten rechts).
  // Rueckgabe: Liste von {u,x,y,k8,pose,prog,blase} in Weltbild-Pixeln.
  function schDsLaeufer(sz,heim,sitz){
    if(!sz||!sitz)return [];
    const e=sz.e, q=sz.q, D=e.dauer, aus=[];
    const figur=(u,von,nach,hinAb,hinBis,zurueck,o)=>{
      const hin=schDsRampe(q,hinAb,hinBis), her=schDsRampe(q,zurueck,D-0.05);
      const p=her>0?schDsZwischen(nach,von,her):schDsZwischen(von,nach,hin);
      const laeuft=(hin>0&&hin<1)||(her>0&&her<1);
      const k8=laeuft?((her>0?von[0]-nach[0]:nach[0]-von[0])>0?0:4):o.k8;
      aus.push({u,x:p[0]+(o.dx||0),y:p[1]+(o.dy||0),k8,pose:laeuft?"walk":o.pose,prog:laeuft?(q*1.8)%1:o.prog,blase:laeuft?null:o.blase,rand:o.rand});
    };
    const weiss=e.ziel.side===0, z=weiss?sitz.w:sitz.s, vz=weiss?-1:1;   // vz: nach aussen, weg vom Tisch
    const stand=[z[0]+vz*66,z[1]+(weiss?6:2)], hStand=[z[0]+vz*124,z[1]+(weiss?22:-12)];
    if(e.art==="ablenken"){
      const v=heim.get(e.wer)||[stand[0]+vz*200,stand[1]-120];
      const weg=e.abgewehrt?schDsRampe(q,3.1,3.45):0, k8=weiss?0:4;
      let pose=null, prog=0, blase=null;
      if(q>1.3&&q<3.1){ pose="angriff"; prog=((q-1.3)*0.9)%1; blase=q<2.3?"Psst! Schau mal da!":q<3?"Das war's gleich!":null; }
      if(e.abgewehrt&&q>=3.1&&q<4.1){ pose="treffer"; prog=(q-3.1); }
      figur(e.wer,v,stand,0,1.3,4.3,{k8,pose,prog,blase,dx:vz*34*weg,rand:"#c0392b"});
      if(e.helfer){
        const hv=heim.get(e.helfer)||[hStand[0]+vz*200,hStand[1]-120];
        const stoss=q>2.9&&q<3.6;
        figur(e.helfer,hv,hStand,1.8,2.9,4.4,{k8,pose:stoss?"angriff":null,prog:stoss?(q-2.9)/0.7:0,blase:q>3&&q<4.3?(e.abgewehrt?"Lass ihn spielen!":"Hey! Hör auf!"):null,dx:stoss&&e.abgewehrt?-vz*30*schDsRampe(q,2.9,3.2):0,rand:"#1e7d46"});
      }
    } else if(e.art==="umwerfen"&&e.helfer){
      const hv=heim.get(e.helfer)||[hStand[0]+vz*200,hStand[1]-120];
      const weiss2=e.wer.side===0, w=weiss2?sitz.w:sitz.s, v2=weiss2?-1:1;
      figur(e.helfer,hv,[w[0]+v2*62,w[1]+4],1.4,2.6,4.2,{k8:weiss2?0:4,blase:q>2.6&&q<4.2?"Ruhig. Setz dich.":null,rand:"#1e7d46"});
    }
    return aus;
  }
  // Pose und Versatz des sitzenden Spielers `u` waehrend der Szene; null = 46-13 zeichnet ihn wie immer.
  function schDsSitzer(sz,u,wp,uhr,mitte){
    if(!sz)return null;
    const e=sz.e, q=sz.q, zu=(z,w)=>{ const dx=z[0]-wp[0], dy=z[1]-wp[1], l=Math.hypot(dx,dy)||1; return [dx/l*w,dy/l*w]; };
    if(e.art==="ablenken"&&u===e.ziel){
      if(e.wirkt&&q>2.6&&q<4.4)return {pose:"treffer",prog:((q-2.6)*0.8)%1,dx:Math.sin(q*38)*2.5,dy:0,blase:q>3.3?"Wo stand der Turm?!":null};
      if(!e.wirkt&&q>3.4&&q<4.4)return {dx:0,dy:0,blase:"Nicht mit mir."};
    }
    if(e.art==="uhr"){
      if(u===e.wer){ const w=Math.sin(Math.PI*schDsRampe(q,0.5,1.9)), dx=(uhr[0]-wp[0])*0.72*w, dy=(uhr[1]-wp[1])*0.72*w;
        return {pose:q>0.5&&q<1.9?"angriff":null,prog:(q-0.5)/1.4,dx,dy,blase:q>2.6&&!e.wirkt?"War keine Absicht!":null}; }
      if(u===e.ziel&&q>2.1&&q<3.9)return {pose:e.wirkt?null:"angriff",prog:(q-2.1)/1.8,dx:0,dy:0,blase:e.wirkt?"…Wo ist meine Zeit?":"HE! Finger weg!"};
    }
    if(e.art==="umwerfen"&&u===e.wer){
      const [dx,dy]=zu(mitte,58*Math.sin(Math.PI*schDsRampe(q,0.4,1.8)));
      return {pose:q<2?"angriff":null,prog:(q%0.7)/0.7,dx,dy,blase:q>0.3&&q<2.4?"NEIN! Das kann nicht sein!":null};
    }
    return null;
  }
  // Fortschritt, mit dem die Steine vom Brett fliegen (nur Brett-umwerfen), sonst 0.
  const schDsChaos=(sz,brett)=>sz&&sz.e.art==="umwerfen"&&sz.e.brett===brett?schDsRampe(sz.q,0.95,2.0):0;
  let SCH_DS_KARTEN=null;
  // Kopfzeile der Szene: was passiert, und ab der Haelfte wie es ausgeht (mit Karte). Liegt am oberen Rand, ueber keinem Kopf.
  function schDsKopf(sz,F,farben){
    if(!sz)return;
    if(!SCH_DS_KARTEN)SCH_DS_KARTEN={gelb:engineBild("../sprites/dirty-sport/karte-gelb.png"), rot:engineBild("../sprites/dirty-sport/karte-rot.png")};
    const e=sz.e, cx=(F.l+F.r)/2, y=F.o+8, fertig=sz.q>e.dauer*0.6;
    const titel=(e.art==="umwerfen"?"AUSRASTER · BRETT "+(e.brett+1):e.art==="uhr"?"UHR-TRICK · BRETT "+(e.brett+1):"STÖRMANÖVER · BRETT "+(e.brett+1));
    ctx.font="800 24px 'Barlow Condensed',sans-serif";
    const w=Math.max(420,ctx.measureText(e.zeile).width+40,ctx.measureText(e.ausgang).width+120);
    ctx.globalAlpha=sz.k;
    sciTafel(cx-w/2,y,w,fertig?96:60,farben[e.wer.side]);
    sciText(titel,cx,y+15,"#ffd66b",15);
    sciText(e.zeile,cx,y+40,"#f2efe6",22);
    if(fertig){
      sciText(e.ausgang+(e.urteil?" · Schiri: "+e.urteil:""),cx,y+74,e.wirkt?"#ff8a7c":"#8cf28a",24);
      const im=e.urteil==="Rot"?SCH_DS_KARTEN.rot:e.urteil==="Gelb"?SCH_DS_KARTEN.gelb:null;
      if(im&&im.complete&&im.naturalWidth>0)ctx.drawImage(im,cx+w/2-46,y+56,30,30*im.naturalHeight/im.naturalWidth);
    }
    ctx.globalAlpha=1;
  }
  // NERVEN AM BRETT (aus dem letzten enthuellten Zug, nur Anzeige): Zeitnot, Fehlgriff, Zoegern.
  function schDsNerven(u){
    if(!SCH_DS_PLAN||u.aktuell<0)return null;
    const r=u.runden[u.aktuell]; if(!r)return null;
    return {zeitnot:r.uhr!=null&&r.uhr<SCHACH_ZEITNOT_S&&r.uhr>0, fehlgriff:r.ereignis===BB().failWort&&!r.knapp, zoegern:!!r.knapp};
  }
  // Schweiss, Zittern und das Wort ueber dem Kopf.
  function schDsNervenZeichnen(u,n,x,y,dran){
    if(!n)return;
    if(n.zeitnot&&dran){
      for(let i=0;i<3;i++){ const p=(buehneT*1.6+i*0.33)%1; ctx.fillStyle="rgba(150,205,255,"+(1-p)+")"; ctx.beginPath(); ctx.ellipse(x-22+i*22+(i-1)*p*8,y-92+p*26,3,4.6,0,0,6.2832); ctx.fill(); }
      sciText("Zeitnot!",x,y-112,"#ff8a7c",18);
    } else if(n.fehlgriff&&dran===false)sciText("Fehlgriff",x,y-108,"#ffb36b",17);
    else if(n.zoegern&&dran)sciText("zögert …",x,y-108,"#cfd6e4",16);
  }
  // </hash-aus>
