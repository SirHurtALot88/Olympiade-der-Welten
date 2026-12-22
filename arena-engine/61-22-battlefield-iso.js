  // <hash-aus> BATTLEFIELD ISO (22.12.): Feld, Figuren und Orte des Fuenf-Punkte-Pods in der Raute, Mockup public/mockups/battlefield-varianten-15-12.html (Variante A). NUR DARSTELLUNG.
  // Die Rechnung bleibt, wie sie ist: Orte, Positionen, Besitz und Punkte kommen aus dem Replay (82-03, KP.orte / U). Dieses Modul liest sie nur, setzt kein rr(), keinen Zufall
  // (feste Hashes) und haengt kein Feld an Kaempfer- oder Ortsobjekte (WeakMaps). draw() laeuft im Node-Motor nicht, die Wertung sieht davon nichts.
  //
  // SCHALTER: Standard bleibt die alte Draufsicht. Neu nur mit ?bfAnsicht=iso in der Adresse oder window.__arena.battlefieldAnsicht("iso"); "alt" schaltet zurueck.
  // Gilt nur fuer den Pod mit fuenf Orten (domination5 / domination5frei); Duell und "orte3" bleiben alt.
  //
  // WELT: 22 x 22 Einheiten wie im Mockup. Die Leinwandpunkte der Simulation werden linear umgerechnet (die fuenf Orte liegen dadurch auf (11,3) (3,11) (11,11) (19,11) (11,19)),
  // die vier Ecken der Teams liegen auf den vier Lagern an den Spitzen der Raute. Um jeden Ort und jedes Lager steht die Mannschaft in ihrem eigenen Viertel (nur Anzeige-Versatz).
  let bfIsoQa=null;                                   // "iso" | "alt" | null (= Adresse, sonst alt)
  let bfIsoAusAdresse;
  function bfIsoWahl(){
    if(bfIsoQa)return bfIsoQa;
    if(bfIsoAusAdresse===undefined){
      bfIsoAusAdresse=null;
      try{ if(typeof location!=="undefined"){ const w=new URLSearchParams(location.search).get("bfAnsicht"); if(w==="iso"||w==="alt")bfIsoAusAdresse=w; } }catch(e){}
    }
    return bfIsoAusAdresse||"alt";
  }
  function bfIsoAktiv(){ return disc==="battlefield"&&!!(KP&&KP.pod&&bfIstD5(KP.pod.format))&&bfIsoWahl()==="iso"; }

  const BFI_N=22;                                     // Kantenlaenge des Feldes in Welteinheiten
  const BFI_LAGER=Object.freeze([[3.6,3.6],[18.4,3.6],[3.6,18.4],[18.4,18.4]]);   // Lager je Seite: oben, rechts, links, unten (Bild)
  // Lagerfahne seitlich am Lager (im Bild links bzw. oben), nie ueber der Leinwand-Tafel
  const BFI_LAGERFAHNE=Object.freeze([[-2.5,2.5],[-2.5,-2.5],[-2.5,-2.5],[2.5,-2.5]]);
  // Blickrichtung "von der Mitte des Ortes weg" je Seite, in Welt: oben, rechts, links, unten
  const BFI_VIERTEL=Object.freeze([[-0.707,-0.707],[0.707,-0.707],[-0.707,0.707],[0.707,0.707]]);

  // Leinwandpunkt der Simulation -> Welt. Passend zu BF_D5.orte (fx 0.2/0.5/0.8, fy 0.205/0.43/0.655).
  function bfiWelt(x,y){ return [11+(x/W-0.5)*(8/0.3), 11+(y/H-0.43)*(8/0.225)]; }

  // ---- Kamera: eine Totale, das ganze Feld -----------------------------------------------------------------------------
  let bfiKr=null;
  function bfiKamera(){
    const hud=hudErlebnisTraegtPod();
    const oben=hud?14:48, unten=6;                     // oben die Vier-Team-Tafel (Leinwand) bzw. die Uhr des HUD
    const s=W+"x"+H+"|"+oben;
    if(bfiKr&&bfiKr.s===s)return bfiKr;
    const kante=0.55, raumY=H-oben-unten;
    const T=Math.min(raumY/(0.5*BFI_N+kante),(W-20)/BFI_N);   // die hintere Spitze ist leer (die Lager liegen darunter), darum kein Kopfraum
    const a=KERN_ANSICHTEN.raute;
    const ex=W/2, ey=oben;
    const mx=(8/0.3)/W, my=(8/0.225)/H;
    bfiKr={s,ans:a,T,ex,ey,m:[T*a.a*mx,T*a.b*mx,T*a.c*my,T*a.d*my,0,0],koerperHoch:19,fig:Math.max(0.55,Math.min(1.3,T*0.0215)),boden:null,bodenSchluessel:""};
    return bfiKr;
  }
  const bfiP=(kr,gx,gy)=>kernProjekt(kr,gx,gy);

  // ---- Bilder ----------------------------------------------------------------------------------------------------------
  const BFI_PFAD="../sprites/arena/";
  const BFI_DATEIEN=Object.freeze({wiese:"boden_wiese.png",wald:"boden_wald.png",erde:"boden_erde.png",kies:"boden_kies.png",pfad:"boden_pfad.png",stein:"boden_stein.png",pflaster:"boden_pflaster.png",
    baum1:"baum_1.png",baum2:"baum_2.png",baum3:"baum_3.png",baum4:"baum_4.png",mast:"battlefield/battlefield-fahnenmast.png"});
  const bfiSt={bild:Object.create(null),fertig:0,gesamt:0,gestartet:false,mast:Object.create(null)};
  function bfiBilderStart(){
    if(bfiSt.gestartet)return; bfiSt.gestartet=true;
    for(const n of Object.keys(BFI_DATEIEN)){
      const im=engineBild(BFI_PFAD+BFI_DATEIEN[n]); bfiSt.bild[n]=im; bfiSt.gesamt++;
      const da=()=>{ bfiSt.fertig++; if(bfiSt.fertig>=bfiSt.gesamt&&!running)setTimeout(()=>{ try{ draw(); }catch(e){} },0); };
      im.addEventListener("load",da); im.addEventListener("error",da);
    }
  }
  const bfiBild=(n)=>{ const im=bfiSt.bild[n]; return (im&&im.complete&&im.naturalWidth>0)?im:null; };

  // ---- Der Boden (einmal gebacken) -------------------------------------------------------------------------------------
  function bfiBodenZeichnen(kr){
    const k=(typeof cvScharf!=="undefined"&&cvScharf&&cvScharf.faktor)?cvScharf.faktor():1;
    const s=k.toFixed(3)+"|"+bfiSt.fertig;
    if(!kr.boden||kr.bodenSchluessel!==s){
      const off=kr.boden||document.createElement("canvas");
      off.width=Math.round(W*k); off.height=Math.round(H*k);
      bfiBodenMalen(kr,off.getContext("2d"),k);
      kr.boden=off; kr.bodenSchluessel=s;
    }
    ctx.drawImage(kr.boden,0,0,W,H);
  }
  // Kurvenwege (kein Raster): Mitte <-> die vier Orte, jedes Lager <-> seine zwei naechsten Orte
  function bfiWege(){
    const orte=[[11,3],[3,11],[19,11],[11,19]], wege=[];
    orte.forEach(([x,y],i)=>{ wege.push([[11,11],[(11+x)/2+(i%2?1.5:-1.5),(11+y)/2+(i%2?-1.1:1.1)],[x,y]]); });
    BFI_LAGER.forEach((b,i)=>{
      orte.map(o=>({o,d:Math.hypot(o[0]-b[0],o[1]-b[1])})).sort((p,q)=>p.d-q.d).slice(0,2).forEach(({o},j)=>{
        const dreh=(j===0?1:-1)*(i%2?1:-1)*1.3;
        wege.push([[b[0],b[1]],[(b[0]+o[0])/2+dreh,(b[1]+o[1])/2-dreh],o]);
      });
    });
    return wege;
  }
  function bfiBodenMalen(kr,oc,k){
    const T=kr.T, a=kr.ans;
    const welt=()=>oc.setTransform(k*T*a.a,k*T*a.b,k*T*a.c,k*T*a.d,k*kr.ex,k*kr.ey);
    const bild=()=>oc.setTransform(k,0,0,k,0,0);
    const P=(x,y)=>bfiP(kr,x,y);
    oc.imageSmoothingEnabled=false;
    const muster=(n,farbe,mass)=>{ const im=bfiBild(n); if(!im)return farbe; const p=oc.createPattern(im,"repeat"); p.setTransform(new DOMMatrix().scale((mass||2)/32)); return p; };
    const rect=(x0,y0,x1,y1,f)=>{ oc.fillStyle=f; oc.fillRect(x0,y0,x1-x0,y1-y0); };
    const kreis=(x,y,r)=>{ oc.beginPath(); oc.arc(x,y,r,0,6.2832); };
    // Umland: dunkler Waldboden bis an den Bildrand
    bild(); oc.fillStyle="#0c140e"; oc.fillRect(0,0,W,H);
    welt(); rect(-26,-26,48,48,muster("wald","#16251a")); rect(-26,-26,48,48,"rgba(6,10,16,.46)");
    // weicher Schlagschatten um das Feld, damit es sich vom Umland abhebt
    for(let i=4;i>0;i--)rect(-i*0.35,-i*0.35,BFI_N+i*0.35,BFI_N+i*0.35,"rgba(0,0,0,.13)");
    // Erdkante an den beiden vorderen Seiten
    bild();
    const L=P(0,BFI_N), U_=P(BFI_N,BFI_N), R=P(BFI_N,0), th=0.55*T;
    for(const [p,q,f] of [[L,U_,"#4a3a28"],[U_,R,"#372a1d"]]){
      oc.beginPath(); oc.moveTo(p[0],p[1]); oc.lineTo(q[0],q[1]); oc.lineTo(q[0],q[1]+th); oc.lineTo(p[0],p[1]+th); oc.closePath();
      oc.fillStyle=f; oc.fill();
      const im=bfiBild("erde"); if(im){ oc.save(); oc.globalAlpha=0.35; oc.fillStyle=oc.createPattern(im,"repeat"); oc.fill(); oc.restore(); }
      oc.strokeStyle="rgba(0,0,0,.6)"; oc.lineWidth=1.5; oc.beginPath(); oc.moveTo(p[0],p[1]+th); oc.lineTo(q[0],q[1]+th); oc.stroke();
    }
    // Wiese mit Flecken
    welt();
    oc.save(); oc.beginPath(); oc.rect(0,0,BFI_N,BFI_N); oc.clip();
    rect(0,0,BFI_N,BFI_N,muster("wiese","#2f6a2c")); rect(0,0,BFI_N,BFI_N,"rgba(14,22,40,.20)");
    const fleck=(n,farbe,zahl,sd,al,r0,r1)=>{ oc.save(); oc.globalAlpha=al; oc.fillStyle=muster(n,farbe);
      for(let i=0;i<zahl;i++){ const x=kernHash(i,1,sd)*BFI_N, y=kernHash(i,2,sd)*BFI_N, r=r0+kernHash(i,3,sd)*(r1-r0);
        oc.beginPath(); oc.ellipse(x,y,r,r*(0.5+kernHash(i,4,sd)*0.5),kernHash(i,5,sd)*3,0,6.2832); oc.fill(); } oc.restore(); };
    fleck("erde","#5a4430",20,11,0.5,0.6,1.7); fleck("kies","#7c7a70",10,12,0.4,0.5,1.2); fleck("wald","#1f4a22",22,13,0.55,0.7,1.6);
    // Wege
    oc.lineCap="round"; oc.lineJoin="round";
    for(const w of bfiWege()){
      const zug=()=>{ oc.beginPath(); oc.moveTo(w[0][0],w[0][1]); oc.quadraticCurveTo(w[1][0],w[1][1],w[2][0],w[2][1]); };
      zug(); oc.strokeStyle="rgba(46,30,16,.55)"; oc.lineWidth=2.0; oc.stroke();
      zug(); oc.strokeStyle=muster("pfad","#9a7c4e"); oc.lineWidth=1.55; oc.stroke();
      zug(); oc.strokeStyle="rgba(255,236,190,.10)"; oc.lineWidth=0.5; oc.stroke();
    }
    // Steinplaetze der fuenf Orte (Mitte groesser)
    for(const [x,y] of [[11,3],[3,11],[11,11],[19,11],[11,19]]){
      const r=(x===11&&y===11)?3.3:2.55;
      kreis(x,y,r+0.22); oc.fillStyle="rgba(20,14,8,.55)"; oc.fill();
      kreis(x,y,r); oc.fillStyle=muster("stein","#8c8a86"); oc.fill(); oc.fillStyle="rgba(10,14,28,.22)"; oc.fill();
      oc.strokeStyle="rgba(255,240,200,.3)"; oc.lineWidth=0.08; oc.stroke();
      kreis(x,y,r*0.62); oc.strokeStyle="rgba(0,0,0,.28)"; oc.lineWidth=0.07; oc.stroke();
    }
    // Lager der vier Teams
    BFI_LAGER.forEach(([x,y],i)=>{
      if(!U.some(u=>u.side===i))return;
      const h=2.7;
      rect(x-h-0.2,y-h-0.2,x+h+0.2,y+h+0.2,"rgba(20,14,8,.55)");
      rect(x-h,y-h,x+h,y+h,muster("pflaster","#77736b"));
      rect(x-h,y-h,x+h,y+h,"rgba(10,14,30,.30)");
      oc.save(); oc.globalAlpha=0.24; rect(x-h,y-h,x+h,y+h,kampfSeitenFarbe(i)); oc.restore();
      oc.strokeStyle=kampfSeitenFarbe(i); oc.lineWidth=0.24; oc.strokeRect(x-h+0.12,y-h+0.12,2*h-0.24,2*h-0.24);
    });
    // Schatten am Rand
    for(const [x0,y0,x1,y1,gx0,gy0,gx1,gy1] of [[0,0,BFI_N,2.4,0,0,0,2.4],[0,0,2.4,BFI_N,0,0,2.4,0],[0,BFI_N-1.6,BFI_N,BFI_N,0,BFI_N,0,BFI_N-1.6],[BFI_N-1.6,0,BFI_N,BFI_N,BFI_N,0,BFI_N-1.6,0]]){
      const g=oc.createLinearGradient(gx0,gy0,gx1,gy1); g.addColorStop(0,"rgba(0,0,0,.45)"); g.addColorStop(1,"rgba(0,0,0,0)"); rect(x0,y0,x1,y1,g);
    }
    oc.restore();
    // Baeume ringsum: hinten dicht, vorn nur ausserhalb der Erdkante; nie auf dem Feld
    bild();
    const baeume=[];
    for(let gx=-16;gx<=38;gx+=2.0)for(let gy=-16;gy<=38;gy+=2.0){
      const i=Math.round(gx*7), j=Math.round(gy*7);
      const x=gx+(kernHash(i,j,21)-0.5)*3.0, y=gy+(kernHash(i,j,22)-0.5)*3.0;
      if(x>-1.3&&x<BFI_N+1.3&&y>-1.3&&y<BFI_N+1.3)continue;
      const vorn=x>=BFI_N+1.3||y>=BFI_N+1.3;
      if(vorn&&x<BFI_N+2.8&&y<BFI_N+2.8)continue;
      // Waldgruppen mit Lichtungen: grobes Rauschen ueber 7 Einheiten entscheidet die Dichte
      const gruppe=tdmBRausch(x/7,y/7,31);
      if(kernHash(i,j,23)>(gruppe>0.55?0.85:gruppe>0.4?0.4:0.08))continue;
      const p=P(x,y); if(p[0]<-30||p[0]>W+30||p[1]<-10||p[1]>H+70)continue;
      baeume.push({p,v:1+Math.floor(kernHash(i,j,24)*4),g:0.7+kernHash(i,j,25)*0.6});
    }
    // Lichtungen: Grasbueschel und Kies, damit der Boden zwischen den Gruppen nicht leer wirkt
    welt();
    for(let i=0;i<90;i++){
      const x=kernHash(i,1,41)*54-16, y=kernHash(i,2,41)*54-16; if(x>-2&&x<BFI_N+2&&y>-2&&y<BFI_N+2)continue;
      oc.save(); oc.globalAlpha=0.35; oc.fillStyle=muster(i%3?"wiese":"erde","#2a4a26"); oc.beginPath(); oc.ellipse(x,y,0.8+kernHash(i,3,41)*2,0.5+kernHash(i,4,41)*1.4,kernHash(i,5,41)*3,0,6.2832); oc.fill(); oc.restore();
    }
    bild();
    baeume.sort((m,n)=>m.p[1]-n.p[1]);
    for(const b of baeume){
      const im=bfiBild("baum"+Math.min(4,b.v)); if(!im)continue;
      const h=2.3*T*b.g*(im.naturalHeight/62), bw=h*im.naturalWidth/im.naturalHeight;
      oc.drawImage(im,b.p[0]-bw/2,b.p[1]-h+4,bw,h);
      oc.save(); oc.globalAlpha=0.22; oc.fillStyle="#05080c"; oc.beginPath(); oc.ellipse(b.p[0],b.p[1]+3,bw*0.42,bw*0.16,0,0,6.2832); oc.fill(); oc.restore();
    }
    // Randabdunklung, damit das Auge auf dem Feld bleibt
    const rand=oc.createRadialGradient(W/2,H*0.52,T*9,W/2,H*0.52,W*0.62);
    rand.addColorStop(0,"rgba(0,0,0,0)"); rand.addColorStop(1,"rgba(0,0,0,.55)"); oc.fillStyle=rand; oc.fillRect(0,0,W,H);
  }

  // ---- Fahnen: der vorhandene Mast, das rote Tuch in der Besitzerfarbe -------------------------------------------------
  function bfiMast(farbe){
    const im=bfiBild("mast"); if(!im)return null;
    if(bfiSt.mast[farbe])return bfiSt.mast[farbe];
    const c=document.createElement("canvas"); c.width=im.naturalWidth; c.height=im.naturalHeight;
    const g=c.getContext("2d"); g.drawImage(im,0,0);
    const probe=document.createElement("canvas").getContext("2d"); probe.fillStyle=farbe; probe.fillRect(0,0,1,1);
    const [fr,fg,fb]=probe.getImageData(0,0,1,1).data;
    const d=g.getImageData(0,0,c.width,c.height), v=d.data;
    for(let i=0;i<v.length;i+=4){
      if(v[i+3]<20||v[i]<v[i+1]*1.45||v[i]<v[i+2]*1.2)continue;   // nur das rote Tuch
      const hell=Math.min(1.25,0.35+v[i]/190);
      v[i]=Math.min(255,fr*hell); v[i+1]=Math.min(255,fg*hell); v[i+2]=Math.min(255,fb*hell);
    }
    g.putImageData(d,0,0);
    return (bfiSt.mast[farbe]=c);
  }
  function bfiFahne(kr,gx,gy,farbe,mass){
    const c=bfiMast(farbe); if(!c)return;
    const p=bfiP(kr,gx,gy), h=2.1*kr.T*mass, b=h*c.width/c.height;
    ctx.save(); ctx.imageSmoothingEnabled=false;
    ctx.fillStyle="rgba(0,0,0,.35)"; ctx.beginPath(); ctx.ellipse(p[0],p[1],b*0.45,b*0.2,0,0,6.2832); ctx.fill();
    ctx.drawImage(c,p[0]-b/2,p[1]-h+3,b,h);
    ctx.restore();
  }

  // ---- Orte: Besitz, Eroberung, umkaempft ------------------------------------------------------------------------------
  const bfiOrtRadius=(oi)=>(KP.pod.format==="domination5frei"&&oi===BF_D5F.mitte)?3.3:2.55;
  function bfiEllipse(kr,gx,gy,r,a0,a1){ const p=bfiP(kr,gx,gy); ctx.beginPath(); ctx.ellipse(p[0],p[1],r*kr.T*0.7071,r*kr.T*0.35355,0,a0==null?0:a0,a1==null?6.2832:a1); }
  function bfiOrteBoden(kr,seitenAm){
    KP.orte.forEach((o,oi)=>{
      const [gx,gy]=bfiWelt(o.x,o.y), r=bfiOrtRadius(oi), farbe=o.besitz!=null?kampfSeitenFarbe(o.besitz):null;
      ctx.save();
      bfiEllipse(kr,gx,gy,r*0.96);
      ctx.globalAlpha=farbe?0.24:0.07; ctx.fillStyle=farbe||"#e8edf5"; ctx.fill();
      ctx.globalAlpha=farbe?1:0.6; ctx.strokeStyle=farbe||"#cfd6e2"; ctx.lineWidth=farbe?4.5:2; if(!farbe)ctx.setLineDash([7,7]); ctx.stroke(); ctx.setLineDash([]);
      const da=seitenAm[oi];
      if(da.length>=2){
        const segs=16, puls=0.5+0.5*Math.sin(t*6.5);
        ctx.globalAlpha=0.6+0.35*puls; ctx.lineWidth=3;
        for(let i=0;i<segs;i++){ ctx.strokeStyle=kampfSeitenFarbe(da[i%da.length]); const w0=i*6.2832/segs+t*0.5; bfiEllipse(kr,gx,gy,r+0.3+0.08*puls,w0,w0+6.2832/segs*0.72); ctx.stroke(); }
      }
      if(o.erobertVon!=null&&o.fortschritt>0){
        ctx.globalAlpha=0.45; ctx.strokeStyle="#05080c"; ctx.lineWidth=5; bfiEllipse(kr,gx,gy,r-0.35); ctx.stroke();
        ctx.globalAlpha=1; ctx.strokeStyle=kampfSeitenFarbe(o.erobertVon); ctx.lineWidth=5; ctx.lineCap="round"; bfiEllipse(kr,gx,gy,r-0.35,-Math.PI/2,-Math.PI/2+6.2832*Math.min(1,o.fortschritt)); ctx.stroke();
      }
      ctx.restore();
    });
  }

  // ---- Figuren: Platz in der Welt --------------------------------------------------------------------------------------
  const bfiStand=new WeakMap();                       // Figur -> {t, ox, oy, gx, gy, vx, vy, ort}
  // Zu welchem Ort gehoert die Figur gerade (Leinwandpunkte der Simulation)? null = unterwegs oder im Lager.
  function bfiOrtVon(u){
    let best=null, bd=150;
    KP.orte.forEach((o,i)=>{ const d=Math.hypot(u.x-o.x,(u.y-o.y)*1.6); if(d<bd){ bd=d; best=i; } });
    return best;
  }
  function bfiPlaetze(){
    const orte=new Map(); for(const u of U)if(u.bfIdx!=null)orte.set(u,bfiOrtVon(u));
    const seitenAm=KP.orte.map((_,oi)=>[...new Set(U.filter(u=>!u.down&&orte.get(u)===oi).map(u=>u.side))].sort((a,b)=>a-b));
    const liste=[];
    for(const u of U){
      if(u.bfIdx==null)continue;
      const roh=bfiWelt(u.x,u.y), oi=orte.get(u), side=u.side%4;
      let zx=0, zy=0;
      const basis=bfd5BasisFuer(u), db=Math.hypot(u.x-basis.x,u.y-basis.y);
      if(db<170){
        // im oder am Lager: zu dritt je Reihe, die Reihen zur Feldmitte
        const team=U.filter(x=>x.side===u.side&&x.bfIdx!=null), j=Math.max(0,team.indexOf(u));
        const [lx,ly]=BFI_LAGER[side], [vx,vy]=BFI_VIERTEL[side];
        const quer=(j%3-Math.min(2,team.length-1)/2)*1.55, tief=(Math.floor(j/3)-(team.length>3?0.5:0))*1.7;
        const sx=lx+(-vy)*quer-vx*tief, sy=ly+vx*quer-vy*tief;
        const b=bfiWelt(basis.x,basis.y), w=Math.max(0,Math.min(1,(170-db)/130));
        zx=(sx-b[0])*w; zy=(sy-b[1])*w;
      }else if(oi!=null){
        // am Ort: jedes Team in seinem Viertel, die Kameraden auf einem Bogen, ab vier Koepfen gestaffelt
        const am=U.filter(x=>x.side===u.side&&orte.get(x)===oi), m=am.length, j=am.indexOf(u);
        const [cx,cy]=bfiWelt(KP.orte[oi].x,KP.orte[oi].y), r=bfiOrtRadius(oi);
        const grund=Math.atan2(BFI_VIERTEL[side][1],BFI_VIERTEL[side][0]);
        const schritt=Math.min(0.66,1.45/Math.max(1,m-1)), w=grund+(j-(m-1)/2)*schritt;
        const rr=r*0.78+(m>=3&&j%2===1?1.3:0);
        const sp=bfd5ReplayPlatz(u,oi,{k:{[u.bfIdx]:{ort:oi}}});
        const naehe=Math.max(0,Math.min(1,(140-Math.hypot(u.x-sp.x,u.y-sp.y))/100));
        zx=(cx+Math.cos(w)*rr-roh[0])*naehe; zy=(cy+Math.sin(w)*rr-roh[1])*naehe;
      }
      // Versatz weich nachfuehren (Kampfzeit), damit niemand springt, wenn Kameraden dazukommen oder gehen
      let st=bfiStand.get(u);
      const dt=st?t-st.t:-1;
      const frisch=!st||dt<0||dt>1.5;
      const q=frisch?1:1-Math.exp(-dt*5);
      const ox=frisch?zx:st.ox+(zx-st.ox)*q, oy=frisch?zy:st.oy+(zy-st.oy)*q;
      const gx=Math.max(0.6,Math.min(BFI_N-0.6,roh[0]+ox)), gy=Math.max(0.6,Math.min(BFI_N-0.6,roh[1]+oy));
      let vx=0, vy=0;
      if(!frisch&&dt>0.001){ vx=(gx-st.gx)/dt; vy=(gy-st.gy)/dt; }
      else if(!frisch){ vx=st.vx; vy=st.vy; }
      st={t,ox,oy,gx,gy,vx,vy,ort:oi};
      bfiStand.set(u,st);
      liste.push({u,gx,gy,vx,vy,ort:oi});
    }
    return {liste,seitenAm};
  }
  // Blick im Bild: Laufrichtung, sonst zum Ziel, sonst zur Mitte des eigenen Ortes bzw. des Feldes.
  function bfiFigur(kr,e,ziel,x,y){
    const u=e.u;
    const geht=Math.hypot(e.vx,e.vy)>0.55&&!u.down;
    let dx=e.vx, dy=e.vy;
    if(!geht){
      let c=[11,11];
      if(ziel){ c=[ziel.gx,ziel.gy]; }
      else if(e.ort!=null){ c=bfiWelt(KP.orte[e.ort].x,KP.orte[e.ort].y); }
      dx=c[0]-e.gx; dy=c[1]-e.gy;
    }
    const sx=kr.ans.a*dx+kr.ans.c*dy, sy=kr.ans.b*dx+kr.ans.d*dy;
    const r=blickAusWinkel(u,sx,sy);
    const vx0=u.vx, vy0=u.vy, sp=geht?12:2.9;
    u.vx=(r===1)?-sp:(r===3)?sp:0;
    u.vy=(r===0)?-sp:(r===2)?sp:0;
    ctx.save();
    try{
      ctx.translate(x,y); ctx.scale(kr.fig,kr.fig); ctx.imageSmoothingEnabled=false;
      if(!u.down)bfd5Kontur(u,0,-kr.koerperHoch,kampfSeitenFarbe(u.side));
      zeichneSprite(ctx,u,0,-kr.koerperHoch);
    }finally{ ctx.restore(); u.vx=vx0; u.vy=vy0; }
  }

  // ---- Schilder: nie ueber einer Figur ---------------------------------------------------------------------------------
  const bfiSchneidet=(a,b)=>a.x0<b.x1&&a.x1>b.x0&&a.y0<b.y1&&a.y1>b.y0;
  function bfiFrei(kandidaten,breite,hoehe,belegt){
    let best=null, bm=Infinity;
    for(const [x,y] of kandidaten){
      const r={x0:x-breite/2,x1:x+breite/2,y0:y-hoehe/2,y1:y+hoehe/2};
      let m=(r.x0<2||r.x1>W-2||r.y0<2||r.y1>H-2)?1e7:0;
      for(const q of belegt)if(bfiSchneidet(r,q))m+=(Math.min(r.x1,q.x1)-Math.max(r.x0,q.x0))*(Math.min(r.y1,q.y1)-Math.max(r.y0,q.y0));
      if(m<bm){ bm=m; best={x,y,r,m}; }
      if(m===0)break;
    }
    return best;
  }
  function bfiPille(x,y,b,h,rand,text,farbe){
    ctx.fillStyle="rgba(6,9,14,.88)"; ctx.beginPath(); ctx.roundRect(x-b/2,y-h/2,b,h,4); ctx.fill();
    ctx.strokeStyle=rand; ctx.lineWidth=1.5; ctx.stroke();
    ctx.fillStyle=farbe; ctx.fillText(text,x,y+0.5);
  }
  const BFI_ORT_KURZ=(s)=>{ const v=VEREIN[s]; return (v&&v.kurz)||kampfTeamName(s); };

  // ---- Das Bild --------------------------------------------------------------------------------------------------------
  function bfIsoZeichnen(){
    bfiBilderStart();
    const kr=bfiKamera();
    bfiBodenZeichnen(kr);
    const {liste,seitenAm}=bfiPlaetze();
    bfiOrteBoden(kr,seitenAm);
    const wo=new Map(liste.map(e=>[e.u,e]));
    // Tiefensortierung: Gefallene zuunterst, dann nach Bild-y; Fahnen reihen sich mit ein
    const dinge=liste.map((e,i)=>({e,i,y:bfiP(kr,e.gx,e.gy)[1]-(e.u.down?1e4:0)}));
    KP.orte.forEach((o,oi)=>{ const [ox,oy]=bfiWelt(o.x,o.y), gx=ox-bfiOrtRadius(oi)*0.68, gy=oy-bfiOrtRadius(oi)*0.68; dinge.push({fahne:oi,gx,gy,i:100+oi,y:bfiP(kr,gx,gy)[1]}); });
    BFI_LAGER.forEach(([lx,ly],s)=>{ if(!U.some(u=>u.side===s))return; const [vx,vy]=BFI_LAGERFAHNE[s], gx=lx+vx, gy=ly+vy; dinge.push({lager:s,gx,gy,i:200+s,y:bfiP(kr,gx,gy)[1]}); });
    dinge.sort((p,q)=>p.y-q.y||p.i-q.i);
    const boxen=[], figurH=62*kr.fig, figurB=34*kr.fig;
    for(const d of dinge){
      if(d.fahne!=null){ const o=KP.orte[d.fahne]; bfiFahne(kr,d.gx,d.gy,o.besitz!=null?kampfSeitenFarbe(o.besitz):"#b9c0cc",bfiOrtRadius(d.fahne)>3?1.3:1); continue; }
      if(d.lager!=null){ bfiFahne(kr,d.gx,d.gy,kampfSeitenFarbe(d.lager),1.15); continue; }
      const e=d.e, u=e.u, p=bfiP(kr,e.gx,e.gy), c=kampfSeitenFarbe(u.side);
      ctx.save();
      ctx.globalAlpha=u.down?0.12:0.30; ctx.fillStyle=c; ctx.beginPath(); ctx.ellipse(p[0],p[1],kr.T*0.52,kr.T*0.26,0,0,6.2832); ctx.fill();
      ctx.globalAlpha=u.down?0.3:1; ctx.strokeStyle="rgba(0,0,0,.6)"; ctx.lineWidth=4; ctx.stroke(); ctx.strokeStyle=c; ctx.lineWidth=2.2; ctx.stroke();
      ctx.restore();
      ctx.save();
      ctx.globalAlpha=u.down?0.4:1;
      const tg=(u.tgt&&!u.tgt.down&&wo.get(u.tgt))||null;
      bfiFigur(kr,e,tg,p[0],p[1]);
      ctx.restore();
      if(!u.down)boxen.push({x0:p[0]-figurB/2,x1:p[0]+figurB/2,y0:p[1]-figurH,y1:p[1]+2});
    }
    // Schilder zuletzt: Ortsschilder, dann Kuerzel und Lebensbalken. Oben die Vier-Team-Tafel ist belegt.
    const belegt=boxen.slice();
    if(!hudErlebnisTraegtPod())belegt.push({x0:0,x1:W,y0:0,y1:48});
    ctx.save();
    ctx.textAlign="center"; ctx.textBaseline="middle";
    KP.orte.forEach((o,oi)=>{
      const [gx,gy]=bfiWelt(o.x,o.y), r=bfiOrtRadius(oi), p=bfiP(kr,gx,gy), ry=r*kr.T*0.35355, rx=r*kr.T*0.7071;
      const txt=o.name+(r>3?" ×2":"")+" · "+(o.besitz!=null?BFI_ORT_KURZ(o.besitz):"frei");
      ctx.font="700 13px 'Barlow Condensed',sans-serif";
      const b=ctx.measureText(txt).width+12, h=17;
      const wahl=bfiFrei([[p[0],p[1]+ry+11],[p[0],p[1]-ry-11],[p[0]+rx+b/2+4,p[1]],[p[0]-rx-b/2-4,p[1]],[p[0]+rx*0.75+b/2,p[1]+ry],[p[0]-rx*0.75-b/2,p[1]+ry],[p[0]+rx*0.75+b/2,p[1]-ry],[p[0]-rx*0.75-b/2,p[1]-ry],[p[0],p[1]+ry+29],[p[0],p[1]-ry-29]],b,h,belegt);
      belegt.push(wahl.r);
      bfiPille(wahl.x,wahl.y,b,h,o.besitz!=null?kampfSeitenFarbe(o.besitz):"rgba(207,214,226,.6)",txt,"#f4f6fa");
    });
    for(const e of liste){
      const u=e.u; if(u.down)continue;
      const p=bfiP(kr,e.gx,e.gy), c=kampfSeitenFarbe(u.side), txt=kernKuerzel(u);
      ctx.font="700 11px 'Barlow Condensed',sans-serif";
      const b=ctx.measureText(txt).width+9, h=13;
      const wahl=bfiFrei([[p[0],p[1]+13],[p[0],p[1]-figurH-8],[p[0]+figurB/2+b/2+1,p[1]-6],[p[0]-figurB/2-b/2-1,p[1]-6],[p[0],p[1]+27],[p[0],p[1]-figurH-22]],b,h,belegt);
      belegt.push(wahl.r);
      bfiPille(wahl.x,wahl.y,b,h,c,txt,"#fff");
      const anteil=Math.max(0,Math.min(1,u.hp/u.max));
      ctx.fillStyle="rgba(6,9,14,.9)"; ctx.fillRect(wahl.x-b/2,wahl.y+h/2,b,3);
      ctx.fillStyle=anteil<0.34?css("--crit"):css("--ok"); ctx.fillRect(wahl.x-b/2+0.5,wahl.y+h/2+0.5,(b-1)*anteil,2);
    }
    ctx.restore();
    zeichneBfPodTafel();   // die bekannte Vier-Team-Tafel (im HUD-Modus traegt sie das HUD)
  }
  // </hash-aus>

