  // ==================== ZURUFE IM ZEITFAHREN: ANSCHLUSS AN DEN GEMEINSAMEN KERN (30.12., 20-10, docs/regeln/eingriffe-zurufe.md) ====================
  // NUR in der Rundfahrt. Feld-Etappen: Angriff!, Bleib im Feld!, Opfere dich! und drei Haltungen. Zeitfahr-Etappe: Volles Risiko!. Die Rufe greifen in Entscheidungen ein, die die Fahrer ohnehin
  // treffen (R6 Angriff/Mitgehen/Jagd, R7 Fuehrungsarbeit); der Preis kommt aus dem Rennen selbst (Kraft in dritter Potenz, Luecke, Rutscher). Ohne Regel ist jeder Faktor exakt 1.
  const ZF_ZR=Object.freeze({
    tempoHaltung:1.03, tempoKraftMin:0.35, freiAngriff:1.5,
    opferAus:0.15, opferNah:1.2, opferWeit:4, opferZieh:1.08, opferWarte:0.96, opferJagd:1.07, jagdAbM:6,
    feldBis:0.88, zuSpaetAb:0.93,
    risikoTempo:1.05, rutschP:0.34, rutschTempo:0.45, rutschS:1.6,
    kiKraft:0.6
  });
  const ZF_ZR_FELD=Object.freeze({angriff:"Angriff!", feld:"Bleib im Feld!", opfern:"Opfere dich!"});
  const ZF_ZR_ZEIT=Object.freeze({risiko:"Volles Risiko!"});
  const ZF_ZR_HALTUNG=Object.freeze({kapitaen:"Für den Kapitän", tempo:"Tempo machen", frei:"Freie Fahrt"});
  const ZF_ZR_MARKE=Object.freeze({angriff:["ANGRIFF","#ff8c1e"], feld:["IM FELD","#8cc8ff"], opfern:["OPFERT SICH","#d9a8ff"], risiko:["RISIKO","#ff5a4d"], schutz:["SCHÜTZT","#6ee1b4"]});
  // ==================== ECHTER SCHUTZ FUER DEN KAPITAEN (02.01., Stempel zurufSchutz; Chris: "dass der Kapitaen dann auch wirklich Puste einspart") ====================
  // "Schützt den Kapitän!" (Team) und "Opfere dich!" (ein Helfer): die Helfer fahren wirklich vor den Kapitaen (Tempo und Querlage), der spart NUR, wenn zfRfVordermann sie dort in Windschatten-Lage findet.
  // Kein geschenktes Tempo, keine Zeitgutschrift: die Zeit kommt allein daraus, dass die Puste laenger reicht. Helfer zahlen ihr Mehrtempo in der dritten Potenz und die Fuehrung im Wind.
  const ZF_ZR_FELD_S=Object.freeze({...ZF_ZR_FELD, schutz:"Schützt den Kapitän!"});
  const ZF_ZR_HALTUNG_S=Object.freeze({...ZF_ZR_HALTUNG, kapitaen:"Normal fahren"});
  const ZF_ZS=Object.freeze({rufM:18, kraftMin:0.1, fuehrKraft:0.25, zielM:1.0, abloesM:2.5, reiheM:1.15, spar1:0.40, spar2:0.50, nutzF:1.12, nutzAb:0.65, zugS:1.2, unten:0.8, oben:1.14, ran:1.22, hintenM:8, wartM:7,
    seitM:0.8, vorbeiM:3, suchS:25, suchM:2.5, wegM:25, kiNahM:10, kiAb:0.15});
  let ZF_ZS_QA=null;   // Messhebel/Test: false = aus, true = an, null = Umschlag
  const zfZsRufAn=()=>zfZwAn()&&(ZF_ZS_QA!=null?!!ZF_ZS_QA:!!(typeof echterKader!=="undefined"&&echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.zurufSchutz==="neu"));
  const zfZsAn=()=>zfZsRufAn()||zfRoAn();   // Mechanik: Team-Ruf "schutz" oder Helfer-Rolle (61-12c)
  // Stand je Spiel (Namen, nicht Figuren: jede Etappe baut neue): Helfer-Reihe je Seite (nur laufende Etappe) und gesparte Puste je Kapitaen (ganzes Spiel)
  let zfZsZ={e:-1, g:[[],[]], gespart:new Map(), konto:new Map()};   // konto: in dieser Etappe gesparte, noch nicht ausgegebene Puste (Tanks)
  const zfZsW=new WeakMap();    // je Laeufer: {an, f Tempofaktor, q Querlage in m}
  let zfZsRoh=false;            // true, solange das Rohtempo eines Helfers gerechnet wird
  let zfZrMess=null;            // nur Bilanz-Lauf: Schluessel -> {puste (Tanks verbraucht), spar (Tanks im Windschatten gespart), schatten (Sim-s)}
  function zfZsNeu(){ zfZsZ={e:-1, g:[[],[]], gespart:new Map(), konto:new Map()}; }
  function zfZsSichern(){ return {e:zfZsZ.e, g:zfZsZ.g.map(a=>a.map(x=>({...x}))), gespart:new Map(zfZsZ.gespart), konto:new Map(zfZsZ.konto)}; }
  function zfZsZurueck(a){ if(a)zfZsZ={e:a.e, g:a.g.map(l=>l.map(x=>({...x}))), gespart:new Map(a.gespart), konto:new Map(a.konto)}; else zfZsNeu(); }
  const zfZsStand=()=>{ if(zfZsZ.e!==zfRfIdx){ zfZsZ.e=zfRfIdx; zfZsZ.g=[[],[]]; zfZsZ.konto.clear(); } return zfZsZ; };
  const zfZsReihe=(seite)=>zfZsStand().g[seite];
  const zfZsHelfer=(u)=>disc==="time-trial"&&zfZsAn()?zfZsReihe(u.seite).find(x=>x.n===u.n)||null:null;
  // SCHUETZLING je Helfer (02.01.): Eintrag {n, ziel}; zfZsKap = "jemand faehrt fuer mich" (Vorgabe Kapitaen)
  const zfZsKap=(u)=>disc==="time-trial"&&zfZsAn()&&zfZsReihe(u.seite).some(x=>x.ziel===u.n);
  // der Kapitaen ist "dabei" (kein eigener Angriff, keine Abloesung), solange ein Helfer wirklich vor ihm faehrt
  const zfZsDabei=(u)=>!!zfZsHelfer(u)||(zfZsKap(u)&&zfZsReihe(u.seite).some(x=>x.ziel===u.n&&x.jetzt));
  // wer in keine Tempo-Angleichung passt: "Freie Fahrt" (unter dem Stempel echt)
  const zfZsFrei=(seite)=>zfZsRufAn()&&zfZrHaltung(seite)==="frei";
  const zfZrBleibt=(u)=>zfZrHaelt(u)||zfZrOpfert(u)||zfZsDabei(u);   // R6: kein eigener Angriff
  // DIE GESPARTE PUSTE WIRD GEFAHREN: sind die Helfer weg (oder im letzten Drittel), faehrt der Kapitaen mit ihr schneller (dritte Potenz) - nur so viel, wie er wirklich gespart hat. Keine Zeitgutschrift.
  const zfZsNutzt=(u)=>{
    if(disc!=="time-trial"||!zfZsAn()||!zfRfGridAn()||u.leer||!((zfZsStand().konto.get(zfRfSchluessel(u))||0)>0))return false;
    return !zfZsKap(u)||u.pos>=ZF_ZS.nutzAb;
  };
  // Querlage wie in 61-09 zfIsoFuss (ohne Ausscheren), in Metern
  function zfZsBasisQuer(u){
    const q=(u.bahnZ+0.5)/BAHNEN_N()-0.5;
    if(!(zfAbAn()&&zfRfGridAn()))return q*1.9;
    try{ const w=zfRfEcht()?zfSimWelt():zfIsoWelt(); return w.gemalt?q*1.8*Math.max(0.3,zfHHalbBreite(w.EXT+u.pos*w.L)-0.7):q*1.9; }catch(err){ return q*1.9; }
  }
  const zfZsQuer=(u)=>{ if(disc!=="time-trial"||!zfZsAn())return null; const w=zfZsW.get(u); return w&&w.an?w.q:null; };
  function zfZsWort(u,txt){ if(!stumm)schwebe({...laeuferSchwebeXY(u,-34),txt,life:1.8,_laeufer:u.id}); }
  // Ein Rechenschritt: wer faellt heraus, wer fuehrt, welches Tempo und welche Querlage braucht jeder Helfer
  function zfZsSchritt(dt){
    if(!zfZsAn())return;
    const Z=zfZsStand(), K=ZF_ZS, L=zfRfGridAn()?zfRfL():0;
    const dtF=Math.min(1,dt/zfSimVon(0.3)), dtQ=Math.min(1,dt/zfSimVon(0.4));
    const strecke=zfStreckeF()!==1?(W-170)*zfStreckeF():W-170;
    for(const u of LAEUFER){ const w=zfZsW.get(u); if(w&&w.an&&!Z.g[u.seite].some(x=>x.n===u.n)){ w.f=1; w.q*=1-dtQ; if(Math.abs(w.q)<0.02||u.fertig!=null)w.an=false; } }
    for(const seite of [0,1]){
      const alle=Z.g[seite]; if(!alle.length)continue;
      if(!zfRfGridAn()){ Z.g[seite]=[]; continue; }
      const rest=[];
      for(const ziel of [...new Set(alle.map(x=>x.ziel))]){
      let g=alle.filter(x=>x.ziel===ziel);
      const kap=LAEUFER.find(o=>o.seite===seite&&o.n===ziel); if(!kap||kap.fertig!=null||kap.raus)continue;
      const figur=(x)=>LAEUFER.find(o=>o.seite===seite&&o.n===x.n);
      g=g.filter(x=>{
        const u=figur(x); if(!u||u.fertig!=null||u.raus)return false;
        if(u.leer){ zfZsWort(u,"ZU LEER"); return false; }
        if(u.v>1&&zfRoMussRaus(u,(1-u.pos)*strecke/u.v)){ zfZsWort(u,"REISST AB"); return false; }
        const d=(u.pos-kap.pos)*L;
        if((x.da&&d<-K.vorbeiM)||d<-K.wegM||(x.da&&d>K.wartM)||(!x.da&&rennT-x.t0>zfSimVon(K.suchS)&&Math.abs(K.zielM-d)>K.suchM)){ zfZsWort(u,"KANN NICHT MITHALTEN"); return false; }
        return true;
      });
      // Wer am naechsten an der Schutzstelle ist, fuehrt die Reihe an (Wechsel erst bei mehr als 1 m Vorsprung, sonst flattert es)
      const weg=(x)=>Math.abs((figur(x).pos-kap.pos)*L-K.zielM);
      if(g.length>1){ let b=g[0]; for(const x of g)if(weg(x)<weg(b))b=x; if(b!==g[0]&&weg(b)+1<weg(g[0]))g=[b,...g.filter(x=>x!==b)]; }
      // Abloesen: ist der Vorderste muede und ein frischerer schon in seiner Naehe, geht er heraus
      if(g.length>1){ const v=figur(g[0]); if(zfRfR6Rf(v)<K.fuehrKraft&&g.slice(1).some(x=>zfRfR6Rf(figur(x))>=K.fuehrKraft&&weg(x)<=K.abloesM)){ zfZsWort(v,"LÖST AB"); g=g.slice(1); } }
      rest.push(...g);
      const kq=zfZsBasisQuer(kap)+zfRfR7Quer(kap);
      g.forEach((x,i)=>{
        const u=figur(x); let w=zfZsW.get(u); if(!w){ w={an:false,f:1,q:0}; zfZsW.set(u,w); }
        if(!w.an){ w.q=zfRfR7Quer(u); w.f=1; w.an=true; }
        const d=(u.pos-kap.pos)*L, ziel=K.zielM+K.reiheM*i;
        zfZsRoh=true; let roh, vk; try{ roh=tempoVon(u); vk=kap.v>1?kap.v:tempoVon(kap); } finally { zfZsRoh=false; }
        const will=vk+(ziel-d)*(strecke/L)/zfSimVon(K.zugS);
        const f=Math.max(K.unten,Math.min(d<0.5?K.ran:K.oben,will/Math.max(1,roh)));   // ist er weit vorn, wartet er
        w.f+=(f-w.f)*dtF;
        const ub=zfZsBasisQuer(u);
        // von hinten nicht durch den Kapitaen hindurch: erst seitlich vorbei, dann auf seine Linie
        const soll=kq-ub+(d<0.5?(ub>=kq?1:-1)*K.seitM:0);
        w.q+=(soll-w.q)*dtQ;
        const vor=d>=0.5&&d<=1.6+K.reiheM*i&&Math.abs(w.q-(kq-ub))<=0.4;
        x.jetzt=vor; if(vor)x.da=true;
      });
      }
      Z.g[seite]=rest;
    }
  }
  function zfZsDazu(u,zielName){
    const g=zfZsReihe(u.seite), kap=(zielName&&LAEUFER.find(o=>o.seite===u.seite&&o.n===zielName))||zfZrKapitaen(u.seite); if(!kap||kap===u||g.some(x=>x.n===u.n))return;
    g.push({n:u.n,ziel:kap.n,t0:rennT,da:false,jetzt:false});
    // Reihenfolge: wer noch Kraft zum Fuehren hat, zuerst, dann der Naechste am Kapitaen
    const fig=(x)=>LAEUFER.find(o=>o.seite===u.seite&&o.n===x.n);
    const rang=(x)=>{ const o=fig(x); return (zfRfR6Rf(o)<ZF_ZS.fuehrKraft?1000:0)+Math.abs(o.pos-kap.pos)*zfRfL(); };
    g.sort((a,b)=>rang(a)-rang(b)||(a.n<b.n?-1:1));
    const s=zfZrVon(u); s.halt=false; s.opfer=false; zfRfR6Von(u).atk=null; zfRfR6Von(kap).atk=null;
  }
  // Wieviel Helfer stehen wirklich in der Linie vor dem Kapitaen (fuer zfRfVordermann: 40 % mit einem, 50 % mit zweien)
  function zfZsVordermann(u){
    if(!zfZsKap(u))return null;
    const S=ZF_RF_SCHATTEN, L=zfRfL(), fu=zfRfFuss(u); let best=null, bestD=99, bestL=0, n=0;
    for(const o of LAEUFER){
      if(o===u||o.seite!==u.seite||o.fertig!=null||!(zfZsHelfer(o)&&zfZsHelfer(o).ziel===u.n))continue;
      const dl=(o.pos-u.pos)*L; if(dl<=0||dl>S.reiheM)continue;
      const fo=zfRfFuss(o), dist=Math.hypot(fo[0]-fu[0],fo[1]-fu[1]), lat=Math.sqrt(Math.max(0,dist*dist-dl*dl));
      if(lat<=S.reiheSeitM)n++;
      if(dist>=S.minM&&dl>=S.laengsM&&dist<=S.hinterM&&lat<=S.seitM&&dist<bestD){ bestD=dist; bestL=lat; best=o; }
    }
    return best?{vm:best,abstand:bestD,seit:bestL,feld:false,schutz:true,spar:1-(n>=2?ZF_ZS.spar2:ZF_ZS.spar1)*zfRfSchattenWirkung(u.pos)}:null;
  }
  // Mitzaehlen (64-02, direkt vor dem Abzug): gesparte Puste des Kapitaens und, nur im Bilanz-Lauf, der Verbrauch je Fahrer
  function zfZsBuchen(u,zehr,dt){
    if(disc!=="time-trial"||!(zrAn()||zfRoAn()))return;
    zfRoBuchen(u,dt);
    const so=u.imSchatten?zfRfSog.get(u):null;
    const nutzt=zfZsNutzt(u);
    if(so&&so.schutz){ const k=zfRfSchluessel(u), s=zehr*(1/so.spar-1)*dt*10/Math.max(1,u.reserveMax); zfZsZ.gespart.set(k,(zfZsZ.gespart.get(k)||0)+s*100); zfZsStand().konto.set(k,(zfZsZ.konto.get(k)||0)+s); }
    if(nutzt){ const k=zfRfSchluessel(u), h=ZF_ZS.nutzF; zfZsZ.konto.set(k,(zfZsZ.konto.get(k)||0)-zehr*(1-1/(h*h*h))*dt*10/Math.max(1,u.reserveMax)); }
    if(zfZrMess){ const k=zfRfSchluessel(u); let m=zfZrMess.get(k); if(!m){ m={puste:0,spar:0,schatten:0}; zfZrMess.set(k,m); }
      m.puste+=Math.min(u.reserve,zehr*dt*10)/Math.max(1,u.reserveMax); if(so){ m.spar+=zehr*(1/so.spar-1)*dt*10/Math.max(1,u.reserveMax); m.schatten+=dt; }
      // nur Messung: wie nah steht der Helfer, solange beim Schutz gespart wird (m laengs und seitlich)
      if(so&&so.schutz){ const dl=(so.vm.pos-u.pos)*zfRfL(); m.nah=Math.min(m.nah??99,dl); m.weit=Math.max(m.weit??0,dl); m.seit=Math.max(m.seit??0,so.seit); } }
  }
  // fuer die App (zurufStand): null, solange es keinen Schutz gab
  function zfZsBruecke(seite){
    if(!zfZsAn())return null;
    const kap=zfZrKapitaen(seite); if(!kap)return null;
    const g=zfZsReihe(seite).filter(x=>x.ziel===kap.n), gespart=zfZsZ.gespart.get(zfRfSchluessel(kap))||0; if(!g.length&&!gespart)return null;
    const so=zfRfSog.get(kap);
    return {kapitaen:kap.n, helfer:g.map(x=>x.n), aktiv:!!(g.length&&kap.fertig==null&&kap.imSchatten&&so&&so.schutz), gespart:Math.round(gespart*10)/10};
  }
  // Bilanz-Lauf (Kern zrBilanz): ein stummer Lauf derselben Saat, Rufliste setzt der Kern; danach ist alles wie vorher
  function zfZrLauf(saatNeu){
    const M=MOTOREN["time-trial"], saat=saatNeu??zfRfSaat0, g=M.sichern(), alt=stumm, mess=zfZrMess;
    stumm=true; zfZrMess=new Map();
    try{
      M.vorher(); M.bau(saat); M.lauf();
      const st=bahnTeamstand(), reihe=bahnRangliste().reihe, fahrer={}, team=[0,0];
      for(const u of LAEUFER){
        const k=zfRfSchluessel(u), v=bahnZeit(u), zeit=v==null?null:bahnRealSek(v), m=zfZrMess.get(k)||{puste:0,spar:0,schatten:0};
        fahrer[k]={zeit, platz:reihe.findIndex(o=>o.id===u.id)+1, puste:m.puste, spar:m.spar, schatten:bahnRealSek(m.schatten), ...(m.nah!=null?{nahMin:m.nah,nahMax:m.weit,seitMax:m.seit}:{})};
        if(zeit!=null)team[u.seite]+=zeit;
      }
      const wort=(s)=>st.seiten[s]>st.seiten[1-s]?"Sieg":st.seiten[s]<st.seiten[1-s]?"Niederlage":"Remis";
      const ab=(s)=>{ const d=Math.abs(team[0]-team[1]); return wort(s)+(wort(s)==="Remis"?"":" um "+d.toFixed(1).replace(".",",")+" s"); };
      return {fahrer,team,ergebnis:[ab(0),ab(1)],rollen:zfRoBericht(),spieler:Object.fromEntries(LAEUFER.map(u=>[zfRfSchluessel(u),+(bahnRangliste().punkte.get(u.id)||0).toFixed(2)]))};
    } finally { zfZrMess=mess; M.zurueck(g); stumm=alt; }
  }
  const zfZrW=new WeakMap();         // je Laeufer (nur diese Etappe): {halt, opfer, risiko, rutschBis, sektor, rutschT}
  const zfZrVon=(u)=>{ let s=zfZrW.get(u); if(!s){ s={halt:false,opfer:false,risiko:false,rutschBis:0,sektor:null,rutschT:-99}; zfZrW.set(u,s); } return s; };
  const zfZrS=(u)=>zrAn()?zfZrW.get(u):null;
  const zfZrHaelt=(u)=>{ const s=zfZrS(u); return !!(s&&s.halt&&u.pos<ZF_ZR.feldBis); };
  const zfZrOpfert=(u)=>{ const s=zfZrS(u); return !!(s&&s.opfer&&zfRfR6Rf(u)>=ZF_ZR.opferAus&&!u.leer&&!zfZsAn()); };
  const zfZrHaltung=(seite)=>zrAn()?zrHaltung(seite):"kapitaen";
  const zfZrKapitaen=(seite)=>zfRoKapitaen(seite)||LAEUFER.find(o=>o.seite===seite&&zfRfSlot.get(o)===0)||LAEUFER.find(o=>o.seite===seite)||null;
  // ---- SPUERBARE FOLGEN (30.12., Stempel zurufWirkung; Chris: "hat das spuerbar mal positive und mal negative Auswirkungen?") ----
  // Jeder Ruf hat eine passende Lage aus Kraft und Rennstand. Passt er, gewinnt der Fahrer (beim Opfern der Kapitaen) rund `sekunden` Anzeige-s bis ins Ziel, passt er nicht, verliert er sie.
  // Die Sekunden werden als Tempofaktor auf den REST der Strecke verteilt (geklemmt fMin..fMax), darum wirkt ein spaeter Ruf etwas schwaecher. Kein Zufall ausser den Rutschern (wie bisher).
  // Verbrauch: der Faktor kostet KEINE zusaetzliche Kraft (sonst fraesse die dritte Potenz den Gewinn). Ohne Stempel liefert zfZwAn() falsch und alles rechnet wie vorher.
  const ZF_ZW=Object.freeze({sekunden:9, minus:8, fMax:1.35, fMin:0.74, frisch:1.0, muede:0.82, leer:0.6, frueh:0.15, halb:0.3, gruppeM:5, kapNahM:10, kapWeitM:15,
    risikoNer:50, risikoNerArm:40, antrittS:3, antritt:1.12, einbruchKraft:0.8, erholung:0.05, helfer:-0.3, rutschS:2.6, kameraS:5.5, kiFehler:0.4});
  let ZF_ZW_QA=null;   // Messhebel/Test: false = aus, true = an, null = Umschlag
  const zfZwAn=()=>zrAn()&&(ZF_ZW_QA!=null?!!ZF_ZW_QA:!!(typeof echterKader!=="undefined"&&echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.zurufWirkung==="neu"));
  const zfZwAktiv=(u)=>{ const s=zfZrS(u); return !!(s&&s.zw); };
  // Restzeit in Anzeige-s beim aktuellen Tempo
  function zfZwRestS(u){
    const strecke=zfStreckeF()!==1?(W-170)*zfStreckeF():W-170, v=u.v>1?u.v:tempoVon(u);
    return bahnRealSek((1-u.pos)*strecke/Math.max(1,v));
  }
  const zfZwFaktor=(u,sek)=>{ const T=Math.max(1,zfZwRestS(u)); return sek>=0?Math.min(ZF_ZW.fMax,T/Math.max(T/ZF_ZW.fMax,T-sek)):Math.max(ZF_ZW.fMin,T/(T-sek)); };
  const zfZwGruppe=(u)=>LAEUFER.some(o=>o!==u&&o.fertig==null&&!o.raus&&(o.startT||0)<=rennT&&Math.abs(o.pos-u.pos)*zfRfL()<=ZF_ZW.gruppeM);
  let zfZwLetzte=null;   // Urteil des zuletzt gewirkten Rufs (nur Protokoll)
  // Setzt die Folge an `u` (anteil +1 = voller Gewinn, -1 = voller Verlust). Ein zweiter Gewinn auf demselben Fahrer je Etappe zaehlt nicht (kein Dauervorteil durch Nachrufen).
  function zfZwSetzen(u,anteil,wort,einbruch){
    const s=zfZrVon(u); if(anteil>0&&s.gewonnen)return false;
    zfZwLetzte={wort,anteil,n:u.n,kraft:Math.round(zfRfR6Rf(u)*100),pos:+u.pos.toFixed(2)};
    if(anteil>0)s.gewonnen=true;
    s.zw={f:zfZwFaktor(u,anteil*(anteil>0?ZF_ZW.sekunden:ZF_ZW.minus)), ab:einbruch?rennT+zfSimVon(ZF_ZW.antrittS):rennT, t0:rennT, gut:anteil>0, wort, einbruch:!!einbruch, gemeldet:!einbruch};
    if(!einbruch)zfZwMelde(u,s.zw);
    return true;
  }
  function zfZwMelde(u,z){
    if(stumm)return;
    schwebe({...laeuferSchwebeXY(u,-48),txt:z.wort,life:2.4,crit:true,_laeufer:u.id});
    feedEreignis(u.seite,u.n+(z.gut?" nutzt den Zuruf: ":" zahlt für den Zuruf: ")+z.wort);
  }
  // Kraft im Vergleich zum Feld (1 = Schnitt): die Kraft aller sinkt im Rennen, darum zaehlt der Abstand zum Feld, nicht eine feste Zahl
  const zfZwSchnitt=()=>{ const a=LAEUFER.filter(u=>u.fertig==null&&!u.raus&&(u.startT||0)<=rennT); return a.length?a.reduce((p,u)=>p+zfRfR6Rf(u),0)/a.length:1; };
  const zfZwRel=(u)=>zfRfR6Rf(u)/Math.max(0.05,zfZwSchnitt());
  // Die Lage, wie sie der Manager am Knopf sieht (ohne Urteil)
  function zfZwLage(u){
    const z=zfZrSchwer(u.pos), art=z?(z.art==="kurve"?"Kurven":z.art==="abfahrt"?"Abfahrt":z.art==="dirt"?"Dirt":"Pflaster"):((BA().gelaende||[]).some(g=>g.art==="steigung"&&u.pos>=g.von&&u.pos<=g.bis)?"Anstieg":"flach");
    return "Feld im Schnitt "+Math.round(zfZwSchnitt()*100)+" % · "+art+" · "+Math.round(u.pos*100)+" % gefahren"+(zfRfGridAn()?(zfZwGruppe(u)?" · in der Gruppe":" · allein"):"");
  }
  // Urteil im Moment, in dem der Ruf wirkt
  function zfZwUrteil(u,befehl){
    const K=ZF_ZW, rf=zfZwRel(u);
    if(befehl==="angriff"){
      if(rf<K.muede||u.pos<K.frueh)zfZwSetzen(u,-1,"BRICHT EIN",true);
      else zfZwSetzen(u,rf>=K.frisch?1:K.halb,"ZIEHT DURCH");
    } else if(befehl==="feld"){
      if(rf<=K.muede){ if(zfZwGruppe(u)){ u.reserve=Math.min(u.reserveMax,u.reserve+K.erholung*u.reserveMax); zfZwSetzen(u,1,"NEUE KRAFT"); } else zfZwSetzen(u,-K.halb,"KEIN FELD DA"); }
      else if(rf>=K.frisch)zfZwSetzen(u,-1,"VERBUMMELT");
    } else if(befehl==="opfern"){
      const k=zfZrKapitaen(u.seite); if(!k||k===u||k.fertig!=null||k.raus)return;
      const d=Math.abs(k.pos-u.pos)*zfRfL();
      if(rf<K.leer||d>K.kapWeitM){ zfZwSetzen(u,K.helfer,"ZU SCHWACH"); zfZwSetzen(k,-1,d>K.kapWeitM?"WARTET VERGEBENS":"AUSGEBREMST"); }
      else if(rf>=0.9&&d<=K.kapNahM){ if(zfZwSetzen(k,1,"AM HINTERRAD")){ const kl=zfZwLetzte; zfZwSetzen(u,K.helfer,"OPFERT SICH"); zfZwLetzte=kl; } }
      else zfZwSetzen(k,K.halb,"ETWAS HILFE");
    } else if(befehl==="risiko"){
      const ner=chaWert(kontaktSpielerMap.get(u),"NER");
      if(ner<K.risikoNerArm||rf<K.leer){ const s=zfZrVon(u); s.rutschBis=rennT+zfSimVon(K.rutschS); s.rutschT=rennT; s.sicher=false; zfZwSetzen(u,-1,"VERSCHÄTZT"); }
      else { const gut=ner>=K.risikoNer; zfZrVon(u).sicher=gut; zfZwSetzen(u,gut?1:K.halb,"VOLL AM LIMIT"); }
    }
  }
  // schwerer Abschnitt fuer "Volles Risiko": Kurve, Abfahrt oder Belag
  function zfZrSchwer(pos){
    for(const z of (BA().gelaende||[]))if((z.art==="kurve"||z.art==="abfahrt")&&pos>=z.von&&pos<=z.bis)return z;
    for(const z of (BA().belag||[]))if(pos>=z.von&&pos<=z.bis)return z;
    return null;
  }
  // Co-Trainer: feste Lage-Regeln (Kern fragt hoechstens einmal je Anzeige-Sekunde)
  function zfZrKi(seite,rufe){
    // KI_STUFEN (31.12.): je Seite eigene Fehlerquote; ohne Feld die von heute
    const stufenFehler=(typeof echterKader!=="undefined"&&echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.zurufKiFehler)||null;
    const kiFehler=stufenFehler&&stufenFehler[seite]!=null?stufenFehler[seite]:ZF_ZW.kiFehler;
    const eigen=LAEUFER.filter(u=>u.seite===seite&&u.fertig==null&&!u.raus&&(u.startT||0)<=rennT&&u.pos>0.05&&u.pos<0.86); if(!eigen.length)return;
    // SCHUTZ (02.01.): hoechstens einmal je Etappe, wenn mindestens zwei Helfer mit Kraft nah sind und der Kapitaen nicht unter 15 % der Strecke ist
    if(zfZsAn()&&zfRfGridAn()&&!zrStand0().log.some(x=>x.befehl==="schutz"&&x.seite===seite&&x.e===zfRfIdx)){
      const kap=zfZrKapitaen(seite);
      if(kap&&kap.fertig==null&&!kap.raus&&kap.pos>=ZF_ZS.kiAb&&eigen.filter(u=>u!==kap&&!u.leer&&zfRfR6Rf(u)>=ZF_ZS.fuehrKraft&&Math.abs(u.pos-kap.pos)*zfRfL()<=ZF_ZS.kiNahM).length>=2&&rufe({art:"zuruf",befehl:"schutz",n:kap.n}))return;
    }
    // Der Co-Trainer liegt auch mal daneben: ein Teil seiner Rufe geht ohne Blick auf die Lage an irgendeinen Fahrer (sonst gewaenne die KI aus jedem Ruf)
    if(zfZwAn()&&kernHash(zfRfSaat0^0x5A17,seite*977+zfRfIdx*7919,Math.floor(rennT/zfSimVon(1)))<kiFehler){
      const arten=Object.keys(zfRfGridAn()?ZF_ZR_FELD:ZF_ZR_ZEIT), h=Math.floor(kernHash(zfRfSaat0^0x2B41,seite+zfRfIdx*31,Math.floor(rennT*10))*997);
      rufe({art:"zuruf",befehl:arten[h%arten.length],n:eigen[(h>>2)%eigen.length].n}); return;
    }
    if(!zfRfGridAn()){
      // Zeitfahren: auf einem schweren Abschnitt mit guten Nerven alles riskieren
      const u=eigen.find(o=>!zfZrVon(o).risiko&&!(zfZwAn()&&zfZwRel(o)<ZF_ZW.leer)&&chaWert(kontaktSpielerMap.get(o),"NER")>=60&&zfZrSchwer(o.pos)); if(u)rufe({art:"zuruf",befehl:"risiko",n:u.n});
      return;
    }
    const lebt=LAEUFER.filter(u=>u.fertig==null&&!u.raus), spitze=Math.max(...lebt.map(u=>u.pos)), vorn=Math.max(...eigen.map(u=>u.pos));
    if((spitze-vorn)*zfRfL()>ZF_ZR.jagdAbM){
      const kap=zfZrKapitaen(seite), helfer=eigen.filter(u=>u!==kap&&!zfZrOpfert(u)&&(zfZwAn()?zfZwRel(u)>=0.9:zfRfR6Rf(u)>=ZF_ZR.kiKraft)&&!(zfZwAn()&&(!kap||zfZrVon(kap).gewonnen||Math.abs(kap.pos-u.pos)*zfRfL()>ZF_ZW.kapNahM))).sort((a,b)=>zfRfR6Rf(b)-zfRfR6Rf(a))[0];
      if(helfer&&rufe({art:"zuruf",befehl:"opfern",n:helfer.n}))return;
      rufe({art:"haltung",befehl:"tempo"}); return;
    }
    // Unter den spuerbaren Folgen ruft der Co-Trainer nur, was zur Lage passt
    if(zfZwAn()){
      const muede=eigen.filter(u=>!zfZrVon(u).gewonnen&&zfZwRel(u)<ZF_ZW.muede&&zfZwGruppe(u)).sort((a,b)=>zfRfR6Rf(a)-zfRfR6Rf(b))[0];
      if(muede&&rufe({art:"zuruf",befehl:"feld",n:muede.n}))return;
    }
    const R=zfRfR6Rennen();
    const lage=(u)=>R.lagen.some(l=>u.pos>=l.von&&u.pos<=l.bis);
    const angreifer=eigen.filter(u=>!zfRfR6Von(u).atk&&!zfZrHaelt(u)&&(zfZwAn()?zfZwRel(u)>=ZF_ZW.frisch:zfRfR6Rf(u)>=ZF_ZR.kiKraft&&lage(u))&&!(zfZwAn()&&(u.pos<ZF_ZW.frueh||zfZrVon(u).gewonnen))).sort((a,b)=>zfRfR6Von(b).nei-zfRfR6Von(a).nei)[0];
    if(angreifer&&rufe({art:"zuruf",befehl:"angriff",n:angreifer.n}))return;
    // Ist ein eigener Fahrer mit Abstand vorn, sollen die anderen sparen
    const erster=eigen.slice().sort((a,b)=>b.pos-a.pos)[0], fremd=lebt.filter(u=>u.seite!==seite).sort((a,b)=>b.pos-a.pos)[0];
    if(!zfZwAn()&&erster&&fremd&&(erster.pos-fremd.pos)*zfRfL()>4){
      const u=eigen.find(o=>o!==erster&&!zfZrHaelt(o)&&zfRfR6Rf(o)<0.75); if(u)rufe({art:"zuruf",befehl:"feld",n:u.n});
    }
  }
  // Etikett des Nichthoerens mit Grund, solange es passt
  const zfZrNein=(warum)=>warum&&warum.length<=24?"HÖRT NICHT: "+warum:"HÖRT NICHT";
  ZR_ANSCHLUSS["time-trial"]={
    aktiv:()=>zfRfAn(),
    saat:()=>zfRfSaat0, abschnitt:()=>zfRfIdx, abschnittName:()=>"Etappe "+(zfRfIdx+1)+" von "+ZF_RF_ETAPPEN_N+(zfRfGridAn()?" · Straße":" · Zeitfahren"),
    uhr:()=>rennT, simVon:(s)=>zfSimVon(s), anzeigeS:(t)=>bahnRealSek(t),
    pause:()=>!!zfRfTafel||rennT<=0, vorbei:()=>!!done&&zfRfIdx>=ZF_RF_ETAPPEN_N-1,
    figuren:()=>LAEUFER,
    liste:(seite)=>LAEUFER.filter(u=>u.seite===seite).sort((a,b)=>(zfRfSlot.get(a)??9)-(zfRfSlot.get(b)??9)),
    figur:(seite,n)=>LAEUFER.find(o=>o.seite===seite&&o.n===n)||null,
    spieler:(u)=>kontaktSpielerMap.get(u), kapitaen:(seite)=>zfZrKapitaen(seite),
    karte:(u)=>({kraft:Math.round(zfRfR6Rf(u)*100), fertig:u.fertig!=null, raus:!!u.raus, ...(zfZwAn()&&u.fertig==null&&!u.raus?{lage:zfZwLage(u)}:{})}),
    befehle:()=>zfRfGridAn()?(zfZsRufAn()?ZF_ZR_FELD_S:ZF_ZR_FELD):ZF_ZR_ZEIT, alleBefehle:{...ZF_ZR_FELD_S,...ZF_ZR_ZEIT},
    haltungen:()=>zfRfGridAn()||zfRfTafel||rennT<=0?(zfZsRufAn()?ZF_ZR_HALTUNG_S:ZF_ZR_HALTUNG):null, haltungStandard:"kapitaen",
    // SCHUTZ (02.01.): Team-Ruf, Hindernisse nach dem Hoeren und Gruende
    teamBefehle:()=>zfRfGridAn()&&zfZsRufAn()?["schutz"]:[],
    teamHoerer:(seite)=>{ const k=zfZrKapitaen(seite); return LAEUFER.filter(u=>u.seite===seite&&u!==k&&u.fertig==null&&!u.raus&&(u.startT||0)<=rennT).sort((a,b)=>(zfRfSlot.get(a)??9)-(zfRfSlot.get(b)??9)); },
    teamGrund:(seite,befehl,t,wirken)=>{
      const k=zfZrKapitaen(seite); if(!k)return "kein Kapitän"; if(k.fertig!=null||k.raus)return "Kapitän ist im Ziel"; if((k.startT||0)>t)return "noch nicht gestartet";
      if(!wirken&&k.pos>ZF_ZR.zuSpaetAb)return "gleich im Ziel";
      return LAEUFER.some(u=>u.seite===seite&&u!==k&&u.fertig==null&&!u.raus)?null:"kein Helfer";
    },
    hindert:(u,befehl)=>{
      if(!zfZsAn()||(befehl!=="schutz"&&befehl!=="opfern"))return null;
      const k=zfZrKapitaen(u.seite); if(!k||k===u||k.fertig!=null||k.raus)return "Kapitän ist im Ziel";
      if(u.leer||zfRfR6Rf(u)<ZF_ZS.kraftMin)return "zu leer";
      const d=(u.pos-k.pos)*zfRfL(); return d>ZF_ZS.rufM||d<-ZF_ZS.hintenM?"zu weit weg":null;   // von vorn faellt man leicht zurueck, von hinten aufschliessen kostet
    },
    warum:(befehl,w,hoert)=>{
      if(befehl==="angriff"||befehl==="risiko")return hoert?(w("EHR")>=65?"will es wissen":"liebt den Kampf"):"hat keine Nerven dafür";
      if(hoert)return befehl!=="feld"&&w("TEA")<65?"steht zum Kapitän":"Teamspieler";
      return w("EHR")>=70?"will selbst gewinnen":"lässt sich nichts sagen";
    },
    schutz:(seite)=>zfZsBruecke(seite),
    schluessel:(seite,n)=>seite+"|"+n,
    betroffen:(x)=>{ if(x.art!=="zuruf")return null; if((x.befehl==="schutz"||x.befehl==="opfern")&&zfZsAn()){ const k=zfZrKapitaen(x.seite); return k?k.n:x.n; } return x.n; },
    abschnittNameVon:(e)=>"Etappe "+(e+1)+(zfRfSatz&&zfRfSatz[e]?(zfRfSatz[e].art==="zeitfahren"?" · Zeitfahren":" · Straße"):""),
    lauf:()=>zfZrLauf(), schuetzt:(befehl)=>zfZsAn()&&(befehl==="schutz"||befehl==="opfern"),
    naturell:(b,w)=>b==="angriff"?{ja:w("EHR")>=65||w("AGG")>=65,nein:w("NER")<=35}
      :b==="feld"?{ja:w("TEA")>=65,nein:w("EHR")>=70||w("RAM")>=70}
      :b==="opfern"||b==="schutz"?{ja:w("TEA")>=65||w("LOY")>=65,nein:w("EHR")>=70||w("RAM")>=70}
      :{ja:w("EHR")>=65||w("AGG")>=65,nein:w("NER")<=35},
    grund:(u,befehl,t,wirken)=>{
      if(u.fertig!=null||u.raus)return "schon im Ziel"; if((u.startT||0)>t)return "noch nicht gestartet";
      if(!wirken&&u.pos>ZF_ZR.zuSpaetAb)return "gleich im Ziel";   // bis der Ruf wirkt (1 s), waere er sonst zu spaet
      if(befehl==="opfern"&&zfZwAn()&&zfZrKapitaen(u.seite)===u)return "ist der Kapitän";
      if(!wirken&&befehl==="angriff"&&(u.leer||zfRfR6Rf(u)<ZF_RF_R6.kraftEnde))return "zu leer";
      return null;
    },
    wirke:(u,befehl)=>{
      const s=zfZrVon(u);
      if(zfZsAn()&&(befehl==="schutz"||befehl==="opfern")){ zfZsDazu(u); return null; }
      const neu=zfZwAn(); if(neu){ s.sicher=false; }
      if(befehl==="angriff"){
        const v=zfRfR6Von(u); s.halt=false; s.opfer=false;
        v.atk={art:"angriff",t0:rennT,bis:rennT+zfSimVon(ZF_RF_R6.dauerS),lage:{id:"ruf",typ:"aus",ort:"auf Zuruf"},mit:null,gruppe:[u],jagdGeprueft:false,ruf:true}; v.n++;
      } else if(befehl==="feld"){ s.halt=true; s.opfer=false; zfRfR6Von(u).atk=null; }
      else if(befehl==="opfern"){ s.opfer=true; s.halt=false; zfRfR6Von(u).atk=null; }
      else if(befehl==="risiko"){ s.risiko=true; s.sektor=null; }
      if(neu){ zfZwLetzte=null; zfZwUrteil(u,befehl); return zfZwLetzte; }
    },
    ki:zfZrKi,
    // Wer selbst ruft, braucht das ganze Rennen: das Best-of (64-12, vorab gerechnet) ueberspringt Rufgelegenheiten. Der Umschalter bleibt, nichts wird gemerkt.
    vorRuf:()=>{ zfBoModus=true; if(zfBo){ zfBo.halt=0; zfBo.karte=null; } zfBoKnopfPflegen(); },
    zeige:({seite,u,wort,hoert,quelle,uebrig,team,hoerer})=>{
      const kurz=VEREIN[seite]?VEREIN[seite].kurz:"", wer=u||zfZrKapitaen(seite);
      const eins=!team&&hoerer&&hoerer[0], nein=eins&&!hoert?eins.warum:null;
      if(team){
        const dabei=hoerer.filter(h=>h.hoert&&zfZsReihe(seite).some(x=>x.n===h.n)).length;
        zfRfR6Ereignis(zfRfR6Rennen(),"angriff",wer,"Zuruf",wort,[["Kapitän",u?u.n:"–"],["Helfer",dabei+" von "+hoerer.length],["Team",kurz],["Rufe übrig",String(uebrig)]]);
        feedEreignis(seite,(quelle==="manager"?"Zuruf":"Co-Trainer")+": "+wort+" "+dabei+" von "+hoerer.length+" machen mit.");
        for(const h of hoerer){ const o=LAEUFER.find(x=>x.seite===seite&&x.n===h.n); if(o&&(!h.hoert||!zfZsReihe(seite).some(x=>x.n===h.n)))schwebe({...laeuferSchwebeXY(o,-34),txt:(h.hoert?"":"HÖRT NICHT: ")+h.warum,life:2.2,_laeufer:o.id}); }
        return;
      }
      zfRfR6Ereignis(zfRfR6Rennen(),"angriff",wer,"Zuruf",u?(hoert?u.n+": "+wort:u.n+" hört nicht: "+nein):"Team: "+wort,[["Befehl",wort],["Team",kurz],["Rufe übrig",String(uebrig)]]);
      feedEreignis(seite,(quelle==="manager"?"Zuruf":"Co-Trainer")+": "+(u?u.n+" · ":"")+wort+(hoert?"":" (hört nicht: "+nein+")"));
      if(u){
        if(!hoert){ if(zfIso())zfSwRuf(u,null,"eigen"); schwebe({...laeuferSchwebeXY(u,-34),txt:zfZrNein(nein),life:2.2,_laeufer:u.id}); }
        else schwebe({...laeuferSchwebeXY(u,-34),txt:wort,life:1.8,crit:true,_laeufer:u.id});
      }
    }
  };
  // Jeder Rechenschritt (64-02, vor R6): Rufe und Co-Trainer (Kern), dann die Rutscher bei vollem Risiko
  function zfZrSchritt(){
    if(disc!=="time-trial"||!(zrAn()||zfRoAn()))return;
    if(zrAn())zrSchritt();
    zfRoSchritt();
    zfZsSchritt(1/60);
    for(const u of LAEUFER){
      const s=zfZrW.get(u); if(!s||u.fertig!=null||u.raus)continue;
      // Einbruch: erst der kurze Antritt, dann ist die Kraft weg
      if(s.zw&&s.zw.einbruch&&!s.zw.gemeldet&&rennT>=s.zw.ab){ s.zw.gemeldet=true; s.zw.f=zfZwFaktor(u,-ZF_ZW.minus); u.reserve*=ZF_ZW.einbruchKraft; if(zfRfR6An())zfRfR6Von(u).atk=null; zfZwMelde(u,s.zw); }
      if(!s.risiko||(s.sicher&&zfZwAn()))continue;
      const z=zfZrSchwer(u.pos); if(!z||s.sektor===z)continue; s.sektor=z;
      const ner=chaWert(kontaktSpielerMap.get(u),"NER");
      if(kernHash(zfRfSaat0,chaNamenZahl(u.n),Math.round(z.von*1000)+zfRfIdx*31)<ZF_ZR.rutschP*(1.3-ner/130)){
        s.rutschBis=rennT+zfSimVon(zfZwAn()?ZF_ZW.rutschS:ZF_ZR.rutschS); s.rutschT=rennT;
        if(!stumm){ schwebe({...laeuferSchwebeXY(u,-34),txt:"rutscht!",life:1.6,crit:true,_laeufer:u.id}); feedEreignis(u.seite,u.n+" verliert beim vollen Risiko die Linie und rutscht."); }
      }
    }
  }
  // Tempo (63-07) und Verbrauch (64-02): ohne Regel exakt 1
  function zfZrTempo(u){ return zfZrGrundTempo(u)*zfZwTempo(u); }
  function zfZwTempo(u){
    if(!zrAn()||disc!=="time-trial")return 1;
    const s=zfZrW.get(u), z=s&&s.zw; if(!z)return 1;
    return z.einbruch&&rennT<z.ab?ZF_ZW.antritt:z.f;
  }
  function zfZrGrundTempo(u){
    if(disc!=="time-trial"||!(zrAn()||zfRoAn()))return 1;
    const s=zfZrW.get(u);
    let f=1;
    if(zfRfGridAn()&&zfZrHaltung(u.seite)==="tempo"&&zfRfR6Rf(u)>ZF_ZR.tempoKraftMin)f*=ZF_ZR.tempoHaltung;
    const hf=(zfZsHelfer(u)?(zfZsRoh?1:(zfZsW.get(u)||{f:1}).f):(zfZsNutzt(u)?ZF_ZS.nutzF:1))*(zfZsRoh?1:zfRoTempo(u)*zfRoZug(u)*zfRoBeine(u)*zfRoAbriss(u));
    if(!s)return f*hf;
    if(s.rutschBis>rennT)return f*hf*ZF_ZR.rutschTempo;
    f*=hf;
    if(s.risiko&&!s.zw&&zfZrSchwer(u.pos))f*=ZF_ZR.risikoTempo;
    if(zfZrOpfert(u)){
      const k=zfZrKapitaen(u.seite), d=k&&k!==u&&k.fertig==null?(u.pos-k.pos)*zfRfL():ZF_ZR.opferNah;
      f*=d<ZF_ZR.opferNah?ZF_ZR.opferZieh:(d>ZF_ZR.opferWeit?ZF_ZR.opferWarte:1);
      // eine Gruppe ohne eigenes Team ist weg: nachjagen
      let eigenVorn=0, spitze=0; for(const o of LAEUFER){ if(o.fertig!=null)continue; if(o.pos>spitze)spitze=o.pos; if(o.seite===u.seite&&o.pos>eigenVorn)eigenVorn=o.pos; }
      if((spitze-eigenVorn)*zfRfL()>ZF_ZR.jagdAbM)f=Math.max(f,ZF_ZR.opferJagd);
    }
    return f;
  }
  // Helfer im Schutz: sein Tempofaktor kostet bzw. spart in der dritten Potenz
  const zfZrZehr=(u)=>{
    const x=zfZsHelfer(u), r=zfRoTempo(u), r3=r*r*r;
    if(x){ const h=(zfZsW.get(u)||{f:1}).f; return h*h*h*r3*(x.jetzt&&zfRoAn()?ZF_RO.wind:1); }
    const f=zfZrGrundTempo(u)/(r*zfRoZug(u)*zfRoBeine(u)*zfRoAbriss(u)); return (f<=1?1:f*f*f)*r3;   // Dauerzustand spart bzw. kostet, der Zug im Windschatten kostet nichts
  };
  // Vorrang (30.12.): solange ein Ruf frisch ist, schweigen Paar-Marken und fremde Sprechblasen in der Naehe des Gerufenen. Nur Anzeige.
  function zfZrNahFrisch(u){
    if(disc!=="time-trial"||!zrAn()||!u)return false;
    return LAEUFER.some(v=>{ const m=zrMarke(v); return m&&rennT>=m.t&&rennT<m.t+zfSimVon(ZR.zeigS)&&Math.abs(v.pos-u.pos)*zfRfL()<=8; });
  }
  // Bild (61-12 zfRfSchattenAlle): in jeder Etappe; Zeichnung aus dem Kern, Fusspunkt und Etikett-Platz aus der Iso-Welt
  // Folge-Wort fest ueber dem Namen: nur dem Namensschild ausweichen, nie seitlich (grosse Meldekaesten zaehlen nicht)
  function zfZwUeberName(x,y,fh,w,h){
    const bx=Math.max(w/2+2,Math.min(W-w/2-2,x));
    const namen=zfEtik.filter(o=>bx>o.x0&&bx<o.x1&&o.y1-o.y0<fh*0.6&&o.y1>y-fh*1.9&&o.y0<y-fh*0.8);
    const oben=Math.max(0,Math.min(y-fh*1.18-h,...namen.map(o=>o.y0-2-h)));
    zfEtik.push({x0:bx-w/2,x1:bx+w/2,y0:oben,y1:oben+h});
    return {x:bx,y:oben+h/2};
  }
  // SCHUTZ im Bild: ueber dem Kapitaen "IM WINDSCHATTEN" mit Kraftbalken und gesparter Puste (nur Anzeige)
  function zfZsKapZeichnen(u,x,y,sk){
    const so=zfRfSog.get(u), an=!!(u.imSchatten&&so&&so.schutz), fh=52.5*sk; if(!zfFreiImBild(x,y,fh))return;   // auch ausserhalb des Kamerablicks: der Schutz soll zu sehen sein
    const fs=Math.max(12,Math.round(0.16*fh)), titel=an?"IM WINDSCHATTEN":(zfZsNutzt(u)?"MIT GESPARTER PUSTE":"SCHUTZ KOMMT"), plus="+"+Math.round(zfZsZ.gespart.get(zfRfSchluessel(u))||0)+" %";
    ctx.save(); ctx.font="800 "+fs+"px 'Barlow Condensed',sans-serif";
    const balk=Math.round(fs*4), w=Math.round(Math.max(ctx.measureText(titel).width,balk+ctx.measureText(plus).width+fs*0.4)+fs), h=Math.round(fs*2.25);
    const bx=Math.max(w/2+2,Math.min(W-w/2-2,x)), pl=zfEtikPlatz(bx,w,Math.round(y-fh*1.18-h),h), cx=bx+pl.dx, oben=Math.round(Math.max(3,y-fh*1.18-h+pl.dy)), farbe=an?"#6ee182":"#c3cad8";
    ctx.fillStyle="rgba(12,14,20,0.88)"; ctx.fillRect(Math.round(cx-w/2),oben,w,h); ctx.strokeStyle=farbe; ctx.lineWidth=2; ctx.strokeRect(Math.round(cx-w/2)+0.5,oben+0.5,w,h);
    ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillStyle=farbe; ctx.fillText(titel,cx,oben+fs*0.65);
    const x0=Math.round(cx-(balk+fs*0.4+ctx.measureText(plus).width)/2), yb=Math.round(oben+fs*1.35), hb=Math.round(fs*0.55);
    ctx.fillStyle="rgba(255,255,255,0.18)"; ctx.fillRect(x0,yb,balk,hb); ctx.fillStyle=an?"#6ee182":"#8795A9"; ctx.fillRect(x0,yb,Math.round(balk*Math.max(0,Math.min(1,zfRfR6Rf(u)))),hb);
    ctx.textAlign="left"; ctx.fillStyle=farbe; ctx.fillText(plus,x0+balk+fs*0.4,yb+hb/2);
    ctx.restore();
  }
  function zfZrZeichnen(liste){
    if(disc!=="time-trial"||!(zrAn()||zfRoAn())||stumm)return;
    for(const e of liste){
      const [u,x,y,sk]=e; if(u.fertig!=null)continue;
      if(zfZsKap(u)||zfZsNutzt(u))zfZsKapZeichnen(u,x,y,sk);
      // Abriss nach dem Helfen (rennRollen): solange der Helfer zurueckzahlt, steht das rot an der Figur (nur Bild)
      if(zfRoAbriss(u)<1){
        const fh=52.5*sk;
        zrZeichneMarke({x,fy:y+0.02*fh,fh,farbe:"#ff5a4d",txt:"REISST AB",frisch:false,alter:0,gehoert:true,
          etikett:zfFreiImBild(x,y,fh)?(w,h)=>{ const bx=Math.max(w/2+2,Math.min(W-w/2-2,x)), pl=zfEtikPlatz(bx,w,Math.round(y-fh*1.18-h),h); return {x:bx+pl.dx,y:Math.max(h,y-fh*1.18-h/2+pl.dy)}; }:null});
        continue;
      }
      const hx=zfZsHelfer(u);
      if(hx){
        const m=zrMarke(u), frisch=m&&rennT>=m.t&&rennT<m.t+zfSimVon(ZR.zeigS), fh=52.5*sk;
        zrZeichneMarke({x,fy:y+0.02*fh,fh,farbe:hx.jetzt?"#6ee1b4":"#c3cad8",txt:hx.jetzt?"SCHÜTZT":"KOMMT",frisch:!!frisch,alter:frisch?(rennT-m.t)/zfSimVon(1.2):0,gehoert:true,
          etikett:zfFreiImBild(x,y,fh)?(w,h)=>{ const bx=Math.max(w/2+2,Math.min(W-w/2-2,x)), pl=zfEtikPlatz(bx,w,Math.round(y-fh*1.18-h),h); return {x:bx+pl.dx,y:Math.max(h,y-fh*1.18-h/2+pl.dy)}; }:null});
        continue;
      }
      const s=zfZrW.get(u), m=zrMarke(u), rutsch=s&&s.rutschT>=0&&rennT<s.rutschT+zfSimVon(ZF_ZR.rutschS+0.6);
      const frisch=rutsch||(m&&rennT>=m.t&&rennT<m.t+zfSimVon(ZR.zeigS)), dauer=s?(zfZrHaelt(u)?"feld":(zfZrOpfert(u)?"opfern":(s.risiko?"risiko":null))):null;
      if(!frisch&&!dauer&&!(s&&s.zw))continue;
      const zw=s&&s.zw, art=rutsch?"risiko":(frisch?m.befehl:dauer);
      // Folge des Rufs: solange sie frisch ist, steht ihr Wort an der Figur (gruen = gewonnen, rot = bezahlt)
      const folge=zw&&zw.gemeldet&&rennT>=Math.max(zw.t0,zw.ab)&&rennT<Math.max(zw.t0,zw.ab)+zfSimVon(5);
      // nach einem verlorenen Ruf kein Dauerschild dieses Rufs (ein blaues "IM FELD" liest sich sonst wie ein Erfolg)
      if(zw&&!zw.gut&&!folge&&!frisch&&!rutsch&&m&&m.befehl===art&&zw.t0>=m.t)continue;
      if(zfZsAn()&&!folge&&!frisch&&(art==="schutz"||art==="opfern"))continue;
      const mk=folge?[zw.wort,zw.gut?"#6ee182":"#ff5a4d"]:ZF_ZR_MARKE[art]; if(!mk)continue;
      const fh=52.5*sk, gehoert=!frisch||rutsch||m.hoert;
      zrZeichneMarke({x,fy:y+0.02*fh,fh,farbe:gehoert?(m&&m.hindert&&!folge?"#f0c14b":mk[1]):"#9aa0ab",txt:rutsch&&!folge?"RUTSCHT":(frisch&&m.hindert&&!folge?m.warum.toUpperCase():(gehoert?mk[0]:zfZrNein(m&&m.warum))),frisch:!!frisch,alter:frisch?(rennT-(rutsch?s.rutschT:m.t))/zfSimVon(1.2):0,gehoert,
        etikett:folge&&zfIsoImBlick(u)&&zfFreiImBild(x,y,fh)?(w,h)=>zfZwUeberName(x,y,fh,w,h):(!(art==="angriff"&&gehoert&&zfRfR6Von(u).atk)&&zfIsoImBlick(u)&&zfFreiImBild(x,y,fh))?(w,h)=>{ const bx=Math.max(w/2+2,Math.min(W-w/2-2,x)), pl=zfEtikPlatz(bx,w,Math.round(y-fh*1.18-h),h); return {x:bx+pl.dx,y:Math.max(h,y-fh*1.18-h/2+pl.dy)}; }:null});
    }
  }
  // Regie (64-06): kurz nach einem Ruf gehoert die Kamera dem Gerufenen (bei "Opfere dich" mit dem Kapitaen)
  // Unter den spuerbaren Folgen schneidet die Iso-Kamera sofort auf den Gerufenen (ohne Schnittsperre), sonst ist die Folge vorbei (nur Bild)
  function zfZwSzeneAuf(id){ if(!zfZwAn())return false; const u=LAEUFER.find(o=>o.id===id); let m=u&&zrMarke(u);
    if(!m&&u&&zfZsKap(u)){ const o=LAEUFER.find(q=>q.seite===u.seite&&q.n===zfZsReihe(u.seite)[0].n); m=o&&zrMarke(o); } return !!m&&rennT>=m.t&&rennT<m.t+zfSimVon(ZF_ZW.kameraS); }
  function zfZrRegie(fahrende){
    if(disc!=="time-trial"||!zrAn())return null;
    let best=null, bm=null;
    // unter den spuerbaren Folgen laenger (die Folge braucht einen Moment, und ein Kontakt-Halt kann davor liegen)
    for(const u of fahrende){ const m=zrMarke(u); if(m&&rennT>=m.t&&rennT<m.t+zfSimVon(zfZwAn()?ZF_ZW.kameraS:ZR.kameraS)&&(!bm||m.t>bm.t)){ best=u; bm=m; } }
    if(!best)return null;
    if(zfZsRufAn()&&(bm.befehl==="schutz"||bm.befehl==="opfern")){
      const kap=zfZrKapitaen(best.seite), g=zfZsReihe(best.seite), vorn=g.length?LAEUFER.find(o=>o.seite===best.seite&&o.n===g[0].n):null;
      if(kap&&kap.fertig==null&&vorn)return {id:kap.id,duell:Math.abs(vorn.pos-kap.pos)*zfRfL()<=12?vorn.id:null,regel:5,art:"angriff",grund:"Zuruf · Schutz für "+kap.n};
    }
    const k=bm.befehl==="opfern"?zfZrKapitaen(best.seite):null, duell=k&&k!==best&&Math.abs(k.pos-best.pos)*zfRfL()<=4?k.id:null;
    return {id:best.id,duell,regel:5,art:"angriff",grund:"Zuruf · "+best.n+(bm.hoert?": "+(ZF_ZR_FELD_S[bm.befehl]||ZF_ZR_ZEIT[bm.befehl]):" hört nicht: "+bm.warum)};
  }
