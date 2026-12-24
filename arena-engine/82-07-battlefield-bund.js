  // ===================================================================================
  // BATTLEFIELD-BUND (23.12.) -- Einnahme durch Ueberzahl, Buendnisse auf Zeit und Verrat.
  //
  // Zwei Ursachen fuer Spiele mit zwei oder mehr Teams ohne Punkte: an einem Ort mit zwei Teams wurde nur gekaempft und nie
  // eingenommen, und einen fremden Ort zu drehen dauerte sechsmal so lang wie einen neutralen. Dazu kam eine volle Mitte.
  // Die Regel (Konzept docs/design/battlefield-varianten-15-12.md, Variante A):
  //   1) UEBERZAHL: wer an einem umkaempften Ort deutlich staerker dasteht (Zahl der Kaempfer, gewichtet mit Haltung und
  //      Eignung), fuellt den Balken, um so schneller, je groesser der Abstand ist. Gleich stark = niemand.
  //   2) BUND: fuehrt ein Team klar, verbuenden sich die beiden schwaechsten auf Zeit gegen es. Verbuendete greifen sich
  //      nicht an, zaehlen am Ort als eine Seite und lassen sich ihre Orte.
  //   3) VERRAT: ein Verbuendeter darf den Pakt brechen (Gelegenheit: beide am selben Ort). Der Verraeter sticht zu, der
  //      Pakt ist vorbei, das Opfer sucht eine Weile Rache, und diese zwei Teams verbuenden sich nicht wieder.
  //   4) Ab `ortVoll` Figuren wird ein Ort weniger lohnend, damit sich nicht alles in der Mitte draengt.
  // Die Regel gilt nur mit Stempel (`seasonState.battlefieldBund`, lib/resolve/battlefield-bund.ts): Umschlag
  // `formatByDisciplineId.battlefieldBund="an"` bzw. Event-Option `bund:"an"`, und nur im Format "domination5frei" mit drei
  // oder vier Teams. Ohne sie rechnet bfd5Gefecht Zeichen fuer Zeichen wie vorher. Kein neues Feld an Kaempfern oder Orten.
  // ===================================================================================
  let BFB_EXPLIZIT=null, BFB_LAUF=null;
  function bfbAktiv(){
    if(BFB_EXPLIZIT!=null)return BFB_EXPLIZIT==="an";
    if(BFB_LAUF!=null)return BFB_LAUF==="an";
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.battlefieldBund;
    return f==="an";
  }
  // Zeiten in Takten zu 2 s. `ueberAb`: so viel staerker (Anteil der eigenen Staerke) muss die fuehrende Seite sein.
  // `drehBedarf`: ersetzt den Wert aus BF_D5F. `vorsprung*`: Punktabstand, ab dem sich die Schwaechsten verbuenden.
  const BFB_GRUND=Object.freeze({
    punkteZumSieg:245, ueberAb:0.12, ueberTempo:1, drehBedarf:3, ortVoll:4, gedraenge:1.2,
    start:8, minRest:8, dauer:14, pause:6, maxPakte:2, vorsprung:12, jagd:1.5, fokus:0.65,
    verratAb:4, verratSpielraum:6, verratP:0.11, verratWucht:1.8, rache:8
  });
  let BFB=JSON.parse(JSON.stringify(BFB_GRUND));
  const BFB_ZWECK=Object.freeze({verrat:17, fokus:18});
  // Der Stand eines Gefechts: laufender Pakt, Ende des letzten, Anzahl, wer an wem Rache nimmt.
  function bfbNeu(){ return {pakt:null, ende:-99, zahl:0, rache:new Map(), bruch:new Set()}; }
  const bfbPaar=(a,b)=>Math.min(a,b)*16+Math.max(a,b);
  const bfbPartner=(st,side)=>!st||!st.pakt?null:st.pakt.a===side?st.pakt.b:st.pakt.b===side?st.pakt.a:null;
  const bfbFreund=(st,a,b)=>a===b||bfbPartner(st,a)===b;
  // Die Sicht eines Takts auf den Pakt (fuer das Protokoll und die Anzeige).
  const bfbStand=(st)=>st.pakt?{a:st.pakt.a, b:st.pakt.b, gegen:st.pakt.gegen, bis:st.pakt.bis}:null;
  const bfbRang=(punkte)=>punkte.map((_,s)=>s).sort((a,b)=>punkte[b]-punkte[a]||a-b);
  // Vor der Zielwahl: Pakt ablaufen lassen oder schliessen, dann ueber den Verrat entscheiden. Rueckgabe: der
  // Verratsangriff {A, ziel} dieses Takts oder null (er loest den Pakt erst auf, wenn er sitzt, s. bfbVerraten()).
  function bfbVorZielwahl(st,t,takte,punkte,kaempfer,wurf,ereignisse){
    const V=BFB;
    if(st.pakt&&t>=st.pakt.bis){ ereignisse.push({typ:"bundende", a:st.pakt.a, b:st.pakt.b}); st.pakt=null; st.ende=t; }
    if(!st.pakt){
      if(t<V.start||t>takte-V.minRest||st.zahl>=V.maxPakte||t-st.ende<V.pause)return null;
      const rang=bfbRang(punkte);
      if(rang.length<3||punkte[rang[0]]-punkte[rang[1]]<V.vorsprung)return null;
      // Die beiden schwaechsten Verfolger, die sich noch trauen: nach einem Verrat gibt es zwischen diesen zwei Teams in
      // diesem Spiel keinen Bund mehr (dann ein anderes Paar, sonst keiner).
      const rest=rang.slice(1);
      let paar=null;
      for(let i=rest.length-1;i>0&&!paar;i--)for(let j=i-1;j>=0&&!paar;j--)if(!st.bruch.has(bfbPaar(rest[i],rest[j])))paar=[rest[i],rest[j]];
      if(!paar)return null;
      const [a,b]=paar.sort((x,y)=>x-y);
      st.pakt={a,b,gegen:rang[0],seit:t,bis:t+V.dauer}; st.zahl++;
      ereignisse.push({typ:"bund", a, b, gegen:rang[0], bis:st.pakt.bis});
      return null;
    }
    if(t-st.pakt.seit<V.verratAb)return null;
    const fuehrt=bfbRang(punkte)[0];
    for(const side of [st.pakt.a,st.pakt.b]){
      const opfer=bfbPartner(st,side);
      // Motiv: selbst nicht (mehr) deutlich vor dem Partner, oder der Gegner fuehrt nicht mehr.
      if(punkte[side]>punkte[opfer]+V.verratSpielraum&&fuehrt===st.pakt.gegen)continue;
      const da=kaempfer.filter(k=>!k.raus&&k.side===side&&k.ort!=null&&kaempfer.some(x=>!x.raus&&x.side===opfer&&x.ort===k.ort));
      if(!da.length||wurf(8000+side,t,BFB_ZWECK.verrat)>=V.verratP)continue;
      const A=da.slice().sort((x,y)=>y.eig-x.eig||x.idx-y.idx)[0];
      const ziel=kaempfer.filter(x=>!x.raus&&x.side===opfer&&x.ort===A.ort).sort((x,y)=>x.stand/x.stand0-y.stand/y.stand0||x.idx-y.idx)[0];
      return {A,ziel};
    }
    return null;
  }
  // Der Stich hat gesessen: Pakt vorbei, das Opfer-Team merkt sich den Verraeter.
  function bfbVerraten(st,t,A,ziel){ st.pakt=null; st.bruch.add(bfbPaar(A.side,ziel.side)); st.ende=t; st.rache.set(ziel.side,{auf:A.side,bis:t+BFB.rache}); }
  // Zielwahl eines Kaempfers: Verbuendete sind keine Gegner; Rache und Jagd auf den Fuehrenden gehen vor (nach Los).
  function bfbZiele(st,A,feinde,t,wurf){
    const offen=feinde.filter(B=>!bfbFreund(st,A.side,B.side));
    if(!offen.length||wurf(A.idx,t,BFB_ZWECK.fokus)>=BFB.fokus)return offen;
    const r=st.rache.get(A.side);
    const gegen=r&&t<r.bis?r.auf:st.pakt&&bfbPartner(st,A.side)!=null?st.pakt.gegen:null;
    if(gegen==null)return offen;
    const l=offen.filter(B=>B.side===gegen);
    return l.length?l:offen;
  }
  // EINNAHME DURCH UEBERZAHL: wer an diesem Ort den Balken fuellt. Verbuendete zaehlen als ein Lager. Rueckgabe
  // {s, eigene, tempo} oder null (gleich stark, nur Stoeren). `eig` = Tempofaktor nach Eignung (BF_D5F.erobernEig).
  function bfbOrt(st,da,besitz,eig){
    if(!da.length)return null;
    const lager=new Map();
    for(const k of da){
      const id=st.pakt&&(k.side===st.pakt.a||k.side===st.pakt.b)?st.pakt.a:k.side;
      let l=lager.get(id); if(!l)lager.set(id,l={id, list:[], macht:0, je:new Map()});
      const m=eig(k)*(0.5+0.5*Math.max(0,k.stand)/k.stand0);
      l.list.push(k); l.macht+=m; l.je.set(k.side,(l.je.get(k.side)||0)+m);
    }
    const r=[...lager.values()].sort((a,b)=>b.macht-a.macht||a.id-b.id);
    const vor=r.length>1?(r[0].macht-r[1].macht)/Math.max(1e-9,r[0].macht):1;
    if(r.length>1&&vor<BFB.ueberAb)return null;
    const s=besitz!=null&&r[0].je.has(besitz)?besitz:[...r[0].je].sort((a,b)=>b[1]-a[1]||a[0]-b[0])[0][0];
    // Ein Ort des Verbuendeten bleibt dessen Ort.
    if(besitz!=null&&besitz!==s&&bfbFreund(st,besitz,s))return null;
    return {s, eigene:r[0].list, tempo:r.length>1?BFB.ueberTempo*Math.min(1,0.25+vor):1};
  }
