  // ================== FOOTBALL: NACH DEM PFIFF, QUARTERBACK-SCHUTZ, FRUST (28.12.) ==================
  // Anschluss des Dirty-Sport-Bausteins (20-07/20-09) an Football. Doku: docs/regeln/dirty-sport.md, Abschnitt "Football".
  // Laeuft NUR mit Umschlag `formatByDisciplineId.dirtySport="neu"` (nie im Goal-Line-Stand); ohne ihn ist `fbDs` null und die
  // Rechnung bitgleich. Zufall nur aus der Kette des Kerns, nie aus rr().
  //  - Harte Tackles sind der Sport. Streit beginnt erst NACH dem Spielzug: die Uhr steht (wie beim Freiwurf), bis die Szene vorbei
  //    ist. Die Zahl der Spielzuege bleibt dieselbe.
  //  - Drei Anlaesse: nach einem Tackle geht einer aus der Mannschaft des Getackelten auf den Tackler los; nach einem Sack stellt sich
  //    ein Blocker fuer seinen Quarterback an den Sacker; nach Fehlpass oder Fumble platzt einem Mitspieler der Kragen (20-09).
  //  - Folgen: eine Flagge kostet 15 Yards beim naechsten Snap, wer benommen ist, blockt und tackelt den naechsten Zug schwaecher.
  //  - IMPACT: wer stoert oder einen Stoss abwehrt, bekommt das erwartbar Verhinderte (nach der Eignung des Gegners) in seinen Wert.
  const FB_DS=Object.freeze({
    haeufigkeit:0.05, rangeleiAb:35, duellAb:45, duellLust:5, schutzFrueh:0.8,
    dauer:Object.freeze({rangelei:Object.freeze([2.0,2.6]), abschirmen:2.0, duell:Object.freeze([4.6,5.4])}),
    nachTackle:0.07, fuerQb:0.5,   // wie oft einer losgeht
    ruheZuege:12,                  // so viele Spielzuege Ruhe nach einer Szene
    duelleJeSpiel:1, duellSpiele:0.8,
    vorlaufS:0.7,                 // erst faellt der Getackelte sichtbar, dann beginnt der Streit
    maxHaltS:10, budgetS:9, duellBisS:5, zugS:3,          // Obergrenze einer Szene; so viel Uhr des Kerns je Spielzug
    strafeYards:15, abzug:8,      // Flagge; Malus im naechsten Zug fuer Benommene
    tempoMs:4.2, abstandM:1.4, duellAbstandM:2.0, schutzM:1.1,
    impJeSek:0.03,                // Impact je verhinderter Sekunde bei durchschnittlicher Eignung
    wiederholung:Object.freeze([1,0.7,0.5]),
    frustFaktor:1.45, ausbruchChance:0.9,
    fehlFrust:30                  // der Passgeber aergert sich ueber den Fehlpass auf 3./4. Versuch oder den verlorenen Ball
  });
  let fbDs=null, FB_DS_EXPLIZIT=null, FB_DS_PROBE=null;
  const FB_DS_BONUS=new WeakMap();   // Figur -> Impact aus Verhindertem (nichts an den Spielerobjekten)
  const fbDsAn=()=>FB_DS_EXPLIZIT!=null?FB_DS_EXPLIZIT:dsAn();
  const fbDsWerte=()=>FB_DS_PROBE?{...FB_DS,...FB_DS_PROBE}:FB_DS;
  const fbDsBonus=(u)=>FB_DS_BONUS.get(u)||0;
  const fbDsLaeuft=()=>!!(fbDs&&fbDs.live===fsLive);
  const fbDsHaelt=()=>fbDsLaeuft()&&!!fbDs.halt;
  const fbDsHaltSekunden=()=>fbDsLaeuft()?fbDs.haltSumme:0;   // Uhr-Stillstand insgesamt (Laufbudget, Anzeige-Uhr)
  const fbDsAbzug=(u)=>fbDsLaeuft()&&fbDs.muede.has(u)?fbDs.W.abzug:0;
  // Meter auf dem Feld (100 x 53,3 Yards zwischen den Torlinien bzw. Seitenlinien)
  const fbDsMass=()=>{ const F=FIELD(); return {mx:0.9144*100/(F.spielfeldR-F.spielfeldL), my:0.9144*53.3/(H-100)}; };

  function fbDsStart(){
    const W=fbDsWerte(), M=fbDsMass(), liste=FSTEAM[0].concat(FSTEAM[1]);
    const S={live:fsLive, W, liste, name:new Map(), verbucht:0, paar:new Map(), strafen:[], rot:new Set(), muede:new Set(), halt:null, haltSumme:0, zug:0, letzteSzene:-1e9, log:[], anlaesse:{tackle:0,qb:0,patzer:0}, eigMittel:liste.reduce((a,u)=>a+(u.eig||0),0)/Math.max(1,liste.length)};
    const c={
      saat:"football-ds|"+liste.map(u=>u.n).join(",")+"|"+seed,
      ort:(u)=>({x:u.x*M.mx, y:u.y*M.my}), frei:(u)=>!S.rot.has(u),
      nutzen:(a,b)=>Math.max(-1,Math.min(1,0.15+((b.eig||0)-(a.eig||0))/60)),
      erlaubt:(art,a,b)=>{
        if(art==="trick"||art==="eigener")return false;
        if(S.rot.has(a))return false;
        if(art==="duell")return S.duellTag&&S.haltSumme<=S.W.duellBisS&&S.d.duelle<S.W.duelleJeSpiel;
        return true;
      },
      // Der Tackle ist der Sport und wird nie gepfiffen; wer nach dem Pfiff noch stoesst, sieht die Flagge.
      foul:(art)=>art==="nachtreten"?"krass":art==="tackling"?"dreckig":null,
      duellKarten:"beide", frustFaktor:W.frustFaktor, ausbruchChance:W.ausbruchChance, alleingang:false,
      haeufigkeit:W.haeufigkeit, rangeleiAb:W.rangeleiAb, duellAb:W.duellAb, duellLust:W.duellLust, schutzFrueh:W.schutzFrueh, dauer:W.dauer, buehneM:3,
      spielAnteil:()=>fsT/(spieldauerVon("football")||280),
      strafeS:()=>S.W.zugS*2,
      schiri:(v)=>{
        // Football kennt keine Ermahnung fuer den Stoss nach dem Pfiff: Flagge. Fuer alles andere bleibt es dabei.
        if(v.karte==="ermahnung"&&!/^stoss/.test(v.art||""))return true;
        const u=v.wer;
        if(v.karte==="platzverweis")S.rot.add(u);
        S.strafen.push({seite:u.side, wer:u});
        feed(u.side,"Flagge gegen "+u.n+" — "+S.W.strafeYards+" Yards Strafe.",false,undefined,"zweikampf");
        return true;
      },
      melde:(e)=>{
        const u=e.ua||e.ub;
        if(!u||!e.text||e.art==="sucht"||e.art==="ablassen"||e.art==="weicht"||e.art==="hinter"||e.art==="tackling"||e.art==="karte")return;
        feed(u.side,e.text,false,undefined,"zweikampf");
      },
      ereignis:(e)=>S.log.push({...e, zeit:fsT})
    };
    S.d=dsNeu(c);
    S.duellTag=S.d.rr()<W.duellSpiele;   // ein Duell ist das Besondere, nicht in jedem Spiel
    for(const u of liste){ dsFigur(S.d,u,{name:u.n, seite:u.side, p:kontaktSpielerMap.get(u)}); S.name.set(u.n,u); }
    return S;
  }

  // ERWARTBAR, nicht gewuerfelt: was der Gestoerte nach seiner Eignung in dieser Zeit beigetragen haette.
  function fbDsGutschrift(u,opfer,sek){
    if(!u||!opfer||!sek)return;
    const S=fbDs, key=u.n+">"+opfer.n, n=S.paar.get(key)||0;
    S.paar.set(key,n+1);
    const F=S.W.wiederholung;
    FB_DS_BONUS.set(u,fbDsBonus(u)+sek*S.W.impJeSek*((opfer.eig||S.eigMittel)/(S.eigMittel||1))*F[Math.min(F.length-1,n)]);
  }
  function fbDsBuche(){
    const S=fbDs, d=S.d;
    for(;S.verbucht<d.verhindert.length;S.verbucht++){
      const v=d.verhindert[S.verbucht];
      if(v.art==="stoerung")fbDsGutschrift(S.name.get(v.taeter),S.name.get(v.opfer),v.sek);
      else if(v.art==="schutz")fbDsGutschrift(S.name.get(v.abgewehrtVon),S.name.get(v.opfer),v.sek);
    }
  }
  const fbDsOffen=()=>{ const d=fbDs.d; return !!(d.szenen.length||d.helfer.length||d.wuensche.size||d.wartend.length||dsGesteJetzt(d)||(d.nachbild&&d.t<d.nachbild.bis)); };
  // Wer geht? Die Mitspieler in Rufweite (Loyalitaet, Beschuetzen) zuerst, `selbst` (der Gecheckte) zuletzt.
  function fbDsLosgehen(opfer,gegen,selbst){
    const d=fbDs.d, reihe=dsKandidaten(d,opfer,gegen).map(k=>k.f.u);
    if(selbst)reihe.push(opfer);
    for(const v of reihe){
      if(!dsBereit(d,v)||!dsErlaubt(d,"tackling",v,gegen))continue;
      if(d.rr()>=dsWille(d,v,gegen,"schutz"))continue;
      dsReiz(d,"freund",v,gegen);
      dsWunschSetzen(d,v,"hin",gegen);
      return v;
    }
    return null;
  }
  // NACH DEM PFIFF (aus stepSnapPhase, Ende des Zugs, VOR der Buchung): true = die Uhr steht fuer eine Szene.
  function fbDsNachPfiff(s){
    const erg=s.ergebnis;
    if(!erg||s.spielTyp==="fg"||s.spielTyp==="punt")return false;
    if(!fbDsLaeuft())fbDs=fbDsStart();
    const S=fbDs, d=S.d, W=S.W, fb=fsLive.football, dauer=spieldauerVon("football")||280;
    S.zug++; S.muede.clear();
    d.t+=W.zugS;
    const kuehl=Math.pow(0.5,W.zugS/DS.frust.halbwertS);
    for(const f of d.figuren.values())f.frust*=kuehl;
    d.szenen.length=0; d.helfer.length=0; d.wartend.length=0; d.wuensche.clear(); d.nachbild=null;
    // Zeitbudget: je Spiel hoechstens rund 15 Sekunden stehende Uhr (Koordinator-Sichtung 28.12.).
    if(S.haltSumme>=W.budgetS)return false;
    const eng=Math.abs(fsPunkte[0]-fsPunkte[1])<=8, spaet=fsT/dauer>=DSF.patzer.ab;
    if(erg.typ==="fumble"||erg.typ==="interception"){ dsPatzer(d,erg.spieler,{eng,spaet}); S.anlaesse.patzer++; }
    else if(erg.typ==="incomplete"&&erg.receiver){
      dsPatzer(d,erg.receiver,{eng,spaet}); S.anlaesse.patzer++;
      // Geld-Versuch verschenkt: der Passgeber nimmt es seinem Faenger krumm.
      if(fb.down>=3&&erg.receiver!==erg.spieler)dsFrustMelde(d,erg.spieler,W.fehlFrust,"patzer",erg.receiver);
    }
    dsLage(d,W.zugS,{anteil:fsT/dauer, stand:[fsPunkte[0],fsPunkte[1]], leistung:(u)=>feldspielWertFootballOhneStreit(u)});
    dsFrustTakt(d,0.001);   // Stufe erreicht? (sonst liefe er erst, wenn schon eine Szene die Uhr anhaelt)
    // IMMER NUR EINE SZENE: braut sich schon ein Streit im eigenen Team zusammen, kommt kein Gerangel obendrauf.
    if(S.zug-S.letzteSzene>W.ruheZuege&&!d.wuensche.size&&!d.szenen.length){
      const opfer=erg.typ==="komplett"?erg.receiver:erg.spieler, gegen=erg.verteidiger;
      if(erg.typ==="sack"&&opfer&&gegen){
        dsReiz(d,"stoss",opfer,gegen); dsFrustMelde(d,opfer,16,"check",gegen);
        if(d.rr()<W.fuerQb){
          const v=fbDsLosgehen(opfer,gegen,false);
          if(v){ S.anlaesse.qb++; feed(v.side,v.n+" geht für seinen Quarterback "+opfer.n+" auf "+gegen.n+" los!",false,undefined,"zweikampf"); }
        }
      } else if((erg.typ==="lauf"||erg.typ==="komplett")&&opfer&&gegen){
        dsReiz(d,"stoss",opfer,gegen); dsFrustMelde(d,opfer,12,"check",gegen);
        if(d.rr()<W.nachTackle){
          const v=fbDsLosgehen(opfer,gegen,true);
          if(v){ S.anlaesse.tackle++; feed(v.side,"Nach dem Pfiff: "+v.n+" geht auf "+gegen.n+" los!",false,undefined,"zweikampf"); }
        }
      }
    }
    // Ein blosses Abwinken haelt die Uhr nicht an.
    if(!(d.szenen.length||d.helfer.length||d.wuensche.size||d.wartend.length))return false;
    S.letzteSzene=S.zug;
    S.halt={t:0, stufe:s.stufe};
    return true;
  }
  // WOHIN ER LAEUFT, wenn er im Streit steckt (Meter) - null: er bleibt, wo er ist.
  // Wer streitet, steht dicht voreinander, quer zum Bild (Richtung (1,-1) am Boden liegt in der Raute waagerecht), damit beide frei stehen.
  const FB_DS_QUER=Object.freeze({x:0.707, y:-0.707});
  function fbDsZiel(u){
    const S=fbDs, d=S.d, W=S.W, ort=d.c.ort;
    const n=d.nachbild; if(n&&d.t<n.bis&&(u===n.a||u===n.b))return null;
    const s=dsSzeneVon(d,u);
    if(s){
      if(s.art==="hilfe")return null;
      if(s.art==="abschirmen"&&s.schuetzt){
        // Alle drei nebeneinander im Bild: der Beschuetzte, davor sein Mann, gegenueber der Angreifer.
        const h=ort(s.schuetzt), an=ort(s.b);
        if(!s.vz)s.vz=Math.sign((an.x-h.x)*FB_DS_QUER.x+(an.y-h.y)*FB_DS_QUER.y)||1;
        const k=(u===s.a?W.schutzM+0.4:W.schutzM+0.4+W.abstandM)*s.vz;
        return {x:h.x+FB_DS_QUER.x*k, y:h.y+FB_DS_QUER.y*k};
      }
      if(!s.mitte){ const a=ort(s.a), b=ort(s.b); s.mitte={x:(a.x+b.x)/2, y:(a.y+b.y)/2}; s.vz=Math.sign((a.x-b.x)*FB_DS_QUER.x+(a.y-b.y)*FB_DS_QUER.y)||-1; }
      const vz=(u===s.a?s.vz:-s.vz)*(s.art==="duell"?W.duellAbstandM:W.abstandM)/2;
      return {x:s.mitte.x+FB_DS_QUER.x*vz, y:s.mitte.y+FB_DS_QUER.y*vz};
    }
    if(dsBenommen(d,u)>0||dsErwartet(d,u))return null;
    const w=dsWunsch(d,u);
    if(!w)return null;
    if(w.art==="schutz"){
      const g=ort(w.gegner), h=ort(w.hinter), dx=h.x-g.x, dy=h.y-g.y, l=Math.hypot(dx,dy)||1, m=Math.min(W.schutzM,l);
      return {x:g.x+dx/l*m, y:g.y+dy/l*m};
    }
    return w.punkt;
  }
  function fbDsBewege(dt){
    const S=fbDs, M=fbDsMass(), weit=S.W.tempoMs*dt, F=FIELD();
    for(const u of S.liste){
      u.vx=0; u.vy=0;
      const z=fbDsZiel(u); if(!z)continue;
      const dx=z.x-u.x*M.mx, dy=z.y-u.y*M.my, l=Math.hypot(dx,dy); if(l<0.05)continue;
      const k=Math.min(1,weit/l);
      u.x=Math.max(F.l,Math.min(F.r,u.x+dx*k/M.mx)); u.y=Math.max(F.o+6,Math.min(F.u-6,u.y+dy*k/M.my));
    }
  }
  // EIN TAKT bei stehender Uhr (aus stepFeldspielLive).
  function fbDsHaltSchritt(dt){
    const S=fbDs, d=S.d, h=S.halt;
    h.t+=dt; S.haltSumme+=dt;
    bewegeSchiri(dt);
    if(h.t<S.W.vorlaufS)return;
    dsTakt(d,dt);
    fbDsBuche();
    fbDsBewege(dt);
    if(fbDsOffen()&&h.t<S.W.vorlaufS+S.W.maxHaltS)return;
    // Schluss: wer noch benommen ist oder aufgegeben hat, spielt den naechsten Zug schwaecher.
    for(const f of d.figuren.values()){
      if(dsBenommen(d,f.u)>0)S.muede.add(f.u);
      f.benommenBis=d.t; f.liegt=false;
    }
    d.szenen.length=0; d.helfer.length=0; d.wartend.length=0; d.wuensche.clear(); d.nachbild=null;
    S.halt=null;
  }
  // Die Flagge wird vor dem naechsten Snap gesetzt (aus starteSnap). Gleich viele auf beiden Seiten heben sich auf.
  function fbDsStrafe(fb){
    if(!fbDsLaeuft()||!fbDs.strafen.length)return;
    const S=fbDs, netto=S.strafen.reduce((n,x)=>n+(x.seite===fb.side?1:-1),0), y=S.W.strafeYards;
    S.strafen.length=0;
    if(netto>0){ const vorher=fb.spot; fb.spot=Math.min(99,fb.spot+y); fb.toGo+=fb.spot-vorher; }
    else if(netto<0){ fb.spot=Math.max(1,fb.spot-y); fb.down=1; fb.toGo=Math.min(10,fb.spot); }
    else return;
    S.log.push({art:"strafe", zeit:fsT, seite:netto>0?fb.side:1-fb.side});
  }
  // Lesesonden und Messhebel.
  function sondenFootballDs(){ return {
    footballDirtySport:(an,werte)=>{ FB_DS_EXPLIZIT=an==null?null:!!an; FB_DS_PROBE=werte||null; fbDs=null; },
    footballDirtySportStand:()=>{
      if(!fbDs)return null;
      const d=fbDs.d, n=(art)=>fbDs.log.filter(e=>e.art===art).length;
      return {t:d.t, haltSumme:fbDs.haltSumme, haelt:!!fbDs.halt, zuege:fbDs.zug, anlaesse:{...fbDs.anlaesse}, stoesse:n("tackling"), rangeleien:n("rangelei"), duelle:d.duelle, rettungen:n("rettung"), flaggen:n("strafe"),
        karten:d.karten.map(k=>({...k})), ausraster:d.ereignisse.filter(e=>e.art==="ausbruch"&&e.stufe>=2).length, zoff:n("zoff"), remplerEigen:n("eigenrempler"), aufbau:n("aufbau")+n("ruhig"),
        szenen:d.szenen.map(s=>({art:s.art, a:s.a.n, b:s.b.n, t:s.t})), verhindert:Object.fromEntries(fbDs.liste.filter(u=>fbDsBonus(u)>0).map(u=>[u.n,Math.round(fbDsBonus(u)*100)/100]))};
    }
  }; }
