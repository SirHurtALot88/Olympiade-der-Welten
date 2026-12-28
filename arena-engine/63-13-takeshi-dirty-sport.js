  // ==================== TAKESHI: STOEREN, DAZWISCHENGEHEN, WUT NACH DEM STURZ (28.12.) ====================
  // Anschluss des Dirty-Sport-Bausteins (20-07/20-09) ans Takeshi-Rennen. Doku: docs/regeln/dirty-sport.md, Abschnitt "Takeshi".
  // Laeuft NUR mit `takeshiPool="pool"` UND `dirtySport="neu"`; ohne beides ruft niemand hinein und die Rechnung bleibt Zeichen fuer Zeichen.
  // Das Rennen wird vorab gerechnet (63-11): zwischen zwei Stationen laufen zwei nebeneinander an, halten an und tragen es aus. Eine kleine
  // eigene Uhr (0,1 s) laesst den Kern entscheiden und haelt jeden Schritt fest; die Zeit der Szene kostet die Beteiligten echte Laufzeit,
  // alles danach (Stationen, Zielzeit, Platz) rechnet mit ihr weiter. Gezeigt = gerechnet: das Bild (61-24) spielt nur diese Schritte ab.
  //  - HOECHSTENS `maxSzenen` je Rennen und eine je Welle, zusammen hoechstens `budgetS` Sekunden: nie zwei Szenen zugleich.
  //  - WERTUNG: wer stoert oder gestoert wird, verliert die Zeit. Wer dazwischengeht, bekommt sie gutgeschrieben (wie der Dienst an der
  //    Raeuberleiter); wer einen Stoss landet, bekommt die Zeit gutgeschrieben, die der andere benommen war (Impact).
  const TK_DS=Object.freeze({
    maxSzenen:2, maxWut:1, budgetS:12, capS:9.5, dt:0.1, gehMs:3.2, stehM:0.75,
    haeufigkeit:0.7, rangeleiAb:22, duellAb:30, duellLust:2.5, schutzFrueh:0.85,
    dauer:Object.freeze({rangelei:Object.freeze([2,2.6]), duell:Object.freeze([4.4,5.2]), abschirmen:1.8}),
    frustFaktor:1.1, ausbruchChance:0.9, sturzFrust:85, zeitstrafeS:3,
    nebenS:2.2, vorS:0.9,           // so nah muessen sie an der naechsten Station ankommen; so weit davor stehen sie
    start:Object.freeze({a:Object.freeze([-1.5,0.15]), b:Object.freeze([0.9,-0.1]), h:Object.freeze([-0.3,1.7])})
  });
  // Ein Rennen: `bann` = Kandidaten, die in einem frueheren Versuch mit einem gerechneten Ereignis der anderen zusammenfielen.
  function tkDsNeu(saat,bann){
    const S={saat, bann:bann||new Set(), d:null, pos:new Map(), aktiv:new Set(), szenen:[], budget:TK_DS.budgetS, welleVoll:new Set(), cap:TK_DS.capS, t:0, nah:new Set(), weitN:0};
    const c={
      saat:"takeshi-ds|"+saat,
      ort:(r)=>S.pos.get(r)||{x:0,y:0},
      frei:(r)=>S.aktiv.has(r),
      nutzen:(a,b)=>Math.max(-1,Math.min(1,0.4+((tkDsEig(b))-(tkDsEig(a)))/60)),
      erlaubt:(art)=>art!=="trick"&&art!=="eigener",
      haeufigkeit:TK_DS.haeufigkeit, rangeleiAb:TK_DS.rangeleiAb, duellAb:TK_DS.duellAb, duellLust:TK_DS.duellLust, schutzFrueh:TK_DS.schutzFrueh,
      dauer:TK_DS.dauer, duellRestS:()=>S.cap-S.t-0.8,
      frustFaktor:TK_DS.frustFaktor, ausbruchChance:TK_DS.ausbruchChance, alleingang:false, aufgeben:false,
      // Am Hindernis ist der offene Stoss erlaubt: gepfiffen wird nur der Stoss von hinten und das Nachtreten.
      foul:(art,a,b,{dreckig})=>art==="nachtreten"?"krass":dreckig?"dreckig":null,
      strafeS:()=>TK_DS.zeitstrafeS,
      schiri:(v)=>{ if(v.karte==="platzverweis")return false; if(v.karte==="zeitstrafe"){ v.wer.dsStrafe=(v.wer.dsStrafe||0)+TK_DS.zeitstrafeS; } if(v.karte!=="ermahnung")v.wer.gelb++; return true; }
    };
    S.d=dsNeu(c);
    return S;
  }
  const tkDsEig=(r)=>r.l.eig!=null?r.l.eig:50;
  function tkDsFigur(S,r){
    if(S.d.figuren.has(r))return;
    dsFigur(S.d,r,{name:r.l.name, seite:r.l.team, p:r.l.roh, eig:tkDsEig(r)});
    S.pos.set(r,{x:100+40*(++S.weitN),y:100});
  }
  // Ein Schnappschuss: Orte, Posen und Szenen als Kopien (Figuren als Lauf-ID).
  function tkDsBild(S,teil){
    const d=S.d, id=(r)=>r==null?null:r.l.id;
    const figuren={};
    for(const r of teil){
      const p=S.pos.get(r), P=dsPose(d,r);
      figuren[r.l.id]={x:+p.x.toFixed(2), y:+p.y.toFixed(2), pose:P?{pose:P.pose,prog:P.prog!=null?P.prog:null,seit:P.seit||0,vor:P.vor||0,zittern:P.zittern||0,zu:P.zu!=null?id(P.zu):null,weg:!!P.weg}:null, liegt:dsBenommen(d,r)>0};
    }
    const kopie=(s)=>({...s, a:id(s.a), b:id(s.b), schuetzt:s.schuetzt!=null?id(s.schuetzt):null, anfaenger:s.anfaenger!=null?id(s.anfaenger):null,
      schlaege:s.schlaege?s.schlaege.map(h=>({...h,von:id(h.von),an:id(h.an)})):undefined, kraft:s.kraft?[...s.kraft].map(([u,v])=>[id(u),v]):undefined});
    const n=d.nachbild;
    return {figuren, szenen:d.szenen.map(kopie),
      nachbild:n&&d.t<n.bis?{...n,a:id(n.a),b:id(n.b),sieger:id(n.sieger),schuetzt:n.schuetzt!=null?id(n.schuetzt):null,gelb:(n.gelb||[]).map(id),kraft:[...n.kraft].map(([u,v])=>[id(u),v]),bis:n.bis-d.t}:null,
      zeichen:d.zeichen.filter(z=>d.t<z.bis).map(z=>({u:id(z.u),text:z.text,farbe:z.farbe}))};
  }
  // DIE KLEINE UHR: `plaetze` = [[rec,[x,y]]], `anstoss(d)` setzt den Anlass. Rueckgabe: Szene oder null (keiner will, nichts passiert).
  function tkDsSpielen(S,plaetze,anstoss){
    const d=S.d, teil=plaetze.map(p=>p[0]);
    for(const r of teil)tkDsFigur(S,r);
    S.aktiv=new Set(teil); S.t=0; S.cap=Math.min(TK_DS.capS,S.budget);
    for(const [r,o] of plaetze)S.pos.set(r,{x:o[0],y:o[1]});
    const vorE=d.ereignisse.length, vorP=d.protokoll.length, vorV=d.verhindert.length;
    const frames=[tkDsBild(S,teil)], zeilen=[];
    let ruhig=0, gelesen=vorP;
    if(anstoss(d)!==false)while(S.t<S.cap-1e-6){
      for(const r of teil){
        if(dsBenommen(d,r)>0||dsErwartet(d,r))continue;
        const o=S.pos.get(r), sz=dsSzeneVon(d,r), w=sz?null:dsWunsch(d,r);
        const z=sz?S.pos.get(sz.a===r?sz.b:sz.a):w&&w.punkt; if(!z)continue;
        const halt=sz||w.art==="hin"?TK_DS.stehM:0, dx=z.x-o.x, dy=z.y-o.y, l=Math.hypot(dx,dy);
        if(l<=halt+0.01)continue;
        const k=Math.min(1,TK_DS.gehMs*TK_DS.dt/l,(l-halt)/l); o.x+=dx*k; o.y+=dy*k;
      }
      dsTakt(d,TK_DS.dt); S.t+=TK_DS.dt;
      frames.push(tkDsBild(S,teil));
      for(;gelesen<d.protokoll.length;gelesen++){
        const e=d.protokoll[gelesen];
        if(e.text&&!["sucht","ablassen","weicht","hinter"].includes(e.art))zeilen.push({t:+S.t.toFixed(2),art:e.art,text:e.text,seite:(e.ua||e.ub).l.team,a:e.ua&&e.ua.l.id,b:e.ub&&e.ub.l.id,sitzt:e.sitzt});   // a/b/sitzt nur fuers Bild (Abprall, Stolpern)
      }
      const offen=d.szenen.length||d.helfer.length||teil.some(r=>dsWunsch(d,r)||dsBenommen(d,r)>0)||(d.nachbild&&d.t<d.nachbild.bis-1.4)||d.gesten.some(g=>d.t<g.bis);
      ruhig=offen?0:ruhig+TK_DS.dt;
      if(ruhig>=0.7&&S.t>1.4)break;
    }
    // Aufraeumen: nichts traegt in die naechste Szene ausser Charakter, Karten und Spannung.
    d.szenen.length=0; d.helfer.length=0; d.wartend.length=0; d.wuensche.clear(); d.zeichen.length=0; d.gesten.length=0; d.nachbild=null;
    for(const f of d.figuren.values()){ f.benommenBis=d.t; f.liegt=false; }
    S.aktiv=new Set();
    const ereignisse=d.ereignisse.slice(vorE);
    const passiert=ereignisse.some(e=>["tackling","rangelei","duell","zoff","eigenrempler","ruhig","aufbau","abschirmen","rettung","hilfe"].includes(e.art))||zeilen.some(z=>z.art==="wut");
    if(!passiert)return null;
    return {D:+S.t.toFixed(2), frames, zeilen, ereignisse, verhindert:d.verhindert.slice(vorV)};
  }
  // Nach der Gabelung laufen nur die zusammen, die denselben Weg genommen haben.
  const tkDsWeg=(r)=>{ const x=r.stationen.find(q=>q.id==="O03"); return x&&x.info?x.info.weg:""; };
  // WEN KOENNTE ES TREFFEN? Zwischen Station s-1 und s: wer etwa gleichzeitig an der naechsten Station ankommt, laeuft nebeneinander.
  function tkDsKandidaten(S,welle,recs,s,sturz){
    const aus=[], da=(r,tS)=>{ const w=r.wege[s]; return !!w&&!w.szene&&tS>=w.von+0.4&&tS<=w.bis-0.4; };
    const nahe=(r,tS,x)=>x!==r&&da(x,tS)&&(s!==2||tkDsWeg(x)===tkDsWeg(r))&&Math.abs(x.wege[s].bis-r.wege[s].bis)<=TK_DS.nebenS;
    for(const a of recs){
      const w=a.wege[s]; if(!w)continue;
      const tS=w.bis-TK_DS.vorS; if(!da(a,tS))continue;
      const fall=sturz.get(a);
      if(fall&&S.d.frustAn&&!a.dsFall&&S.szenen.filter(z=>z.typ!=="stoss").length<TK_DS.maxWut){
        const taeter=fall.von&&nahe(a,tS,fall.von)?fall.von:null;
        const mit=recs.filter(x=>x.l.team===a.l.team&&nahe(a,tS,x))[0]||null;
        aus.push({key:welle+"|"+s+"|wut|"+a.l.id, typ:taeter?"rache":"wut", rang:taeter?4:3, tS, a, b:taeter||mit});
      }
      for(const b of recs){
        if(b.l.team===a.l.team||!nahe(a,tS,b)||b.wege[s].bis<a.wege[s].bis)continue;
        const h=recs.filter(x=>x.l.team===b.l.team&&x!==b&&nahe(a,tS,x))[0]||null;
        aus.push({key:welle+"|"+s+"|stoss|"+a.l.id+"|"+b.l.id, typ:"stoss", rang:1+(h?0.5:0)+Math.max(0,-sozWertVon(a.l.roh,b.l.name))/100, tS, a, b, h});
      }
    }
    return aus.sort((x,y)=>y.rang-x.rang||x.tS-y.tS||(x.key<y.key?-1:1));
  }
  // Der Haken in 63-11: nach jedem Wegstueck, vor der Station.
  function tkDsBegegnen(S,ctx,recs,s,ereignisse){
    if(s<1||S.welleVoll.has(ctx.welle)||S.szenen.length>=TK_DS.maxSzenen||S.budget<3)return;
    const sturz=new Map(), von=(id)=>recs.find(r=>r.l.id===id)||null;
    if(s>=2)for(const e of ereignisse){
      if(e.art!=="bruecke_sturz"&&e.art!=="seil_gekappt")continue;
      const r=von(e.ziel); if(r&&(!sturz.has(r)||e.art==="seil_gekappt"))sturz.set(r,{art:e.art,von:e.art==="seil_gekappt"?von(e.akteur):null});
    }
    for(const k of tkDsKandidaten(S,ctx.welle,recs,s,sturz)){
      if(S.bann.has(k.key)||(k.typ!=="stoss"&&S.szenen.filter(z=>z.typ!=="stoss").length>=TK_DS.maxWut))continue;
      const P=TK_DS.start; let plaetze, anstoss;
      if(k.typ==="stoss"){
        plaetze=[[k.a,P.a],[k.b,P.b]]; if(k.h)plaetze.push([k.h,P.h]);
        // Ob er ueberhaupt will, entscheidet sein Charakter (Streitlust, Beherrschung, Beziehung).
        anstoss=(d)=>{ if(d.rr()>=dsWille(d,k.a,k.b,"angriff"))return false; dsReiz(d,"spott",k.a,k.b); dsWunschSetzen(d,k.a,"hin",k.b); return true; };
      } else if(k.typ==="rache"){
        plaetze=[[k.a,P.a],[k.b,P.b]];
        anstoss=(d)=>{ dsReiz(d,"foul",k.a,k.b); dsReiz(d,"klau",k.a,k.b); dsWunschSetzen(d,k.a,"hin",k.b); return true; };
      } else {
        plaetze=[[k.a,P.a]]; if(k.b)plaetze.push([k.b,P.b]);
        anstoss=(d)=>{ dsFrustMelde(d,k.a,TK_DS.sturzFrust,"selbst",k.b); return true; };
      }
      for(const [r] of plaetze)tkDsFigur(S,r);
      // Je Frust-Szene gibt es nur einen Ausbruch je Team (Kern); ein neuer Sturz darf wieder einen ausloesen.
      S.d.ausbruchSeiten.clear(); if(k.typ!=="stoss"){ const f=dsVon(S.d,k.a); f.frust=0; f.stufe=0; }
      const sz=tkDsSpielen(S,plaetze,anstoss);
      if(k.typ!=="stoss")k.a.dsFall=true;
      if(!sz)continue;
      const nr=S.szenen.length, teil=plaetze.map(p=>p[0]);
      S.szenen.push({nr, key:k.key, welle:ctx.welle, seg:s, typ:k.typ, tS:+k.tS.toFixed(3), D:sz.D, teil:teil.map(r=>r.l.id), helfer:k.typ==="stoss"&&k.h?k.h.l.id:null, frames:sz.frames, zeilen:sz.zeilen, ereignisse:sz.ereignisse});
      S.budget-=sz.D; S.welleVoll.add(ctx.welle);
      for(const r of teil){
        const w=r.wege[s]; w.szene={nr,tS:+k.tS.toFixed(3),D:sz.D}; w.bis+=sz.D; r.t+=sz.D;
        // Gutschrift: der Dazwischengehende ganz, der Stoerer die Zeit, die sein Opfer durch ihn stand.
        if(k.typ==="stoss"&&r===k.h)r.dsGut=(r.dsGut||0)+sz.D;
        else { const g=sz.verhindert.filter(v=>v.art==="stoerung"&&v.taeter===r.l.name).reduce((m,v)=>m+(v.sek||0),0); if(g>0)r.dsGut=(r.dsGut||0)+Math.min(sz.D,g); }
        // Zeitstrafe: er bleibt danach noch stehen.
        if(r.dsStrafe){ S.budget-=r.dsStrafe; w.szene.D+=r.dsStrafe; w.bis+=r.dsStrafe; r.t+=r.dsStrafe; r.dsStrafe=0; }
      }
      return;
    }
  }
  // Faellt in eine Szene ein gerechnetes Ereignis, an dem keiner der Beteiligten haengt? Dann saehe man es nicht: diese Szene wird verworfen.
  function tkDsStoert(S,erg){
    for(const sz of S.szenen){
      const w=erg.wellen.find(x=>x.id===sz.welle); if(!w)continue;
      if(w.ereignisse.some(e=>e.t>sz.tS-0.6&&e.t<sz.tS+sz.D+0.6&&!sz.teil.includes(e.akteur)&&!sz.teil.includes(e.ziel)))return sz.key;
    }
    return null;
  }
  // Das Rennen mit Szenen rechnen. `rechnen(haken)` = tkPoolRennen mit diesem Haken. Der letzte Lauf ist der gueltige (auch fuer die Nachlese).
  function tkDsRennen(saat,rechnen){
    const bann=new Set();
    let S, erg;
    for(let versuch=0;;versuch++){
      S=tkDsNeu(saat,bann);
      erg=rechnen((ctx,recs,s,ereignisse)=>tkDsBegegnen(S,ctx,recs,s,ereignisse));
      const k=erg.ok&&versuch<14?tkDsStoert(S,erg):null;
      if(!k)break;
      bann.add(k);
    }
    for(const w of erg.wellen)w.szenen=S.szenen.filter(z=>z.welle===w.id);
    erg.dirty={szenen:S.szenen.length, sekunden:+S.szenen.reduce((s,z)=>s+z.D,0).toFixed(2), karten:S.d.karten.map(k=>({...k}))};
    return erg;
  }
