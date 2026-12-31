  // <hash-aus> TDM-LAUFFLUSS (30.12., Chris: "bewegen sich wie in einem Turn-Based Game"): reine Anzeige; kein rr(), kein Feld an Kaempferobjekten des Protokolls.
  // ==================== TDM: JEDER LAEUFT IN SEINEM EIGENEN RHYTHMUS ====================
  // Vorher liefen alle in der ersten Takthaelfte, standen dann still und schlugen. Jetzt ist jede Figur nur so lange an ihrem gerechneten Ort festgehalten,
  // wie mit ihr etwas geschieht (sie schlaegt, wird getroffen, heilt, faengt ab, faellt): vom ersten bis zum letzten solchen Zeitpunkt des Taktes.
  // Dazwischen laeuft sie ueber die Taktgrenze hinweg zum naechsten Ort und kommt genau zu ihrer ersten Aktion dort an. Die Orte der Aktionen sind dieselben
  // wie in der Rechnung, also bleibt jeder Treffer bei echter Naehe. Schnellere (60 % Ausdauer + 40 % Spirit, Chris 30.12.: Speed und Dexterity zaehlen im TDM nicht) brauchen fuer denselben Weg weniger Zeit und laufen sichtbar flotter.
  // Die Beine folgen dem Weg (ein Schrittzyklus je `schritt` Punkte), wer steht, steht. Rueckweg: localStorage "tdmlauf"="alt" (oder ?tdmlauf=alt, solange die Adresse ihn behaelt).
  // Die App schreibt die Adresse beim Laden um und wirft eigene Parameter weg, deshalb gilt auch der Browser-Speicher (localStorage "tdmlauf" = "alt").
  function tdmLaufFluessig(){
    try{ if(typeof location!=="undefined"&&/[?&]tdmlauf=alt(&|$)/.test(location.search||""))return false; return !(typeof localStorage!=="undefined"&&localStorage.getItem("tdmlauf")==="alt"); }catch(e){ return true; }
  }
  const TDM_LAUF=Object.freeze({
    vLangsam:60, vSchnell:230,   // Punkte je Simulationssekunde: 20 Punkte unter bzw. ueber dem Schnitt des Gefechts
    spanne:40,                  // Lauf-Wert: so viel liegt zwischen ganz langsam und ganz schnell
    anteilLangsam:0.95, anteilSchnell:0.35,   // mindestens so viel des freien Fensters dauert ein Weg (Langsame gehen fast durchgehend, Schnelle ziehen an)
    nachlauf:0.1,   // Takt-Anteil, den eine Figur nach der letzten Aktion noch stehen bleibt (Durchschwung, Geschossflug)
    schritt:52,     // Bodenpunkte je Schrittzyklus
  });
  const TDM_LAUF_OHNE_ORT=new Set(["anlauf","zielwechsel","rueckzug","ausweichen","puste","regen","anweisung","schlussphase","verlaengerung","schutz-ende","seite-raus","rueckkehr","falle-warn","falle-an","sammeln","sturm","feuer","schild-schluckt"]);
  const TDM_LAUF_PLAN=new WeakMap();   // Gefecht -> je Takt je Figur [erste, letzte] Aktion (Takt-Anteil) oder null
  const TDM_LAUF_WEG=new WeakMap();    // Figur -> {x, y, weg}: zurueckgelegte Strecke fuer die Schrittphase
  // DIE EINE STELLE, an der das sichtbare Lauftempo herkommt. Der Thread "Speed ins TDM" stellt sie unter seinem Stempel auf Speed + Stamina um.
  const TDM_LAUF_WERT=new WeakMap();   // Kaempfer -> Lauf-Wert (nicht am Objekt: der Fingerabdruck bliebe sonst nicht gleich)
  function tdmLaufWertSetzen(kf,p){ const at=gehoben(p); TDM_LAUF_WERT.set(kf,0.6*(at.stamina||0)+0.4*(at.spirit||0)); }
  const TDM_LAUF_SCHNELL=new WeakMap();   // Gefecht -> je Figur 0 (langsam) bis 1 (schnell), gemessen am Schnitt des Gefechts
  function tdmLaufSchnell(gf){
    let r=TDM_LAUF_SCHNELL.get(gf);
    if(r)return r;
    const w=gf.kaempfer.map(k=>TDM_LAUF_WERT.get(k)??50), m=w.reduce((a,x)=>a+x,0)/Math.max(1,w.length);
    // Zaehlt Speed in der TDM-Matrix (neue Spiele), bestimmt die Rechnung das Tempo (tdmTempoFaktor, etwa 0,85 bis 1,15); sonst die Mischung aus Ausdauer und Spirit.
    const speed=typeof tdmTempoFaktor==="function"&&!!(BASIS_JE_DISC.tdm&&BASIS_JE_DISC.tdm.speed>0);
    r=gf.kaempfer.map((k,i)=>tdmWendigAktiv()?0.5+0.5*tdmWendigVon(k):Math.max(0,Math.min(1,speed?(tdmTempoFaktor(k)-0.85)/0.3:0.5+(w[i]-m)/TDM_LAUF.spanne)));
    TDM_LAUF_SCHNELL.set(gf,r);
    return r;
  }
  function tdmLaufPlan(R){
    let p=TDM_LAUF_PLAN.get(R.g.gefecht);
    if(p)return p;
    p=R.g.gefecht.takte.map(tk=>{
      const n=tk.k.map(()=>null);
      for(const e of tk.ereignisse){
        if(TDM_LAUF_OHNE_ORT.has(e.typ))continue;
        const schlag=e.typ==="treffer"||e.typ==="schwachstelle"||e.typ==="daneben";
        const z=schlag?KZW_ANZEIGE.schlagAb+KZW_ANZEIGE.schlagSpanne*(((e.wer??0)*0.6180339887)%1):tdmRespZeitpunkt(e,R);
        const wer=e.typ==="ko"?[e.ziel]:[e.wer,e.ziel];
        for(const i of wer){ if(i==null||!(i in n))continue; const a=n[i]; if(!a)n[i]=[z,z]; else { a[0]=Math.min(a[0],z); a[1]=Math.max(a[1],z); } }
      }
      return n;
    });
    // Verletzung: im Takt danach liegt die Figur (die Rechnung haelt sie am Ort), sie geht also erst am Ende dieses Taktes los.
    R.g.gefecht.takte.forEach((tk,ti)=>{ for(const e of tk.ereignisse)if(e.typ==="verletzung"&&e.ziel!=null&&p[ti+1]&&e.ziel in p[ti+1])p[ti+1][e.ziel]=[0.02,0.99]; });
    TDM_LAUF_PLAN.set(R.g.gefecht,p);
    return p;
  }
  // 82-13 Wendigkeit: deutlich groessere Spanne (Flinke ziehen an und trippeln, Schwere stapfen).
  const TDM_LAUF_WENDIG=Object.freeze({...TDM_LAUF, vLangsam:45, vSchnell:320, anteilLangsam:1, anteilSchnell:0.22, schrittSchwer:70, schrittFlink:36, haken:18});
  // Ankunft und Abgang (Simulationssekunden ab Gefechtsbeginn) einer Figur am Ort des Taktes T (1..n); T=0 ist die Startlinie (Anmarsch).
  function tdmLaufAn(plan,T,i,D){ if(T<1)return TDM_REPLAY_ANMARSCH*0.6; const a=plan[T-1][i]; return TDM_REPLAY_ANMARSCH+(T-1+(a?a[0]:0.85))*D; }
  function tdmLaufAb(plan,T,i,D){ if(T<1)return TDM_REPLAY_ANMARSCH*0.6; const a=plan[T-1][i]; return TDM_REPLAY_ANMARSCH+(T-1+(a?Math.min(0.99,a[1]+TDM_LAUF.nachlauf):0.85))*D; }
  // Weg von `vor` nach `nach` im freien Fenster [ab, an]: er endet bei `an` (die Figur geht in den Schlag ueber); wie frueh er beginnt, sagt das Tempo.
  function tdmLaufStueck(s,vor,nach,ab,an,tl){
    const L=tdmWendigAktiv()?TDM_LAUF_WENDIG:TDM_LAUF;
    const fenster=Math.max(0.05,an-ab), d=Math.hypot(nach.x-vor.x,nach.y-vor.y);
    const dauer=Math.min(fenster,Math.max(d/(L.vLangsam+(L.vSchnell-L.vLangsam)*s),fenster*(L.anteilLangsam+(L.anteilSchnell-L.anteilLangsam)*s)));
    const p=Math.max(0,Math.min(1,(tl-(an-dauer))/dauer));
    const q=p<0.12?p*p/(2*0.12*0.88):p>0.88?1-(1-p)*(1-p)/(2*0.12*0.88):(p-0.06)/0.88;   // kurz anlaufen und abbremsen, dazwischen gleichmaessig
    return {vor, nach, p:q, ort:kzwAnzeigeOrt(vor,nach,q), laeuft:p>0&&p<1&&d>3};
  }
  function tdmLaufFluss(R,takt,dt){
    const gf=R.g.gefecht, takte=gf.takte, start=gf.start, D=tdmTaktSek(R), plan=tdmLaufPlan(R), tl=t-(R.tStart||0), n=gf.gespielt;
    U.forEach((u,i)=>{
      if(u.down){ u.vx=0; u.vy=0; TDM_LAUF_WEG.delete(u); return; }
      const P=(T)=>T<1?start.k[i]:takte[T-1].k[i];
      const s=tdmLaufSchnell(gf)[i];
      let st, T=takt;
      if(takt<1){
        st=tdmLaufStueck(s,R.aufbau[i],start.k[i],0,TDM_REPLAY_ANMARSCH*0.9,tl);
        if(plan.length&&tl>=TDM_REPLAY_ANMARSCH*0.9){ st=tdmLaufStueck(s,P(0),P(1),tdmLaufAb(plan,0,i,D),tdmLaufAn(plan,1,i,D),tl); T=1; }
      }else{
        const ab=R.ab[i]&&R.ab[i].takt===takt?R.ab[i]:null, an=tdmLaufAn(plan,takt,i,D);
        if(tl<an){
          const von=ab?TDM_REPLAY_ANMARSCH+(takt-1+0.02)*D:tdmLaufAb(plan,takt-1,i,D);
          st=tdmLaufStueck(s,ab||P(takt-1),P(takt),von,an,tl);
        }else if(takt<n&&tl>tdmLaufAb(plan,takt,i,D)){
          st=tdmLaufStueck(s,P(takt),P(takt+1),tdmLaufAb(plan,takt,i,D),tdmLaufAn(plan,takt+1,i,D),tl); T=takt+1;
        }else st={vor:P(takt), nach:P(takt), p:1, ort:{x:P(takt).x,y:P(takt).y}, laeuft:false};
      }
      // TDM-Skills (82-16): gefesselt oder eingefroren steht; steht irgendwo eine Feuerwand, laeuft jeder genau den gerechneten geraden Weg.
      const sk=typeof tdmSkBildPlan==="function"?tdmSkBildPlan(gf):null, fest=!!sk&&sk.steht(i,takt), gerade=!!sk&&sk.wand.has(T);
      if(fest)st={vor:P(takt), nach:P(takt), p:1, ort:{x:P(takt).x,y:P(takt).y}, laeuft:false};
      let ort=st.ort;
      const nach=T<1?start.k[i]:P(T);
      let ziel=nach.ziel!=null?U[nach.ziel]:null;
      if(!ziel&&T>=1){ const hz=tdmHeilBlick(R,T); if(hz&&hz.has(i))ziel=U[hz.get(i)]||null; }
      // Assassinen im Bogen nach aussen (wie bisher).
      if(st.laeuft&&!gerade&&tdmKoerperRolle(i)==="assassine"){
        const dx=st.nach.x-st.vor.x, dy=st.nach.y-st.vor.y, len=Math.hypot(dx,dy)||1, px=-dy/len, py=dx/len, aussen=(st.vor.y+st.nach.y)/2<KZW.tdm.feld.mitteY?-1:1;
        const sg=Math.abs(py)>0.2?(py*aussen>0?1:-1):1, bg=Math.sin(Math.PI*st.p)*Math.min(70,len*0.28)*sg;
        ort={x:ort.x+px*bg, y:kzwKlemme(ort.y+py*bg,KZW.tdm.feld.y0-20,KZW.tdm.feld.y1+20)};
      }
      // 82-13: Flinke schlagen unterwegs Haken (Anfang und Ende des Weges bleiben, wo die Rechnung sie hat).
      const wendig=tdmWendigAktiv();
      if(wendig&&!gerade&&st.laeuft&&s>0.7&&tdmKoerperRolle(i)!=="assassine"){
        const dx=st.nach.x-st.vor.x, dy=st.nach.y-st.vor.y, len=Math.hypot(dx,dy)||1, a=Math.sin(2*Math.PI*st.p)*Math.min(TDM_LAUF_WENDIG.haken,len*0.12)*(s-0.7)/0.3;
        ort={x:ort.x-dy/len*a, y:kzwKlemme(ort.y+dx/len*a,KZW.tdm.feld.y0-20,KZW.tdm.feld.y1+20)};
      }
      const zyklus=wendig?TDM_LAUF_WENDIG.schrittSchwer+(TDM_LAUF_WENDIG.schrittFlink-TDM_LAUF_WENDIG.schrittSchwer)*s:TDM_LAUF.schritt;
      // Taumeln (wie bisher): wanken und kurz zurueckgeworfen werden.
      const tm=TDM_TAUMEL_BIS.get(u), tmAn=!fest&&!!tm&&tm.bis>t;
      const wank=tmAn?Math.sin(t*9+i)*9:0, pr=tmAn?Math.min(1,Math.max(0,(t-tm.ab)/tm.ruck)):1, ruck=tmAn&&pr<1?Math.sin(Math.PI*pr)*22:0;
      const nx=ort.x+wank+(tmAn?tm.dx*ruck:0), ny=ort.y+Math.abs(wank)*0.12+(tmAn?tm.dy*ruck:0);
      // Schrittphase aus dem tatsaechlichen Weg: die Beine laufen so schnell wie die Figur, im Stand stehen sie.
      let w=TDM_LAUF_WEG.get(u);
      if(!w){ w={x:nx,y:ny,weg:(i*0.37%1)*TDM_LAUF.schritt}; TDM_LAUF_WEG.set(u,w); }
      const schritt=Math.hypot(nx-w.x,ny-w.y);
      if(schritt<40)w.weg+=schritt;   // Spruenge (Rueckkehr) zaehlen nicht
      w.x=nx; w.y=ny;
      u.vizAniPhase=st.laeuft||tmAn?w.weg/zyklus:0;
      const vx=(nx-u.x)/Math.max(1e-3,dt), vy=(ny-u.y)/Math.max(1e-3,dt);
      u.x=nx; u.y=ny;
      if(ziel&&!ziel.down)u.tgt=ziel;
      if(st.laeuft&&!(u.lunge>0)){ u.vx=vx; u.vy=vy; }
      else if(ziel&&!ziel.down){ const dx=ziel.x-u.x, dy=ziel.y-u.y, d=Math.hypot(dx,dy)||1; u.vx=dx/d*2; u.vy=dy/d*2; }
      else { u.vx=(u.side%2===0?1:-1)*2; u.vy=0; }
    });
  }

