  // ===================================================================================
  // DIE GROSSE STAFFEL: GELAENDE-RUNDKURS (20.12., Stempel `staffelStrecke` = "gelaende", lib/resolve/staffel-strecke.ts).
  //
  // Chris 19.12.: keine Hindernisse, aber verschiedenes Terrain, bergauf und bergab, mal breiter, mal enger, damit um Positionen gekaempft wird; wer von der
  // Strecke abgedraengt wird, ist neben der Strecke deutlich langsamer und muss sich behaupten.
  //
  // WAS DIESES MODUL IST: nur das PROFIL des Rundkurses als reine Funktionen der Rennsaat (kein rr(), kein Math.random, eigener Strom wie `S.zufall`):
  //   * Hoehe (Meter) und Steigung (Anteil) entlang der Strecke: zwei Huegel, in der Wechselgasse und vor/hinter der Linie flach (der Wechsel bleibt, wie er ist);
  //   * Breite: zwei Engstellen (halbe Breite bis auf rund 2 m) und zwei weite Stellen (bis rund 4,7 m), glatt ineinander uebergehend;
  //   * Belag: Kies, Schlamm, Sand je ein Abschnitt (Reihenfolge je Rennen aus der Saat), mit Wirkung auf Tempo und Puste (Wendigkeit mildert);
  //   * leicht versetzte Wegpunkte (Kurve und Laenge etwas anders je Rennen, die Wechselgerade bleibt unberuehrt).
  // Die WIRKUNG im Rennen (Tempo, Puste, Abdraengen, mehr Kontaktversuche an Engstellen) steht in 84-02 (`sgGelWirkung`, `sgKontakt`); die ZEICHNUNG in 84-03.
  // Ohne den Stempel baut `staffelGrossKurs()` den alten Kurs und kein Byte der Rechnung aendert sich (Fingerabdruck und Hash der alten Staffel bleiben).
  //
  // WAS NICHT: keine Hindernisse, keine Fallen, kein neuer Kontakt-Weg. Abdraengen ist die Folge eines ECHTEN Ellbogens des Kontakt-Reglers (20-02) bei echter Naehe
  // (hoechstens SG.kontaktM = 1,4 m); ohne Kontakt schiebt niemand jemanden aus der Spur.
  // ===================================================================================
  const SGG=Object.freeze({
    ds:0.5,
    // Anzeige: Bildpunkte je Meter Hoehe (nur Zeichnung); Gelaende neben der Strecke, in dem man noch laufen kann (Meter)
    vis:80, offBreit:2.4,
    // Felsenwand an den Engstellen: dort ist neben dem Weg nur noch wandBreit Meter bis zu den Felsen (Kante der Rechnung = Innenkante der Felsen im Bild); wer dagegen gestossen wird, prallt auf
    wandBreit:1.1, wandEng:0.4,
    // Aufprall: Tempo sofort auf diesen Anteil, danach benommen (Dauer s, Tempo-Anteil); Sturz mit Wahrscheinlichkeit aus Tempo und Wendigkeit (Dauer s)
    prallV:0.3, benommenS:1.2, benommenV:0.55, sturzS:1.5, sturzP0:0.25, sturzPV:0.3, sturzPWen:0.25,
    // Wirkung: neben der Strecke nur dieser Anteil des Tempos, und diese Puste-Mehrkosten
    vOff:0.55, zehrOff:1.25,
    // Steigung: bergauf bremst (Stehvermoegen und Zug mildern), bergab traegt (Wendigkeit nutzt es); Puste bergauf mehr, bergab weniger
    bergaufV:0.9, bergabV:0.45, bergaufZ:2.2, bergabZ:1.0, gradMax:0.22,
    // Belag: Tempo-Anteil und Puste-Mehrkosten (Kies, Schlamm, Sand); Wendigkeit mildert den Abzug um bis zu die Haelfte
    belag:Object.freeze([{name:"fest",v:1,z:1},{name:"kies",v:0.955,z:1.05},{name:"schlamm",v:0.87,z:1.22},{name:"sand",v:0.9,z:1.15}]),
    // Engstelle: Kontaktversuche je Zeit bis zu dieser Mehrung; Kontakt-Mehrung gilt nur, wo wirklich Gedraenge herrscht (blockiert)
    engKontakt:1.9,
    // Abdraengen: Seitenstoss nach einem Ellbogen (m), Dauer (s)
    stossMin:1.0, stossMax:2.2, stossS:0.5,
    // Rennlaenge: die Steigungen kosten im Schnitt Zeit; die Grundgeschwindigkeit wird so angehoben, dass die Renndauer der alten Strecke entspricht
    vFaktor:1.04
  });
  let sgBannerAus=false;   // true nur waehrend eines Kontaktversuchs im Gelaende-Rundkurs: 70-01 feed() zeigt dann das grosse REMPLER-Banner nicht (die Einblendungen der Regie 84-05 melden es, je Kette eine)
  let sgGelHebel=null;   // Messhebel window.__arena.staffelGross.gelaende(true|false|null)
  function sgGelaendeAn(){
    if(sgGelHebel!=null)return !!sgGelHebel;
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.staffelStrecke;
    return f==="gelaende";
  }
  function sgGelRnd(saat){
    let z=(normalisiereSaat(saat==null?1:saat)^0x47454c41)>>>0;
    return ()=>{ z=(z+0x6D2B79F5)>>>0; let a=z; a=Math.imul(a^(a>>>15),a|1); a^=a+Math.imul(a^(a>>>7),a|61); return ((a^(a>>>14))>>>0)/4294967296; };
  }
  // Versetzte Wegpunkte: die ersten vier (die Wechselgerade) bleiben, alle anderen wandern um hoechstens +-3,6 m.
  function sgGelWegpunkte(saat,wp){
    const R=sgGelRnd(saat^0x1f2e3d), aus=[];
    wp.forEach((p,i)=>{ if(i<4)aus.push([p[0],p[1]]); else aus.push([p[0]+(R()-.5)*5.6,p[1]+(R()-.5)*5.6]); });
    return aus;
  }
  // Das Profil. `len` = Laenge des Rundkurses, `gasse` = {von,bis}, `basisHalb` = halbe Grundbreite.
  function sgGelaendeBauen(len,saat,gasse,basisHalb){
    const R=sgGelRnd(saat), DS=SGG.ds, N=Math.ceil(len/DS)+1, gM=(gasse.von+gasse.bis)/2, gH=(gasse.bis-gasse.von)/2;
    // frei: 0 in und nahe der Wechselgasse (dort bleibt alles flach, fest und weit), 1 ab 11 m dahinter
    const frei=(s)=>sgSm((Math.abs(sgWrapD(s,gM,len))-gH-4)/6);
    const a=gasse.bis+10, b=len+gasse.von-10, nutz=b-a;
    const at=(f,j)=>a+nutz*f+(R()-.5)*2*j;
    const glocke=(x,w)=>Math.abs(x)>=w?0:0.5*(1+Math.cos(Math.PI*x/w));
    const trapez=(x,halb,rampe)=>{ const q=Math.abs(x); return q<=halb?1:q>=halb+rampe?0:sgSm(1-(q-halb)/rampe); };
    const huegel=[
      {c:at(.2,4), w:20+R()*6, A:1.7+R()*.5, art:"anstieg"},
      {c:at(.64,4), w:15+R()*6, A:1.4+R()*.5, art:"anstieg"}
    ];
    const engstellen=[
      {c:at(.42,4), halb:5+R()*2, rampe:6, tief:1.45+R()*.25},
      {c:at(.88,3), halb:5+R()*2, rampe:6, tief:1.45+R()*.25}
    ];
    const weit=[
      {c:at(.1,3), halb:5+R()*3, rampe:7, plus:0.9+R()*.3},
      {c:at(.76,3), halb:5+R()*3, rampe:7, plus:0.9+R()*.3}
    ];
    // Belag: drei Abschnitte, Reihenfolge der Arten aus der Saat; je 15 bis 22 m
    const arten=[1,2,3]; for(let i=2;i>0;i--){ const j=Math.floor(R()*(i+1)); const t=arten[i]; arten[i]=arten[j]; arten[j]=t; }
    const belagAbschn=[.16,.50,.82].map((f,i)=>{ const l=15+R()*7, c=at(f,3); return {art:arten[i], s0:c-l/2, s1:c+l/2}; });
    const hoehe=new Float32Array(N), dBreite=new Float32Array(N), eng=new Float32Array(N), bel=new Uint8Array(N), belV=new Float32Array(N), belZ=new Float32Array(N);
    for(let i=0;i<N;i++){
      const s=i*DS, f=frei(s); let h=0, d=0, e=0;
      for(const q of huegel)h+=q.A*glocke(sgWrapD(s,q.c,len),q.w);
      for(const q of engstellen){ const t=trapez(sgWrapD(s,q.c,len),q.halb,q.rampe); d-=q.tief*t; e=Math.max(e,t); }
      for(const q of weit)d+=q.plus*trapez(sgWrapD(s,q.c,len),q.halb,q.rampe);
      hoehe[i]=h*f; dBreite[i]=d*f; eng[i]=e*f;
      let code=0; for(const q of belagAbschn){ if(s>=q.s0&&s<=q.s1)code=q.art; }
      bel[i]=code*(f>0.5?1:0);
    }
    // Belag weich: die Wirkung geht ueber 3 m ineinander (Anzeige schneidet scharf)
    for(let i=0;i<N;i++){ let v=0,z=0,n=0; for(let k=-3;k<=3;k++){ const c=SGG.belag[bel[(i+k+N-1)%(N-1)]]; v+=c.v; z+=c.z; n++; } belV[i]=v/n; belZ[i]=z/n; }
    const wrapI=(s)=>{ const q=((s%len)+len)%len/DS, i=Math.min(N-2,Math.floor(q)); return {i,t:q-i}; };
    const lin=(arr,s)=>{ const {i,t}=wrapI(s); return arr[i]+(arr[i+1]-arr[i])*t; };
    const grad=(s)=>sgKl((lin(hoehe,s+1.5)-lin(hoehe,s-1.5))/3,-SGG.gradMax,SGG.gradMax);
    // Abschnittsliste fuer Anzeige und Karte
    const abschnitte=[];
    for(const q of huegel)abschnitte.push({art:q.art,c:q.c,w:q.w,A:q.A});
    for(const q of engstellen)abschnitte.push({art:"engstelle",c:q.c,halb:q.halb,rampe:q.rampe,tief:q.tief});
    for(const q of weit)abschnitte.push({art:"weit",c:q.c,halb:q.halb,rampe:q.rampe,plus:q.plus});
    for(const q of belagAbschn)abschnitte.push({art:SGG.belag[q.art].name,s0:q.s0,s1:q.s1,code:q.art});
    return {len, vis:SGG.vis, basisHalb, hoeheM:(s)=>lin(hoehe,s), steigung:grad, dBreite:(s)=>lin(dBreite,s), eng:(s)=>lin(eng,s),
      // Breite des begehbaren Gelaendes neben der Wegkante (Rechnung) und Wandanteil 0..1 (1 = Felsenwand)
      wand:(s)=>Math.max(0,Math.min(1,lin(eng,s)/SGG.wandEng)),
      offBreit:(s)=>{ const w=Math.max(0,Math.min(1,lin(eng,s)/SGG.wandEng)); return SGG.offBreit-(SGG.offBreit-SGG.wandBreit)*w; },
      belagBei:(s)=>{ const {i}=wrapI(s); const code=bel[i]; return {code, name:SGG.belag[code].name, v:belV[i], z:belZ[i]}; },
      huegel, engstellen, weit, belagAbschn, abschnitte, frei};
  }
