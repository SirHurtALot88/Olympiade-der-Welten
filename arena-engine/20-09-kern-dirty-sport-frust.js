  // ==================== DIRTY-SPORT-FRUST (27.12.): AUSRASTER UND STREIT MIT DEN EIGENEN LEUTEN ====================
  // Chris 27.12.: „wenn jemand gut spielt, aber der Rest vom Team nicht und man denkt, boah, ich koennte das hier gewinnen, aber wegen euch ... oder dass man
  // deswegen sogar Beef mit den eigenen Teamkollegen hat.“ Gesamtkonzept Teil 4, Abschnitt 12. Gehoert zum Kern 20-07: dort liegen Frust, Stufen und die
  // Reaktionsart je Figur, HIER die Ausloeser, was einer tut und was davon nach dem Spiel bleibt. Regel: docs/regeln/dirty-sport.md, Abschnitt "Frust".
  // STEMPEL: nur mit `formatByDisciplineId.frust==="neu"` (Menschen-Teil "frust"). Ohne ihn ist `d.frustAn` false und hier passiert nichts: keine Wuerfe
  // aus dem Kern-Strom, keine Wuensche, keine Szenen.
  // FRUST WIRD GEGEN DIE ERWARTUNG GEMESSEN, nicht gegen den Spielstand: wer seiner Eignung nach viel liefern soll und liefert, waehrend die eigenen Leute
  // darunter bleiben, hat Grund; ein schwaches Team, das verliert, weil es schwach ist, nicht.
  const DSF=Object.freeze({
    ab:0.25,                  // vor einem Viertel des Spiels ist jede Bilanz Zufall
    allein:Object.freeze({eigen:1.25, rest:0.85, team:0.94, jeS:1.4}),
    selbst:Object.freeze({eigen:0.4, ab:0.6, jeS:0.7}),
    patzer:Object.freeze({grund:16, lage:26, ab:0.6, jeTeam:2}),
    moral:Object.freeze({mitte:60, teiler:150, min:0.8, max:1.3}),
    haltung:Object.freeze({feind:1.4, freund:0.6}),
    abwinkJeSpiel:2,
    aufbauChance:0.22, aufbauFrust:0.5,
    beruhigenChance:0.5, beruhigenFrust:0.35,
    remplerAnteil:0.5,        // Stufe 3: so oft Rempler statt Alleingang (ohne Alleingang in der Disziplin immer)
    unsicherNer:45, unsicherS:1.2,
    dauer:Object.freeze({zoff:3.5, eigenrempler:1.8, ruhig:2.4, aufbau:2.4}),
    gesteS:1.7,               // so lange steht das Abwinken im Bild (nur Anzeige, haelt niemanden auf)
    remplerBenommenS:1.6, wutS:1.6,
    ruf:Object.freeze({allein:"Soll ich das hier allein machen?!", patzer:"Pass doch auf!", "nicht-gepfiffen":"Und du guckst nur zu?!", check:"Wo warst du?!", sonst:"Jetzt reicht's mir!"}),
    antwort:"Mach's doch besser!", antwortAb:55,
    solo:"Das gibt's doch nicht!", ruhig:"Ruhig. Wir kriegen das.", aufbau:"Kopf hoch, weiter!"
  });
  let DSF_EXPLIZIT=null, dsLetzte=null;
  function dsFrustAn(){ if(DSF_EXPLIZIT!=null)return DSF_EXPLIZIT; const f=(typeof echterKader!=="undefined")&&echterKader&&echterKader.formatByDisciplineId; return !!f&&f.frust==="neu"; }
  // Die grosse Frust-Szene: solange sie laeuft, beginnt weder ein Duell noch ein zweiter Ausbruch.
  const dsZoff=(d)=>d.frustAn?d.szenen.find(s=>s.art==="zoff"||s.art==="eigenrempler")||null:null;
  const dsAufgegeben=(d,u)=>!!(dsVon(d,u)||{}).aufgegeben;
  const dsAlleingang=(d,u)=>!!(dsVon(d,u)||{}).alleingang;
  // Kommt gerade ein eigener Mann wuetend (oder beruhigend) auf ihn zu? Dann wartet er auf ihn, statt davonzufahren.
  function dsErwartet(d,u){ if(!d.frustAn)return false; for(const [v,w] of d.wuensche)if(w.frust&&w.gegner===u&&d.c.frei(v)!==false&&!(dsBenommen(d,v)>0))return true; return false; }
  const dsVomPlatz=(d,u)=>!!(d.c.vomPlatz&&d.c.vomPlatz(u));
  // Wer leichter platzt: schlechte Moral, ein Rivale als Ausloeser. Ein Freund darf mehr verbocken.
  function dsFrustFaktor(d,f,wegen){
    let k=1;
    const M=DSF.moral, mo=f.p&&f.p.mo;
    if(typeof mo==="number"&&isFinite(mo))k*=Math.max(M.min,Math.min(M.max,1+(M.mitte-mo)/M.teiler));
    const G=wegen!=null?dsVon(d,wegen):null;
    if(G&&G.seite===f.seite){ const h=sozWertVon(f.p,G.name); if(h<=-SOZ.schwelle)k*=DSF.haltung.feind; else if(h>=SOZ.schwelle)k*=DSF.haltung.freund; }
    return k;
  }
  // DIE LAGE (jede Disziplin, jeden Takt oder Durchgang): `leistung(u)` = was er bisher geliefert hat, null = noch nichts zu messen (dann zaehlt er nirgends mit);
  // `anteil` = so viel vom Spiel ist vorbei (0..1); `stand` = [Punkte Seite 0, Seite 1] in `seiten`-Reihenfolge der Disziplin. `dt` = Zuschauersekunden seit dem letzten Mal.
  function dsLage(d,dt,{anteil,leistung,stand}){
    if(!d||!d.frustAn||!(anteil>=DSF.ab)||!(dt>0))return;
    const zeilen=[], seite=new Map();
    let lAll=0, eAll=0;
    for(const f of d.figuren.values()){
      const l=leistung(f.u);
      if(l==null||!(f.eig>0))continue;
      const z={f, l:Math.max(0,l)};
      zeilen.push(z); lAll+=z.l; eAll+=f.eig;
      let s=seite.get(f.seite); if(!s)seite.set(f.seite,s={l:0,e:0,n:0});
      s.l+=z.l; s.e+=f.eig; s.n++;
    }
    if(!(lAll>0)||!(eAll>0))return;
    const quote=(l,e)=>(l/lAll)/(e/eAll);
    for(const z of zeilen){
      const f=z.f, s=seite.get(f.seite), q=quote(z.l,f.eig);
      if(f.raus||f.aufgegeben||dsVomPlatz(d,f.u))continue;
      const A=DSF.allein, S=DSF.selbst;
      const vorn=stand&&stand[f.seite]!=null?stand[f.seite]>=stand[1-f.seite]:false;
      if(q>=A.eigen&&!vorn&&s.n>1&&quote(s.l,s.e)<=A.team&&quote(s.l-z.l,s.e-f.eig)<=A.rest){
        // Wen er dafuer ansieht: den, der am weitesten hinter seiner Eignung liegt.
        let schwach=null, wert=1e9;
        for(const y of zeilen)if(y!==z&&y.f.seite===f.seite&&!y.f.raus&&!y.f.aufgegeben&&!dsVomPlatz(d,y.f.u)){ const r=quote(y.l,y.f.eig); if(r<wert){ wert=r; schwach=y.f.u; } }
        dsFrustMelde(d,f.u,A.jeS*dt,"allein",schwach);
      } else if(q<=S.eigen&&anteil>=S.ab&&!vorn)dsFrustMelde(d,f.u,S.jeS*dt,"selbst",null);
    }
  }
  // PATZER (jede Disziplin): `u` hat gerade etwas Entscheidendes verbockt. `eng` und `spaet` heben das Gewicht. Sauer wird der Mitspieler, dem es am meisten
  // ausmacht; ein Antreiber geht stattdessen hin und baut ihn auf.
  function dsPatzer(d,u,{eng,spaet}={}){
    if(!d||!d.frustAn)return;
    const F=dsVon(d,u); if(!F)return;
    const P=DSF.patzer, menge=P.grund+P.lage*(eng&&spaet?1:eng||spaet?0.35:0);
    let sauer=null, bv=-1e9;
    for(const f of d.figuren.values()){
      if(f.seite!==F.seite||f.u===u||f.raus||f.aufgegeben)continue;
      const v=f.frust+f.reizbar*dsFrustFaktor(d,f,u)/2;
      if(v>bv){ bv=v; sauer=f; }
    }
    // Je Team zaehlen nur die ersten Patzer: danach hat man sich daran gewoehnt.
    const n=d.patzer.get(F.seite)||0;
    d.patzer.set(F.seite,n+1);
    if(sauer&&n<DSF.patzer.jeTeam)dsFrustMelde(d,sauer.u,menge,"patzer",u);
    if(d.aufbauSeiten.has(F.seite))return;
    for(const f of d.figuren.values()){
      if(f===sauer||f.seite!==F.seite||f.u===u||f.reaktion!=="antreiber"||!dsFrustFrei(d,f.u))continue;
      if(dsAbstand(d.c.ort,f.u,u)>(d.c.rufM??DS.rufM))continue;
      if(d.rr()>=DSF.aufbauChance)continue;
      d.aufbauSeiten.add(F.seite);
      dsFrustWunsch(d,f.u,u,{typ:"aufbau"});
      return;
    }
  }
  const dsFrustFrei=(d,u)=>dsBereit(d,u)&&!d.wuensche.has(u)&&!dsAufgegeben(d,u);
  function dsFrustWunsch(d,u,ziel,frust){ d.wuensche.set(u,{art:"hin", gegner:ziel, hinter:null, t:0, frust}); }
  // Was einer tut, wenn der Frust eine Stufe erreicht (aus dsFrustTakt).
  function dsFrustHandeln(d,f,e){
    const w=f.frustWegen, G=w!=null?dsVon(d,w):null, eigen=!!G&&G!==f&&G.seite===f.seite&&!G.raus&&!G.aufgegeben&&!dsVomPlatz(d,w);
    if(e.reaktion==="abwinken"){
      e.ende="abgewinkt";
      if(d.abwinks>=DSF.abwinkJeSpiel)return;
      d.abwinks++; dsGeste(d,f.u,eigen?w:null,"abwinken"); dsZeichen(d,f.u,"winkt ab","#e9dfc8"); dsMelde(d,"abwinken",f.u,null,f.name+" winkt genervt ab.");
    } else if(e.reaktion==="rueckzug"){
      e.ende="still"; dsZeichen(d,f.u,"…","#b9c0d0"); dsMelde(d,"rueckzug",f.u,null,f.name+" sagt gar nichts mehr.");
    } else if(e.reaktion==="aufbauen"){
      // Der Antreiber macht aus seinem Frust einen Weckruf an den, um den es geht.
      if(eigen)dsFrustWunsch(d,f.u,w,{typ:"aufbau", e}); else e.ende="geschluckt";
    } else if(e.reaktion==="aufgeben"&&d.c.aufgeben===false){
      dsFrustSolo(d,f,e);   // die Disziplin kennt kein Hinsetzen (Showcase: der eigene Act kommt noch)
    } else if(e.reaktion==="aufgeben"){
      e.ende="aufgegeben"; f.aufgegeben=true; f.liegt=true; d.wuensche.delete(f.u);
      dsZeichen(d,f.u,"gibt auf","#e5484d"); dsMelde(d,"aufgeben",f.u,null,f.name+" setzt sich hin und gibt auf.",{gross:true});
    } else {
      const alleinGeht=d.c.alleingang!==false;
      if(e.reaktion==="alleingang"){
        if(alleinGeht&&(!eigen||d.rr()>=DSF.remplerAnteil)){
          f.alleingang=true; e.ende="alleingang";
          dsZeichen(d,f.u,"Ich mach das allein!","#ff9a3d"); dsMelde(d,"alleingang",f.u,null,f.name+" spielt ab jetzt nur noch für sich.",{gross:true});
        } else if(eigen)dsFrustWunsch(d,f.u,w,{typ:"eigenrempler", e, grund:e.grund});
        else dsFrustSolo(d,f,e);
      } else if(eigen)dsFrustWunsch(d,f.u,w,{typ:"zoff", e, grund:e.grund});
      else dsFrustSolo(d,f,e);
      dsFrustBeruhiger(d,f,w);
    }
  }
  // Ohne eigenen Mann als Ziel trifft es das Geraet (oder die Luft).
  function dsFrustSolo(d,f,e){
    e.ende="solo"; f.wutBis=d.t+DSF.wutS;
    dsZeichen(d,f.u,DSF.solo,"#ff9a3d"); dsMelde(d,"wut",f.u,null,f.name+" lässt den Frust raus.",{gross:true});
    dsKosten(d,f.u,"zoff",DSF.wutS,false);
  }
  // Ein Freund, ein Antreiber oder der Kapitaen geht dazwischen, bevor oder waehrend es kracht.
  function dsFrustBeruhiger(d,f,wegen){
    for(const h of d.figuren.values()){
      if(h===f||h.seite!==f.seite||h.u===wegen||!dsFrustFrei(d,h.u))continue;
      if(!(h.reaktion==="antreiber"||(h.p&&h.p.kap)||sozWertVon(h.p,f.name)>=SOZ.schwelle))continue;
      if(dsAbstand(d.c.ort,h.u,f.u)>(d.c.rufM??DS.rufM))continue;
      if(d.rr()>=DSF.beruhigenChance)continue;
      dsFrustWunsch(d,h.u,f.u,{typ:"ruhig"});
      return;
    }
  }
  function dsFrustBegegnung(d,art,a,b,abstandM,grund){
    d.begegnungen.push({art, a:dsVon(d,a).name, b:dsVon(d,b).name, abstandM:+abstandM.toFixed(2), grund:grund||null});
  }
  // Er ist da (beide nah, Ziel frei): jetzt kracht es, oder er beruhigt.
  function dsFrustAnkunft(d,u,w){
    const F=w.frust, v=w.gegner, A=dsVon(d,u), B=dsVon(d,v), abstandM=dsAbstandM(d,u,v);
    if(d.c.streitOk&&!d.c.streitOk(u,v)){ dsFrustVerpufft(d,u,w); return; }
    d.wuensche.delete(u);
    if(F.typ==="ruhig"||F.typ==="aufbau"){
      if(B.raus||B.aufgegeben)return;
      const ruhig=F.typ==="ruhig";
      dsSzene(d,F.typ,u,v,DSF.dauer[F.typ],{spruch:ruhig?DSF.ruhig:DSF.aufbau});
      B.frust*=ruhig?DSF.beruhigenFrust:DSF.aufbauFrust; A.frust*=DSF.aufbauFrust;
      if(ruhig){
        B.alleingang=false;
        // Er war noch unterwegs zu seinem Mann: er laesst es sein.
        const x=d.wuensche.get(v); if(x&&x.frust&&(x.frust.typ==="zoff"||x.frust.typ==="eigenrempler")){ if(x.frust.e)x.frust.e.ende="beruhigt"; d.wuensche.delete(v); }
      }
      if(F.e)F.e.ende="aufgebaut";
      dsKosten(d,u,"zoff",DSF.dauer[F.typ],false);
      dsMelde(d,F.typ,u,v,ruhig?A.name+" legt "+B.name+" die Hand auf die Schulter.":A.name+" baut "+B.name+" wieder auf.");
      dsFrustBegegnung(d,"aufgerichtet",u,v,abstandM,A.frustGrund);
      dsEreignis(d,F.typ,u,v,{ausgang:"angenommen", abstandM});
      return;
    }
    const rempler=F.typ==="eigenrempler", grund=F.grund||"sonst";
    const s=dsSzene(d,F.typ,u,v,DSF.dauer[F.typ],{spruch:DSF.ruf[grund]||DSF.ruf.sonst, antwort:!rempler&&B.reizbar>=DSF.antwortAb?DSF.antwort:null});
    if(F.e)F.e.ende=rempler?"gerempelt":"geschrien";
    A.frust*=0.4;   // Dampf abgelassen
    dsKosten(d,u,"zoff",s.dauer,false); dsKosten(d,v,"zoff",s.dauer,rempler);
    if(rempler){
      B.benommenBis=d.t+DSF.remplerBenommenS; B.liegt=false;
      dsMelde(d,"eigenrempler",u,v,A.name+" rempelt "+B.name+" aus dem eigenen Team um!",{gross:true});
      // Streit im eigenen Team ist Sache des Teams, ein echter Stoss gibt hoechstens eine Ermahnung.
      if(dsKarte(d,u,"ermahnung","eigener-mann",v,null,true))dsMelde(d,"karte",u,v,"Der Schiri ermahnt "+A.name+".",{karte:"ermahnung"});
    } else dsMelde(d,"zoff",u,v,A.name+" schreit "+B.name+" an: „"+s.spruch+"“",{gross:true});
    if(chaWert(B.p,"NER")<DSF.unsicherNer){ dsKosten(d,v,"zoff",DSF.unsicherS,false); dsZeichen(d,v,"verunsichert","#b9c0d0"); }
    dsFrustBegegnung(d,rempler?"eigenrempler":"angebruellt",u,v,abstandM,grund);
    dsEreignis(d,F.typ,u,v,{ausgang:rempler?"gestossen":"angeschrien", grund, abstandM});
  }
  // Er kommt nicht hin: es bleibt beim Abwinken.
  function dsFrustVerpufft(d,u,w){
    d.wuensche.delete(u);
    const F=w.frust;
    if(!F.e)return;
    // Wer nur aufbauen wollte, laesst es still sein; sonst gilt dieselbe Obergrenze wie beim Abwinken.
    if(F.typ==="ruhig"||F.typ==="aufbau"){ F.e.ende="geschluckt"; return; }
    F.e.ende="abgewinkt";
    if(d.abwinks<DSF.abwinkJeSpiel){ d.abwinks++; dsGeste(d,u,w.gegner,"abwinken"); dsZeichen(d,u,"winkt ab","#e9dfc8"); dsMelde(d,"abwinken",u,null,dsVon(d,u).name+" winkt genervt ab."); }
  }
  // GESTEN ohne eigene Szene (reine Anzeige): das Abwinken. Es haelt niemanden auf und kostet nichts, es soll nur ohne Schrift zu erkennen sein.
  function dsGeste(d,u,zu,art){ d.gesten.push({u, zu:zu&&zu!==u?zu:null, art, von:d.t, bis:d.t+DSF.gesteS}); }
  const dsGesteVon=(d,u)=>d.frustAn&&d.gesten.find(g=>g.u===u&&d.t>=g.von&&d.t<g.bis)||null;
  const dsGesteJetzt=(d)=>d.frustAn&&d.gesten.find(g=>d.t>=g.von&&d.t<g.bis)||null;
  // Erst zum Mitspieler hin, Arm hoch; dann dreht er sich weg und wischt den Arm nach unten.
  function dsGestePose(g,t){
    const q=t-g.von;
    if(q<0.6)return {pose:"angriff", seit:q, prog:0.15+q*0.7, zu:g.zu, zittern:0, geste:g.art};
    return {pose:"angriff", seit:q, prog:Math.max(0.12,0.57-(q-0.6)*0.9), zu:g.zu, weg:true, zittern:0, geste:g.art, vor:-0.12};
  }
  // Wann beim Anschreien gerade gebruellt wird (Bild und Schallbogen lesen dieselbe Stelle).
  const dsFrustLaut=(t)=>t<0.8||(t>1.6&&t<2.4);
  // Posen der Frust-Szenen (dsPoseRoh, nur vorhandene Bewegungen). `vor` = Meter auf den anderen zu (negativ: von ihm weg).
  function dsFrustPose(s,u,zu){
    const ich=s.a===u, t=s.t;
    if(s.art==="zoff"){
      // Er beugt sich vor und fuchtelt; der andere zuckt zurueck.
      if(ich)return dsFrustLaut(t)?{pose:"angriff", seit:t, prog:0.2+0.4*Math.abs(Math.sin(t*9)), zu, vor:0.24+0.12*Math.sin(t*14), zittern:1.4}:{pose:"steh", seit:0, zu, vor:0.14, zittern:0.6};
      return (t>0.2&&t<0.85)||(t>1.8&&t<2.45)?{pose:"treffer", seit:0.3, prog:0.4, zu, vor:-0.22, zittern:0.5}:{pose:"steh", seit:0, zu, vor:-0.1, zittern:0};
    }
    if(s.art==="eigenrempler"){
      // Anlauf, Stoss, der andere liegt und steht wieder auf.
      if(ich)return {pose:"angriff", seit:t, prog:t<0.35?t/0.6:0.6, zu, vor:t<0.5?0.5*Math.sin(Math.PI*t/0.5):0.1, zittern:0};
      if(t<0.25)return {pose:"steh", seit:0, zu, zittern:0};
      const liegt=t<1.3;
      return {pose:"tod", seit:liegt?t-0.25:Math.max(0,0.35*(1-(t-1.3)/0.4)), zu, vor:-0.45*Math.min(1,(t-0.25)/0.3), zittern:0};
    }
    // Beruhigen und Aufbauen: er tritt heran und legt dem anderen die Hand an, der hoert auf zu beben.
    if(ich)return {pose:"angriff", seit:0.2, prog:0.34, zu, vor:0.2, zittern:0};
    return {pose:"steh", seit:0, zu, zittern:t<0.7?1.3:0};
  }
  const DS_FRUST_SZENEN=Object.freeze(["zoff","eigenrempler","ruhig","aufbau"]);
  // NACHLESE fuer die App (`begegnungen`, lib/beziehungen/begegnungen.ts): wer wen angeschrien, umgerempelt oder aufgerichtet hat (Namen, Abstand, Anlass).
  const dsNachleseNeu=()=>{ dsLetzte=null; };
  const dsNachlese=()=>dsLetzte&&dsLetzte.frustAn?dsLetzte.begegnungen.map(e=>({...e})):[];
  // Zaehlung fuer Messung und Pruefung: die Ausbrueche und Begegnungen des zuletzt gebauten Spiels.
  function dsFrustStand(){
    const d=dsLetzte; if(!d)return null;
    return {frustAn:d.frustAn, ausbrueche:d.ausbrueche.map(e=>({...e})), begegnungen:d.begegnungen.map(e=>({...e})),
      meldungen:d.protokoll.filter(e=>["abwinken","zoff","eigenrempler","ruhig","aufbau","wut","alleingang"].includes(e.art)).map(e=>[Math.round(e.t),e.art,e.a,e.b]),
      figuren:[...d.figuren.values()].map(f=>({name:f.name, seite:f.seite, frust:Math.round(f.frust), reizbar:Math.round(f.reizbar), reaktion:f.reaktion, eig:f.eig, mo:f.p&&f.p.mo, cw:!!(f.p&&f.p.cw)}))};
  }
