  // ================== WETTESSEN: STOEREN, KLAUEN, RANGELN, BESCHUETZEN, DUELL (27.12.) ==================
  // Anschluss des Dirty-Sport-Bausteins (20-07) an die Festhalle (45-16). Doku: docs/regeln/dirty-sport.md, Abschnitt "Wettessen".
  // Laeuft NUR mit Umschlag `formatByDisciplineId.dirtySport="neu"`; ohne ihn bleibt die Rechnung Zeichen fuer Zeichen
  // wie vorher. Zufall nur aus der Kette des Kerns.
  //  - Alle essen gleichzeitig. Wer aufsteht, um Streit zu suchen oder einen Mitspieler zu schuetzen, isst in der Zeit nicht. Gegenueber
  //    liegt die Tafel dazwischen (2,4 m, zu weit fuer einen Stoss): wer zuschlagen will, muss um das Tafelende herumlaufen.
  //  - KLAUEN: ueber die Tafel nach dem Teller des Gegenuebers greifen. Gelingt es, fehlt ihm ein Teil der Minute. Der Dieb gewinnt nichts.
  //  - Geholte Wuerstchen bleiben. Eine Strafe kostet nur, was danach nicht gegessen wird.
  //  - IMPACT: wer stoert oder einen Stoss abwehrt, bekommt das erwartbar Verhinderte (nach der Eignung des Gestoerten) in seinen eigenen
  //    Wert (MOTOREN.wettessen.wert()), nie in die Wuerstchen seines Teams.
  const WE_DS=Object.freeze({
    schritte:24, gehMs:3.0, stehM:0.75, haeufigkeit:0.02, rangeleiAb:22, duellAb:32, duellLust:2, schutzFrueh:0.3,
    dauer:Object.freeze({rangelei:Object.freeze([3,5]), duell:Object.freeze([9,11])}),
    ausfall:0.8, klau:0.75, impact:1, wiederholung:Object.freeze([1,0.7,0.5]),
    abstandX:1.55, sitzY:1.2, gangY:2.05, endeM:0.8, szeneY:2.45
  });
  let WE_DS_EXPLIZIT=null, WE_DS_PROBE=null, WE_DS_STAND=null;
  const weDsAn=()=>WE_DS_EXPLIZIT!=null?WE_DS_EXPLIZIT:dsAn();

  function weDsLaufen(S,u,h){
    const d=S.d, W=S.W;
    if(dsBenommen(d,u)>0||dsSzeneVon(d,u))return;
    let w=S.gesperrt(u)||dsRaus(d,u)?null:dsWunsch(d,u);
    // Wer ausweicht, rueckt nur den Teller weg und isst weiter: er bleibt sitzen.
    if(w&&w.art!=="hin"&&w.art!=="schutz")w=null;
    const z=w?w.punkt:S.heim.get(u), o=S.pos.get(u); if(!z||!o)return;
    const halt=w?W.stehM:0, ende=S.L/2+W.endeM, amEnde=Math.abs(o.x)>S.L/2+0.5, so=o.y<0?-1:1, sz=z.y<0?-1:1;
    if(Math.hypot(z.x-o.x,z.y-o.y)<=halt+0.01)return;
    let p=z, stopp=halt;
    if(so!==sz||(amEnde&&Math.abs(o.y-sz*W.gangY)>0.3&&Math.abs(z.x-o.x)>0.9)){   // um das Tafelende herum
      const ex=(o.x+z.x>=0?1:-1)*ende; stopp=0;
      if(!amEnde)p=Math.abs(o.y-so*W.gangY)>0.05?{x:o.x,y:so*W.gangY}:{x:ex,y:so*W.gangY};
      else p={x:o.x,y:sz*W.gangY};
    } else if(Math.abs(o.x-z.x)>0.9){   // hinter den Hockern entlang
      stopp=0; p=Math.abs(o.y-sz*W.gangY)>0.05?{x:o.x,y:sz*W.gangY}:{x:z.x,y:sz*W.gangY};
    }
    const dx=p.x-o.x, dy=p.y-o.y, l=Math.hypot(dx,dy); if(l<=stopp+0.001)return;
    const k=Math.min(1,W.gehMs*h/l,(l-stopp)/l); o.x+=dx*k; o.y+=dy*k;
  }
  function weDsBildchen(S){
    const d=S.d;
    const figuren=S.liste.map(u=>{
      const p=S.pos.get(u), h=S.heim.get(u), f=d.figuren.get(u);
      return {x:p.x, y:p.y, pose:dsPose(d,u), fern:Math.hypot(p.x-h.x,p.y-h.y), szene:!!dsSzeneVon(d,u), benommen:dsBenommen(d,u)>0,
        trick:d.t<f.trickBis, raus:!!dsRaus(d,u), sperre:S.gesperrt(u)};
    });
    const kopie=(s)=>({...s, schlaege:s.schlaege&&s.schlaege.slice(), kraft:s.kraft&&new Map(s.kraft)});
    const n=d.nachbild;
    return {t:d.t, figuren, szenen:d.szenen.map(kopie), nachbild:n&&d.t<n.bis?{...n,kraft:n.kraft&&new Map(n.kraft)}:null,
      zeichen:d.zeichen.filter(z=>d.t<z.bis).map(z=>({...z}))};
  }
  // DIE GANZE TAFEL VORAB, Minute fuer Minute (je Minute `art.rundenDauer` Zuschauersekunden in Schritten).
  function wettessenDsBauen(art){
    WE_DS_STAND=null;
    if(!weDsAn()||!TEILNEHMER.length||!TEILNEHMER[0].runden.length)return;
    const W=WE_DS_PROBE?{...WE_DS,...WE_DS_PROBE}:WE_DS;
    const seiten=[0,1].map(s=>TEILNEHMER.filter(u=>u.side===s)), n=Math.max(seiten[0].length,seiten[1].length);
    const L=(n-1)*W.abstandX+1.5, dt=art.rundenDauer||1;
    const S={W,L,dt, liste:TEILNEHMER.slice(), idx:new Map(), heim:new Map(), pos:new Map(), strafe:new Map(), taeter:new Map(), klaue:[], gepfiffen:new Set(),
      frames:[], meldungen:new Map(), bonus:new Map(), bonusListe:new Map(), verloren:new Map(), paarZahl:new Map(), log:[], gi:0, nachName:new Map(),
      feld:null, seiten:null};
    S.gerichte=!!TEILNEHMER[0].runden[0]?.ger;
    S.W={...W, schritte:S.gerichte?48:W.schritte, feld:Object.freeze({x0:-L/2-1.7, x1:L/2+1.7, y0:-3.4, y1:3.4})};
    S.liste.forEach((u,i)=>S.idx.set(u,i));
    seiten.forEach((liste,s)=>liste.forEach((u,i)=>S.heim.set(u,{x:i*W.abstandX-(n-1)*W.abstandX/2, y:s===0?-W.sitzY:W.sitzY})));
    let p=0,m=0,eig=0; for(const u of S.liste){ eig+=u.eig||0; for(const r of u.runden){ p+=r.punkte; m++; } }
    const punkteMittel=m?p/m:0, eigMittel=S.liste.length?eig/S.liste.length:1;
    S.gesperrt=(u)=>{ const x=S.strafe.get(u); return !!x&&S.gi>=x.von&&S.gi<x.bis; };
    const c={
      saat:"wettessen-ds|"+S.liste.map(u=>u.id).join(",")+"|"+Math.round(p),
      ort:(u)=>S.pos.get(u)||{x:0,y:0},
      frei:(u)=>!S.gesperrt(u),
      // Stoeren lohnt umso mehr, je staerker der andere isst als man selbst.
      // Mit `wettessenKoennen` sind die starken Esser nicht mehr das bevorzugte Ziel.
      nutzen:(a,b)=>a.side!==b.side?(S.gerichte&&weKoennenAn()?0.45:Math.max(-1,Math.min(1,0.45+((b.eig||0)-(a.eig||0))/60))):-0.5,
      // Vor der Pause zwischen zwei Gaengen beginnt nichts Grosses mehr, sonst bliebe das Duell mitten drin stehen.
      erlaubt:(a)=>{ if(a==="eigener")return false; const rest=(bnBloecke(art)>1?art.blockN:art.rundenN)-bnLokal(art,S.gi), g=S.gerichte; return !(a==="duell"&&rest<(g?2:4))&&!(a==="rangelei"&&rest<(g?1:2)); },
      haeufigkeit:S.W.haeufigkeit*Math.max(1,Math.min(2,12/Math.max(2,S.liste.length))), rangeleiAb:S.W.rangeleiAb, duellAb:S.W.duellAb,
      duellLust:S.W.duellLust, schutzFrueh:S.W.schutzFrueh, dauer:S.W.dauer,
      spielAnteil:()=>S.gi/Math.max(1,art.rundenN),
      strafeS:(k)=>k==="platzverweis"?Math.max(0,art.rundenN-S.gi)*dt:dt,
      schiri:(v)=>{
        if(v.karte==="zeitstrafe")S.strafe.set(v.wer,{von:S.gi+1, bis:S.gi+2});
        if(v.karte!=="ermahnung"&&v.gegen!=null){ const k=v.wer.id+">"+v.gegen.id; S.gepfiffen.add(S.gi+":"+k); S.gepfiffen.add((S.gi+1)+":"+k); }
        return true;
      },
      // PUSTE (Chris 28.12.): wer vom Essen angeschlagen ist, ist beim Pruegeln nicht mehr top fit. Ohne Gerichte kein Haken.
      fit:S.gerichte?(u)=>{ const r=u.runden[S.gi]; return r&&r.ger?Math.max(0,Math.min(1,r.ger.pusteVor/100)):1; }:null,
      melde:(e)=>{ if(e.art==="duell"&&c.fit&&e.text){ const satt=[S.nachName.get(e.wer),S.nachName.get(e.gegen)].filter(u=>u&&c.fit(u)<0.5); if(satt.length)e={...e, text:e.text+" "+satt.map(u=>u.n).join(" und ")+(satt.length>1?" sind":" ist")+" vom Essen schon angeschlagen."}; } let l=S.meldungen.get(S.gi); if(!l)S.meldungen.set(S.gi,l=[]); l.push(e); },
      ereignis:(e)=>{
        const a=S.nachName.get(e.wer), b=S.nachName.get(e.gegen);
        if(e.art==="tackling"&&a&&b)S.taeter.set(b,a);
        if(e.art==="trick"&&a&&b)S.klaue.push({t:S.d.t, gi:S.gi, a, b, gelungen:e.ausgang==="gelungen"});
        S.log.push({gi:S.gi, ...e});
      }
    };
    S.d=dsNeu(c);
    for(const u of S.liste){ dsFigur(S.d,u,{name:u.n, seite:u.side, p:kontaktSpielerMap.get(u)||(u.side===1?OPP:SQUAD).find(x=>x.n===u.n)}); S.nachName.set(u.n,u); S.pos.set(u,{...S.heim.get(u)}); }
    const d=S.d, K=S.W.schritte, h=dt/K;
    // ERWARTBAR, nicht gewuerfelt: was der Gestoerte nach seiner Eignung in `anteil` Minuten gegessen haette.
    const gut=(t,u,opfer,anteil)=>{
      if(u.side===opfer.side||anteil<=0||S.gepfiffen.has(t+":"+u.id+">"+opfer.id))return;
      const key=u.id+">"+opfer.id, nr=S.paarZahl.get(key)||0;
      const f=S.W.wiederholung[Math.min(S.W.wiederholung.length-1,Math.floor(nr))];
      S.paarZahl.set(key,nr+anteil);
      const pkt=anteil*punkteMittel*((opfer.eig||eigMittel)/(eigMittel||1))*f*S.W.impact;
      let l=S.bonusListe.get(t); if(!l)S.bonusListe.set(t,l=[]);
      l.push({u,pkt});
      S.bonus.set(u,(S.bonus.get(u)||0)+pkt);
    };
    const fehlt=new Map();   // je Gang: was schon nicht im Magen gelandet ist
    const schuld=new Map();  // je Gang: verlorene Zeit, die noch keinen Teller gekostet hat (streitZeit)
    for(let t=0;t<art.rundenN;t++){
      S.gi=t;
      if(t>0&&bnLokal(art,t)===0){   // neuer Gang: alle sitzen wieder, offene Szenen sind vorbei
        d.szenen.length=0; d.helfer.length=0; d.wartend.length=0; d.wuensche.clear(); S.taeter.clear(); fehlt.clear(); schuld.clear();
        for(const f of d.figuren.values()){ f.benommenBis=d.t; f.liegt=false; }
        for(const u of S.liste)S.pos.set(u,{...S.heim.get(u)});
      }
      const busy=new Map(), gegen=new Map(), klauAb=S.klaue.length;
      for(let k=0;k<K;k++){
        for(const u of S.liste)weDsLaufen(S,u,h);
        const vorher=d.verhindert.length;
        dsTakt(d,h);
        // Klauen: jeder kommt je Minute einmal in Versuchung, nach dem Teller gegenueber (oder schraeg gegenueber) zu greifen.
        for(const u of S.liste){
          if(S.idx.get(u)%K!==k||dsSzeneVon(d,u)||dsWunsch(d,u))continue;
          const hu=S.heim.get(u), nah=seiten[u.side===1?0:1].filter(b=>Math.abs(S.heim.get(b).x-hu.x)<=S.W.abstandX+0.01&&Math.hypot(S.pos.get(b).x-S.heim.get(b).x,S.pos.get(b).y-S.heim.get(b).y)<0.1);
          if(nah.length&&Math.hypot(S.pos.get(u).x-hu.x,S.pos.get(u).y-hu.y)<0.1)dsTrick(d,u,nah[Math.floor(d.rr()*nah.length)],{amZiel:true});
        }
        for(const u of S.liste){
          const sz=dsSzeneVon(d,u), ben=dsBenommen(d,u)>0, f=d.figuren.get(u), q=S.heim.get(u), o=S.pos.get(u);
          if(!(sz||ben||d.t<f.trickBis||dsRaus(d,u)||S.gesperrt(u)||Math.hypot(o.x-q.x,o.y-q.y)>0.3))continue;
          busy.set(u,(busy.get(u)||0)+1/K);
          const von=sz?(sz.art==="abschirmen"||sz.art==="hilfe"?null:(sz.a===u?sz.b:sz.a)):ben?S.taeter.get(u):null;
          if(von&&von.side!==u.side){ let m2=gegen.get(u); if(!m2)gegen.set(u,m2=new Map()); m2.set(von,(m2.get(von)||0)+1/K); }
        }
        // Abgewehrtes: dem Retter gutschreiben, was der Stoss gekostet haette.
        for(const v of d.verhindert.slice(vorher))if(v.art==="schutz"&&v.abgewehrtVon){
          const r=S.nachName.get(v.abgewehrtVon), o=S.nachName.get(v.opfer);
          if(r&&o)gut(t,r,o,Math.min(1,v.sek/dt)*S.W.ausfall);
        }
        S.frames.push(weDsBildchen(S));
      }
      const geklaut=new Map();
      for(const x of S.klaue.slice(klauAb))if(x.gelungen){ geklaut.set(x.b,(geklaut.get(x.b)||0)+S.W.klau); gut(t,x.a,x.b,S.W.klau); }
      for(const u of S.liste){
        const r=u.runden[t]; if(!r)continue;
        const hart=S.gesperrt(u)||dsRaus(d,u);
        const anteil=Math.min(1,(hart&&S.gesperrt(u)?1:(busy.get(u)||0)*(hart?1:S.W.ausfall))+(geklaut.get(u)||0));
        for(const [a,x] of gegen.get(u)||[])gut(t,a,u,x*S.W.ausfall);
        let weg=Math.round(r.punkte*anteil);
        if(r.ger){
          // Mit Gerichten gibt es keine halben Punkte: Streit kostet Zeit. Reicht sie nicht mehr, bleibt der Teller stehen.
          weg=0;
          // STREIT KOSTET ZEIT (Chris 28.12., streitZeit): was in einer Minute nicht reicht, um den Teller zu kippen, verfaellt
          // nicht mehr, sondern sammelt sich bis zum Ende des Gangs (in der Gang-Pause ist Ruhe, dann beginnt es neu).
          // ZUSAMMENREISSEN (`wettessenKoennen`): wie viel der Streit-Zeit am Teller fehlt, haengt an NERVEN.
          const W2=WE_GER_KOENNEN, fehltZeit=weKoennenAn()?anteil*Math.max(W2.fassMin,Math.min(W2.fassMax,W2.fassBasis-u.NERVEN*W2.fassNerven)):anteil;
          let weniger=Math.min(1,fehltZeit);
          if(stzAn()){ weniger=Math.min(1,(schuld.get(u)||0)+fehltZeit); schuld.set(u,weniger); }
          if(r.punkte&&weniger>0){
            if(r.ger.need>1-weniger){ weg=r.punkte; r.ereignis=art.failWort; r.ger.gestoert=true; r.ger.fertig=null; r.ger.rest=Math.max(0.1,1-(1-weniger)/r.ger.need); schuld.delete(u); }
            else if(fehltZeit>0)r.ger.fertig=r.ger.ende=Math.min(0.92,r.ger.fertig+fehltZeit*WE_GER.spanne);
          }
          r.punkte-=weg;
        } else {
          r.punkte-=weg;
          const sum=(fehlt.get(u)||0)+weg; fehlt.set(u,sum);
          if(r.fuell!=null)r.fuell-=sum;
        }
        if(weg)S.verloren.set(u,(S.verloren.get(u)||0)+weg);
      }
    }
    WE_DS_STAND=S;
  }
  // Das verhinderte Essen eines Spielers: ganz (Wertung) bzw. bis zur gezeigten Minute (Anzeige).
  const wettessenDsBonus=(u)=>WE_DS_STAND?Math.round((WE_DS_STAND.bonus.get(u)||0)*10)/10:0;
  function wettessenDsBonusBisher(u){
    const S=WE_DS_STAND; if(!S)return 0;
    let s=0; for(let t=0;t<=u.aktuell;t++)for(const b of S.bonusListe.get(t)||[])if(b.u===u)s+=b.pkt;
    return Math.round(s);
  }
  function wettessenDsBilanz(){
    const S=WE_DS_STAND; if(!S)return null;
    const zaehl=(art,f)=>S.log.filter(e=>e.art===art&&(!f||f(e))).length;
    const je=(m)=>Object.fromEntries([...m].map(([u,v])=>[u.n,Math.round(v*10)/10]));
    return {stoesse:zaehl("tackling"), rangeleien:zaehl("rangelei"), duelle:zaehl("duell"), klaue:zaehl("trick",e=>e.ausgang==="gelungen"),
      erwischt:zaehl("trick",e=>e.ausgang==="erwischt"), rettungen:zaehl("rettung"), hilfen:zaehl("hilfe")+zaehl("aufhelfen"), karten:S.d.karten.map(k=>({...k})),
      ermahnungen:[...S.d.figuren.values()].reduce((s,f)=>s+f.z.ermahnt,0), verloren:je(S.verloren), verhindert:je(S.bonus), frames:S.frames.length,
      ereignisse:S.log.map(e=>({...e}))};
  }
  // Je enthuellter Minute: die Szenen in den Ticker (nur aus stepBuehne()).
  function wettessenDsTick(gi){
    const S=WE_DS_STAND; if(!S)return;
    for(const e of S.meldungen.get(gi)||[]){
      if(e.art==="sucht"||e.art==="ablassen"||e.art==="ausweichen"||e.art==="weicht"||e.art==="hinter"||e.art==="abstand")continue;
      const u=e.ua||e.ub; if(!e.text||!u)continue;
      const pfiff=e.art==="karte"||e.art==="ermahnung"||e.art==="pfiff";
      const melde=()=>feed(u.side,e.text,!e.nachDuell&&((e.art==="duell"&&!dsTafelSteht())||e.art==="karte"),pfiff?"Schiedsrichter":undefined,pfiff?"schiri":"sabotage");
      if(e.nachDuell)dsNachDuell(melde,true); else melde();   // Sieger und Karte: die Tafel zeigt sie nach dem Fall, der Ticker erst danach, ohne eigenes Banner
    }
  }
  function sondenWettessenDs(){ return {
    // Messhebel: an/aus unabhaengig vom Stempel (null = Stempel), Stellschrauben ueberschreiben.
    wettessenDirtySport:(an,werte)=>{ WE_DS_EXPLIZIT=an==null?null:!!an; WE_DS_PROBE=werte||null; },
    wettessenDirtySportStand:()=>wettessenDsBilanz(),
    streitZeit:(an)=>{ STZ_EXPLIZIT=an==null?null:!!an; },
  }; }

  // <hash-aus> ---------------- Bild (nur Anzeige, liest die festgehaltenen Schritte) ----------------
  // Die Regie ist die des Showcase-Bilds (scDsRegie, 46-17): Schlag, Fallen, Schieben, Abblocken. Hier nur: Ort an der Tafel, Kamera, Zeichnen.
  const WE_DS_ANS=Object.freeze({ans:Object.freeze({a:0.5,b:0.25,c:-0.5,d:0.25})});
  const WE_DS_KLAU_S=2.8;
  const WE_DS_ZOOM=Object.freeze({duell:2.0, rangelei:1.95, abschirmen:1.95, tackling:1.9, klau:2.2, unterwegs:1.9});
  const weDsSt={ort:new WeakMap(), t:null, kam:{mix:0,x:0,y:0,z:1.4,tief:0}, schiri:null};
  function weDsBild(k,art){
    const S=WE_DS_STAND; if(!S||done||!S.frames.length||!TEILNEHMER.length)return null;
    const gi=TEILNEHMER[0].aktuell; if(gi<0)return null;
    const ph=buehneGruppenGroesse>1?Math.min(1,Math.max(0,1-buehneAkt/(art.rundenDauer||1))):1;
    const K=S.W.schritte, x=Math.max(0,Math.min(S.frames.length-1,gi*K+Math.min(K-0.001,ph*K))), i=Math.floor(x);
    const fr={S, a:S.frames[i], b:S.frames[Math.min(S.frames.length-1,i+1)], k:x-i};
    // Nur das Bild: jeder Schlag des Siegers sitzt sichtbar, damit der Balken des Verlierers in Stufen sinkt (wer gewinnt, bleibt wie gerechnet).
    for(const r of scDsSzenen(S))if(r.art==="duell"&&r.sieger&&!r.weDs){ r.weDs=true; r.schlaege=r.schlaege.map(h=>h.von===r.sieger?{...h,trifft:true}:h); }
    const rg=scDsRegie(fr,WE_DS_ANS);
    const dt=weDsSt.t==null?0:Math.max(0,Math.min(0.1,buehneT-weDsSt.t)), neu=weDsSt.t==null||buehneT<weDsSt.t||buehneT-weDsSt.t>1.5;
    weDsSt.t=buehneT;
    // Jede Streitszene kommt auf den freien Streifen VOR der Tafel: hinten wuerden Tafel und Tellerstapel die Figuren verdecken.
    for(const [gi2,g] of rg.gruppen.entries()){
      const orte=g.teil.map(u=>rg.orte.get(u)); let cy=0; for(const o of orte)cy+=o.y/orte.length;
      const dy=S.W.szeneY+gi2*1.1-cy;   // zwei Szenen zugleich: hintereinander, nicht uebereinander
      for(const o of orte)o.y+=dy;
    }
    const steht=new Map();
    for(const u of S.liste){
      const j=S.idx.get(u), A=fr.a.figuren[j], B=fr.b.figuren[j]||A, r=rg.orte.get(u), heim=S.heim.get(u), so=heim.y<0?-1:1;
      const pose=A.pose&&A.pose.pose;
      let z=null;
      if(r)z={x:r.x+r.vx, y:r.y+r.vy, pose:r.pose, zu:r.zu, kipp:r.kipp, blitz:r.blitz, unten:r.unten, geht:r.geht, streit:true};
      else if(A.fern>0.12){
        const q={x:A.x+(B.x-A.x)*fr.k, y:A.y+(B.y-A.y)*fr.k};
        z={x:q.x, y:q.y, pose:A.pose, zu:A.pose&&A.pose.zu, kipp:0, geht:Math.hypot(B.x-A.x,B.y-A.y)>0.02||pose==="walk"};
      }
      const alt=weDsSt.ort.get(u);
      if(!z&&(!alt||neu||Math.hypot(alt.x-heim.x,alt.y-heim.y)<0.15)){ weDsSt.ort.delete(u); continue; }
      const ziel=z||{x:heim.x, y:heim.y, geht:true, kipp:0};
      const o=(alt&&!neu)?alt:{x:ziel.x,y:ziel.y};
      const dx=ziel.x-o.x, dyy=ziel.y-o.y, l=Math.hypot(dx,dyy), v=Math.min(l,Math.max(3.4,l*6)*dt);
      if(l>0.001){ o.x+=dx/l*v; o.y+=dyy/l*v; }
      weDsSt.ort.set(u,o);
      const unterwegs=l-v>0.4;
      steht.set(u,{...ziel, x:o.x, y:o.y, pose:unterwegs?null:ziel.pose, geht:unterwegs||!!ziel.geht, ux:unterwegs?dx:null, uy:unterwegs?dyy:null, A});
    }
    // KLAUEN: beide stehen auf, der Dieb greift ueber die Tafel, der Teller wandert (oder er wird erwischt und zuckt zurueck).
    const teil=new Set(); for(const gr of rg.gruppen)for(const u of gr.teil)teil.add(u);
    const klau=S.klaue.find(c=>rg.T>=c.t&&rg.T<c.t+WE_DS_KLAU_S&&!teil.has(c.a)&&!teil.has(c.b));
    if(klau){
      const q=rg.T-klau.t, a=S.heim.get(klau.a), b=S.heim.get(klau.b), sa=a.y<0?-1:1, sb=b.y<0?-1:1;
      const hin=scDsRampe(q,0,0.5)*(1-scDsRampe(q,WE_DS_KLAU_S-0.4,WE_DS_KLAU_S)), ertappt=!klau.gelungen&&q>1.1;
      const ax=a.x+(b.x-a.x)*0.55*hin, ay=a.y+(sa*(ertappt?1.25:0.7)-a.y)*hin;
      steht.set(klau.a,{x:ax, y:ay, top:true, zu:klau.b, kipp:ertappt?-0.18*sa:0.12*hin*(b.x>=a.x?1:-1), pose:ertappt?{pose:"treffer",prog:Math.min(0.9,(q-1.1)/0.8)}:{pose:"angriff",prog:0.55*scDsRampe(q,0.3,0.9)}});
      steht.set(klau.b,{x:b.x, y:b.y+(sb*0.85-b.y)*scDsRampe(q,0.7,1.1)*(1-scDsRampe(q,WE_DS_KLAU_S-0.4,WE_DS_KLAU_S)), top:true, zu:klau.a, kipp:0,
        pose:q<0.9?{pose:"steh"}:{pose:klau.gelungen?"treffer":"angriff",prog:Math.min(0.9,(q-0.9)/0.8)}});
      weDsSt.ort.delete(klau.a); weDsSt.ort.delete(klau.b);
    }
    // Kamera: Duell vor Rangelei vor Abblocken vor Stoss, sonst der Griff zum fremden Teller.
    let blick=null;
    const g=rg.gruppen[0];
    if(g){ const P=rg.orte.get(g.teil[0]), Q=rg.orte.get(g.teil[1]); blick={x:(P.x+Q.x)/2, y:(P.y+Q.y)/2, z:WE_DS_ZOOM[g.art]||1.4}; }
    if(!blick&&klau){ blick={x:(S.heim.get(klau.a).x+S.heim.get(klau.b).x)/2, y:0, z:WE_DS_ZOOM.klau}; }
    // Ist nur jemand aufgestanden (er sucht Streit oder laeuft zu Hilfe), geht die Kamera mit ihm statt die ganze Tafel zu zeigen.
    if(!blick&&steht.size){
      const alle=[...steht.values()], erster=alle.find(o=>o.streit||o.geht)||alle[0], nah=alle.filter(o=>Math.hypot(o.x-erster.x,o.y-erster.y)<2.5);
      blick={x:nah.reduce((a,o)=>a+o.x,0)/nah.length, y:nah.reduce((a,o)=>a+o.y,0)/nah.length, z:WE_DS_ZOOM.unterwegs};
    }
    const kam=weDsSt.kam;
    if(blick){ if(kam.mix<0.05||neu){ kam.x=blick.x; kam.y=blick.y; kam.z=blick.z; } const a=1-Math.exp(-dt*5); kam.x+=(blick.x-kam.x)*a; kam.y+=(blick.y-kam.y)*a; kam.z+=(blick.z-kam.z)*a; }
    kam.mix=Math.max(0,Math.min(1,kam.mix+(blick?dt*2.4:-dt*1.6))); if(neu)kam.mix=blick?1:0;
    const m=kam.mix*kam.mix*(3-2*kam.mix), zoom=1+(kam.z-1)*m;
    // Beim Duell ruecken die Streitenden tiefer ins Bild: ueber ihnen stehen Tafel und Schiri, dessen Kopf frei bleiben soll.
    kam.tief+=((rg.duell?1:0)-kam.tief)*(1-Math.exp(-dt*4)); if(neu)kam.tief=rg.duell?1:0;
    const f=wiP(k,kam.x,kam.y,0.55);
    const rand=W*0.13*m/zoom;   // die Seitentafeln der App decken den Rand: die Streitenden duerfen nicht darunter liegen
    const fx=Math.max(W/(2*zoom)-rand,Math.min(W-W/(2*zoom)+rand,W/2+(f[0]-W/2)*m)), fy=Math.max(H/(2*zoom),Math.min(H-H/(2*zoom),H/2+(f[1]-H/2)*m-H*0.1*kam.tief*m/zoom));
    const tr=(p)=>[W/2+(p[0]-fx)*zoom, H/2+(p[1]-fy)*zoom];
    // Laeuft eine Szene, werden alle Unbeteiligten blass.
    const blass=new Set();
    if(klau){ teil.add(klau.a); teil.add(klau.b); }
    if(teil.size)for(const u of S.liste)if(!teil.has(u))blass.add(u);
    return {S, fr, rg, steht, teil, blass, zoom, fx, fy, tr, klau, hoch:new Map()};
  }
  const weDsKameraAn=(B)=>{ if(!B||B.zoom<=1.001)return; ctx.translate(W/2,H/2); ctx.scale(B.zoom,B.zoom); ctx.translate(-B.fx,-B.fy); };
  // Blick: acht Richtungen aus dem Vektor am Boden (Schirm: x rechts, y unten).
  function weDsBlick(dx,dy){ const sx=(dx-dy)*0.5, sy=(dx+dy)*0.25; return {k8:(Math.round(Math.atan2(sy,sx)/(Math.PI/4))+8)%8}; }
  // Die Stehenden mit y in [von, bis): von hinten nach vorn.
  function weDsStehende(k,B,von,bis,farben){
    if(!B)return;
    const liste=[...B.steht].filter(([,o])=>!o.top&&o.y>=von&&o.y<bis).sort((a,b)=>(a[1].x+a[1].y)-(b[1].x+b[1].y));
    for(const [u,o] of liste)weDsFigur(k,B,u,o,farben);
  }
  function weDsFigur(k,B,u,o,farben){
      const sicht=wiSicht(u,u.side===1), m=wiMass(u,sicht);
      const s=Math.min(k.fig,k.T*WI.FIGH/Math.max(1,m.unten-m.oben),k.T*WI.FIGB/Math.max(1,m.breit));
      const zu=o.zu&&(B.steht.get(o.zu)||B.S.heim.get(o.zu));
      let vx=o.ux, vy=o.uy;
      if(vx==null&&zu){ vx=zu.x-o.x; vy=zu.y-o.y; }
      if(vx==null&&o.geht){ const j=B.S.idx.get(u), a=B.fr.a.figuren[j], b=B.fr.b.figuren[j]||a; vx=b.x-a.x; vy=b.y-a.y; }
      if(vx!=null&&Math.hypot(vx,vy)>0.001){ const r=weDsBlick(vx,vy); sicht.vizBlick8=r.k8; sicht.vizBlick=BLICK_8_AUF_4[r.k8]; }
      const p=wiP(k,o.x,o.y,0);
      // PUSTE (Chris 28.12.): wer vom Essen angeschlagen ist, sieht man ihm beim Pruegeln an: gruenlich, gebeugt, traeger.
      const rg=weGbAktiv()&&u.runden[u.aktuell]&&u.runden[u.aktuell].ger, satt=!!rg&&rg.pusteVor<45;
      ctx.save(); if(B.blass.has(u))ctx.globalAlpha=0.35;
      ctx.fillStyle="rgba(0,0,0,.4)"; ctx.beginPath(); ctx.ellipse(p[0],p[1],k.T*0.28,k.T*0.14,0,0,6.2832); ctx.fill();
      ctx.strokeStyle=farben[u.side===1?1:0]; ctx.lineWidth=2; ctx.stroke();
      ctx.translate(p[0],p[1]); if(o.kipp){ ctx.translate(0,-k.T*0.1); ctx.rotate(o.kipp*(o.unten?1:0.8)); ctx.translate(0,k.T*0.1); }
      if(satt){ ctx.translate(0,-k.T*0.1); ctx.rotate(Math.sin(buehneT*2.1+B.S.idx.get(u))*0.07+0.1); ctx.translate(0,k.T*0.1); }
      ctx.translate(0,-m.unten*s); ctx.scale(s,s);
      if(satt)ctx.filter="sepia(.75) hue-rotate(55deg) saturate(1.8)";
      const P=o.geht?{pose:"walk"}:o.pose;
      let zurueck=()=>{};
      if(P&&P.pose==="walk"){ sicht.vizArt="walk"; sicht.vizArtProg=(buehneT*(satt?0.9:1.8))%1; zurueck=()=>{ sicht.vizArt=null; sicht.vizArtProg=null; }; }
      else zurueck=scDsPoseSetzen(sicht,{pose:P});
      try{ zeichneSprite(ctx,sicht,0,-19,true); }finally{ zurueck(); sicht.vizArt=null; sicht.vizArtProg=null; }
      ctx.restore();
      B.hoch.set(u,(m.unten-m.oben)*s);
      if(rg&&!B.blass.has(u)){
        const h=(m.unten-m.oben)*s; weGbPuste(p[0]+k.T*0.3,p[1]-h*0.8,u);
        if(satt)weDsText("pappsatt",p[0],p[1]-h-k.T*0.08,Math.round(k.T*0.13),"#b6e86a");
      }
  }
  const weDsText=(t,x,y,px,farbe)=>{ ctx.save(); ctx.font="700 "+px+"px 'RaniraSeason',Georgia,serif"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.lineWidth=px*0.22; ctx.lineJoin="round"; ctx.strokeStyle="rgba(10,8,14,.92)"; ctx.strokeText(t,x,y); ctx.fillStyle=farbe; ctx.fillText(t,x,y); ctx.restore(); };
  // Am Tafelende steht der Schiri; zeigt er eine Karte, haelt er sie hoch. Der Griff zum fremden Teller.
  function weDsWelt(k,B,farben){
    if(!B)return;
    if(!weDsSt.schiri)weDsSt.schiri={steh:engineBild("../sprites/figuren/__schiri/south-west.png"), pfiff:engineBild("../sprites/figuren/__schiri/pfiff-south.png"),
      gelb:engineBild("../sprites/dirty-sport/karte-gelb.png"), rot:engineBild("../sprites/dirty-sport/karte-rot.png")};
    const Z=weDsSt.schiri, ok=(im)=>im&&im.complete&&im.naturalWidth>0;
    const karte=B.fr.a.zeichen.find(z=>z.text==="GELB"||z.text==="ROT"||z.text==="ZEITSTRAFE");
    const im=karte&&ok(Z.pfiff)?Z.pfiff:Z.steh;
    const p=wiP(k,-B.S.L/2-1.0,0.35,0);
    if(ok(im)){ const q=im.naturalHeight, n=Math.max(1,Math.round(im.naturalWidth/q)), nr=Math.min(n-1,Math.round((n-1)*0.7));   // Bildstreifen: ein Bild, Arm oben
      const hh=k.T*1.35, ww=hh; ctx.save(); ctx.imageSmoothingEnabled=false; ctx.drawImage(im,(n>1?nr:0)*q,0,q,q,p[0]-ww/2,p[1]-hh*0.95,ww,hh);
      const c=karte&&(karte.text==="ROT"?Z.rot:Z.gelb); if(c&&ok(c)){ const ch=hh*0.3, cw=ch*c.naturalWidth/c.naturalHeight; ctx.drawImage(c,p[0]+ww*0.12,p[1]-hh*1.12,cw,ch); } ctx.restore(); }
    const c=B.klau; if(!c)return;
    // Die beiden Klau-Figuren ueber der Tafel, damit die Tellerstapel sie nicht verdecken.
    for(const [u,o] of [...B.steht].filter(([,o])=>o.top).sort((a,b)=>a[1].y-b[1].y))weDsFigur(k,B,u,o,farben);
    const q=B.rg.T-c.t, a=B.steht.get(c.a), b=B.S.heim.get(c.b), sb=b.y<0?-1:1;
    const weg=c.gelungen?scDsRampe(q,0.8,1.8):0.3*scDsRampe(q,0.8,1.05)*(1-scDsRampe(q,1.1,1.5));
    const x=b.x+(a.x-b.x)*weg, y=sb*0.42+(a.y*0.75-sb*0.42)*weg;
    const st=weGbAktiv()?weGbStand(c.b):null;
    if(st&&st.g){ const p=wiP(k,x,y,WI.HOCH+0.15+Math.sin(weg*Math.PI)*0.7), q0=wiP(k,x,y,WI.HOCH); ctx.save(); ctx.translate(p[0]-q0[0],p[1]-q0[1]); weGbGericht(k,st.g,x,y,st.rest||1,1); ctx.restore(); }
    else wiTeller(k,x,y,WI.HOCH+0.15+Math.sin(weg*Math.PI)*0.7+(c.gelungen?0.35*weg:0),wiGericht(BB()),0,0.7);
  }
  // Schilder, Duell-Tafel, Rufe: in Bildschirm-Koordinaten (nach der Kamera).
  function weDsOben(k,B,farben){
    if(!B)return;
    const S=B.S, T=B.rg.T, m=H/1080;
    const pos=(u)=>B.steht.get(u)||S.heim.get(u);
    const schirm=(u)=>{ const q=pos(u), p=B.tr(wiP(k,q.x,q.y,0)); return {x:p[0], y:p[1], h:(B.hoch.get(u)||k.T*0.95)*B.zoom}; };
    for(const [u,o] of B.steht){
      if(o.streit&&B.teil.size&&!B.teil.has(u))continue;
      if(B.blass.has(u))continue;
      const a=schirm(u); zeichneWettessenNameChip(a.x,a.y+11,u.n,farben[u.side===1?1:0]);
    }
    const d=scDsAnzeige(B.fr,B.rg), bild=weDsSt.schiri||{}, du=B.rg.duell;
    if(du&&du.sieger)d.szenen=d.szenen.map(x=>x.art==="duell"&&x.a===du.a&&x.b===du.b&&x.schlaege?{...x,schlaege:x.schlaege.map(h=>h.von===du.sieger?{...h,trifft:true}:h)}:x);
    const ok=(im)=>im&&im.complete&&im.naturalWidth>0?im:null;
    // Die App setzt die Szene oben unscharf fort; die Duell-Tafel darf darin nicht ein zweites Mal erscheinen.
    if(du&&cv.dataset){ cv.dataset.fortsetzungOhneKopf=String(0.3); cv.dataset.duellTafel="1"; }   // duellTafel: die App haelt "On Fire" zurueck
    dsZeichne(ctx,d,{w:W,h:H*1.45,schirm,farbe:(u)=>farben[u.side===1?1:0],oben:H*0.02/1.45,tafelMass:0.78,karten:{gelb:ok(bild.gelb),rot:ok(bild.rot)}});
    for(const [u,o] of B.rg.orte){
      const a=schirm(u);
      if(o.blitz){ ctx.save(); ctx.globalCompositeOperation="lighter"; const R=a.h*0.55, g=ctx.createRadialGradient(a.x,a.y-a.h*0.55,0,a.x,a.y-a.h*0.55,R); g.addColorStop(0,"rgba(255,245,200,.95)"); g.addColorStop(1,"rgba(255,170,60,0)"); ctx.fillStyle=g; ctx.beginPath(); ctx.arc(a.x,a.y-a.h*0.55,R,0,6.2832); ctx.fill(); ctx.restore(); }
      if(o.unten)dsSterne(ctx,a.x,a.y-a.h*0.6,30*m,T);
    }
    if(du)for(const h of du.schlaege){ const q=T-(du.t0+h.t); if(!h.trifft||q<0||q>0.7)continue;
      const a=schirm(h.an); if(q<0.45)dsStrahlen(ctx,a.x,a.y-a.h*0.6,a.h*0.75,q/0.45); weDsText("TREFFER!",a.x,a.y-a.h-14-20*q,22,"#ff6b5e"); }
    for(const g of B.rg.gruppen)if(g.art==="abschirmen"){
      const a=schirm(g.teil[0]), b=schirm(g.teil[1]), f=scDsRampe(g.q,0.6,1.1);
      if(g.q>0.6&&f<1)dsStrahlen(ctx,(a.x+b.x)/2,a.y-a.h*0.6,a.h*0.8,f);
      weDsText(g.q>0.6?g.teil[0].n+" blockt ab!":g.teil[0].n+" stellt sich vor "+g.teil[2].n+"!",(a.x+b.x)/2,Math.max(a.y,b.y)+34,15,"#ffd34d");
    }
    for(const z of B.fr.a.zeichen){ const a=schirm(z.u); weDsText(z.text,a.x,a.y-a.h-12,15,z.farbe); }
    for(const u of S.liste){
      const j=S.idx.get(u), A=B.fr.a.figuren[j];
      if(A.raus||A.sperre){ const a=schirm(u); weDsText(A.raus?"ROT: isst nicht mehr":"ZEITSTRAFE",a.x,a.y-a.h-12,13,"#ff8a80"); }
    }
    const c=B.klau;
    if(c){ const a=schirm(c.a), b=schirm(c.b);
      weDsText(c.gelungen?c.a.n+" klaut "+c.b.n+" den Teller!":c.a.n+" wird beim Klauen erwischt!",(a.x+b.x)/2,Math.min(a.y-a.h,b.y-b.h)-30,17,c.gelungen?"#ffd34d":"#ff9a3d"); }
  }
  // </hash-aus>
