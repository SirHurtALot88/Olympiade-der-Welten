  // ===================================================================================
  // SCHIEDSRICHTER IM TDM (Baustein P10, 15.12.; Kern `lib/resolve/schiri-kern.ts`, Stempel `seasonState.schiriRegel`, Andocken `docs/design/schiri-kern-15-12.md`).
  // Chris 15.12.: „Schiedsrichter, wie agieren die Schiedsrichter, was passiert, etc. Das muss alles rein.“ Gilt NUR im Format Respawn und NUR unter dem Kader-Umschlag
  // `formatByDisciplineId.schiri = "an"` (lib/resolve/schiri-regel.ts, Server-Standard aus, `OLY_SCHIRI=an`); ohne ihn (und ohne Hebel `window.__arena.tdmSchiri("an")`) rechnet
  // und zeichnet dieses Modul nichts: das Gefecht ist Zeichen fuer Zeichen das alte (Fingerabdruck unveraendert).
  //
  // WAS GEMELDET WIRD (Chris 15.12. 21:15, nach dem ersten Bau: „in Team Deathmatch geht es ums Killen, da wird man nicht fuer das Killen bestraft“): Rempler, Block und Treffer werden NIE
  // gepfiffen. Gepfiffen wird nur echter DRECK, und Dreck ist eine bewusste Entscheidung der KI mit echtem Vorteil, nur bei echter Naehe (beide Figuren in Rechnung UND Bild, hoechstens 2,0 m = 88 Punkte):
  //  - SPAWN-CAMPING (art "camp"): ein Nahkaempfer schlaegt einen Gegner, der gerade am Tor zurueckgekehrt ist (Rueckkehrschutz), und ignoriert dabei den Schutz (voller statt gedaempfter Schaden).
  //  - HEILER VON HINTEN (art "heiler"): ein Nahkaempfer schlaegt einen Heiler mitten im Heilen von der Seite, die vom Patienten wegzeigt: sicherer Treffer, die Deckung des Heilers gilt nicht, Schwachstelle.
  //  - FALLE (art "falle"): ein Nahkaempfer stoesst im Ausloese-Takt der Stachelfalle einen Gegner nahe der Ellipse hinein (statt zu schlagen); der Gestossene kann nicht darueber springen, der Falle-Schaden
  //    geht (und ein K.o. dadurch) auf das Konto des Stoessers.
  // Die KI WEISS, dass es ein Regelverstoss ist: `tdmDreckWagt` rechnet Nutzen gegen Risiko (Sicht des Schiris, Strafe, die ihn bei Wiederholung trifft) und dazu Neigung (Persoenlichkeit, Regler Disziplin, Rivale/Freund),
  // Spielstand und Spielzeit; Protokoll `gefecht.schiri.dreck`. Der Schiri sieht oder uebersieht nach seinem Charakter (Sehschaerfe, Abstand, freie Sicht); ein uebersehenes Foul laeuft als kurzer Hinweis „nicht gesehen“
  // (Ereignis `foul-frei`, keine Karte, keine Strafe), der Dreck selbst bleibt wirksam. Heilen und Abfangen sind nie ein Foul, Schuesse aus der Ferne auch nicht.
  //
  // WIRKUNG (kein Punktabzug, Chris 09.12.): Verwarnung = nur Karte und Eintrag (Wiederholung eskaliert). Zeitstrafe = der Kaempfer verlaesst das Feld, wie ein K.o. ohne Ausschaltung fuer den
  // Gegner, und kehrt nach `zeitSek` (Takte aus `taktWand`) am eigenen Tor zurueck, mit dem Stand, den er hatte (keine Heilung, kein Schutz); faellt er im selben Takt, verlaengert die Strafe seine
  // Rueckkehr. Platzverweis = er kommt nicht zurueck; seine Ausschaltungen bleiben stehen; ist eine Seite ohne Stehende, endet das Spiel wie bei „seite-raus“.
  //
  // PARITAET: Pool, Zahlen und Rechenweg sind der Port von `lib/resolve/schiri-kern.ts` (`SCHIRI_POOL_TDM`, `bewerteInteraktion`); `tests/tdm-schiri-p10.test.ts` laesst beide dieselben
  // Ereignisse beurteilen. Eigener Wuerfelstrom (`tdmSchWurf`, nie `mdffaZufall`), kein Zustand ausserhalb der Argumente.
  // ===================================================================================
  const TDM_SCH_POOL=Object.freeze([
    Object.freeze({id:"schiri-okto", name:"Okto Binde", typ:"blind", sehschaerfe:0.4, schwellenVerschiebung:0.03, bestechlichkeit:0.1, figur:"__schiri-okto-binde"}),
    Object.freeze({id:"schiri-brando", name:"Brando Bizeps", typ:"ausgewogen", sehschaerfe:0.75, schwellenVerschiebung:-0.02, bestechlichkeit:0, figur:"__schiri-brando-bizeps"}),
  ]);
  const TDM_SCH_SCHWELLE=Object.freeze({foul:0.3, zeit:0.55, rot:0.92});
  const TDM_SCH_PERS=Object.freeze({draufgaenger:0.1, opportunist:0.04, duellant:0.02, schleicher:0, beschuetzer:-0.04, bollwerk:-0.06});
  const TDM_SCH_TEXTE=Object.freeze({
    streng:{verwarnung:"{s} zeigt sofort Gelb: {a} gegen {z}.", zeitstrafe:"{s} kennt kein Pardon: Zeitstrafe für {a}.", platzverweis:"{s} schickt {a} vom Platz. Ohne Diskussion."},
    blind:{verwarnung:"{s} hat es doch noch gesehen: Gelb für {a}.", zeitstrafe:"{s} pfeift spät, aber deutlich: Zeitstrafe für {a}.", platzverweis:"Sogar {s} konnte das nicht übersehen: {a} muss runter."},
    bestechlich:{verwarnung:"{s} zückt Gelb gegen {a}. Heute war wohl niemand großzügig.", zeitstrafe:"{s} verhängt eine Zeitstrafe gegen {a}. Das war zu offensichtlich.", platzverweis:"{s} kann {a} nicht mehr retten: Platzverweis."},
    ausgewogen:{verwarnung:"{s} verwarnt {a} nach dem Foul an {z}.", zeitstrafe:"{s} schickt {a} in die Zeitstrafe.", platzverweis:"{s} stellt {a} vom Platz."},
  });
  const TDM_SCH_DRECK_TEXT=Object.freeze({
    camp:{verwarnung:"{s} verwarnt {a}: Spawn-Camping vor dem Tor von {z}.", zeitstrafe:"{s} schickt {a} in die Zeitstrafe: Spawn-Camping gegen {z}.", platzverweis:"{s} stellt {a} vom Platz: schon wieder Spawn-Camping."},
    heiler:{verwarnung:"{s} verwarnt {a}: Heiler {z} von hinten angegriffen.", zeitstrafe:"{s} schickt {a} in die Zeitstrafe: Heiler {z} von hinten.", platzverweis:"{s} stellt {a} vom Platz: schon wieder ein Heiler von hinten."},
    falle:{verwarnung:"{s} verwarnt {a}: {z} in die Falle gestoßen.", zeitstrafe:"{s} schickt {a} in die Zeitstrafe: {z} in die Falle gestoßen.", platzverweis:"{s} stellt {a} vom Platz: schon wieder jemanden in die Falle gestoßen."},
  });
  const TDM_SCH_FREI_TEXT="{s} hat nichts gesehen: {a} kommt davon.";   // wie `SchiriAnzeige` „schiri-uebersehen“ im Kern
  // Zahlen des TDM-Anschlusses (Startwerte, nicht gemessen; Chris' Mess-Regel: Messlaeufe nur nach seinem Ja). Leinwandpunkte: 44 je Meter.
  const TDM_SCHIRI=Object.freeze({
    mPunkt:44, naheM:2.0, randY:424, standMaxY:410,   // der Schiri steht am vorderen Rand der Buehne, noch auf dem Feld (es endet bei y 452), damit er mit Namen ganz im Bild bleibt
    pause:8,                                   // je Kaempfer hoechstens alle 8 Takte (20 s) ein Dreck-Versuch
    zeitSek:15,                                // Zeitstrafe in Zuschauersekunden (Kern-Vorgabe 30 s waere im 4-Minuten-Spiel zu lang)
    sicht:Object.freeze({breite:55, je:0.18, min:0.35}),   // jede Figur nahe der Sichtlinie nimmt 18 % Sicht, nie unter 35 %
    standAbstand:110, lauf:600,                // der Schiri stellt sich 2,5 m neben die Szene; so weit kommt er je Takt hoechstens
    // DRECK (nur Format Respawn mit Koerper). haerte = Schwere des Fouls vor der Neigung (Gelb ab 0,30, Zeit ab 0,55, Rot ab 0,92, je um die Strenge des Schiris verschoben): Gelb ist die Verwarnung,
    // die Zeitstrafe kommt bei der Falle oder bei Wiederholung, Rot nur bei Wiederholung. nutzen = Grundwert des Vorteils (0..1); die KI rechnet ihn je Lage um.
    dreck:Object.freeze({
      camp:Object.freeze({haerte:0.42, nutzen:0.34}),
      heiler:Object.freeze({haerte:0.4, nutzen:0.38}),
      falle:Object.freeze({haerte:0.6, nutzen:0.4}),
      schubsWeite:44,                           // der Stoss traegt hoechstens 1 m weit und muss den Gegner in die Ellipse der Falle bringen
      hinterCos:0.7,                            // von hinten = der Angreifer steht nicht vor dem Heiler: der Winkel zwischen „Heiler -> Angreifer“ und „Heiler -> Patient“ ist groesser als etwa 45 Grad (Kosinus unter 0,7)
      strafGewicht:Object.freeze({verwarnung:0.28, zeitstrafe:0.6, platzverweis:1}),   // was die KI von einer Strafe haelt (Verwarnung tut kaum weh, Rot ist das Ende)
      risikoFaktor:1.25, schwelle:0.5, rausch:0.2, nutzenFaktor:2.5, neigGewicht:1.5,   // Neigung = Persoenlichkeit, Regler Disziplin, Rivale/Freund (wie bei der Foul-Schwere), mal neigGewicht
      rueckstand:0.08, schluss:0.1                  // wer zurueckliegt (je Punkt Rueckstand, hoechstens 3) bzw. in der zweiten Spielhaelfte steht, wagt mehr
    }),
  });
  let TDM_SCHIRI_ERZWINGE=false;   // Aufnahme-Hebel `tdmSchiriErzwinge(true)`: die KI wagt jeden moeglichen Dreck (ohne Pause) und der Schiri sieht ihn (Abstand 2 m, freie Sicht); Strafe nach der Schwere wie sonst; nur fuer Bilder, nie im Spiel
  let TDM_SCHIRI_EXPLIZIT=null;   // Messhebel `window.__arena.tdmSchiri("an"|"aus"|null)`; null = der Kader-Umschlag gilt
  function tdmSchiriAktiv(){
    if(TDM_SCHIRI_EXPLIZIT!=null)return TDM_SCHIRI_EXPLIZIT==="an";
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.schiri;
    return f==="an";
  }
  const TDM_SCH_DI=new WeakMap();   // Kaempfer -> Regler `di` (Disziplin) der Kontakt-Schicht, nur gefuellt, wenn der Schiri gilt
  function tdmSchKl(v,lo,hi){ return Number.isFinite(v)?Math.max(lo,Math.min(hi,v)):lo; }
  function tdmSchHashe(text){ let h=2166136261; for(let i=0;i<text.length;i++){ h^=text.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; }
  // Deterministische Zahl 0..1 aus Saat und Schluessel (wie `schiriWurf` im Kern).
  function tdmSchWurf(saat,schluessel){
    let x=(tdmSchHashe(saat+"|"+schluessel)+0x6d2b79f5)>>>0;
    x=Math.imul(x^(x>>>15),x|1);
    x^=x+Math.imul(x^(x>>>7),x|61);
    return ((x^(x>>>14))>>>0)/4294967296;
  }
  function tdmSchWaehle(saat,disziplinId,spieltagId){
    const w=tdmSchWurf(saat,"schiri|"+disziplinId+"|"+(spieltagId||""));
    return Math.min(TDM_SCH_POOL.length-1,Math.floor(w*TDM_SCH_POOL.length));
  }
  function tdmSchNeigung(pers,di,bez){
    const p=TDM_SCH_PERS[pers]!=null?TDM_SCH_PERS[pers]:TDM_SCH_PERS.duellant;
    const d=tdmSchKl(di==null?50:di,0,100), aufD=((50-d)/50)*0.06;
    const b=tdmSchKl(bez||0,-100,100), aufB=b<0?(-b/100)*0.08:-(b/100)*0.03;
    return p+aufD+aufB;
  }
  function tdmSchWahrnehmung(c,e){
    const abstand=tdmSchKl(e.schiriAbstandM==null?8:e.schiriAbstandM,0,200);
    const aufAbstand=abstand<=5?1:abstand>=40?0.2:1-((abstand-5)/35)*0.8;
    const sicht=tdmSchKl(e.sicht==null?1:e.sicht,0,1);
    let p=c.sehschaerfe*aufAbstand*sicht;
    p*=1-tdmSchKl(e.bestechung||0,0,1)*tdmSchKl(c.bestechlichkeit,0,1);
    return tdmSchKl(p,0,1);
  }
  function tdmSchText(typ,strafe,c,e){
    const t=TDM_SCH_DRECK_TEXT[e.art]?TDM_SCH_DRECK_TEXT[e.art][strafe]:TDM_SCH_TEXTE[typ][strafe];
    return t.replace("{s}",c.name).replace("{a}",e.aktor.name||String(e.aktor.id)).replace("{z}",e.ziel.name||String(e.ziel.id));
  }
  // Ein Kontakt, ein Urteil (Port von `bewerteInteraktion`). `z` = {stand:{}, protokoll:[]} wird veraendert (je Gefecht, nicht im Spielstand).
  function tdmSchBewerte(c,z,e,saat){
    const eintrag=(entscheidung,schwere,wahrnehmung,grund)=>({zeitS:e.zeitS, art:e.art, disziplinId:e.disziplinId, aktorId:e.aktor.id, zielId:e.ziel.id, abstandM:e.abstandM, schiriId:c.id, entscheidung, schwere, wahrnehmung, grund});
    const fertig=(p,extra)=>{ z.protokoll.push(p); return Object.assign({entscheidung:p.entscheidung, foul:false, zeitstrafeS:0, vomPlatz:false, symbol:null, text:null, protokoll:p},extra||{}); };
    const grenze=/zeitfahren/i.test(e.disziplinId)?1.4:2.0;
    let grund=null;
    if(!(e.abstandM>=0)||e.abstandM>grenze)grund="keine-naehe"; else if(!e.inRechnung)grund="nicht-in-rechnung"; else if(!e.imBild)grund="nicht-im-bild";
    if(grund)return fertig(eintrag("keine-interaktion",0,0,grund));
    const schwere=tdmSchKl((e.haerte==null?0.4:e.haerte)+tdmSchNeigung(e.aktor.persoenlichkeit,e.aktor.disziplin,e.beziehung||0),0,1);
    const sw={foul:TDM_SCH_SCHWELLE.foul+c.schwellenVerschiebung, zeit:TDM_SCH_SCHWELLE.zeit+c.schwellenVerschiebung, rot:TDM_SCH_SCHWELLE.rot+c.schwellenVerschiebung};
    const wahrnehmung=tdmSchWahrnehmung(c,e);
    if(schwere<sw.foul)return fertig(eintrag("sauber",schwere,wahrnehmung,null));
    const wurf=tdmSchWurf(saat,"sicht|"+e.disziplinId+"|"+e.zeitS+"|"+e.aktor.id+"|"+e.ziel.id+"|"+e.art);
    if(wurf>=wahrnehmung)return fertig(eintrag("nicht-gesehen",schwere,wahrnehmung,null),{foul:true});
    const alt=z.stand[e.aktor.id]||{verwarnungen:0,zeitstrafen:0,platzverweis:false};
    let strafe;
    if(schwere<sw.foul)strafe="sauber";
    else{
      strafe=schwere>=sw.rot?"platzverweis":schwere>=sw.zeit?"zeitstrafe":"verwarnung";
      if(strafe==="verwarnung"&&alt.verwarnungen>0)strafe="zeitstrafe";
      else if(strafe==="zeitstrafe"&&alt.zeitstrafen>0)strafe="platzverweis";
    }
    if(strafe==="sauber")return fertig(eintrag("sauber",schwere,wahrnehmung,null));
    const zeitstrafeS=strafe==="zeitstrafe"?Math.max(0,e.zeitstrafeS==null?30:e.zeitstrafeS):0;
    z.stand[e.aktor.id]={verwarnungen:alt.verwarnungen+(strafe==="verwarnung"?1:0), zeitstrafen:alt.zeitstrafen+(strafe==="zeitstrafe"?1:0), platzverweis:alt.platzverweis||strafe==="platzverweis"};
    return fertig(eintrag(strafe,schwere,wahrnehmung,null),{foul:true, zeitstrafeS, vomPlatz:strafe==="platzverweis", symbol:strafe==="verwarnung"?"gelb":strafe==="zeitstrafe"?"zeit":"rot", text:tdmSchText(c.typ,strafe,c,e)});
  }

  // ---- Der Schiri im Gefecht ---------------------------------------------------------------------------------------
  // Zustand je Gefecht. Ort in Leinwandpunkten: er steht am vorderen Rand der Buehne, folgt dem Schwerpunkt der Stehenden, und stellt sich nach einem Pfiff neben die Szene.
  function tdmSchNeu(saat,F){
    // BESTECHUNG: dann pfeift der Schiri, mit dem die Rechnung gerechnet hat.
    const bst=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.bestechung, soll=bst&&bst.schiri?TDM_SCH_POOL.findIndex(s=>s.id===bst.schiri.tdm):-1;
    const idx=soll>=0?soll:tdmSchWaehle(saat,"tdm",""), mx=(F.x0+F.x1)/2;
    return {idx, c:TDM_SCH_POOL[idx], saat, z:{stand:{},protokoll:[]}, x:mx, y:TDM_SCHIRI.randY, ex:mx, ey:TDM_SCHIRI.randY, pause:new Map(), offen:[], pfiffe:[], frei:[], dreck:[], gepfiffen:false};
  }
  const tdmSchRund=(v)=>Math.round(v*10)/10;
  // Beginn eines Taktes: der Schiri laeuft (hoechstens `lauf` Punkte) unter den Schwerpunkt der Stehenden am Rand; von dort sieht er die Szenen dieses Taktes.
  function tdmSchTaktStart(S,kaempfer){
    let sx=0,n=0; for(const k of kaempfer)if(!k.raus){ sx+=k.x; n++; }
    const zx=n?sx/n:S.ex, dx=zx-S.ex, dy=TDM_SCHIRI.randY-S.ey, d=Math.hypot(dx,dy), f=d>TDM_SCHIRI.lauf?TDM_SCHIRI.lauf/d:1;
    S.x=S.ex+dx*f; S.y=S.ey+dy*f; S.ex=S.x; S.ey=S.y; S.gepfiffen=false;
  }
  // Abstand eines Punktes zur Strecke a-b.
  function tdmSchPunktStrecke(px,py,ax,ay,bx,by){
    const dx=bx-ax, dy=by-ay, l2=dx*dx+dy*dy; if(l2<1e-9)return Math.hypot(px-ax,py-ay);
    const u=Math.max(0,Math.min(1,((px-ax)*dx+(py-ay)*dy)/l2));
    return Math.hypot(px-(ax+dx*u),py-(ay+dy*u));
  }
  // Freie Sicht 0..1: jede andere stehende Figur nahe der Linie Schiri - Szene nimmt `je` der Sicht (nicht unter `min`).
  function tdmSchSicht(S,kaempfer,A,Z,mx,my){
    let n=0;
    for(const k of kaempfer){ if(k===A||k===Z||k.raus)continue; if(tdmSchPunktStrecke(k.x,k.y,S.x,S.y,mx,my)<=TDM_SCHIRI.sicht.breite)n++; }
    return Math.max(TDM_SCHIRI.sicht.min,1-TDM_SCHIRI.sicht.je*n);
  }
  // Der Stehplatz neben der Szene: auf der Linie Szene -> Schiri `standAbstand` von der Szene, unter drei Kandidaten (gerade, 60 Grad links und rechts) der, der den stehenden Figuren am fernsten bleibt.
  function tdmSchStand(S,kaempfer,mx,my,extra){
    const R=TDM_SCHIRI.standAbstand, dx=S.x-mx, dy=S.y-my, d=Math.hypot(dx,dy)||1;
    if(d<=R)return {x:S.x,y:S.y};
    const w0=Math.atan2(dy,dx);
    let best=null;
    for(const dw of [0,Math.PI/3,-Math.PI/3,Math.PI/2,-Math.PI/2]){
      const x=tdmSchKl(mx+Math.cos(w0+dw)*R,30,1210), y=tdmSchKl(my+Math.sin(w0+dw)*R,24,TDM_SCHIRI.standMaxY);
      let m=1e9; for(const k of kaempfer)if(!k.raus)m=Math.min(m,Math.hypot(k.x-x,k.y-y));
      if(extra)m=Math.min(m,Math.hypot(extra.x-x,extra.y-y));   // der Ort, an dem ein Gestossener gleich steht
      if(!best||m>best.m+1)best={x,y,m};
    }
    return {x:best.x,y:best.y};
  }
  // ---- Die KI entscheidet bewusst ----------------------------------------------------------------------------------
  // Was eine Strafe die KI kostet (0..1): dieselbe Schwere wie im Urteil, Wiederholung eskaliert (Gelb dann Zeit, Zeit dann Rot). Rot gibt es nur bei Wiederholung.
  function tdmDreckStrafGewicht(S,A,haerte){
    const G=TDM_SCHIRI.dreck.strafGewicht, c=S.c, schwere=tdmSchKl(haerte+tdmSchNeigung(A.pers,TDM_SCH_DI.get(A),0),0,1);
    let st=schwere>=TDM_SCH_SCHWELLE.rot+c.schwellenVerschiebung?"platzverweis":schwere>=TDM_SCH_SCHWELLE.zeit+c.schwellenVerschiebung?"zeitstrafe":schwere>=TDM_SCH_SCHWELLE.foul+c.schwellenVerschiebung?"verwarnung":null;
    if(!st)return 0;
    const alt=S.z.stand[A.idx]||{verwarnungen:0,zeitstrafen:0};
    if(st==="verwarnung"&&alt.verwarnungen>0)st="zeitstrafe"; else if(st==="zeitstrafe"&&alt.zeitstrafen>0)st="platzverweis";
    return G[st];
  }
  // Soll `A` gegen `Z` Dreck machen (`art` = "camp" | "heiler" | "falle")? Die KI weiss: es ist ein Regelverstoss, der einen Vorteil bringt (`gewinn` = Anteil des Startlebens von Z, den er mehr
  // macht als sauber; `bonus` = Sondernutzen, z. B. ein K.o.), und der Schiri kann ihn sehen (seine Wahrnehmung aus Sehschaerfe, Abstand, freier Sicht) und bestrafen. Nutzen gegen Risiko, dazu Neigung,
  // Spielstand und Spielzeit; ein kleiner fester Wuerfel (`tdmSchWurf`) macht es nicht bei jedem gleich. Gibt true zurueck, wenn der Dreck gemacht wird (Ereignis `dreck` und das Urteil des Schiris sind dann angehaengt).
  function tdmDreckVersuch(S,Q,kaempfer,art,A,Z,t,punkte,gewinn,bonus,ereignisse,danach){
    const D=TDM_SCHIRI.dreck, cfg=D[art], erz=TDM_SCHIRI_ERZWINGE;
    if(!cfg||!A||!Z||A===Z||A.raus||Z.raus)return false;
    const bis=S.pause.get(A.idx); if(!erz&&bis!=null&&t<bis)return false;
    const mx=(A.x+Z.x)/2, my=(A.y+Z.y)/2;
    const pSicht=erz?1:tdmSchWahrnehmung(S.c,{schiriAbstandM:Math.hypot(S.x-mx,S.y-my)/TDM_SCHIRI.mPunkt, sicht:tdmSchSicht(S,kaempfer,A,Z,mx,my)});
    const risiko=pSicht*tdmDreckStrafGewicht(S,A,cfg.haerte)*D.risikoFaktor;
    const nutzen=cfg.nutzen+D.nutzenFaktor*gewinn+bonus;
    const neig=(tdmSchNeigung(A.pers,TDM_SCH_DI.get(A),((A.beziehung&&A.beziehung[Z.n])||0)*100)+chaNeunDreck(A))*D.neigGewicht;
    let vorn=-1e9; for(let s=0;s<punkte.length;s++)if(s!==A.side)vorn=Math.max(vorn,punkte[s]);
    const rueck=tdmSchKl(vorn-punkte[A.side],-3,3)*D.rueckstand, spaet=tdmSchKl(t/Q.takte,0,1)*D.schluss;
    const score=nutzen+neig+rueck+spaet-risiko+(tdmSchWurf(S.saat,"dreck|"+art+"|"+t+"|"+A.idx+"|"+Z.idx)-0.5)*D.rausch;
    const wagt=erz||score>=D.schwelle;
    S.dreck.push({t, art, wer:A.idx, ziel:Z.idx, wagt, nutzen:tdmSchRund(nutzen*100)/100, risiko:tdmSchRund(risiko*100)/100, score:tdmSchRund(score*100)/100});
    if(!wagt)return false;
    S.pause.set(A.idx,t+TDM_SCHIRI.pause);
    ereignisse.push({typ:"dreck", art, wer:A.idx, ziel:Z.idx});
    tdmSchPruefe(S,Q,kaempfer,art,A,Z,t,cfg.haerte,ereignisse,danach);
    return true;
  }
  // Heiler von hinten: `Z` heilt gerade (Eintrag in `angriffe`), und `A` steht nicht vor ihm, sondern seitlich oder hinter ihm (der Heiler schaut zu seinem Patienten). Gibt den Eintrag des Heilers zurueck, sonst null.
  function tdmDreckHinten(angriffe,A,Z){
    const y=angriffe.find(q=>q.A===Z&&q.heilen&&q.reicht&&q.patient); if(!y)return null;
    const P=y.patient, ax=A.x-Z.x, ay=A.y-Z.y, px=P.x-Z.x, py=P.y-Z.y, l=Math.hypot(ax,ay)*Math.hypot(px,py);
    return l>1e-9&&(ax*px+ay*py)/l<TDM_SCHIRI.dreck.hinterCos?y:null;
  }
  // Der Stoss in die Stachelfalle: der Punkt, an dem `Z` nach dem Stoss von `A` steht (hoechstens `schubsWeite`, auf der Linie A -> Z), oder null, wenn er so nicht in die Ellipse kommt.
  function tdmDreckSchubsPunkt(FA,A,Z){
    const W=TDM_SCHIRI.dreck.schubsWeite;
    if(kzwFalleDrin(FA,Z))return null;   // steht schon drin
    const dx=Z.x-A.x, dy=Z.y-A.y, dl=Math.hypot(dx,dy); if(dl<1e-6)return null;
    const ux=dx/dl, uy=dy/dl;
    for(let w=W*0.25;w<=W+1e-6;w+=W*0.125){
      if(kzwFalleDrin(FA,{x:Z.x+ux*w,y:Z.y+uy*w})){ const e=Math.min(W,w+W*0.2); return {x:Math.round((Z.x+ux*e)*10)/10, y:Math.round((Z.y+uy*e)*10)/10}; }
    }
    return null;
  }
  // NACHSICHT (29.12., lib/resolve/schiri-nachsicht.ts, Chris: "geh etwas runter"): das ERSTE Vergehen eines Kaempfers im Gefecht (unter Rot) gibt in diesem Anteil nur eine Ermahnung.
  // Nur mit Umschlag `schiriNachsicht==="neu"`; eigener Wurf, kein rr(). Gleiche Zahl wie SCHIRI_NACHSICHT_ANTEIL und 61-14 (tests/schiri-nachsicht.test.ts).
  const TDM_SCHIRI_NACHSICHT=0.25;
  function tdmSchNachsicht(S,vorher,schwere,schluessel){
    if(!(echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.schiriNachsicht==="neu"))return false;
    if((vorher&&(vorher.verwarnungen>0||vorher.zeitstrafen>0))||schwere>=TDM_SCH_SCHWELLE.rot+S.c.schwellenVerschiebung)return false;
    return tdmSchWurf(S.saat,"nachsicht|"+schluessel)<TDM_SCHIRI_NACHSICHT;
  }
  // Ein Dreck-Foul wird geprueft (der Aufrufer hat die Naehe von hoechstens 2,0 m schon festgestellt und die KI hat sich bewusst dafuer entschieden). `ereignisse` = die Ereignisse des Taktes (ein Pfiff bzw. der
  // Hinweis „nicht gesehen“ wird angehaengt). Rueckgabe: das Urteil.
  function tdmSchPruefe(S,Q,kaempfer,art,A,Z,t,haerte,ereignisse,danach){
    if(!A||!Z||A===Z||A.raus||Z.raus)return null;
    const erz=TDM_SCHIRI_ERZWINGE;
    const mx=(A.x+Z.x)/2, my=(A.y+Z.y)/2, dm=Math.hypot(A.x-Z.x,A.y-Z.y)/TDM_SCHIRI.mPunkt;
    const ev={art, disziplinId:"tdm", zeitS:tdmSchRund(t*Q.taktWand), aktor:{id:A.idx, name:A.n, persoenlichkeit:A.pers, disziplin:TDM_SCH_DI.get(A)}, ziel:{id:Z.idx, name:Z.n},
      abstandM:+dm.toFixed(3), inRechnung:true, imBild:true, haerte, beziehung:((A.beziehung&&A.beziehung[Z.n])||0)*100,
      schiriAbstandM:erz?2:Math.hypot(S.x-mx,S.y-my)/TDM_SCHIRI.mPunkt, sicht:erz?1:tdmSchSicht(S,kaempfer,A,Z,mx,my), zeitstrafeS:TDM_SCHIRI.zeitSek};
    const vorher=S.z.stand[A.idx];
    // BESTECHUNG (20-07): gekaufte Seite sieht er seltener, den ersten Grenzfall des Gegners manchmal sicher (BESTECH.grenz).
    if(!S.bst)S.bst=bestechSeiten(kaempfer,S.saat);
    let c=S.c, grenz=null;
    for(const [seite,b] of S.bst){ if(b.a!=="wirkt")continue; if(seite===A.side)c=Object.assign({},c,{sehschaerfe:c.sehschaerfe*BESTECH.sicht}); else if(b.grenz)grenz=b; }
    if(grenz)c=Object.assign({},S.c,{sehschaerfe:1,bestechlichkeit:0});
    const r=tdmSchBewerte(erz?Object.assign({},S.c,{sehschaerfe:1}):c,S.z,grenz?Object.assign({},ev,{schiriAbstandM:2,sicht:1}):ev,S.saat);   // Aufnahme: der Schiri sieht es immer
    if(grenz&&r.entscheidung!=="sauber"&&r.entscheidung!=="keine-interaktion")grenz.grenz=false;
    if((r.entscheidung==="verwarnung"||r.entscheidung==="zeitstrafe"||r.entscheidung==="platzverweis")&&tdmSchNachsicht(S,vorher,r.protokoll.schwere,ev.zeitS+"|"+A.idx+"|"+Z.idx)){
      // Pfiff ohne Karte: nichts wird verbucht, keine Zeitstrafe, die Vorgeschichte bleibt leer. Ereignis `foul-frei` mit `ermahnt` (keine Karte), damit alle Abnehmer es ohne Strafe lesen.
      if(vorher)S.z.stand[A.idx]=vorher; else delete S.z.stand[A.idx];
      r.entscheidung=r.protokoll.entscheidung="ermahnung"; r.zeitstrafeS=0; r.vomPlatz=false;
      if(!S.gepfiffen){ const p=tdmSchStand(S,kaempfer,mx,my,danach); S.ex=p.x; S.ey=p.y; S.gepfiffen=true; }
      const text=S.c.name+" belässt es bei einer Ermahnung für "+A.n+".";
      ereignisse.push({typ:"foul-frei", ermahnt:true, wer:A.idx, ziel:Z.idx, art, schiri:S.idx, abstand:tdmSchRund(dm), sx:Math.round(S.ex), sy:Math.round(S.ey)});
      S.frei.push({t, wer:A.idx, ziel:Z.idx, art, text, ermahnt:true});
      return r;
    }
    return tdmSchUrteilAnzeigen(S,Q,kaempfer,art,A,Z,t,ereignisse,r,mx,my,dm,danach);
  }
  function tdmSchUrteilAnzeigen(S,Q,kaempfer,art,A,Z,t,ereignisse,r,mx,my,dm,danach){
    if(r.entscheidung==="nicht-gesehen"){
      // Kein Pfiff, keine Karte: nur der kurze Hinweis (Chris 15.12.: „Schiri hat's nicht gesehen“); der Schiri bleibt, wo er ist.
      const text=TDM_SCH_FREI_TEXT.replace("{s}",S.c.name).replace("{a}",A.n);
      ereignisse.push({typ:"foul-frei", wer:A.idx, ziel:Z.idx, art, schiri:S.idx, abstand:tdmSchRund(dm), sx:Math.round(S.ex), sy:Math.round(S.ey)});
      S.frei.push({t, wer:A.idx, ziel:Z.idx, art, text});
      return r;
    }
    if(r.entscheidung!=="verwarnung"&&r.entscheidung!=="zeitstrafe"&&r.entscheidung!=="platzverweis")return r;
    // Er pfeift: beim ersten Pfiff des Taktes laeuft er neben die Szene, danach bleibt er dort.
    if(!S.gepfiffen){ const p=tdmSchStand(S,kaempfer,mx,my,danach); S.ex=p.x; S.ey=p.y; S.gepfiffen=true; }
    const takteS=r.zeitstrafeS>0?Math.max(1,Math.round(r.zeitstrafeS/Q.taktWand)):0;
    const typ=r.vomPlatz?"foul-rot":(r.zeitstrafeS>0?"foul-zeit":"foul-gelb");
    const e={typ, wer:A.idx, ziel:Z.idx, art, schiri:S.idx, abstand:tdmSchRund(dm), sx:Math.round(S.ex), sy:Math.round(S.ey)};
    if(takteS>0)e.strafe=takteS;
    ereignisse.push(e);
    TDM_KARTEN_LOG.push({art:typ==="foul-rot"?"rot":typ==="foul-zeit"?"zeit":"gelb", a:A.n, b:Z.n, vorfall:art});   // KARTEN (16.12.): fuers Liga-Nachspiel, siehe 82-02
    S.pfiffe.push({t, typ, wer:A.idx, ziel:Z.idx, art, text:r.text});
    if(r.zeitstrafeS>0||r.vomPlatz)S.offen.push({k:A, urteil:r.vomPlatz?"platzverweis":"zeitstrafe", takte:takteS});
    return r;
  }
  // Nach den K.o. des Taktes: die Strafen wirken (siehe Kopf). Aufruf vor der Pruefung „ausgeloescht“.
  function tdmSchStrafenAnwenden(S,t){
    for(const o of S.offen){
      const k=o.k;
      if(o.urteil==="platzverweis"){ k.platz=true; k.strafe=false; k.raus=true; k.rueckTakt=null; }
      else if(!k.platz){
        if(k.raus){ if(k.rueckTakt!=null)k.rueckTakt+=o.takte; }
        else{ k.raus=true; k.strafe=true; k.rueckTakt=t+1+o.takte; }
      }
    }
    S.offen.length=0;
  }
  // Der Stand am Taktende fuer die Wiedergabe: x/y = Standort bei den Schlaegen (nach dem Weg), ex/ey = Standort nach einem Pfiff.
  const tdmSchSnap=(S)=>({x:Math.round(S.x), y:Math.round(S.y), ex:Math.round(S.ex), ey:Math.round(S.ey)});
  // Die Zusammenfassung am Ergebnis des Gefechts (nur mit Schiri): wer pfiff, alle Urteile (auch uebersehene), die sichtbaren Pfiffe.
  function tdmSchBeschreibung(S){
    return {idx:S.idx, id:S.c.id, name:S.c.name, typ:S.c.typ, figur:S.c.figur, protokoll:S.z.protokoll.slice(), pfiffe:S.pfiffe.slice(), frei:S.frei.slice(), dreck:S.dreck.slice()};
  }
  // Lesestand fuer Tests und Sonden: das Urteil zu einer Folge von Ereignissen (Paritaet zum Kern).
  function tdmSchKernSonde(idx,ereignisse,saat){
    const c=TDM_SCH_POOL[idx], z={stand:{},protokoll:[]};
    const r=ereignisse.map(e=>{ const x=tdmSchBewerte(c,z,e,saat); return {entscheidung:x.entscheidung, foul:x.foul, zeitstrafeS:x.zeitstrafeS, vomPlatz:x.vomPlatz, symbol:x.symbol, text:x.text, schwere:x.protokoll.schwere, wahrnehmung:x.protokoll.wahrnehmung, grund:x.protokoll.grund}; });
    return {schiri:{id:c.id,name:c.name,typ:c.typ,sehschaerfe:c.sehschaerfe,schwellenVerschiebung:c.schwellenVerschiebung,bestechlichkeit:c.bestechlichkeit,figur:c.figur}, urteile:r, waehle:tdmSchWaehle(saat,"tdm","")};
  }

  // <hash-aus> SCHIRI IM TDM, ANZEIGE (P10, 15.12.): reine Anzeige -- die Schiri-Figur am Rand der Buehne (Gehen, Pfiff aus PR #2350), die gezeigte Karte, der Einblender und das Verschwinden einer bestraften Figur.
  // Kein rr(), kein Feld an Kaempfer-/Spielerobjekten (Anzeigezustand in modulweiten Objekten und einer WeakSet, Wanduhr-Zeit). Der Ort des Schiris steht im Protokoll (`takte[].s`, siehe tdmSchSnap), die
  // Wiedergabe laeuft ihn nur ab: Weg zum Standort bei den Schlaegen (erste Haelfte des Taktes), nach einem Pfiff neben die Szene (bis 0,88), dort bleibt er bis zum naechsten Takt.
  // Ein uebersehenes Foul erzeugt kein Ereignis und damit auch keine Anzeige.
  const tdmStrafeAus=new WeakSet();   // Anzeige-Figuren, die gerade nicht auf dem Feld stehen (Zeitstrafe, Platzverweis): nicht gezeichnet
  const TDM_SCH_ANZ=Object.freeze({karteMs:1800, pfiffMs:1100, boxMs:3400, farbe:{gelb:"#f2cf2f", zeit:"#f08a1c", rot:"#e0382f", frei:"#9fb0c6"}, kopf:{gelb:"VERWARNUNG", zeit:"ZEITSTRAFE", rot:"PLATZVERWEIS", frei:"NICHT GESEHEN"}});
  const tdmSchAnz={ab:0, sym:null, fx:[], boxen:[], letzt:null, aus:[]};
  const TDM_SCH_STRAFE_MS=1700;   // so lange bleibt die bestrafte Figur noch im Bild (mit Ring und Karte), dann verlaesst sie das Feld
  const tdmSchFigur={n:"", id:0, hp:1, max:1, vx:0, vy:0, lunge:0, vizArt:null, vizArtProg:0};
  function tdmSchAnzStart(g){
    tdmSchAnz.ab=0; tdmSchAnz.sym=null; tdmSchAnz.fx.length=0; tdmSchAnz.boxen=[]; tdmSchAnz.letzt=null; tdmSchAnz.aus.length=0;
    const s=g&&g.gefecht&&g.gefecht.schiri;
    if(s&&s.figur)pixelFigurVorladen([s.figur]);   // der Anpfiff wartet, bis die Figur geladen ist
  }
  // Ort des Schiris jetzt (Leinwandpunkte) aus dem Protokoll; null ohne Schiri.
  function tdmSchLage(R){
    const gf=R&&R.g&&R.g.gefecht; if(!gf||!gf.schiri||!gf.start||!gf.start.s)return null;
    const D=tdmTaktSek(R), tl=t-(R.tStart||0), st=gf.start.s;
    if(tl<TDM_REPLAY_ANMARSCH||!gf.takte.length)return {x:st.ex,y:st.ey,lauf:false};
    const takt=Math.max(1,Math.min(gf.gespielt,1+Math.floor((tl-TDM_REPLAY_ANMARSCH)/D)));
    const an=Math.max(0,Math.min(1,(tl-TDM_REPLAY_ANMARSCH-(takt-1)*D)/D));
    const vor=takt<=1?st:gf.takte[takt-2].s, nach=gf.takte[takt-1].s;
    if(!vor||!nach)return {x:st.ex,y:st.ey,lauf:false};
    if(an<0.45){ const p=kzwGlatt(an/0.45); return {x:vor.ex+(nach.x-vor.ex)*p, y:vor.ey+(nach.y-vor.ey)*p, lauf:p<1}; }
    const p=kzwGlatt((an-0.45)/0.43);
    return {x:nach.x+(nach.ex-nach.x)*p, y:nach.y+(nach.ey-nach.y)*p, lauf:p<1};
  }
  // Das Urteil zu einem Pfiff-Ereignis (Text aus dem Kern-Port, am Ergebnis des Gefechts).
  function tdmSchPfiffText(R,e,takt){
    const s=R.g.gefecht.schiri, p=s&&s.pfiffe.find(x=>x.t===takt&&x.wer===e.wer&&x.ziel===e.ziel&&x.art===e.art);
    return p&&p.text?p.text:null;
  }
  // Waehrend eines Pfiffs zeigt das Bild nur diese eine Meldung: Schwebetexte ohne Zahl (Aufruf `schwebeT` in 82-02) schweigen, solange die Karte steht.
  function tdmSchStumm(){
    if(!(tdmSchAnz.ab>0)||!tdmReplay||!tdmReplay.respawn)return false;
    const ms=tdmKoerperFrier!=null?tdmKoerperFrier:jetztMs();
    return ms-tdmSchAnz.ab<TDM_SCH_ANZ.karteMs;
  }
  const schwebeT=(o)=>{ if(!tdmSchStumm())schwebe(o); };
  // Beginn des naechsten Urteils im Bild: nie gleichzeitig mit einem laufenden (Karte und Pfiff stehen `karteMs`); ein zweites Urteil im selben Moment wartet, bis das erste Karte und Pfiff beendet hat.
  function tdmSchTermin(ms){
    let ab=ms; for(const f of tdmSchAnz.fx)if(f.ab+TDM_SCH_ANZ.karteMs>ab)ab=f.ab+TDM_SCH_ANZ.karteMs;
    return ab;
  }
  // Ein Pfiff wird gezeigt (Aufruf aus tdmReplayEreignis, 82-02). `still` = nur den Endzustand nachziehen.
  function tdmSchFoul(e,still,takt){
    const R=tdmReplay; if(!R||!R.respawn)return;
    const A=U[e.wer], Z=U[e.ziel]; if(!A)return;
    const sym=e.typ==="foul-rot"?"rot":e.typ==="foul-zeit"?"zeit":"gelb";
    // Wer im selben Takt faellt, wird vom K.o. gezeigt (liegt am Boden); die Strafe verlaengert dann nur seine Rueckkehr.
    const faelltJetzt=R.g.gefecht.takte[takt-1].ereignisse.some(x=>x.typ==="ko"&&x.ziel===e.wer);
    const strafeAnwenden=()=>{ if(A.down)return; A.down=true; tdmStrafeAus.add(A); if(sym==="zeit")tdmRespWartet(A,e.wer,takt); else A.downBis=null; };
    if((sym==="zeit"||sym==="rot")&&!faelltJetzt&&!A.down){
      if(still)strafeAnwenden();
      else tdmSchAnz.aus.push({ab:tdmSchTermin(tdmKoerperFrier!=null?tdmKoerperFrier:jetztMs()), tun:strafeAnwenden});   // erst nach dem Pfiff vom Feld: im Foul-Moment steht der Bestrafte sichtbar da
    }
    if(still)return;
    const ms0=tdmKoerperFrier!=null?tdmKoerperFrier:jetztMs(), ms=tdmSchTermin(ms0), text=tdmSchPfiffText(R,e,takt)||"Pfiff.", s=R.g.gefecht.schiri;
    // Karte und Pfiff (`tdmSchAnz.ab`, `sym`) setzt zeichneTdmSchiri, sobald dieses Urteil an der Reihe ist.
    tdmSchAnz.fx.push({ab:ms, bis:ms+TDM_SCH_ANZ.boxMs, sym, a:e.wer, b:e.ziel, kopf:TDM_SCH_ANZ.kopf[sym]+(sym==="zeit"&&e.strafe?" "+Math.round(e.strafe*R.g.gefecht.regel.taktWand)+" s":""), name:s?s.name:"Schiri", zeile:text, art:e.art});
    if(tdmSchAnz.fx.length>8)tdmSchAnz.fx.shift();
    feedEreignis(A.side,text);
    for(const x of tdmBezFx)if(x.kopf&&x.bis>ms)x.kopf=null;   // B4-Einblender (Freunde, Rivalen) weichen dem Pfiff, der Faden bleibt
    // Eine Meldung je Moment: andere Schwebetexte (Neues Ziel, Abgefangen, Falle gleich ...) weichen, Schadenszahlen bleiben. Das Wort steht am Bestraften.
    for(let i=floats.length-1;i>=0;i--){ const f=floats[i]; if(f&&f.txt&&!/^[−+-]?\d/.test(f.txt)&&!f._schiri)floats.splice(i,1); }
    // Das Wort (Gelb, Zeitstrafe, Platzverweis) zeichnet tdmSchMarken genau am Bestraften.
  }
  // Der Dreck selbst (Ereignis `dreck`, P10 Umbau 15.12.): rote Linie vom Taeter zum Opfer, ein Wort am Taeter, eine Zeile im Feed. Gezeigt wird die Tat, ob der Schiri sie sieht, zeigt erst der Pfiff danach.
  function tdmDreckAnzeige(e,still){
    if(still)return;
    const A=U[e.wer], Z=U[e.ziel]; if(!A||!Z)return;
    const wort=e.art==="camp"?"Spawn-Camping!":e.art==="heiler"?"Von hinten!":"Schubser!";
    tdmKoerperFxLegen({typ:"rempler", ax:A.x, ay:A.y, zx:Z.x, zy:Z.y, dauer:760, farbe:"#e0382f"});
    schwebeT({x:A.x,y:A.y-62,txt:wort,life:1.3,crit:true});
    A.lunge=Math.max(A.lunge||0,0.18); if(e.art==="falle")Z.lunge=Math.max(Z.lunge||0,0.2);
    feedEreignis(A.side,e.art==="camp"?A.n+" lauert am Tor und schlägt "+Z.n+" trotz Rückkehrschutz.":e.art==="heiler"?A.n+" greift den Heiler "+Z.n+" von hinten an.":A.n+" stößt "+Z.n+" in die Stachelfalle.");
  }
  // Der Dreck blieb unbemerkt (Ereignis `foul-frei`): nur der kurze Hinweis „Schiri hat's nicht gesehen“, keine Karte, keine Strafe.
  function tdmSchFrei(e,still,takt){
    if(still)return;
    const R=tdmReplay; if(!R||!R.respawn)return;
    const A=U[e.wer]; if(!A)return;
    const s=R.g.gefecht.schiri, p=s&&s.frei&&s.frei.find(x=>x.t===takt&&x.wer===e.wer&&x.ziel===e.ziel&&x.art===e.art), text=p&&p.text?p.text:e.ermahnt?"Der Schiri ermahnt nur.":"Der Schiri hat nichts gesehen.";
    const ms=tdmSchTermin(tdmKoerperFrier!=null?tdmKoerperFrier:jetztMs());
    tdmSchAnz.fx.push({ab:ms, bis:ms+TDM_SCH_ANZ.boxMs, sym:"frei", ermahnt:!!e.ermahnt, a:e.wer, b:e.ziel, kopf:e.ermahnt?"ERMAHNUNG":TDM_SCH_ANZ.kopf.frei, name:s?s.name:"Schiri", zeile:text, art:e.art});
    if(tdmSchAnz.fx.length>8)tdmSchAnz.fx.shift();
    feedEreignis(A.side,text);
    for(const x of tdmBezFx)if(x.kopf&&x.bis>ms)x.kopf=null;
  }
  // Waehrend des Pfiffs: ein Ring in der Farbe der Karte am Bestraften (mit kleiner Karte ueber dem Kopf), ein heller Ring am Opfer. So sind Akteur, Ziel und Schiri im Foul-Moment klar zu erkennen.
  function tdmSchMarken(kr,ms){
    for(const f of tdmSchAnz.fx){
      const kt=ms-f.ab; if(kt<0||kt>=TDM_SCH_STRAFE_MS+400)continue;
      const A=U[f.a], Z=U[f.b]; if(!A)continue;
      const a=Math.max(0,Math.min(1,kt/150,(TDM_SCH_STRAFE_MS+400-kt)/350)), farbe=TDM_SCH_ANZ.farbe[f.sym], fg=kr.fig;
      ctx.save(); ctx.globalAlpha=a;
      // Geist: Bestrafter und Opfer stehen auch hinter einer Pappwand oder Saeule sichtbar (die Figur noch einmal halbtransparent darueber, wie im Zeitfahren)
      ctx.globalAlpha=a*0.6; ctx.imageSmoothingEnabled=false;
      for(const g of [A,Z]){ if(!g||g.down||tdmStrafeAus.has(g))continue; const q=kernKoerper(kr,g.x,g.y); kernFigurZeichnen(kr,g,q[0],q[1]); }
      ctx.globalAlpha=a;
      const pa=kernPunkt(kr,A.x,A.y);
      ctx.strokeStyle=farbe; ctx.lineWidth=3; ctx.beginPath(); ctx.ellipse(pa[0],pa[1],kr.ringRx*1.25,kr.ringRy*1.25,0,0,Math.PI*2); ctx.stroke();
      ctx.translate(pa[0],pa[1]-(kr.koerperHoch+52)*fg); ctx.rotate(-0.1);
      ctx.fillStyle=farbe; ctx.strokeStyle="rgba(10,12,16,.9)"; ctx.lineWidth=2;
      if(f.sym!=="frei"){ ctx.beginPath(); ctx.roundRect(-4.5*fg,-7*fg,9*fg,14*fg,1.5*fg); ctx.fill(); ctx.stroke(); }   // übersehener Dreck: keine Karte
      if(f.sym==="zeit"){ ctx.fillStyle="#1b1305"; ctx.font="700 "+Math.round(8*fg)+"px 'Barlow Condensed',sans-serif"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText("Z",0,1); }
      ctx.restore();
      ctx.save(); ctx.globalAlpha=a; ctx.font="700 "+Math.round(15*fg)+"px 'RaniraSeason','Barlow Condensed',sans-serif"; ctx.textAlign="center"; ctx.textBaseline="middle";
      ctx.lineWidth=4; ctx.lineJoin="round"; ctx.strokeStyle="rgba(8,10,14,.92)"; const wort=f.sym==="rot"?"Platzverweis":f.sym==="zeit"?"Zeitstrafe":f.sym==="frei"?"Nicht gesehen":"Gelb", wy=pa[1]-(kr.koerperHoch+76)*fg;
      if(!f.ermahnt){ ctx.strokeText(wort,pa[0],wy); ctx.fillStyle=farbe; ctx.fillText(wort,pa[0],wy); }   // Ermahnung: das Hinweisfeld sagt es schon
      ctx.restore();
      if(Z&&!Z.down){
        ctx.save(); ctx.globalAlpha=a*0.9; const pz=kernPunkt(kr,Z.x,Z.y);
        ctx.strokeStyle="#f4f4f4"; ctx.lineWidth=2; ctx.setLineDash([6,5]); ctx.beginPath(); ctx.ellipse(pz[0],pz[1],kr.ringRx*1.1,kr.ringRy*1.1,0,0,Math.PI*2); ctx.stroke();
        ctx.restore();
      }
    }
  }
  // Die Fenster des HUD ueber der Leinwand (Anteile wie im Mockup bei 16:9): Spielerlisten links und rechts samt Rollen-Fenster, Karte und Kleines Fenster unten rechts, Mannschaftsleiste unten.
  function tdmSchHudFenster(){
    return [{x0:0,x1:W*0.172,y0:0,y1:H},{x0:W*0.828,x1:W,y0:0,y1:H},{x0:W*0.68,x1:W*0.83,y0:H*0.77,y1:H},{x0:0,x1:W,y0:H*0.935,y1:H}];
  }
  // Der Bildpunkt des Schiris: nie hinter einem HUD-Fenster (Figur, Name und Karte brauchen etwa 30 Punkte links und 110 rechts vom Fusspunkt). Reine Anzeige; der Weg im Protokoll bleibt unveraendert.
  function tdmSchSichtPunkt(kr,lage){
    const q=kernPunkt(kr,lage.x,lage.y); let x=q[0], y=q[1];
    const L=tdmSchHudFenster(), kopf=(kr.koerperHoch+58)*kr.fig;
    x=Math.max(x,L[0].x1+30); x=Math.min(x,L[1].x0-110);
    if(x+110>L[2].x0&&x-30<L[2].x1)y=Math.min(y,L[2].y0-24);
    y=Math.min(y,L[3].y0-24);
    return [x,Math.max(y,kopf)];
  }
  // Die Figur des Schiris, die Karte und der Einblender; aufgerufen aus draw() (70-01) nach den Beziehungs-Faeden.
  function zeichneTdmSchiri(){
    const R=tdmReplay; if(!R||!R.respawn||disc!=="tdm")return;
    const gf=R.g.gefecht, S=gf.schiri; if(!S)return;
    const lage=tdmSchLage(R); if(!lage)return;
    const kr=kernAktuell; if(!kr)return;
    const ms=tdmKoerperFrier!=null?tdmKoerperFrier:jetztMs();
    for(let i=tdmSchAnz.aus.length-1;i>=0;i--)if(ms-tdmSchAnz.aus[i].ab>=TDM_SCH_STRAFE_MS){ tdmSchAnz.aus[i].tun(); tdmSchAnz.aus.splice(i,1); }
    for(const f of tdmSchAnz.fx)if(!f.k&&ms>=f.ab){ f.k=true; if(f.sym!=="frei"){ tdmSchAnz.ab=f.ab; tdmSchAnz.sym=f.sym; } }   // das Urteil ist an der Reihe: Karte und Pfiff
    tdmSchMarken(kr,ms);
    const z=pixelFigurBereit(S.figur);
    // Bewegung (Weltpunkte je Sekunde) fuer Gehen und Blick; beim Standbild der Aufnahme: stehen.
    let vx=0, vy=0;
    const lz=tdmSchAnz.letzt;
    if(lz&&tdmKoerperFrier==null){ const dt=(ms-lz.ms)/1000; if(dt>0.001&&dt<0.5){ vx=(lage.x-lz.x)/dt; vy=(lage.y-lz.y)/dt; } }
    tdmSchAnz.letzt={x:lage.x,y:lage.y,ms};
    const pfeift=ms-tdmSchAnz.ab<TDM_SCH_ANZ.pfiffMs&&tdmSchAnz.ab>0;
    // Blick: laufend in Laufrichtung, sonst (und beim Pfiff) zur Szene bzw. zur Feldmitte.
    let bx=vx, by=vy;
    const letzter=tdmSchAnz.fx[tdmSchAnz.fx.length-1];
    if(Math.abs(vx)+Math.abs(vy)<6||pfeift){
      const a=letzter&&pfeift?U[letzter.a]:null, b=letzter&&pfeift?U[letzter.b]:null;
      const zx=a&&b?(a.x+b.x)/2:KZW.tdm.feld.mitteX, zy=a&&b?(a.y+b.y)/2:KZW.tdm.feld.mitteY;
      bx=zx-lage.x; by=zy-lage.y;
    }
    const sx=kr.m[0]*bx+kr.m[2]*by, sy=kr.m[1]*bx+kr.m[3]*by;
    const r0=Math.abs(sx)>=Math.abs(sy)?(sx>0?3:1):(sy>0?2:0);
    const p=tdmSchSichtPunkt(kr,lage);
    ctx.save();
    ctx.globalAlpha=1;
    ctx.fillStyle="rgba(0,0,0,.35)"; ctx.beginPath(); ctx.ellipse(p[0],p[1],kr.ringRx*0.8,kr.ringRy*0.8,0,0,Math.PI*2); ctx.fill();
    if(z){
      const st=tdmSchFigur;
      st.n=S.figur; st.vx=vx*0.35; st.vy=vy*0.35;
      st.vizArt=pfeift?"pfiff":null; st.vizArtProg=pfeift?Math.min(1,(ms-tdmSchAnz.ab)/(TDM_SCH_ANZ.pfiffMs*0.65)):0;
      ctx.save();
      try{ ctx.translate(p[0],p[1]); ctx.scale(kr.fig,kr.fig); ctx.imageSmoothingEnabled=false; zeichnePixelFigur(ctx,st,0,-kr.koerperHoch,1.04,z,r0); }
      finally{ ctx.restore(); }
    }
    // Name unter dem Schiri
    ctx.font="600 11px 'Barlow Condensed',sans-serif"; ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.85)"; ctx.lineJoin="round";
    ctx.textAlign="left"; ctx.strokeText("Schiri "+S.name,p[0]+kr.ringRx*0.9,p[1]-4); ctx.fillStyle="#f4f4f4"; ctx.fillText("Schiri "+S.name,p[0]+kr.ringRx*0.9,p[1]-4); ctx.textAlign="center";
    // Die Karte: ueber dem Kopf, solange sie gezeigt wird (bei Zeitstrafe orange, Platzverweis rot)
    const kt=ms-tdmSchAnz.ab;
    if(tdmSchAnz.ab>0&&kt<TDM_SCH_ANZ.karteMs&&tdmSchAnz.sym){
      const f=kr.fig, a=Math.min(1,kt/120,(TDM_SCH_ANZ.karteMs-kt)/300), kx=p[0]+10*f, ky=p[1]-(kr.koerperHoch+40)*f;
      ctx.globalAlpha=Math.max(0,a); ctx.save(); ctx.translate(kx,ky); ctx.rotate(-0.12);
      ctx.fillStyle=TDM_SCH_ANZ.farbe[tdmSchAnz.sym]; ctx.strokeStyle="rgba(10,12,16,.9)"; ctx.lineWidth=2;
      ctx.beginPath(); ctx.roundRect(-8*f,-12*f,16*f,24*f,2*f); ctx.fill(); ctx.stroke();
      if(tdmSchAnz.sym==="zeit"){ ctx.fillStyle="#1b1305"; ctx.font="700 "+Math.round(11*f)+"px 'Barlow Condensed',sans-serif"; ctx.fillText("Z",0,1); }
      ctx.restore();
    }
    ctx.restore();
    zeichneTdmSchiriBox(kr,ms);
  }
  // Der Einblender zum Pfiff: zwei Zeilen im dunklen Schild in der Farbe der Karte. Er steht NIE auf Figuren oder Marken: aus mehreren Plaetzen ueber, unter und neben der Szene nimmt er den mit der
  // kleinsten Ueberdeckung (Figuren, Gesichtsmarken, andere Einblender, Anzeigetafeln oben, Rand), bei Gleichstand den ersten (zuerst oben). Hoechstens zwei zugleich.
  function zeichneTdmSchiriBox(kr,ms){
    const A=tdmSchAnz;
    for(let i=A.fx.length-1;i>=0;i--)if(ms>=A.fx[i].bis&&tdmKoerperFrier==null)A.fx.splice(i,1);
    const aktiv=A.fx.filter(f=>ms>=f.ab&&ms<f.bis&&U[f.a]&&U[f.b]).slice(-2);
    if(!aktiv.length){ A.boxen=[]; return; }
    const hoch=kr.koerperHoch*0.55, pkt=(u)=>{ const q=kernPunkt(kr,u.x,u.y); return [q[0],q[1]-hoch]; };
    const OBEN=72, FIG_H=kr.koerperHoch+16, FIG_B=22, hind=[];
    for(const u of U){ if(!u||u.down||tdmStrafeAus.has(u))continue; const q=kernPunkt(kr,u.x,u.y); hind.push({x0:q[0]-FIG_B,x1:q[0]+FIG_B,y0:q[1]-FIG_H,y1:q[1]+10}); }
    for(const m of (typeof gesichtsMarken!=="undefined"?gesichtsMarken:[]))hind.push({x0:m.x-m.r-2,x1:m.x+m.r+2,y0:m.y-m.r-2,y1:m.y+m.r+2});
    for(const b of (typeof schwebeBoxenAnzeige!=="undefined"?schwebeBoxenAnzeige:[]))hind.push({x0:b.x-b.hb,x1:b.x+b.hb,y0:b.y-13,y1:b.y+6});
    for(const b of (typeof tdmBezBoxen!=="undefined"?tdmBezBoxen:[]))hind.push({x0:b.x-b.bw/2-4,x1:b.x+b.bw/2+4,y0:b.y-b.bh/2-3,y1:b.y+b.bh/2+3});
    // Die Fenster des HUD liegen ueber der Leinwand: Spielerlisten links und rechts, Karte unten rechts, Kleines Fenster und Regie-Karte (Anteile der Leinwand wie im Mockup bei 16:9); der Einblender meidet sie.
    for(const r of tdmSchHudFenster())hind.push(r);
    const lage=tdmSchLage(tdmReplay), sp=lage?tdmSchSichtPunkt(kr,lage):null;
    if(sp)hind.push({x0:sp[0]-26,x1:sp[0]+34,y0:sp[1]-(kr.koerperHoch+58)*kr.fig,y1:sp[1]+22});   // der Schiri samt Karte
    const flaeche=(a,b)=>Math.max(0,Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0))*Math.max(0,Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0));
    const belegt=[];
    ctx.save(); ctx.textAlign="center"; ctx.textBaseline="middle";
    for(const f of aktiv){
      const a=pkt(U[f.a]), b=pkt(U[f.b]), mx=(a[0]+b[0])/2, yo=Math.min(a[1],b[1]), yu=Math.max(a[1],b[1]);
      const aus=Math.max(0,Math.min(1,(ms-f.ab)/220,(f.bis-ms)/320)), farbe=TDM_SCH_ANZ.farbe[f.sym];
      ctx.font="700 13px 'Barlow Condensed',sans-serif"; const kopfT=f.kopf+"  "+f.name, w1=ctx.measureText(kopfT).width;
      ctx.font="600 12px 'Barlow Condensed',sans-serif"; const w2=ctx.measureText(f.zeile).width;
      const bw=Math.min(W-16,Math.max(w1,w2)+20), bh=38, kand=[];
      for(const dy of [112,152,192])kand.push([mx,yo-dy]);
      for(const dy of [38,78])kand.push([mx,yu+dy]);
      for(const dx of [bw/2+48,bw/2+96]){ kand.push([mx+dx,(yo+yu)/2-30]); kand.push([mx-dx,(yo+yu)/2-30]); }
      let best=null;
      kand.forEach((c,i)=>{
        const x=Math.min(W-bw/2-6,Math.max(bw/2+6,c[0])), y=c[1], r={x0:x-bw/2,x1:x+bw/2,y0:y-bh/2,y1:y+bh/2};
        let sc=i*2;
        if(r.y0<OBEN)sc+=(OBEN-r.y0)*bw; if(r.y1>H-8)sc+=(r.y1-H+8)*bw;
        for(const h of hind)sc+=flaeche(r,h)*3;
        for(const q of belegt)sc+=flaeche(r,{x0:q.x-q.bw/2-4,x1:q.x+q.bw/2+4,y0:q.y-q.bh/2-3,y1:q.y+q.bh/2+3})*6;
        if(!best||sc<best.sc)best={sc,x,y};
      });
      const x=best.x, y=best.y; belegt.push({x,y,bw,bh,sym:f.sym,kopf:f.kopf});
      ctx.globalAlpha=0.95*aus; ctx.fillStyle="rgba(8,10,14,.88)"; ctx.strokeStyle=farbe; ctx.lineWidth=1.8;
      ctx.beginPath(); ctx.roundRect(x-bw/2,y-bh/2,bw,bh,6); ctx.fill(); ctx.stroke();
      ctx.fillStyle=farbe; ctx.fillRect(x-bw/2+1,y-bh/2+6,3,bh-12);
      ctx.globalAlpha=aus; ctx.font="700 13px 'Barlow Condensed',sans-serif"; ctx.fillStyle=farbe; ctx.fillText(kopfT,x,y-8);
      ctx.font="600 12px 'Barlow Condensed',sans-serif"; ctx.fillStyle="#e8eef8"; ctx.fillText(f.zeile,x,y+9);
    }
    ctx.restore();
    A.boxen=belegt;
  }
  // Lesestand fuer Aufnahme und Sichtpruefung (Sonde `tdmSchiriStand`).
  function tdmSchiriStand(){
    const R=tdmReplay, S=R&&R.g&&R.g.gefecht&&R.g.gefecht.schiri; if(!S)return null;
    const lage=tdmSchLage(R), ms=tdmKoerperFrier!=null?tdmKoerperFrier:jetztMs();
    return {name:S.name, typ:S.typ, figur:S.figur, ort:lage?{x:Math.round(lage.x),y:Math.round(lage.y)}:null, pfeift:ms-tdmSchAnz.ab<TDM_SCH_ANZ.pfiffMs&&tdmSchAnz.ab>0, karte:tdmSchAnz.sym,
      boxen:tdmSchAnz.boxen.map(b=>({x:Math.round(b.x),y:Math.round(b.y),bw:Math.round(b.bw),bh:Math.round(b.bh),kopf:b.kopf})), draussen:U.filter(u=>tdmStrafeAus.has(u)).map(u=>u.n), geist:tdmSchAnz.fx.slice(-1).flatMap(f=>[U[f.a],U[f.b]]).filter(Boolean).map(u=>({n:u.n,x:Math.round(u.x),y:Math.round(u.y),down:!!u.down,hp:Math.round(u.hp)})), pfiffe:S.pfiffe.length, urteile:S.protokoll.length, frei:S.frei.length, dreck:S.dreck.filter(d=>d.wagt).length,
      letzt:(()=>{ const f=tdmSchAnz.fx[tdmSchAnz.fx.length-1]; return f?{sym:f.sym,art:f.art,aktiv:ms>=f.ab&&ms<f.bis}:null; })()};
  }
  // </hash-aus>
  // <hash-aus> TEXTBLASEN IM GEDRAENGE (T1, 18.12., Sichtung M3/M14: im Gefecht standen bis zu zwoelf Woerter uebereinander): reine Anzeige im Format Respawn, kein rr(), kein Feld an Kaempfer-/Spielerobjekt;
  // je Schwebetext eine Karte in der WeakMap `tdmTbInfo`, die Texte selbst (`floats`, Zeit, Ort) bleiben unberuehrt. Hebel `window.__arena.tdmTextblasen("alt"|"neu"|null)` ("alt" = die Schwebetexte wie bisher, 70-01).
  // REGEL: drei Klassen mit Obergrenze gleichzeitig im Bild: AKTION (grosse Woerter, hoechstens 3), STATUS (kleine Hinweise, hoechstens 2), ZAHL (Schaden und Heilung, hoechstens 8, ab 5 klein).
  // VORRANG innerhalb der Klasse (1 zuerst): Aktion 1 Abgefangen!, Schiri-Meldung (Schubser!, Spawn-Camping!, Von hinten!), 2 Pappwand bricht!, taumelt, letzter Atem, 3 Falle gleich!, Stacheln!;
  // Status 1 Springt ueber!, 2 Rueckzug, Weicht aus, 3 Neues Ziel, 4 Rempler und sonstige Kurzwoerter, 5 Persoenlichkeitssaetze; Zahlen: Heilung vor Wucht-Treffer vor Schaden. Bei Gleichstand gewinnt der juengste.
  // Wer ueber der Grenze liegt, wird nicht mehr gezeigt (bleibt weg, kein Flackern). Gleiche Figur: Zahlen gleichen Vorzeichens, die an derselben Stelle entstehen, solange die erste noch frisch steht (Rest-Leben ueber 0,35), werden zu EINER Summe.
  // ABSTAND: jeder Text steht in einer eigenen Box (echte Breite und Hoehe), ueberlappt keine andere Box, keinen Namen und keine Gesichtsmarke; ist die Stelle belegt, steigt er zeilenweise (Aktion bis 5 Zeilen, Zahl 5, Status 3),
  // sonst entfaellt er. Eine neue Aktion verdraengt Status-Texte an ihrer Stelle (lieber ein Statustext weniger als ein Aktionswort unlesbar). Bereits gesetzte Texte behalten ihre Zeile (kein Springen).
  let TDM_TEXTBLASEN_EXPLIZIT=null;
  const tdmTextblasenAktiv=()=>TDM_TEXTBLASEN_EXPLIZIT!=="alt";
  const TDM_TB=Object.freeze({max:Object.freeze({aktion:3,status:2,zahl:8}), zahlKleinAb:5, dyMax:Object.freeze({aktion:115,zahl:90,status:50}), oben:6, sicht:0.2, fusionLeben:0.35, fusionX:16, fusionY:24, plakettePolster:6, kleinPolster:2, deckendBis:0.3});
  const TDM_TB_TXT=Object.freeze({
    "Abgefangen!":["aktion",1], "Schubser!":["aktion",1], "Spawn-Camping!":["aktion",1], "Von hinten!":["aktion",1],
    "Pappwand bricht!":["aktion",2], "taumelt":["aktion",2], "letzter Atem":["aktion",2],
    "Falle gleich!":["aktion",3,true], "Stacheln!":["aktion",3,true],
    "Springt über!":["status",1], "Rückzug":["status",2], "Weicht aus":["status",2], "Rempler":["status",4]
  });
  const tdmTbInfo=new WeakMap();   // Schwebetext -> Karte {k,p,nr,weg,dy,txt,schrift,stat,rand,hb,h,fx,fy,...}
  const tdmTbFuehrer=[];           // juengste Zahlen-Fuehrer fuer das Zusammenfassen
  let tdmTbNr=0, tdmTbBildNr=0, tdmTbLetzteHind=[];
  const tdmTbZahl=/^([−+-])(\d+)$/;
  function tdmTbNeu(f,bild){
    const I={nr:++tdmTbNr, bild, weg:false, dy:0, platziert:false, stat:false, rand:false, klein:false, fuehrer:null, txt:f.txt, x0:f.x, y0:f.y};
    const z=tdmTbZahl.exec(f.txt), t=TDM_TB_TXT[f.txt];
    if(z){ I.k="zahl"; I.p=f.heil?1:f.crit?2:3; I.vorz=z[1]==="+"?"+":"−"; I.n=+z[2]; I.summe=I.n; }
    else if(t){ I.k=t[0]; I.p=t[1]; I.stat=!!t[2]||t[0]==="status"; }
    else if(f.ansage||f._schiri){ I.k="aktion"; I.p=1; }
    else if(/^Neues Ziel/.test(f.txt)){ I.k="status"; I.p=3; I.stat=true; }
    else if(f.ruf){ I.k="aktion"; I.p=1; I.pers=true; I.dy=30; }   // Charakter-Ruf: hoch genug, dass der Stiel zum Rufer zu sehen ist
    else if(f.pers){ I.k="aktion"; I.p=4; I.pers=true; }   // T6: Persoenlichkeitswort auf der Plakette (Aktion, nach allen Aktionswoertern)
    else if(f.wesen){ I.k="aktion"; I.p=2; I.pers=true; }   // neun Charakterwerte (20-10): Wort ohne Plakette, darf im Gedraenge nicht wegfallen
    else if(f.status){ I.k="status"; I.p=5; I.stat=true; }
    else if(f.crit){ I.k="aktion"; I.p=3; }
    else { I.k="status"; I.p=4; I.stat=true; }
    I.rand=I.k==="status"||I.stat||f.randHell===true||!!f.gross; if(typeof f.gross==="number")I.p=0;   // K4 (19.12.): "taumelt" mit dunklem Rand, sonst auf dem Boden kaum lesbar
    return I;
  }
  const tdmTbSchrift=(f,I)=>{
    if(typeof f.gross==="number")return "800 "+f.gross+"px";   // 82-13: Schadenszahl nach Schadenshoehe
    if(I.k==="aktion")return f.ansage?"800 22px":f.gross?"800 23px":I.stat?"600 13px":I.pers?"700 16px":"700 19px";
    if(I.k==="status")return "700 13px";   // T6: Kurzwoerter (Weicht aus, Neues Ziel, Rueckzug) etwas kraeftiger
    return I.klein?(f.crit?"700 14px":"600 12px"):(f.crit?"700 17px":"600 14px");
  };
  // Die Planung eines Bildes. `geom(f,I)` liefert {x,fy,hb} (Bildstelle ohne Versatz, halbe Breite samt Sicherheit); `hind` = Rechtecke {x0,x1,y0,y1} (Namen, Gesichtsmarken).
  function tdmTbPlan(fl,geom,hind,weich){
    const bild=++tdmTbBildNr;
    for(let i=tdmTbFuehrer.length-1;i>=0;i--){ const L=tdmTbFuehrer[i]; if(L.f.life<=TDM_TB.fusionLeben||L.I.weg)tdmTbFuehrer.splice(i,1); }
    for(const f of fl){
      let I=tdmTbInfo.get(f);
      if(I){ if(I.k==="zahl"&&I.fuehrer===true)I.txt=I.vorz+I.summe; continue; }
      I=tdmTbNeu(f,bild); tdmTbInfo.set(f,I);
      if(I.k!=="zahl")continue;
      const L=tdmTbFuehrer.find(l=>l.I.vorz===I.vorz&&!!l.f.crit===!!f.crit&&Math.abs(l.I.x0-I.x0)<TDM_TB.fusionX&&Math.abs(l.I.y0-I.y0)<TDM_TB.fusionY);
      if(L){ L.I.summe+=I.n; L.I.txt=L.I.vorz+L.I.summe; I.weg=true; I.grund="summe"; }   // gleiche Figur: eine Summe statt zwei Zahlen uebereinander
      else { I.fuehrer=true; tdmTbFuehrer.push({f,I}); }
    }
    // Obergrenzen je Klasse: Vorrang, dann der juengste; wer drueber liegt, bleibt weg
    for(const k of ["aktion","status","zahl"]){
      const lst=fl.filter(f=>{ const I=tdmTbInfo.get(f); return I&&I.k===k&&!I.weg&&f.life>TDM_TB.sicht; });
      lst.sort((a,b)=>{ const A=tdmTbInfo.get(a), B=tdmTbInfo.get(b); return A.p-B.p||B.nr-A.nr; });
      for(let i=TDM_TB.max[k];i<lst.length;i++){ const J=tdmTbInfo.get(lst[i]); J.weg=true; J.grund="grenze"; }
      if(k==="zahl"){ const klein=Math.min(lst.length,TDM_TB.max.zahl)>=TDM_TB.zahlKleinAb; for(const f of fl){ const I=tdmTbInfo.get(f); if(I&&I.k==="zahl")I.klein=klein; } }
    }
    // Aufstellen: schon gesetzte zuerst (behalten ihre Zeile), neue nach Klasse und Vorrang
    const rang={aktion:0,zahl:1,status:2};
    const legen=()=>{
      const es=[];
      for(const f of fl){ const I=tdmTbInfo.get(f); if(!I||I.weg)continue; I.schrift=tdmTbSchrift(f,I); I.h=parseInt(I.schrift.split(" ")[1],10); const g=geom(f,I); I.fx=g.x; I.fxFig=g.x; I.fyB=g.fy; I.hb=g.hb+(I.k==="aktion"?TDM_TB.plakettePolster:0); if(I.k==="aktion"&&typeof W==="number"&&I.hb*2+8<W)I.fx=Math.max(I.hb+4,Math.min(W-I.hb-4,I.fx)); es.push({f,I}); }   // T6: Plakette nie ueber den seitlichen Bildrand hinaus (Stiel bleibt an der Figur)
      es.sort((a,b)=>(b.I.platziert-a.I.platziert)||(a.I.platziert&&b.I.platziert?a.I.nr-b.I.nr:(rang[a.I.k]-rang[b.I.k]||a.I.p-b.I.p||a.I.nr-b.I.nr)));
      const belegt=[];
      const kasten=(I,dy)=>{ const yc=I.fyB-dy, pv=I.k==="aktion"?TDM_TB.plakettePolster-2:(I.stat?TDM_TB.kleinPolster:0); return {x0:I.fx-I.hb,x1:I.fx+I.hb,y0:yc-I.h*0.85-1-pv,y1:yc+I.h*0.25+1+pv,I}; };
      const schneidet=(a,b)=>a.x0<b.x1&&b.x0<a.x1&&a.y0<b.y1&&b.y0<a.y1;
      for(const {f,I} of es){
        const aktion=I.k==="aktion", step=I.h+4+(aktion?2*(TDM_TB.plakettePolster-2):(I.stat?2*TDM_TB.kleinPolster:0));
        if(!I.platziert&&I.fyB-I.h*0.85-(aktion?TDM_TB.plakettePolster:0)<TDM_TB.oben)I.dy=(I.fyB-I.h*0.85-(aktion?TDM_TB.plakettePolster:0))-TDM_TB.oben;   // beim ersten Setzen nie ueber den oberen Bildrand hinaus (dann nach unten)
        let dy=I.dy, kb=kasten(I,dy), ok=false;
        const frei=(k,mitWeich)=>!hind.some(h=>schneidet(k,h))&&!belegt.some(b=>schneidet(k,b)&&!(aktion&&b.I.k==="status"))&&!(mitWeich&&weich&&weich.some(h=>schneidet(k,h)));
        // Sterne und Schild des Taumelns (`weich`) sind weiche Hindernisse: erst ein Platz ohne sie, nur wenn es keinen gibt, bleibt die Plakette dort, wo sie war (sie verschwindet deshalb nicht)
        const dy0=dy;
        for(const mitWeich of (weich&&weich.length&&aktion?[true,false]:[false])){
          for(dy=dy0;dy<=TDM_TB.dyMax[I.k]+(mitWeich?60:0)+(f.ruf?120:0);dy+=step){
            kb=kasten(I,dy);
            if(aktion&&kb.y0<TDM_TB.oben)break;   // Plakette nie ueber den oberen Bildrand hinaus (20.12.: sonst zeigte ihr Stiel aus dem Bild)
            if(!frei(kb,mitWeich))continue;
            ok=true; break;
          }
          if(ok)break;
        }
        if(!ok&&f.ruf){   // Ruf ohne Platz darueber: seitlich neben den Rufer, der Stiel laeuft schraeg zu seinem Kopf
          for(const s of [1,-1]){ I.fx=I.fxFig+s*(I.hb+12); if(I.fx-I.hb<4||(typeof W==="number"&&I.fx+I.hb>W-4))continue;
            for(dy=30;dy>=-10;dy-=20){ kb=kasten(I,dy); if(frei(kb,false)){ ok=true; break; } }
            if(ok)break;
          }
          if(!ok)I.fx=I.fxFig;
        }
        if(!ok&&aktion&&!f.ruf){   // ein Ruf weicht nie nach unten (er laege auf seinem eigenen Rufer). T6/T7 (20.12.): nach oben war kein Platz (z. B. unter einer Einblender-Tafel): ein Aktionswort weicht nach unten aus, solange es im Bild bleibt
          for(dy=-step;dy>=-TDM_TB.dyMax[I.k];dy-=step){
            kb=kasten(I,dy);
            if(kb.y1>H-6)break;
            if(hind.some(h=>schneidet(kb,h))||belegt.some(b=>schneidet(kb,b)&&!(aktion&&b.I.k==="status")))continue;
            ok=true; break;
          }
        }
        if(!ok){ I.weg=true; I.grund="platz"; continue; }
        if(aktion)for(let i=belegt.length-1;i>=0;i--){ const b=belegt[i]; if(b.I.k==="status"&&schneidet(kb,b)){ b.I.weg=true; b.I.grund="verdraengt"; belegt.splice(i,1); } }   // eine neue Aktion verdraengt Status-Texte an ihrer Stelle
        I.dy=dy; I.platziert=true; I.fy=I.fyB-dy; belegt.push(kb);
        I.ueberFx=!!(aktion&&weich&&weich.some(h=>schneidet(kb,h)));   // kein freier Platz neben Sternen und Schild: die Plakette wird nach ihnen noch einmal obenauf gezeichnet (`tdmTbNachzeichnen`)
      }
    };
    // Wo ein Text keinen Platz fand, rueckt der naechste ueber der Grenze nach (damit die Klasse nicht leer bleibt); hoechstens drei Durchgaenge
    for(let durchgang=0;durchgang<3;durchgang++){
      legen();
      let geaendert=false;
      for(const k of ["aktion","status","zahl"]){
        const frei=TDM_TB.max[k]-fl.filter(f=>{ const I=tdmTbInfo.get(f); return I&&I.k===k&&!I.weg&&f.life>TDM_TB.sicht; }).length; if(frei<=0)continue;
        const nach=fl.filter(f=>{ const I=tdmTbInfo.get(f); return I&&I.k===k&&I.weg&&I.grund==="grenze"&&f.life>TDM_TB.sicht; }).sort((a,b)=>{ const A=tdmTbInfo.get(a), B=tdmTbInfo.get(b); return A.p-B.p||B.nr-A.nr; }).slice(0,frei);
        for(const f of nach){ const I=tdmTbInfo.get(f); I.weg=false; I.grund=null; geaendert=true; }
      }
      if(!geaendert)break;
    }
  }
  // Das Bild des Rautenspiels: Bildstelle und Breite je Text aus der Leinwand, Hindernisse = Namen und Gesichtsmarken.
  // Sichtbare Tafeln ueber der Leinwand (DOM) als Rechtecke in Leinwandpunkten; ohne DOM (Node-Motor) oder ohne Tafel leer.
  const TDM_TB_TAFELN=["hudEinblender","bbugcallout","bbug","lsBand"];
  function tdmTbTafelHind(){
    const aus=[]; if(typeof document==="undefined"||!document.getElementById)return aus;
    const c=document.getElementById("cv"); if(!c||!c.getBoundingClientRect)return aus;
    const k=c.getBoundingClientRect(); if(!k.width||!k.height)return aus;
    const sx=W/k.width, sy=H/k.height;
    for(const id of TDM_TB_TAFELN){
      const e=document.getElementById(id); if(!e||e.hidden)continue;
      const r=e.getBoundingClientRect(); if(!r.width||!r.height)continue;
      const x0=(r.left-k.left)*sx-4, x1=(r.right-k.left)*sx+4, y0=(r.top-k.top)*sy-4, y1=(r.bottom-k.top)*sy+4;
      if(x1<0||x0>W||y1<0||y0>H)continue;   // liegt nicht ueber der Leinwand (z. B. darunter im Fluss)
      aus.push({x0,x1,y0,y1});
    }
    return aus;
  }
  function tdmTbBild(kr,cx,namen,liste){
    const texte=liste||floats;
    const geom=(f,I)=>{ const r=f.ruf||f.wesen, q=r&&kr?kernPunkt(kr,r.x,r.y):null, p=q?[q[0],q[1]-kr.koerperHoch-52*kr.fig]:kr?kernFloatPunkt(kr,f):r?[r.x,r.y-52]:[f.x,f.y];   // Ruf und Charakterwort (20-10): folgt der laufenden Figur
      if(r)I.fussY=q?q[1]-kr.koerperHoch-30*kr.fig:r.y-30; cx.font=I.schrift+" 'RaniraSeason',Georgia,'Times New Roman',serif"; return {x:p[0],fy:p[1],hb:cx.measureText(I.txt).width/2+7}; };
    const hind=[];
    for(const p of namen)hind.push({x0:p.x-p.halbBreite,x1:p.x+p.halbBreite,y0:p.y-12,y1:p.y+5});
    for(const m of gesichtsMarken)hind.push({x0:m.x-m.r-2,x1:m.x+m.r+2,y0:m.y-m.r-2,y1:m.y+m.r+2});
    for(const r of tdmTbTafelHind())hind.push(r);   // T6/T7 (20.12.): Einblender-Tafeln (First Blood, Stand, Uhr) sind Hindernisse, Texte stehen nie darunter
    hind.push(tdmUhrZone());   // Uhr oben Mitte: keine Einblendung darunter (PM-Sichtung 20.12.)
    tdmTbLetzteHind=hind;
    tdmTbPlan(texte,geom,hind,typeof tdmTaumelKaesten==="function"?tdmTaumelKaesten(kr):null);
    tdmTbPlakettenSammeln(texte);
  }
  // EINBLENDUNGEN LESBAR (20.12.): Aktionswoerter (Abgefangen!, Pappwand bricht!, Schubser! ...) stehen auf einer dunklen Plakette mit hellem Rand in der Farbe des Worts; sie bleiben bis kurz vor Schluss voll deckend
  // (vorher blendete schon das erste Leben aus und das rote Wort ging im Boden unter). Wurde der Text zeilenweise nach oben versetzt, haelt ein Stiel mit Punkt ihn an seiner Figur (Akteur bleibt erkennbar).
  const tdmTbRunde=(cx,x,y,w,h,r)=>{ cx.beginPath(); if(cx.roundRect)cx.roundRect(x,y,w,h,r); else cx.rect(x,y,w,h); };
  // STIEL OHNE KREUZUNG (20.12.): die Plaketten des laufenden Bildes (Kasten je gezeigter Aktion); der Stiel einer hoeher gestapelten Plakette laeuft nicht mehr senkrecht durch die darunter liegenden,
  // sondern seitlich an ihnen vorbei (aus der Flanke der eigenen Plakette heraus) und biegt erst unter der letzten zum Fusspunkt der Figur zurueck. Reine Anzeige.
  const tdmTbPlaketten=[];
  function tdmTbPlakettenSammeln(fl){
    tdmTbPlaketten.length=0;
    for(const f of fl){
      const I=tdmTbInfo.get(f); if(!I||I.weg||I.k!=="aktion"||I.stat||f.ansage||!(f.life>0.15)||!Number.isFinite(I.fx)||!Number.isFinite(I.fy))continue;
      const pv=TDM_TB.plakettePolster;
      tdmTbPlaketten.push({I,x0:I.fx-I.hb,x1:I.fx+I.hb,y0:I.fy-I.h*0.85-pv+2,y1:I.fy-I.h*0.85-pv+2+I.h*1.1+2*pv-4});
    }
  }
  function tdmTbStielWeg(I,ex0,ex1,ey0,ey1){
    const fx=I.fx, fuss=I.fxFig!=null?I.fxFig:I.fx, yEnd=I.fussY!=null?I.fussY:I.fyB+6, ra=2;   // fuss: Fusspunkt des Stiels an der Figur (fxFig, wenn die Plakette seitlich versetzt wurde)
    const hinder=tdmTbPlaketten.filter(b=>b.I!==I&&b.y1>ey1&&b.y0<yEnd);
    const trifft=(x)=>hinder.filter(b=>x>b.x0-ra&&x<b.x1+ra);
    if(!trifft(fx).length)return [[fx,ey1],[fuss,yEnd]];
    const suche=(rich)=>{ let x=fx, n=0; for(let t=trifft(x);t.length&&n<6;t=trifft(x),n++)x=rich<0?Math.min(...t.map(b=>b.x0))-5:Math.max(...t.map(b=>b.x1))+5; return x; };
    const l=suche(-1), r=suche(1), rx=(fx-l<=r-fx)?l:r;
    const ymid=(ey0+ey1)/2, tief=Math.max(...trifft(fx).map(q=>q.y1)), yb=tief+3, ende=Math.max(yEnd,tief+7);   // liegt die unterste Plakette schon am Fusspunkt, endet der Stiel (Punkt) knapp unter ihr
    const weg=[];
    if(rx<ex0+6)weg.push([ex0,ymid],[rx,ymid]); else if(rx>ex1-6)weg.push([ex1,ymid],[rx,ymid]); else weg.push([rx,ey1]);
    weg.push([rx,yb],[fuss,ende]);
    return weg;
  }
  function tdmTbZeichne(cx,f,I,nach){
    const aktion=I.k==="aktion"&&!I.stat&&!f.ansage;
    const farbe=f.ansage?FOKUS_FARBE:f.skill?css("--home"):f.heil?css("--ok"):f.crit?css("--crit"):I.pers?"#ffd987":I.stat?"#e8f7e8":css("--ink");
    cx.globalAlpha=Math.max(0,Math.min(1,f.life/(aktion?TDM_TB.deckendBis:1)));
    cx.font=I.schrift+" 'RaniraSeason',Georgia,'Times New Roman',serif";
    if(aktion){
      const heller=f.crit?"#ff8a7a":farbe, pv=TDM_TB.plakettePolster, w=I.hb*2, x0=I.fx-I.hb, y0=I.fy-I.h*0.85-pv+2, hh=I.h*1.1+2*pv-4;
      // Stiel zur Figur, wenn der Text nach oben versetzt wurde; er kreuzt nie eine andere Plakette (Wegfuehrung `tdmTbStielWeg`)
      if(I.dy>I.h*0.6||f.ruf){
        const weg=tdmTbStielWeg(I,x0,x0+w,y0,y0+hh);
        cx.lineJoin="round";
        cx.strokeStyle="rgba(10,12,18,.9)"; cx.lineWidth=4; cx.beginPath(); weg.forEach((q,i)=>i?cx.lineTo(q[0],q[1]):cx.moveTo(q[0],q[1])); cx.stroke();
        cx.strokeStyle=heller; cx.lineWidth=1.5; cx.beginPath(); weg.forEach((q,i)=>i?cx.lineTo(q[0],q[1]):cx.moveTo(q[0],q[1])); cx.stroke();
        const pt=weg[weg.length-1]; cx.fillStyle=heller; cx.beginPath(); cx.arc(pt[0],pt[1],2.6,0,Math.PI*2); cx.fill();
      }
      tdmTbRunde(cx,x0,y0,w,hh,6); cx.fillStyle="rgba(10,12,18,.88)"; cx.fill();
      cx.lineWidth=1.5; cx.strokeStyle=heller; cx.stroke();
      cx.fillStyle=heller; cx.fillText(I.txt,I.fx,I.fy);
    } else {
      if(I.stat&&!f.ansage){
        // KLEINE PLAKETTE (T6, 20.12.): Status- und Persoenlichkeitswoerter (Rueckzug, Weicht aus, Neues Ziel, "holt Hilfe", "Falle gleich!") stehen auf einer kleinen dunklen Plakette mit duennem Rand, ohne Stiel
        // (sie haengen an ihrer Figur und werden nur wenig versetzt); vorher blasse Schrift mit Rand direkt auf Sand, Blut und Sprites. Warnungen der Falle mit orangem Rand.
        const warn=I.k==="aktion", hbP=I.hb-(warn?TDM_TB.plakettePolster:0), x0=I.fx-hbP, y0=I.fy-I.h*0.85-TDM_TB.kleinPolster, hh=I.h*1.1+2*TDM_TB.kleinPolster+1;
        tdmTbRunde(cx,x0,y0,hbP*2,hh,4); cx.fillStyle="rgba(10,12,18,.84)"; cx.fill();
        cx.lineWidth=1; cx.strokeStyle=warn?"rgba(255,179,92,.85)":"rgba(207,233,207,.55)"; cx.stroke();
        cx.fillStyle=warn?"#ffd9a0":farbe; cx.fillText(I.txt,I.fx,I.fy);
      } else {
        if(I.rand||f.ansage){ cx.lineWidth=f.ansage?4:3; cx.strokeStyle="rgba(8,10,14,.85)"; cx.lineJoin="round"; cx.strokeText(I.txt,I.fx,I.fy); }
        cx.fillStyle=farbe; cx.fillText(I.txt,I.fx,I.fy);
      }
    }
    cx.globalAlpha=1;
    if(!nach&&f.life>0.15)schwebeBoxenAnzeige.push({x:I.fx,y:aktion?I.fy-3:I.fy,hb:I.hb});   // Plakette ist groesser als der Text: andere Einblender weichen ihr mit aus
  }
  // TAUMEL FREI (20.12.): findet eine Plakette keinen Platz ohne Sterne und Schild (Bildrand, Uhr), wird sie nach den Koerper-Effekten noch einmal obenauf gezeichnet; das Wort bleibt ganz lesbar.
  function tdmTbNachzeichnen(cx){
    let ersteSchicht=true;
    for(const f of floats){
      const I=tdmTbInfo.get(f); if(!I||I.weg||!I.ueberFx||I.k!=="aktion"||!(f.life>0.15))continue;
      if(ersteSchicht){ cx.save(); cx.textAlign="center"; ersteSchicht=false; }
      tdmTbZeichne(cx,f,I,true);
    }
    if(!ersteSchicht)cx.restore();
  }
  // Lesesonde (nur Anzeige, ohne Leinwand): ordnet erfundene Schwebetexte {x,fy,txt,life,crit,status,heil} und gibt je Text zurueck, ob und wo er steht; `hind` = Rechtecke.
  function tdmTextblasenProbe(liste,hind,weich){
    tdmTbFuehrer.length=0;   // jede Probe beginnt ohne Vorgeschichte
    const fl=liste.map(o=>Object.assign({life:1,y:o.fy},o));
    tdmTbPlan(fl,(f,I)=>({x:f.x,fy:f.fy,hb:f.txt.length*3.6+7}),hind||[],weich||null);
    tdmTbPlakettenSammeln(fl);
    return fl.map(f=>{ const I=tdmTbInfo.get(f), P=tdmTbPlaketten.find(b=>b.I===I);
      return {txt:f.txt,k:I.k,p:I.p,weg:!!I.weg,ueberFx:!!I.ueberFx,anzeige:I.txt,x:I.fx,fy:I.weg?null:I.fy,hb:I.hb,h:I.h,plakette:P?[P.x0,P.x1,P.y0,P.y1]:null,stiel:P&&I.dy>I.h*0.6?tdmTbStielWeg(I,P.x0,P.x1,P.y0,P.y1):null}; });
  }
  // Nur fuer Aufnahmen (gleiche Szene vorher/nachher): stellt ein Gedraenge aus Schwebetexten um die sechs Figuren nahe der Mitte ein, so wie die Sichtung vom 18.12. es zeigte (Worte, Status, Zahlen); gibt die Anzahl zurueck.
  function tdmTextblasenSzene(modus){
    const R=tdmReplay; if(!R||!R.respawn)return 0;
    const kr0=kernAktuell, imBild=(u)=>{ if(modus!=="pers"||!kr0)return true; const q=kernKoerper(kr0,u.x,u.y); return q[0]>90&&q[0]<W-90&&q[1]>240&&q[1]<H-150; };   // T6-Szene: nur Figuren, die im aktuellen Kamerabild stehen
    const st=U.filter(u=>u&&!u.down&&Number.isFinite(u.x)&&imBild(u)); if(st.length<(modus==="pers"?4:3))return 0;
    const mx=st.reduce((q,u)=>q+u.x,0)/st.length, my=st.reduce((q,u)=>q+u.y,0)/st.length;
    const nah=st.slice().sort((a,b)=>Math.hypot(a.x-mx,a.y-my)-Math.hypot(b.x-mx,b.y-my)).slice(0,6), ers=(u)=>(u.n||"").split(" ")[0];
    let n=0; const leg=(o)=>{ floats.push(Object.assign({life:1.4},o)); n++; };
    if(modus==="pers"){   // T6: nur Persoenlichkeitsworte und Kurzwoerter, wie sie im Spiel einzeln vorkommen (Plakette in Gold), dazu ein Schutz-Faden zwischen den zwei naechsten Figuren
      const WORTE=["Beschützer: wirft sich dazwischen","Bollwerk: hält stand","stürzt sich rein","schleicht heran"];
      nah.slice(0,4).forEach((u,i)=>{ leg({x:u.x,y:u.y-66,txt:WORTE[i],life:1.8,status:true,pers:true}); });
      if(nah[4])leg({x:nah[4].x,y:nah[4].y-58,txt:"Weicht aus",status:true}); if(nah[5])leg({x:nah[5].x,y:nah[5].y-34,txt:"Neues Ziel: "+ers(nah[0])});
      if(typeof tdmSchutzFaden==="function")tdmSchutzFaden(U.indexOf(nah[0]),U.indexOf(nah[1]));
      return n;
    }
    nah.forEach((u,i)=>{
      const v=nah[(i+1)%nah.length];
      for(let k=0;k<3;k++)leg({x:u.x+(k-1)*3,y:u.y-26,txt:"\u2212"+(1+((i*7+k*5)%13)),crit:k===2&&i%3===0});
      if(i===0)leg({x:u.x,y:u.y-62,txt:"Abgefangen!",crit:true});
      if(i===1)leg({x:u.x,y:u.y-62,txt:"Schubser!",crit:true});
      if(i===2)leg({x:u.x,y:u.y-80,txt:"Pappwand bricht!",crit:true});
      if(i===3)leg({x:u.x,y:u.y-50,txt:"Falle gleich!",status:true});
      if(i===4)leg({x:u.x,y:u.y-30,txt:"+9",heil:true});
      leg({x:u.x,y:u.y-34,txt:"Neues Ziel: "+ers(v)});
      leg({x:u.x+30,y:u.y-58,txt:i%2?"Weicht aus":"R\u00fcckzug",status:true});
      if(i<4)leg({x:u.x+30,y:u.y-66,txt:["schleicht heran","h\u00e4lt Abstand","bleibt au\u00dfer Reichweite","st\u00fcrzt sich rein"][i],status:true,pers:true});   // T6: Persoenlichkeitswort wie im Spiel (`pers`)
    });
    return n;
  }
  // Lesestand des laufenden Bildes: `roh` = alle Schwebetexte mit Rest-Leben ueber `ab`, `gezeigt` = davon gezeichnet (nur "neu"), je Klasse; fuer Aufnahme und Messung der Obergrenzen.
  function tdmTextblasenStand(ab){
    const lim=typeof ab==="number"?ab:TDM_TB.sicht, r={roh:0,gezeigt:0,aktion:0,status:0,zahl:0,texte:[],weg:[],karten:[],hind:tdmTbLetzteHind.map(h=>[h.x0,h.x1,h.y0,h.y1].map(Math.round))};
    for(const f of floats){ if(!(f.life>lim))continue; r.roh++; const I=tdmTbInfo.get(f); if(I&&ab==="karten")r.karten.push({txt:I.txt,k:I.k,weg:I.weg,grund:I.grund,dy:Math.round(I.dy),fyB:Math.round(I.fyB),fx:Math.round(I.fx),hb:Math.round(I.hb),h:I.h}); if(I&&I.weg&&I.grund!=="summe")r.weg.push(f.txt+" ("+I.grund+")"); if(!I||I.weg||!tdmTextblasenAktiv())continue; r.gezeigt++; r[I.k]++; r.texte.push(I.txt); }
    return r;
  }
  // </hash-aus>
