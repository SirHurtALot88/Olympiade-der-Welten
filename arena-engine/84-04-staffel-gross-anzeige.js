  // ===================================================================================
  // DIE GROSSE STAFFEL (Variante D), SCHEIBE 3: DIE ANZEIGE (18.12.).
  // Bau: docs/design/staffel-gross-bau-18-12.md (Abschnitt "Scheibe 3"), Mockup: public/mockups/staffel-varianten-15-12.html (Reiter D: Rangturm #rang.gross, Karte #karteBox,
  // Einblendungen "tag"), Regie und Daten: 84-05.
  //
  // NUR ANZEIGE. Haengt als `sgz.anzeige` an den Zeichner aus 84-03 (Haken dort: Kamera, Zeichnen, Messbild, Start/Stopp) und besteht aus
  //   Rangturm      links: alle Plaetze live (2 bis 20 Teams; Zeilenhoehe und Schrift schrumpfen bei Bedarf mit der Teamzahl (bis 20 Zeilen passen bei jeder Fenstergroesse ohne Scrollen); Viertel-Trennlinien nur bei durch vier teilbarer Teamzahl ab 8), (Platz, Teamfarbe, Kuerzel, Name, Abstand zur Spitze, "+1 Runde" rot fuer Ueberrundete, Punkte dieses Platzes, Bilanz-Eintrag; "–" bei Teamzahlen ohne festgelegte Leiter),
  //                 eigenes Team golden umrandet (Option `eigenesTeam` des Hakens: die Engine kennt im Pod nur Heim/Gast, nicht "mein Team"), Klick auf eine Zeile = die
  //                 Kamera folgt diesem Team (freier Modus), der kleine "Regie"-Knopf kehrt zurueck. Erklaerungen nur als Tooltip (title), nie als Fliesstext.
  //   Mini-Karte    oben rechts: der Kurs, alle Teams als Punkte, das eigene groesser, das Sichtfenster der Kamera als Rahmen.
  //   Regie-Chips   oben Mitte: die Einstellung und ihr Grund (Tooltip); die Ansage "gleich: Schnitt -> ..." eine Sekunde vor jedem harten Schnitt; das zweite Geschehen
  //                 (kleines Fenster der Kern-Regie) als Chip, Klick = Kamera dorthin.
  //   Einblendungen auf der Leinwand an der Bodenstelle des Geschehens (Tags aus den Motor-Ereignissen, 84-05), animiert, ernst im Ton.
  // DOM wird hoechstens 4 mal je Sekunde gesetzt (nur geaenderte Zellen), die Karte 10 mal; kein :has(), keine Schrift je Bild, kein Weichzeichner.
  // Schrift: Barlow Condensed (--schrift-zahl) fuer Zahlen und Labels wie im Mockup, RaniraSeason (--schrift-haus) fuer Platznummern und Ueberschrift.
  // Kein rr(), kein Zufall, keine Felder an Laeufer- oder Spielerobjekten (Fingerabdruck unveraendert).
  // ===================================================================================
  const SGA_CSS=`
.sga{position:fixed;inset:0;z-index:99999;pointer-events:none;color:#eef2f8;font-family:var(--schrift-zahl,"Barlow Condensed","Roboto Condensed","Arial Narrow",sans-serif);-webkit-font-smoothing:antialiased}
.sga.im-host{position:absolute;inset:auto;z-index:auto;overflow:hidden}
.sga *{box-sizing:border-box}
.sga-t{position:absolute;background:rgba(8,11,17,.9);border:1px solid rgba(244,230,196,.30);border-radius:.55em}
.sga-rang{left:1em;top:1em;width:24em;padding:.55em .7em .6em;pointer-events:auto}
.sga h3{margin:0 0 .3em;font-size:.95em;font-weight:600;letter-spacing:.09em;text-transform:uppercase;color:#9aa7ba;white-space:nowrap}
.sga-zk{display:flex;justify-content:space-between;font-size:.82em;letter-spacing:.06em;text-transform:uppercase;color:#9aa7ba;padding:0 .3em .15em}
.sga-z{display:grid;grid-template-columns:1.5em .4em 2.5em 1fr auto 2.1em 1.9em;gap:.4em;align-items:center;padding:.09em .3em;border-top:1px solid rgba(244,230,196,.13);font-size:calc(1.02em*var(--zs,1));line-height:1.25;cursor:pointer;border-radius:.2em}
.sga-z.gr{border-top:2px solid rgba(244,230,196,.30)}
.sga-z:hover{background:rgba(244,230,196,.08)}
.sga-z .pl{font-family:var(--schrift-haus,"RaniraSeason",Georgia,serif);color:#f4e6c4;text-align:center}
.sga-z i{height:1.05em;border-radius:.15em;background:var(--tc,#888);display:block}
.sga-z i.m1{background:repeating-linear-gradient(180deg,var(--tc,#888) 0 .2em,#0a0d12 .2em .31em)}
.sga-z i.m2{background:linear-gradient(90deg,#f4e6c4 0 38%,var(--tc,#888) 38%)}
.sga-z b{font-weight:700}
.sga-z .nm{color:#9aa7ba;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:.95em}
.sga-z .ab{font-size:1em;font-weight:700;white-space:nowrap;font-variant-numeric:tabular-nums}
.sga-z.rd .ab{color:#ff6058}
.sga-z .pk{text-align:right;font-weight:700;color:#f0c35a;font-variant-numeric:tabular-nums}
.sga-z .pk.leer,.sga-z .bk.leer{color:#6d7a8d;font-weight:400}
.sga-z .bk{text-align:right;font-size:.9em;font-weight:600;color:#9aa7ba}
.sga-z.ich{background:rgba(240,195,90,.16);outline:1px solid #f0c35a}
.sga-z.fok{outline:1px dashed #f4e6c4;background:rgba(244,230,196,.10)}
.sga-karte{right:1em;top:1em;width:15em;padding:.45em .55em .35em}
.sga-karte h3{font-size:.9em;margin:0 0 .2em}
.sga .sga-karte canvas{width:100%;height:8.4em!important;aspect-ratio:auto!important;display:block;background:transparent!important}
.sga-regie{left:50%;top:1em;transform:translateX(-50%);display:flex;align-items:center;gap:.7em;padding:.28em .9em;font-size:.98em;color:#9aa7ba;white-space:nowrap;pointer-events:auto}
.sga-regie b{color:#f4e6c4;font-weight:600}
.sga-regie button{font:inherit;color:#1a1206;background:#f0c35a;border:0;border-radius:.3em;padding:.05em .7em;font-weight:700;cursor:pointer}
.sga-ansage{left:50%;top:3.6em;transform:translateX(-50%);padding:.25em .9em;font-size:1.05em;color:#1a1206;background:#f0c35a;border-color:#fff3cf;font-weight:700;white-space:nowrap}
.sga-fenster{left:50%;bottom:1.6em;transform:translateX(-50%);padding:.3em .9em;font-size:1em;color:#eef2f8;white-space:nowrap;cursor:pointer;pointer-events:auto;border-color:rgba(240,195,90,.55)}
.sga-fenster span{color:#9aa7ba;margin-right:.5em;text-transform:uppercase;letter-spacing:.08em;font-size:.85em}
`;
  const sga={R:null,S:null,root:null,rang:null,kopf:null,zeilen:[],karteBox:null,karte:null,karteTitel:null,regieChip:null,regieText:null,regieKnopf:null,ansage:null,fenster:null,
    zs:1,eigen:null,letztDom:-1e9,letztKarte:-1e9,kp:null,tagLast:0,aktiv:false,tipp:null,fensterZiel:null,em:16,links:0,u:1,dpr:1,masseT:0};

  // Punkte wie formatPunkte: deutsches Komma, ganze Zahlen ohne ",0" (4,5 / 4 / 3,5)
  const sgaKomma1=(v)=>{ const r=Math.round(v*10)/10; return Number.isInteger(r)?String(r):String(r).replace(".",","); };
  const sgaText=(el,t)=>{ if(el._t!==t){ el._t=t; el.textContent=t; } };
  const sgaTitel=(el,t)=>{ if(el._ti!==t){ el._ti=t; el.title=t; } };
  const sgaKlasse=(el,k)=>{ if(el._k!==k){ el._k=k; el.className=k; } };

  function sgaMasse(erzwingen){
    // u: Skalierung der Anzeige (Entwurfsmass 1920 x 1080); em: Bildpunkte der Leinwand je em
    // Im Arena-Modus (sgz.engine, Anschluss B1) ist die Leinwand #cv (1240 x 470 logisch) und die Anzeige haengt als Schicht genau darueber:
    // u aus der Groesse der Leinwand auf dem Schirm (Entwurfsmass 1920 x 700), em in Leinwandeinheiten (k = logische Bildpunkte je CSS-Pixel).
    let u, k=1, bw=window.innerWidth, bh=window.innerHeight, dpr=sgz.dpr||1;
    if(sgz.engine){
      const jetzt=performance.now();
      if(!erzwingen&&sga.masseT&&jetzt-sga.masseT<200&&sga.em>0)return;
      sga.masseT=jetzt; bw=sgz.cw; bh=sgz.ch;
      const cvE=document.getElementById("cv");
      if(cvE){
        const r=cvE.getBoundingClientRect(); if(r.width>50&&r.height>30){ bw=r.width; bh=r.height; }
        if(sga.root){ const st=sga.root.style, w=cvE.offsetWidth||bw, h=cvE.offsetHeight||bh; st.left=cvE.offsetLeft+"px"; st.top=cvE.offsetTop+"px"; st.width=w+"px"; st.height=h+"px"; }
      }
      k=sgz.cw/bw; dpr=Math.min(2,window.devicePixelRatio||1);
      u=Math.max(0.5,Math.min(bw/1920,bh/700));
    } else u=Math.max(0.5,Math.min(window.innerWidth/1920,window.innerHeight/1080));
    sga.u=u; sga.dpr=dpr; sga.em=16*u*(sgz.engine?k:dpr); sga.links=(1+24+0.6)*sga.em;
    if(sga.root){
      sga.root.style.fontSize=(16*u)+"px";
      // Rangturm-Zeilen skalieren mit der Teamzahl: 20 Zeilen muessen ohne Scrollen in 80 % der Fensterhoehe passen (Kopf und Rand etwa 3,8 em, Zeile etwa 1,52 em);
      // nie groesser als 1,0 (die Tafel ist 24 em breit, groessere Schrift kuerzte die Namen)
      const N=sga.S?sga.S.N:16, hEm=bh/(16*u);
      sga.zs=Math.max(0.5,Math.min(1,(0.8*hEm-3.8)/(1.52*N)));
      sga.root.style.setProperty("--zs",sga.zs.toFixed(3));
    }
  }
  // Trennlinien nur dort, wo Viertel sinnvoll sind: Teamzahl durch vier teilbar und mindestens 8 (Linie je N/4 Plaetze)
  // Trennlinien dort, wo sich der Bilanz-Eintrag aendert (16 Teams: Viertel, 20 Teams: 8/4/4/4); ohne Leiter wie bisher Viertel
  const sgaGrenze=(k,N)=>k>0&&(staffelGrossBilanz(1,N)!=null?staffelGrossBilanz(k,N)!==staffelGrossBilanz(k+1,N):(N>=8&&N%4===0&&k%(N/4)===0));
  const sgaBilanzText=(N)=>{ const t=[]; let von=1; for(let p=1;p<=N;p++){ if(p===N||staffelGrossBilanz(p,N)!==staffelGrossBilanz(p+1,N)){ t.push(von+" bis "+p+" als "+staffelGrossBilanz(p,N)); von=p+1; } } return "Platz "+t.join(", ")+"."; };

  function sgaBauen(S,o){
    if(!document.getElementById("staffelGrossAnStil")){ const st=document.createElement("style"); st.id="staffelGrossAnStil"; st.textContent=SGA_CSS; document.head.appendChild(st); }
    const root=document.createElement("div"); root.id="staffelGrossAn"; root.className="sga"; sga.root=root;
    // Arena-Modus: direkt hinter der Leinwand (im DOM VOR Score-Bug, Einlauf und Endstand: die liegen darueber); sonst vollflaechig im body
    { const cvE=sgz.engine?document.getElementById("cv"):null; if(cvE&&cvE.parentNode){ root.className="sga im-host"; cvE.parentNode.insertBefore(root,cvE.nextSibling); } else document.body.appendChild(root); }
    const N=S.N;
    const rang=document.createElement("div"); rang.className="sga-t sga-rang";
    const kopf=document.createElement("h3"); kopf.textContent="Rangturm · Runde 1 von "+SG.runden; rang.appendChild(kopf);
    const zk=document.createElement("div"); zk.className="sga-zk";
    const z1=document.createElement("span"); z1.textContent="Platz und Abstand"; z1.title="Platz und Abstand zur Spitze. Klick auf eine Zeile: die Kamera folgt diesem Team.";
    const z2=document.createElement("span"); z2.textContent="Punkte · Bilanz"; z2.title=staffelGrossPunkte(1,N)!=null?"Punkte, wenn es so ins Ziel geht. In der Bilanz zählt "+sgaBilanzText(N):"Für "+N+" Teams ist noch keine Punkte-Leiter festgelegt.";
    zk.appendChild(z1); zk.appendChild(z2); rang.appendChild(zk);
    sga.zeilen=[];
    for(let k=0;k<N;k++){
      const gr=sgaGrenze(k,N)?" gr":"";
      const z=document.createElement("div"); z.className="sga-z"+gr; z.dataset.platz=String(k+1);
      const c=[];
      for(const kl of ["pl","","b","nm","ab","pk","bk"]){ const e=document.createElement(kl==="b"?"b":(kl===""?"i":"span")); if(kl&&kl!=="b")e.className=kl; z.appendChild(e); c.push(e); }
      rang.appendChild(z); sga.zeilen.push({el:z,c,team:-1,gr});
    }
    root.appendChild(rang); sga.rang=rang; sga.kopf=kopf;
    rang.addEventListener("click",(ev)=>{ const z=ev.target.closest&&ev.target.closest(".sga-z"); if(!z)return; const r=sga.zeilen[(+z.dataset.platz||1)-1]; if(r&&r.team>=0)sgaFrei(sga.R.frei===r.team?null:r.team); });
    // Karte
    const kb=document.createElement("div"); kb.className="sga-t sga-karte";
    const kt=document.createElement("h3"); kt.textContent="Rundkurs, alle "+N+" Teams"; kb.appendChild(kt);
    const kc=document.createElement("canvas"); kb.appendChild(kc); root.appendChild(kb); sga.karteBox=kb; sga.karte=kc;
    // Regie-Chip, Ansage, zweites Geschehen
    const rg=document.createElement("div"); rg.className="sga-t sga-regie";
    const rt=document.createElement("span"); rg.appendChild(rt);
    const rk=document.createElement("button"); rk.type="button"; rk.textContent="Regie"; rk.title="Zurück zur Regie-Kamera"; rk.style.display="none"; rk.addEventListener("click",()=>sgaFrei(null)); rg.appendChild(rk);
    root.appendChild(rg); sga.regieChip=rg; sga.regieText=rt; sga.regieKnopf=rk;
    const an=document.createElement("div"); an.className="sga-t sga-ansage"; an.style.display="none"; root.appendChild(an); sga.ansage=an;
    const fe=document.createElement("div"); fe.className="sga-t sga-fenster"; fe.style.display="none";
    fe.addEventListener("click",()=>{ const q=sga.fensterZiel; if(!q)return; const u=sga.R.byId&&sga.R.byId.get(q); if(u)sgaFrei(u.seite); }); root.appendChild(fe); sga.fenster=fe;
    sgaMasse();
    // Karten-Polylinie (Iso-Einheiten wie die Kamera: sgzIso mit Versatz UND Bodenhoehe, damit Strich, Punkte und Sichtfenster dieselbe Lage haben; neu gerechnet, sobald das Relief der Welt steht)
    sga.kp=sgaKarteBahn(S);
    sga.eigen=Number.isInteger(o.eigenesTeam)?o.eigenesTeam:null;
  }

  // ---- Rangturm -------------------------------------------------------------------------------------------------------------
  function sgaRangturm(){
    const S=sga.S, R=sga.R, N=S.N, h=staffelGrossHudDaten(S,{namen:R.namen,farben:sgz.meta.map(m=>m.farbe)});
    sgaText(sga.kopf,"Rangturm · Runde "+h.runde+" von "+SG.runden);
    h.pod.teams.forEach((t,k)=>{
      const r=sga.zeilen[k]; if(!r)return;
      const kz=sgrKz(R,S,t.seite), nm=sgrName(R,S,t.seite);
      const rd=!!t.ueberrundet&&/Runde/.test(t.anzeige);
      const klasse="sga-z"+r.gr+(rd?" rd":"")+(sga.eigen===t.seite?" ich":"")+(R.frei===t.seite?" fok":"");
      const key=t.seite+"|"+t.anzeige+"|"+klasse+"|"+t.ligaVorschau+"|"+t.bilanz+"|"+sga.zs;
      r.team=t.seite;
      if(r._key===key)return; r._key=key;
      sgaKlasse(r.el,klasse); r.el.style.setProperty("--tc",t.farbe); sgaKlasse(r.c[1],sgzMeta(t.seite).mk?"m"+sgzMeta(t.seite).mk:"");
      sgaText(r.c[0],String(k+1)); sgaText(r.c[2],kz); sgaText(r.c[3],nm); sgaText(r.c[4],t.anzeige);
      sgaText(r.c[5],t.ligaVorschau!=null?sgaKomma1(t.ligaVorschau):"–"); sgaText(r.c[6],t.bilanz!=null?t.bilanz:"–");
      sgaKlasse(r.c[5],t.ligaVorschau!=null?"pk":"pk leer"); sgaKlasse(r.c[6],t.bilanz!=null?"bk":"bk leer");
      sgaTitel(r.el,"Platz "+(k+1)+": "+nm+(rd?", überrundet":"")+(t.ligaVorschau!=null?". Bringt "+sgaKomma1(t.ligaVorschau)+" Punkte, Bilanz "+t.bilanz+".":". Für "+N+" Teams ist noch keine Punkte-Leiter festgelegt.")+" Klick: Kamera folgt diesem Team.");
    });
    return h;
  }

  // ---- Karte ----------------------------------------------------------------------------------------------------------------
  // Strich der Karte: Mittellinie plus linke und rechte Wegkante (Breite wie in der Rechnung), alles mit Bodenhoehe wie die Welt; die Punkte der Teams liegen so wirklich auf der Strecke, auch in der breiten Wechselgasse
  function sgaKarteBahn(S){
    const kurs=S.kurs, pts=[], le=[], re=[]; let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
    const iso=(x,y,mp)=>sgzIso(x+SGZ.versatz[0],y+SGZ.versatz[1],sgzH(mp.x+SGZ.versatz[0],mp.y+SGZ.versatz[1]));
    const grenz=(q)=>{ x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);y0=Math.min(y0,q[1]);y1=Math.max(y1,q[1]); };
    for(let s=0;s<=kurs.laenge+0.01;s+=2){ const sm=Math.min(s,kurs.laenge), p=kurs.punktBei(sm), hw=kurs.breiteBei(sm)-SG.rand, a=kurs.ortBei(sm,-hw), b=kurs.ortBei(sm,hw), q=iso(p.x,p.y,p); pts.push(q); le.push(iso(a.x,a.y,p)); re.push(iso(b.x,b.y,p)); grenz(q); grenz(le[le.length-1]); grenz(re[re.length-1]); }
    return {pts,le,re,x0,x1,y0,y1,relief:sgz.relief||null};
  }
  function sgaKarteZeichnen(){
    if(sga.kp&&sga.S&&sga.kp.relief!==(sgz.relief||null))sga.kp=sgaKarteBahn(sga.S);
    const kc=sga.karte, S=sga.S, kp=sga.kp, dpr=sga.dpr||sgz.dpr||1; if(!kc||!kp)return;
    const r=kc.getBoundingClientRect(), w=Math.max(40,Math.round(r.width*dpr)), hh=Math.max(20,Math.round(r.height*dpr));
    if(kc.width!==w||kc.height!==hh){ kc.width=w; kc.height=hh; }
    const g=kc.getContext("2d"), rand=Math.round(16*dpr*sga.u), sk=Math.min((w-2*rand)/(kp.x1-kp.x0),(hh-2*rand)/(kp.y1-kp.y0)), ox=(w-(kp.x1-kp.x0)*sk)/2, oy=(hh-(kp.y1-kp.y0)*sk)/2;
    const kx=(v)=>ox+(v-kp.x0)*sk, ky=(v)=>oy+(v-kp.y0)*sk, e=dpr*sga.u;
    g.clearRect(0,0,w,hh); g.lineJoin="round"; g.lineCap="round";
    // Wegband: von Kante zu Kante (die Punkte der Teams liegen darin)
    g.fillStyle="rgba(244,230,196,.2)"; g.beginPath(); kp.le.forEach((p,i)=>i?g.lineTo(kx(p[0]),ky(p[1])):g.moveTo(kx(p[0]),ky(p[1]))); for(let i=kp.re.length-1;i>=0;i--)g.lineTo(kx(kp.re[i][0]),ky(kp.re[i][1])); g.closePath(); g.fill();
    g.strokeStyle="rgba(244,230,196,.35)"; g.lineWidth=1.4*e; g.beginPath(); kp.le.forEach((p,i)=>i?g.lineTo(kx(p[0]),ky(p[1])):g.moveTo(kx(p[0]),ky(p[1]))); g.stroke(); g.beginPath(); kp.re.forEach((p,i)=>i?g.lineTo(kx(p[0]),ky(p[1])):g.moveTo(kx(p[0]),ky(p[1]))); g.stroke();
    g.strokeStyle="rgba(244,230,196,.22)"; g.lineWidth=5*e; g.beginPath(); kp.pts.forEach((p,i)=>i?g.lineTo(kx(p[0]),ky(p[1])):g.moveTo(kx(p[0]),ky(p[1]))); g.stroke();
    g.strokeStyle="rgba(244,230,196,.7)"; g.lineWidth=2*e; g.stroke();
    // Gelaende-Rundkurs (84-06): Abschnitte farbig auf der Karte (Belag, Steigung gelb, Engstelle orange)
    if(S.kurs.gelaende){ const G=S.kurs.gelaende, strich=(s0,s1,farbe,br)=>{ g.strokeStyle=farbe; g.lineWidth=br*e; g.beginPath(); let erst=true; for(let s=s0;s<=s1;s+=2){ const p=S.kurs.punktBei(s), a=sgzIso(p.x+SGZ.versatz[0],p.y+SGZ.versatz[1],sgzH(p.x+SGZ.versatz[0],p.y+SGZ.versatz[1])); erst?g.moveTo(kx(a[0]),ky(a[1])):g.lineTo(kx(a[0]),ky(a[1])); erst=false; } g.stroke(); };
      for(const q of G.belagAbschn)strich(q.s0,q.s1,q.art===1?"rgba(190,186,176,.95)":q.art===2?"rgba(120,78,44,.95)":"rgba(232,196,110,.95)",4);
      for(const q of G.huegel)strich(q.c-q.w*.8,q.c+q.w*.8,"rgba(246,212,92,.9)",2.4);
      for(const q of G.engstellen)strich(q.c-q.halb,q.c+q.halb,"rgba(232,120,40,1)",6); }
    // Start/Ziel-Linie
    { const p=S.kurs.punktBei(SG.linieS), a=sgzIso(p.x+SGZ.versatz[0],p.y+SGZ.versatz[1],sgzH(p.x+SGZ.versatz[0],p.y+SGZ.versatz[1])); g.fillStyle="#f0c35a"; g.fillRect(kx(a[0])-2*e,ky(a[1])-7*e,4*e,14*e); }
    // Teams: das eigene groesser und zuletzt
    const reihe=S.teams.map((t,i)=>i); if(sga.eigen!=null){ reihe.splice(reihe.indexOf(sga.eigen),1); reihe.push(sga.eigen); }
    for(const i of reihe){
      const t=S.teams[i], u=t.traeger, o=S.kurs.ortBei(u.sg.sAbs,u.sg.d), mp=S.kurs.punktBei(u.sg.sAbs), q=sgzIso(o.x+SGZ.versatz[0],o.y+SGZ.versatz[1],sgzH(mp.x+SGZ.versatz[0],mp.y+SGZ.versatz[1])), eig=sga.eigen===i;   // Hoehe der Mittellinie (wie der Strich), sonst rutscht ein Seitwaerts-Laeufer am Hang von der Linie
      const mt=sgzMeta(i), px=kx(q[0]), py=ky(q[1]), rr=(eig?8:5)*e;
      g.fillStyle=mt.col; g.strokeStyle=eig?"#fff3cf":"#0a0d12"; g.lineWidth=(eig?3:2)*e; g.beginPath(); g.arc(px,py,rr,0,7); g.fill(); g.stroke();
      // zweites Merkmal bei aehnlichen Farben: 1 dunkler Querstrich, 2 heller Kern
      if(mt.mk===1){ g.strokeStyle="#0a0d12"; g.lineWidth=1.6*e; g.beginPath(); g.moveTo(px-rr*.8,py+rr*.5); g.lineTo(px+rr*.8,py-rr*.5); g.stroke(); }
      else if(mt.mk===2){ g.fillStyle="#f4e6c4"; g.beginPath(); g.arc(px,py,rr*.4,0,7); g.fill(); }
    }
    // Sichtfenster der Kamera
    const K=sgz.kam, Zm=K.z||1, hw=sgz.cw/(2*Zm), hh2=sgz.ch/(2*Zm);
    g.strokeStyle="rgba(244,230,196,.85)"; g.lineWidth=1.6*e; g.strokeRect(kx(K.x-hw),ky(K.y-hh2),(2*hw)*sk,(2*hh2)*sk);
  }

  // ---- Chips ----------------------------------------------------------------------------------------------------------------
  function sgaChips(){
    const R=sga.R, info=R.info, S=sga.S;
    if(info.frei){ sgaText(sga.regieText,"Freie Kamera: "+sgrName(R,S,info.team)); sga.regieKnopf.style.display=""; sgaTitel(sga.regieChip,"Die Kamera folgt diesem Team. Der Regie-Knopf schaltet zurück."); }
    else { sgaText(sga.regieText,"Regie: "+info.einstellung); sga.regieKnopf.style.display="none"; sgaTitel(sga.regieChip,info.grund?"Die Regie zeigt dies, weil "+info.grund+".":"Die Regie zeigt die Spitzengruppe."); }
    const an=info.ansage&&!info.frei?info.ansage:null;
    if(an){ sga.ansage.style.display=""; sgaText(sga.ansage,"Gleich: Schnitt → "+(an.ortName||"nächste Einstellung")); sgaTitel(sga.ansage,"Schnitt in etwa einer Sekunde, weil "+an.grund+".");  }
    else sga.ansage.style.display="none";
    const fe=info.fenster;
    if(fe&&fe.quelle==="geschehen"||(fe&&info.frei)){
      sga.fenster.style.display=""; sgaText(sga.fenster,(info.frei?"Regie zeigt: ":"Auch gerade: ")+fe.text); sgaTitel(sga.fenster,"Klick: die Kamera folgt diesem Geschehen.");
      const q=sga.R.reakt.find(x=>x.id===fe.ereignisId), ids=(q&&q.ort&&q.ort.figuren)||(fe.ort&&fe.ort.figuren)||[]; sga.fensterZiel=ids.length?ids[0]:null;
    } else { sga.fenster.style.display="none"; sga.fensterZiel=null; }
  }

  // Klick/Knopf: freier Modus (Team-Index) oder null = zurueck zur Regie
  function sgaFrei(team){ if(!sga.R)return null; sgrFrei(sga.R,team); sga.letztDom=-1e9; return sga.R.frei; }

  // ---- Einblendungen auf der Leinwand (Aufruf aus sgzBildZeichnen) ------------------------------------------------------------
  function sgaTagsZeichnen(c,SX,SY,Zm,U,CW,CH){
    const R=sga.R, S=sga.S; if(!R||!S)return;
    const alle=[]; for(const tg of R.tags)if(S.t>=tg.t0&&S.t<tg.t0+tg.dauer)alle.push(tg);
    if(!alle.length)return;
    // Eine Einblendung je Ereigniskette: Meldungen, die dieselbe Figur betreffen (Abgedraengt, Neben der Strecke, Gegen den Felsen), gelten als eine Kette; nur die neueste bleibt stehen
    const ketten=[], aktiv=[];
    for(const tg of alle){ const ids=tg.ids||[]; let k=ids.length?ketten.find(q=>ids.some(i=>q.ids.has(i))):null; if(!k){ k={ids:new Set(),tg:null}; ketten.push(k); } for(const i of ids)k.ids.add(i); if(!k.tg||tg.art==="verletzung"||(k.tg.art!=="verletzung"&&tg.t0>=k.tg.t0))k.tg=tg; }
    for(const k of ketten)aktiv.push(k.tg);
    const em=sga.em, karteL=CW-(1+15)*em, karteU=(1+11.4)*em, oben=5.5*em+8*U, gesetzt=[], px=17*U; let topN=0; const figPos=[]; for(const q of S.laeufer){ if(q.sg.st!=="lauf"&&q.sg.st!=="anlauf")continue; const l=sgzLage(q,S); figPos.push([SX(l.ix),SY(l.iy)]); }
    // hoechstens vier Schilder; eine Verletzung faellt nie heraus und bekommt zuerst ihren Platz an der Figur
    const vmT=aktiv.filter(t=>t.art==="verletzung"), rest=aktiv.filter(t=>t.art!=="verletzung");
    for(const tg of vmT.concat(rest.slice(Math.max(0,rest.length-Math.max(0,4-vmT.length))))){
      const u=(S.t-tg.t0)/tg.dauer; let ax=0,ay=0,n=0,hoch=110;
      for(const id of tg.ids||[]){ const q=R.byId&&R.byId.get(id); if(!q)continue; const l=sgzLage(q,S); ax+=SX(l.ix); ay+=SY(l.iy); n++; }
      if(n){ ax/=n; ay/=n; if(tg.art==="verletzung")hoch=56; }   // der Verletzte liegt: das Schild sitzt knapp ueber ihm
      else if(tg.punkt){ const wx=tg.punkt.x+SGZ.versatz[0], wy=tg.punkt.y+SGZ.versatz[1], q=sgzIso(wx,wy,sgzH(wx,wy)); ax=SX(q[0]); ay=SY(q[1]); hoch=40; }
      else continue;
      if(tg.art==="ruf"&&(ax<sga.links||ax>CW||ay<oben||ay>CH))continue;   // ein Ruf steht nur bei Figuren im Bild, nie an den Rand geklemmt
      const fn="700 "+px+"px 'Barlow Condensed',sans-serif", w=sgzBreite(c,tg.text,fn)+px*.9, h=px*1.45;
      let x=Math.max(sga.links+w/2,Math.min(CW-w/2-6*U,ax)), y=Math.max(oben+h/2,ay-(hoch*Zm+14*Zm*sgSm(u*3)));
      if(x+w/2>karteL&&y-h/2<karteU)y=karteU+h/2+4*U;
      // Gelaende-Meldungen (Abdraengen, Neben der Strecke, Felsenwand): fester Platz oben in der Bildmitte, nie ueber den beteiligten Figuren
      if(tg.art==="neben_strecke"||tg.art==="fels_aufprall"||(tg.art==="ellbogen"&&/Abgedr/.test(tg.text))){ const mx=Math.min((sga.links+karteL)/2,CW-w/2-6*U), cand=[[mx,oben+h/2+4*U+topN*(h+4*U)],[mx,CH-12*em-h/2-topN*(h+4*U)],[Math.min(CW-w/2-6*U,karteL-w/2),oben+h/2+4*U+topN*(h+4*U)],[sga.links+w/2+10*U,CH-12*em-h/2-topN*(h+4*U)]];
        let bs=1e9; for(const q of cand){ let n=0; for(const f of figPos)if(Math.abs(f[0]-q[0])<w/2+22*Zm&&f[1]+8*Zm>q[1]-h/2&&f[1]-60*Zm<q[1]+h/2)n++; if(n<bs){ bs=n; x=q[0]; y=q[1]; } if(n===0)break; }
        topN++; gesetzt.push({x,y,w}); c.globalAlpha=Math.min(1,u*8,(1-u)*5); sgzPille(c,tg.text,x,y,px,"#fff3cf",1.5*U,"#f0c35a","#1a1206"); c.globalAlpha=1; continue; }
      for(let v=0;v<5;v++){ let hit=false; for(const q of gesetzt)if(Math.abs(q.x-x)<(q.w+w)/2&&Math.abs(q.y-y)<h+3){ hit=true; break; } if(!hit)break; y-=h+4*U; }
      y=Math.max(oben+h/2,y);
      gesetzt.push({x,y,w});
      c.globalAlpha=Math.min(1,u*8,(1-u)*5); sgzPille(c,tg.text,x,y,px,"#fff3cf",1.5*U,"#f0c35a","#1a1206"); c.globalAlpha=1;
    }
  }

  // ---- Die Haken, die 84-03 ruft ----------------------------------------------------------------------------------------------
  function sgaStart(o,S){
    sgaStop();
    sga.S=S;
    sgaBauen(S,o||{});
    const R=sgrNeu(sgrAnsicht(sgz.cw,sgz.ch,sga.links),{namen:sgz.meta.map(m=>m.name||null),kuerzel:sgz.meta.map(m=>m.kz||null)});
    sga.R=R; sga.aktiv=true; sga.letztDom=-1e9; sga.letztKarte=-1e9;
    return {
      // Kamera: ein Regieschritt (30 Hz); im Kartenmodus rechnet die Regie weiter, die Kamera bleibt dem Kartenziel
      kamera(dt,karte){
        const s=sgz.S; if(!s||!sga.aktiv)return null;
        sgaMasse(); R.ansicht=sgrAnsicht(sgz.cw,sgz.ch,sga.links);
        if(!sgz.kam.init)R.kam.init=false;
        const k=sgrSchritt(R,s,dt);
        if(karte){ R.kam.init=false; return null; }
        return k;
      },
      zeichnen(c,SX,SY,Zm,U,CW,CH){
        sgaTagsZeichnen(c,SX,SY,Zm,U,CW,CH);
        const jetzt=performance.now();
        if(jetzt-sga.letztDom>=250){ sga.letztDom=jetzt; sgaRangturm(); sgaChips(); }
        if(jetzt-sga.letztKarte>=100){ sga.letztKarte=jetzt; sgaKarteZeichnen(); }
      },
      // Felder, die das Messbild der SichtSpur ueberschreiben (Format von lib/battle/feld-kamera-waechter.ts)
      messInfo(){ return sgaMessInfo(R); },
      regie:R
    };
  }
  function sgaMessInfo(R){ const i=R.info; return {einstellung:i.einstellung,stufe:i.naehe==="weit"?"gruppe":i.naehe,kamId:i.fokus,fokus:i.fokus,ansage:!!i.ansage,halt:i.einstellung==="Kontakt",frei:!!i.frei}; }
  // Regie-Kamera OHNE DOM und ohne Leinwand (Sicht-Waechter, Node-Motor): dieselbe Regie wie sgaStart, die Breite des Rangturms links wie in der Arena
  // (`links` in Leinwandeinheiten fuer eine Leinwand von `bw` x `bh` Bildschirmpunkten, wie sgaMasse im Arena-Modus).
  function sgaKopflos(S,cw,ch,bw,bh){
    const u=Math.max(0.5,Math.min(bw/1920,bh/700)), links=(1+24+0.6)*16*u*(cw/bw);
    const R=sgrNeu(sgrAnsicht(cw,ch,links),{namen:sgz.meta.map(m=>m.name||null),kuerzel:sgz.meta.map(m=>m.kz||null)});
    return {
      kamera(dt,karte){
        const s=sgz.S; if(!s)return null;
        R.ansicht=sgrAnsicht(sgz.cw,sgz.ch,links); if(!sgz.kam.init)R.kam.init=false;
        const k=sgrSchritt(R,s,dt);
        if(karte){ R.kam.init=false; return null; }
        return k;
      },
      zeichnen(){}, messInfo(){ return sgaMessInfo(R); }, regie:R
    };
  }
  function sgaStop(){
    sga.aktiv=false;
    if(sga.root&&sga.root.parentNode)sga.root.parentNode.removeChild(sga.root);
    sga.root=null; sga.rang=null; sga.kopf=null; sga.zeilen=[]; sga.karteBox=null; sga.karte=null; sga.regieChip=null; sga.regieText=null; sga.regieKnopf=null; sga.ansage=null; sga.fenster=null;
    sga.R=null; sga.S=null; sga.kp=null; sga.fensterZiel=null;
  }
  // Entwickler-Haken (an window.__arena.staffelGross.anzeige): Zustand der Anzeige lesen, freien Modus schalten, eigenes Team setzen
  function sgaHakenZusatz(){
    return {anzeige:Object.freeze({
      info:()=>sga.R?sga.R.info:null,
      frei:sgaFrei,
      farbMerkmale:sgzMerkmale,
      eigenesTeam:(i)=>{ sga.eigen=Number.isInteger(i)?i:null; sga.letztDom=-1e9; return sga.eigen; },
      rangturm:()=>sga.zeilen.map(r=>({platz:r.c[0].textContent,kz:r.c[2].textContent,name:r.c[3].textContent,abstand:r.c[4].textContent,punkte:r.c[5].textContent,bilanz:r.c[6].textContent,klasse:r.el.className})),
      regie:()=>sga.R,
      schnitte:()=>sga.R?{liste:sga.R.schnitte.slice(),ansagen:sga.R.ansagen.slice(),zaehler:Object.assign({},sga.R.statistik)}:null
    })};
  }
