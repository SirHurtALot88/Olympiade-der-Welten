  // <hash-aus> TDM-EINLAUF (31.12., Chris: "die Figuren laufen durch ihr Tor in die Arena und stellen sich auf, nur wenige Sekunden"): reine Anzeige; kein rr(),
  // kein Feld an Kaempfer- oder Protokollobjekten, laeuft nur im Browser vor dem ersten Takt. Rueckweg: localStorage "tdmeinlauf"="alt" (oder ?tdmeinlauf=alt).
  // ==================== TDM: EINLAUF DURCH DIE TORE ====================
  // Ablauf (rund 7,4 s, danach 0,6 s "Kampf!"): die Kamera steht dicht am Heimtor, die Heimfiguren treten nacheinander heraus; sie schwenkt zum Gasttor, dort
  // beginnt der Einlauf der Gaeste entsprechend spaeter; am Schluss die Totale mit der Aufstellung. Jede Figur geht auf ihren Aufstellungsplatz (`tdmReplay.aufbau`,
  // von dort beginnt das Abspielen ohnehin): nach dem Einlauf steht jede auf den Punkt dort, es gibt keinen Sprung. Uhr ist die Wanduhr (`t` steht bei 0).
  // Waehrenddessen keine Lebensbalken und Kuerzel; gross der Teamname, beim Star jedes Teams (hoechste Eignung) kurz der Name.
  // Die Figuren treten abwechselnd auf zwei Bahnen aus dem Tor; die Reihenfolge wird so gewaehlt, dass sie sich im Bild moeglichst nicht ueberdecken.
  // In Schnellsimulation, bei Tempo 2x/4x und beim "Sofort starten" gibt es ihn nicht; ein Klick auf #play waehrend des Einlaufs beendet ihn und startet den Kampf.
  const TDM_EINLAUF=Object.freeze({
    dauerMs:7400, kampfMs:600,
    erster:Object.freeze([0.15,3.2]), ankunft:Object.freeze([5.2,7.0]), staffel:0.5,   // Sekunden je Seite (Heim, Gast): erster Schritt, spaetestens stehen alle; Abstand zwischen zwei am selben Tor
    tore:Object.freeze([Object.freeze([0.9,9]),Object.freeze([27.8,9])]), bahn:0.9,   // Bodenmeter: vor dem Heimtor (hintere linke Mauer), hinter den Fahnenpfosten des Gasttors; halber Abstand der zwei Bahnen
    boden:1.3, bildX:1.1, bildY:1.7, rund:0.8,   // gewuenschter Mindestabstand am Boden (Meter) und im Bild (Kachelbreiten); Halbmesser um ein Hindernis
    kamera:Object.freeze({zoom:2.4, mitte:Object.freeze([Object.freeze([3.6,9]),Object.freeze([22.1,6.7])]), schwenkAb:2.9, schwenkBis:3.5, totaleAb:6.4}),
    sternSek:1.8,
  });
  let tdmEinlaufLauf=null;    // {start, plan, R, letzte} waehrend des Einlaufs
  let tdmEinlaufDurch=false;  // dieses Spiel hat seinen Einlauf gehabt (reset() stellt zurueck)
  function tdmEinlaufAus(){
    try{ if(typeof location!=="undefined"&&/[?&]tdmeinlauf=alt(&|$)/.test(location.search||""))return true; return typeof localStorage!=="undefined"&&localStorage.getItem("tdmeinlauf")==="alt"; }catch(e){ return false; }
  }
  function tdmEinlaufMoeglich(){
    return disc==="tdm"&&!tdmEinlaufDurch&&!tdmEinlaufLauf&&!anpfiffErfolgt&&!done&&t===0&&speed<2&&anpfiffCountdownAn&&!tdmEinlaufAus()
      &&tdmReplayAktiv()&&tdmReplay.mitOrt&&arenaKernAktiv();
  }
  function tdmEinlaufHindernisse(){
    const h=[], th=tdmBThema(), mx=28/W, my=18/H;
    for(const [gx,gy] of th.saeulen)h.push([gx,gy]);
    for(const [gx,gy] of th.barrikaden)h.push([gx,gy]);
    for(const [gx,gy] of TDM_B_KESSEL)h.push([gx,gy]);
    if(tdmHindAnz)for(const w of tdmHindAnz.waende)for(let j=0;j<tdmHindAnz.seg;j++)h.push([w.x*mx,tdmHSegY(w,j)*my]);
    return h;
  }
  // Weg in Bodenmetern vom Tor zum Platz; liegt ein Hindernis im Weg, ein Knick daran vorbei.
  function tdmEinlaufWeg(von,nach,hind){
    const weg=[von,nach];
    for(let runde=0;runde<4;runde++){
      let neu=null;
      for(let s=0;s<weg.length-1&&!neu;s++){
        const a=weg[s], b=weg[s+1], dx=b[0]-a[0], dy=b[1]-a[1], l2=dx*dx+dy*dy||1;
        for(const o of hind){
          const q=Math.max(0,Math.min(1,((o[0]-a[0])*dx+(o[1]-a[1])*dy)/l2)), px=a[0]+dx*q, py=a[1]+dy*q, d=Math.hypot(px-o[0],py-o[1]);
          // Hindernisse direkt am Start oder Ziel gehoeren zum Platz selbst und werden nicht umgangen.
          if(d<TDM_EINLAUF.rund&&Math.hypot(o[0]-von[0],o[1]-von[1])>TDM_EINLAUF.rund&&Math.hypot(o[0]-nach[0],o[1]-nach[1])>TDM_EINLAUF.rund){
            const nx=d>0.01?(px-o[0])/d:-dy/Math.sqrt(l2), ny=d>0.01?(py-o[1])/d:dx/Math.sqrt(l2);
            neu={s,p:[o[0]+nx*TDM_EINLAUF.rund*1.25,o[1]+ny*TDM_EINLAUF.rund*1.25]}; break;
          }
        }
      }
      if(!neu)break;
      weg.splice(neu.s+1,0,neu.p);
    }
    return weg;
  }
  const tdmEinlaufLaenge=(weg)=>weg.reduce((a,p,i)=>i?a+Math.hypot(p[0]-weg[i-1][0],p[1]-weg[i-1][1]):0,0);
  // Ort auf dem Weg nach `s` Metern.
  function tdmEinlaufOrt(weg,s){
    for(let i=1;i<weg.length;i++){
      const a=weg[i-1], b=weg[i], l=Math.hypot(b[0]-a[0],b[1]-a[1]);
      if(s<=l){ const q=l>0?s/l:1; return [a[0]+(b[0]-a[0])*q,a[1]+(b[1]-a[1])*q]; }
      s-=l;
    }
    return weg[weg.length-1];
  }
  // Fahrplan EINER Seite fuer eine Reihenfolge: abwechselnd auf zwei Bahnen aus dem Tor, gemeinsames Gehtempo, so dass alle bis `ankunft` stehen.
  function tdmEinlaufFahrplan(folge,wege,seite){
    const E=TDM_EINLAUF, starts=folge.map((_,k)=>E.erster[seite]+k*E.staffel), w=folge.map((i,k)=>wege[i][k%2]);
    let v=1;
    w.forEach((weg,k)=>{ v=Math.max(v,tdmEinlaufLaenge(weg)/Math.max(0.5,E.ankunft[seite]-starts[k])); });
    return folge.map((i,k)=>({i,weg:w[k],start:starts[k],v,an:starts[k]+tdmEinlaufLaenge(w[k])/v}));
  }
  // Kleinster Abstand zweier Figuren einer Seite, als Anteil des Gewuenschten (1 = passt): am Boden und, mit Ansicht, im Bild (dort sind Figuren hoeher als breit).
  function tdmEinlaufEngste(fp,ans){
    const E=TDM_EINLAUF, ende=Math.max(...fp.map(f=>f.an));
    let min=Infinity;
    for(let tt=0;tt<=ende+0.01;tt+=0.1){
      const orte=fp.map(f=>tt<f.start?null:tdmEinlaufOrt(f.weg,(tt-f.start)*f.v));
      for(let a=0;a<orte.length;a++)for(let b=a+1;b<orte.length;b++)if(orte[a]&&orte[b]){
        const dx=orte[a][0]-orte[b][0], dy=orte[a][1]-orte[b][1];
        let d=Math.hypot(dx,dy)/E.boden;
        if(ans)d=Math.min(d,Math.hypot((ans.a*dx+ans.c*dy)/E.bildX,(ans.b*dx+ans.d*dy)/E.bildY));
        if(d<min)min=d;
      }
    }
    return min;
  }
  // Beste Reihenfolge: zuerst die mit den weitesten Wegen; bis zu sieben Figuren werden alle Reihenfolgen geprueft, bis eine die Abstaende haelt.
  function tdmEinlaufFolge(ids,wege,seite,ans){
    const lang=(i)=>tdmEinlaufLaenge(wege[i][0]), weit=ids.slice().sort((a,b)=>lang(b)-lang(a)||a-b);
    let best=tdmEinlaufFahrplan(weit,wege,seite), wert=tdmEinlaufEngste(best,ans);
    if(wert>=1||weit.length>7)return {fp:best,engste:wert};
    const folge=[], frei=weit.slice();
    const suche=()=>{
      if(wert>=1)return;
      if(!frei.length){ const fp=tdmEinlaufFahrplan(folge,wege,seite), w=tdmEinlaufEngste(fp,ans); if(w>wert){ wert=w; best=fp; } return; }
      for(let k=0;k<frei.length;k++){ const i=frei.splice(k,1)[0]; folge.push(i); suche(); folge.pop(); frei.splice(k,0,i); }
    };
    suche();
    return {fp:best,engste:wert};
  }
  function tdmEinlaufPlanen(ziele,seiten){
    const mx=28/W, my=18/H, hind=tdmEinlaufHindernisse(), kr=kernKameraSpeicher&&kernKameraSpeicher.kr, ans=kr?kr.ans:null;
    const plan=new Array(ziele.length), engste=[];
    for(const s of [0,1]){
      const ids=ziele.map((_,i)=>i).filter(i=>seiten[i]===s), wege=[], tor=TDM_EINLAUF.tore[s];
      for(const i of ids)wege[i]=[-1,1].map(b=>tdmEinlaufWeg([tor[0],tor[1]+b*TDM_EINLAUF.bahn],[ziele[i].x*mx,ziele[i].y*my],hind));
      const r=tdmEinlaufFolge(ids,wege,s,ans);
      for(const f of r.fp)plan[f.i]=f;
      engste.push(r.engste);
    }
    return {plan,engste};
  }
  // Star je Seite: hoechste Eignung (Index in U).
  function tdmEinlaufSterne(kaempfer){
    return [0,1].map(s=>kaempfer.reduce((best,k,i)=>k.side===s&&(best<0||k.eig>kaempfer[best].eig)?i:best,-1));
  }
  // Namensschild waehrend des Einlaufs: nur der Star, kurz nachdem er aus dem Tor kommt.
  function tdmEinlaufName(u){
    const L=tdmEinlaufLauf; if(!L)return "";
    const i=U.indexOf(u), f=L.plan[i];
    return f&&L.sterne.includes(i)&&L.sek>=f.start&&L.sek<f.start+TDM_EINLAUF.sternSek?u.n:"";
  }
  // Kamera (aus kernRegieKameraFuer, 82-04): dicht am Heimtor, Schwenk zum Gasttor, am Ende die Totale.
  function tdmEinlaufKamera(basis){
    const L=tdmEinlaufLauf, K=TDM_EINLAUF.kamera;
    if(!L||L.sek>=K.totaleAb)return basis;
    const q=kzwGlatt((L.sek-K.schwenkAb)/(K.schwenkBis-K.schwenkAb)), a=K.mitte[0], b=K.mitte[1];
    const zoom=K.zoom-0.6*Math.sin(Math.PI*q);
    regieKrAbgeleitet=kernRegieKrBauen(basis,zoom,a[0]+(b[0]-a[0])*q,a[1]+(b[1]-a[1])*q,W/2,H*0.56,regieKrAbgeleitet);
    return regieKrAbgeleitet;
  }
  // Ueber dem Bild: gross der Name des Teams, das gerade einlaeuft.
  function tdmEinlaufOben(){
    const L=tdmEinlaufLauf; if(!L)return;
    const K=TDM_EINLAUF.kamera; if(L.sek>=K.totaleAb)return;
    const s=L.sek<(K.schwenkAb+K.schwenkBis)/2?0:1, name=VEREIN[s]&&VEREIN[s].name; if(!name)return;
    ctx.save(); ctx.textAlign="right"; ctx.textBaseline="middle"; ctx.lineJoin="round";
    ctx.font="400 46px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.lineWidth=10; ctx.strokeStyle="rgba(6,8,12,.92)";
    const x=s===0?W-24:24, y=s===0?H-92:108;   // dort steht niemand: beim Heimtor unten rechts (ueber der Bedienleiste), beim Gasttor oben links (unter der Teamtafel)
    ctx.textAlign=s===0?"right":"left";
    ctx.strokeText(name,x,y); ctx.fillStyle=kampfSeitenFarbe(s); ctx.fillText(name,x,y);
    ctx.restore();
  }
  // Setzt alle Figuren auf den Stand nach `sek` Sekunden (nur Bild: x, y, vx, vy, Schrittphase).
  function tdmEinlaufStellen(L,sek){
    const px=W/28, py=H/18;
    U.forEach((u,i)=>{
      const f=L.plan[i]; if(!f)return;
      const lang=tdmEinlaufLaenge(f.weg), s=Math.max(0,Math.min(lang,(sek-f.start)*f.v)), geht=sek>=f.start&&s<lang;
      const p=tdmEinlaufOrt(f.weg,s), q=geht?tdmEinlaufOrt(f.weg,Math.min(lang,s+0.3)):p;
      u.x=p[0]*px; u.y=p[1]*py;
      let vx=(q[0]-p[0])*px, vy=(q[1]-p[1])*py;
      if(geht&&Math.hypot(vx,vy)>0.5){ const d=Math.hypot(vx,vy); u.vx=vx/d*60; u.vy=vy/d*60; }
      else if(sek<f.start){ u.vx=(u.side===0?1:-1)*60; u.vy=0; }
      else { u.vx=(u.side===0?1:-1)*2; u.vy=0; }
      u.vizAniPhase=geht?s/1.2+(i*0.37)%1:0;
    });
  }
  function tdmEinlaufVerborgen(u){
    const L=tdmEinlaufLauf; if(!L)return false;
    const f=L.plan[U.indexOf(u)];
    return !!f&&L.sek<f.start;
  }
  function tdmEinlaufStarten(){
    if(!tdmEinlaufMoeglich())return false;
    const R=tdmReplay, p=tdmEinlaufPlanen(R.aufbau,U.map(u=>u.side));
    tdmEinlaufLauf={start:wandMs(), sek:0, plan:p.plan, engste:p.engste, R, sterne:tdmEinlaufSterne(R.g.kaempfer),
      vorher:U.map(u=>({vx:u.vx,vy:u.vy,ani:u.vizAniPhase}))};
    tdmEinlaufStellen(tdmEinlaufLauf,0);
    const b=document.getElementById("play"); if(b)b.textContent="Überspringen";
    feed(null,"Die Teams laufen ein.");
    tgaStarten((TDM_EINLAUF.dauerMs+TDM_EINLAUF.kampfMs)/1000);   // 70-08: das Gespraech beginnt mit dem Einlauf
    return true;
  }
  // Ende oder Abbruch: jede Figur exakt auf ihren Aufstellungsplatz zurueck.
  function tdmEinlaufBeenden(){
    const L=tdmEinlaufLauf; if(!L)return;
    tdmEinlaufLauf=null; tdmEinlaufDurch=true;
    if(L.R!==tdmReplay)return;   // inzwischen neu aufgebaut: nichts anfassen
    U.forEach((u,i)=>{ const z=L.R.aufbau[i], v=L.vorher[i]; if(!z||!v)return; u.x=z.x; u.y=z.y; u.vx=v.vx; u.vy=v.vy; u.vizAniPhase=v.ani; });
  }
  // Je Bild aus loop(): Figuren weiterstellen; am Ende kurzer Ruf "Kampf!" und Anpfiff.
  function tdmEinlaufTick(){
    const L=tdmEinlaufLauf; if(!L)return;
    if(L.R!==tdmReplay||disc!=="tdm"){ tdmEinlaufLauf=null; return; }
    if(speed>=2){ tdmEinlaufBeenden(); spielLaeuft(true,true); return; }
    L.sek=(wandMs()-L.start)/1000;
    if(L.sek*1000>=TDM_EINLAUF.dauerMs){ tdmEinlaufBeenden(); anpfiffCountdownStarten({dauer:TDM_EINLAUF.kampfMs,stufen:[{ab:0,txt:"Kampf!"}],ton:["broadcast","gong"]}); return; }
    tdmEinlaufStellen(L,L.sek);
  }
  // Lesesonde (Abnahme): Fahrplan mit kleinstem Abstand je Seite; rechnet ohne zu starten, wenn kein Einlauf laeuft.
  function tdmEinlaufStand(){
    if(!tdmReplayAktiv()||disc!=="tdm")return null;
    const L=tdmEinlaufLauf, p=L?{plan:L.plan,engste:L.engste}:tdmEinlaufPlanen(tdmReplay.aufbau,U.map(u=>u.side));
    return {laeuft:!!L, sek:L?L.sek:null, dauer:TDM_EINLAUF.dauerMs/1000, engste:p.engste, sterne:tdmEinlaufSterne(tdmReplay.g.kaempfer).map(i=>U[i]&&U[i].n),
      figuren:U.map((u,i)=>({n:u.n,seite:u.side,x:u.x,y:u.y,ziel:tdmReplay.aufbau[i],start:p.plan[i].start,an:p.plan[i].an,weg:p.plan[i].weg}))};
  }
  // </hash-aus>
