  // <hash-aus> BATTLEFIELD ISO (22.12.): Feld, Figuren und Orte des Fuenf-Punkte-Pods in der Raute, Mockup public/mockups/battlefield-varianten-15-12.html (Variante A). NUR DARSTELLUNG.
  // Die Rechnung bleibt, wie sie ist: Orte, Positionen, Besitz und Punkte kommen aus dem Replay (82-03, KP.orte / U). Dieses Modul liest sie nur, setzt kein rr(), keinen Zufall
  // (feste Hashes) und haengt kein Feld an Kaempfer- oder Ortsobjekte (WeakMaps). draw() laeuft im Node-Motor nicht, die Wertung sieht davon nichts.
  //
  // SCHALTER: Standard ist die Raute (Bildfreigabe 22.12.). Rueckweg auf die alte Draufsicht mit ?bfAnsicht=alt in der Adresse (Sichtproben auch window.__arena.battlefieldAnsicht("alt")).
  // Gilt nur fuer den Pod mit fuenf Orten (domination5 / domination5frei); Duell und "orte3" bleiben alt.
  //
  // WELT: 22 x 22 Einheiten wie im Mockup. Die Leinwandpunkte der Simulation werden linear umgerechnet (die fuenf Orte liegen dadurch auf (11,3) (3,11) (11,11) (19,11) (11,19)),
  // die vier Ecken der Teams liegen auf den vier Lagern an den Spitzen der Raute. Um jeden Ort und jedes Lager steht die Mannschaft in ihrem eigenen Viertel (nur Anzeige-Versatz).
  let bfIsoQa=null;                                   // "iso" | "alt" | null (= Adresse, sonst iso)
  let bfIsoAusAdresse;
  function bfIsoWahl(){
    if(bfIsoQa)return bfIsoQa;
    if(bfIsoAusAdresse===undefined){
      bfIsoAusAdresse=null;
      const aus=(u)=>{ try{ const w=new URL(u).searchParams.get("bfAnsicht"); return (w==="iso"||w==="alt")?w:null; }catch(e){ return null; } };
      // Die App schreibt die Adresse beim Seitenwechsel neu und verliert dabei fremde Schalter: darum zaehlt auch die Adresse, mit der die Seite geladen wurde.
      try{ bfIsoAusAdresse=aus(location.href); }catch(e){}
      if(!bfIsoAusAdresse){ try{ bfIsoAusAdresse=aus(performance.getEntriesByType("navigation")[0].name); }catch(e){} }
    }
    return bfIsoAusAdresse||"iso";
  }
  function bfIsoAktiv(){ return disc==="battlefield"&&!!(KP&&KP.pod&&bfIstD5(KP.pod.format))&&bfIsoWahl()==="iso"; }

  const BFI_N=22;                                     // Kantenlaenge des Feldes in Welteinheiten
  const BFI_LAGER=Object.freeze([[3.6,3.6],[18.4,3.6],[3.6,18.4],[18.4,18.4]]);   // Lager je Seite: oben, rechts, links, unten (Bild)
  // Lagerfahne seitlich am Lager (im Bild links bzw. oben), nie ueber der Leinwand-Tafel
  const BFI_LAGERFAHNE=Object.freeze([[-2.5,2.5],[-2.5,-2.5],[-2.5,-2.5],[-2.5,2.5]]);
  // Blickrichtung "von der Mitte des Ortes weg" je Seite, in Welt: oben, rechts, links, unten
  const BFI_VIERTEL=Object.freeze([[-0.707,-0.707],[0.707,-0.707],[-0.707,0.707],[0.707,0.707]]);

  // Leinwandpunkt der Simulation -> Welt. Passend zu BF_D5.orte (fx 0.2/0.5/0.8, fy 0.205/0.43/0.655).
  function bfiWelt(x,y){ return [11+(x/W-0.5)*(8/0.3), 11+(y/H-0.43)*(8/0.225)]; }

  // ---- Kamera: eine Totale, das ganze Feld -----------------------------------------------------------------------------
  let bfiKr=null;
  function bfiKamera(){
    const hud=hudErlebnisTraegtPod();
    const oben=hud?14:48, unten=6;                     // oben die Vier-Team-Tafel (Leinwand) bzw. die Uhr des HUD
    const voll=U.length>18, s=W+"x"+H+"|"+oben+"|"+voll;
    if(bfiKr&&bfiKr.s===s)return bfiKr;
    const kante=0.55, raumY=H-oben-unten;
    const T=Math.min(raumY/(0.5*BFI_N+kante),(W-20)/BFI_N);   // die hintere Spitze ist leer (die Lager liegen darunter), darum kein Kopfraum
    const a=KERN_ANSICHTEN.raute;
    const ex=W/2, ey=oben;
    const mx=(8/0.3)/W, my=(8/0.225)/H;
    bfiKr={s,ans:a,T,ex,ey,m:[T*a.a*mx,T*a.b*mx,T*a.c*my,T*a.d*my,0,0],koerperHoch:19,fig:Math.max(0.55,Math.min(1.3,T*0.0215))*(voll?0.88:1),boden:null,bodenSchluessel:""};
    return bfiKr;
  }
  const bfiP=(kr,gx,gy)=>kernProjekt(kr,gx,gy);

  // ---- Bilder ----------------------------------------------------------------------------------------------------------
  const BFI_PFAD="../sprites/arena/";
  const BFI_DATEIEN=Object.freeze({wiese:"boden_wiese.png",wald:"boden_wald.png",erde:"boden_erde.png",kies:"boden_kies.png",pfad:"boden_pfad.png",stein:"boden_stein.png",pflaster:"boden_pflaster.png",
    baum1:"baum_1.png",baum2:"baum_2.png",baum3:"baum_3.png",baum4:"baum_4.png",mast:"battlefield/battlefield-fahnenmast.png",
    fass:"falle_fass.png",holz:"deko_holz.png",zaun:"zaun_holz.png",heu:"hind_heu.png",truhe:"truhe_3_zu.png",brunnen:"takeshi-hof/hof_brunnen.png",fackel:"takeshi-hof/hof_fackel.png",karren:"takeshi-hof/hof_karren.png",
    bude:"tdm/kabine.png",barrikadeA:"tdm/barrikade_a.png",barrikadeB:"tdm/barrikade_b.png",saeule:"tdm/saeule_heil_a.png",bruch:"tdm/saeule_bruch_a.png",glut:"breaking/ring-glutbecken.png",turm:"burg_turm.png",
    knochen:"../welten/hoelle/knochenhaufen.png",busch:"../welten/zf-requisiten/moorwald/busch.png",kraut:"../welten/zf-requisiten/moorwald/pflanze.png",fels:"../welten/zf-requisiten/moorwald/fels_klein.png",
    pfeil:"tdm/fx_pfeil.png",zauber:"tdm/fx_zauberkugel.png",lava:"tdm/fx_lavakugel.png",respawn:"tdm/fx_respawn_licht.png",funken:"fx_funken.png",spritzer:"fx_blut_spritzer_klein.png",lache:"fx_blut_lache.png"});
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
    const k=Math.min(((typeof cvScharf!=="undefined"&&cvScharf&&cvScharf.faktor)?cvScharf.faktor():1)*BFI_ZOOM_NAH,4200/W);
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
    // Wiese mit Flecken
    welt();
    // Waldsaum: die Wiese laeuft in unregelmaessigen Buchten in den Waldboden aus (keine gerade Klotzkante)
    const saum=(aus,salt)=>{
      oc.beginPath();
      const schritte=34;
      for(let seite=0;seite<4;seite++)for(let i=0;i<schritte;i++){
        const u=i/schritte*BFI_N, w=aus+(tdmBRausch(u/1.7,seite*5.3,salt)-0.35)*1.5+(kernHash(i,seite,salt)-0.5)*0.35;
        const pt=seite===0?[u,-w]:seite===1?[BFI_N+w,u]:seite===2?[BFI_N-u,BFI_N+w]:[-w,BFI_N-u];
        if(!seite&&!i)oc.moveTo(pt[0],pt[1]); else oc.lineTo(pt[0],pt[1]);
      }
      oc.closePath();
    };
    for(const [aus,al] of [[1.5,0.22],[1.0,0.35],[0.55,0.55]]){ saum(aus,53); oc.save(); oc.globalAlpha=al; oc.fillStyle=muster("wiese","#2f6a2c"); oc.fill(); oc.restore(); }
    oc.save(); saum(0.15,53); oc.clip();
    const R0=-2, R1=BFI_N+2;
    rect(R0,R0,R1,R1,muster("wiese","#2f6a2c")); rect(R0,R0,R1,R1,"rgba(14,22,40,.20)");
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
    oc.restore();
    // Buesche, Kraeuter und Steine auf dem Saum (klein, nie auf Orten oder Lagern)
    bild();
    const saumzeug=[];
    for(let seite=0;seite<4;seite++)for(let i=0;i<17;i++){
      const u=(i+kernHash(i,seite,61)*0.8)/17*BFI_N, w=0.1+kernHash(i,seite,62)*0.9;
      const [x,y]=seite===0?[u,-w]:seite===1?[BFI_N+w,u]:seite===2?[u,BFI_N+w]:[-w,u];
      const art=kernHash(i,seite,63); if(art<0.3)continue;
      saumzeug.push({p:P(x,y),n:art<0.62?"busch":art<0.86?"kraut":"fels",g:0.45+kernHash(i,seite,64)*0.25});
    }
    saumzeug.sort((m,n)=>m.p[1]-n.p[1]);
    for(const z of saumzeug){ const im=bfiBild(z.n); if(!im)continue; const f=kr.fig*z.g*1.25; oc.drawImage(im,z.p[0]-im.naturalWidth*f/2,z.p[1]-im.naturalHeight*f+5,im.naturalWidth*f,im.naturalHeight*f); }
    // Baeume ringsum: hinten dicht; nie auf dem Feld
    const baeume=[];
    for(let gx=-16;gx<=38;gx+=2.0)for(let gy=-16;gy<=38;gy+=2.0){
      const i=Math.round(gx*7), j=Math.round(gy*7);
      const x=gx+(kernHash(i,j,21)-0.5)*3.0, y=gy+(kernHash(i,j,22)-0.5)*3.0;
      if(x>-1.3&&x<BFI_N+1.3&&y>-1.3&&y<BFI_N+1.3)continue;
      const vorn=x>=BFI_N+1.3||y>=BFI_N+1.3;
      if(vorn&&x<BFI_N+2.2&&y<BFI_N+2.2)continue;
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
  function bfiMast(farbe,quelle){
    const im=quelle||bfiBild("mast"); if(!im)return null;
    const merk=(quelle?"w|":"")+farbe;
    if(bfiSt.mast[merk])return bfiSt.mast[merk];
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
    return (bfiSt.mast[merk]=c);
  }
  function bfiFahne(kr,gx,gy,farbe,mass){
    const c=bfiMast(farbe); if(!c)return;
    const p=bfiP(kr,gx,gy), h=2.1*kr.T*mass, b=h*c.width/c.height;
    ctx.save(); ctx.imageSmoothingEnabled=false;
    ctx.fillStyle="rgba(0,0,0,.35)"; ctx.beginPath(); ctx.ellipse(p[0],p[1],b*0.45,b*0.2,0,0,6.2832); ctx.fill();
    // Das Tuch weht (31.12.), eingefaerbt wie das Standbild; je Mast versetzt. Solange die Folge laedt: Standbild.
    const w=arenaAnim("fahnenmast");
    if(w)arenaAnimMalen(ctx,"fahnenmast",Math.floor(jetztMs()/130+Math.abs(gx*3+gy*5)),p[0],p[1]+3,h/c.height,bfiMast(farbe,w.im));
    else ctx.drawImage(c,p[0]-b/2,p[1]-h+3,b,h);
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

  // ---- Requisiten: Lager und Orte beleben (nur vorhandene Bilder) ------------------------------------------------------
  // [Bild, gx, gy, Massstab (auf Figurengroesse bezogen)]; Lager-Zeug steht immer am AEUSSEREN Rand (vom Feld weg), damit es keine Figur verdeckt.
  function bfiRequisiten(){
    const r=[];
    BFI_LAGER.forEach(([lx,ly],s)=>{
      if(!U.some(u=>u.side===s))return;
      const [vx,vy]=BFI_VIERTEL[s], px=-vy, py=vx;                  // v = vom Feld weg, p = quer dazu
      const w=(tief,quer,n,g)=>r.push({n,gx:lx+vx*tief+px*quer,gy:ly+vy*tief+py*quer,g});
      if(s===1||s===2)w(3.0,0.2,"bude",0.95); else w(1.6,3.0,"karren",0.8);
      w(2.4,-2.1,"fass",0.9); w(3.0,-1.5,"fass",0.75); w(2.3,2.2,"holz",0.85); w(1.3,2.9,"glut",0.62); w(1.4,-2.9,s%2?"heu":"truhe",0.9);
      for(const q of [-2.55,-1.7,1.7,2.55]){ r.push({n:"zaun",gx:lx+(vx<0?-2.75:2.75),gy:ly+q,g:1.0}); r.push({n:"zaun",gx:lx+q,gy:ly+(vy<0?-2.75:2.75),g:1.0}); }
    });
    // Jeder Ort bekommt sein eigenes Wahrzeichen am hinteren linken Rand, die Mitte (zaehlt doppelt) den Brunnen und zwei Fackeln
    const zeichen=[["turm",0.62],["saeule",0.95],null,["barrikadeB",0.9],["knochen",1.0]];
    KP.orte.forEach((o,oi)=>{
      const [ox,oy]=bfiWelt(o.x,o.y), rr=bfiOrtRadius(oi), z=zeichen[oi];
      if(z)r.push({n:z[0],gx:ox-rr*0.95,gy:oy-rr*0.05,g:z[1]});
      if(oi===2){
        r.push({n:"brunnen",gx:ox-0.05,gy:oy-0.05,g:0.92,mitte:true});
        r.push({n:"fackel",gx:ox-rr*0.78,gy:oy+rr*0.35,g:0.8},{n:"fackel",gx:ox+rr*0.35,gy:oy-rr*0.78,g:0.8});
        r.push({n:"bruch",gx:ox-rr*0.95,gy:oy-rr*0.55,g:0.7});
      }else if(oi===1)r.push({n:"glut",gx:ox-rr*0.3,gy:oy-rr*0.98,g:0.6});
      else if(oi===4)r.push({n:"glut",gx:ox-rr*0.98,gy:oy-rr*0.55,g:0.6},{n:"fass",gx:ox-rr*0.5,gy:oy-rr*0.95,g:0.85});
      else if(oi===3)r.push({n:"karren",gx:ox+rr*0.1,gy:oy-rr*0.98,g:0.85});
      else r.push({n:"fackel",gx:ox-rr*0.1,gy:oy-rr*0.98,g:0.8});
    });
    return r;
  }
  function bfiRequisitZeichnen(kr,d){
    const im=bfiBild(d.n); if(!im)return;
    const p=bfiP(kr,d.gx,d.gy), f=kr.fig*d.g*1.12, bw=im.naturalWidth*f, h=im.naturalHeight*f;
    ctx.save(); ctx.imageSmoothingEnabled=false;
    ctx.fillStyle="rgba(0,0,0,.30)"; ctx.beginPath(); ctx.ellipse(p[0],p[1]+2,bw*0.4,bw*0.14,0,0,6.2832); ctx.fill();
    ctx.drawImage(im,p[0]-bw/2,p[1]-h+6,bw,h);
    ctx.restore();
  }

  // ---- Zeitplan des Replays (aus dem Protokoll, dieselben Zeitpunkte wie 82-03) -----------------------------------------
  const bfiPlanSpeicher=new WeakMap();                // g -> {liste, ko: Map(idx -> [t]), }
  // An welchem Ort passiert das Ereignis? (Stand dieses Takts, sonst der davor; nur gelesen)
  function bfiEreignisOrt(g,ti,e){
    if(e.typ==="erobert")return e.ort;
    const idx=e.ziel!=null?e.ziel:e.wer; if(idx==null)return null;
    const tk=g.takte[ti], vor=ti>0?g.takte[ti-1]:g.start;
    const pl=tk.plaetze&&tk.plaetze[idx]; if(pl&&pl.ort!=null)return pl.ort;
    const k=(tk.k&&tk.k[idx])||(vor.k&&vor.k[idx]); if(!k)return null;
    return k.ort!=null?k.ort:(vor.k[idx]&&vor.k[idx].ort!=null?vor.k[idx].ort:null);
  }
  function bfiPlan(){
    const R=KP.pod&&KP.pod.replay; if(!R||!R.g)return {liste:[],ko:new Map()};
    let P=bfiPlanSpeicher.get(R.g); if(P)return P;
    const g=R.g, D=bfPodTaktSek(), liste=[], ko=new Map();
    g.takte.forEach((tk,ti)=>tk.ereignisse.forEach((e,ei)=>{
      const tE=BF_REPLAY_ANMARSCH+ti*D+bfPodEreignisZeit(e)*D;
      liste.push({e,t:tE,i:liste.length,schlag:bfPodIstSchlag(e),ort:bfiEreignisOrt(g,ti,e),von:e.ziel!=null&&e.wer!=null?bfiEreignisOrt(g,ti,{wer:e.wer}):null});
      if(e.typ==="ko"){ let a=ko.get(e.ziel); if(!a)ko.set(e.ziel,a=[]); a.push(tE); }
    }));
    liste.sort((a,b)=>a.t-b.t||a.i-b.i);
    P={liste,ko}; bfiPlanSpeicher.set(g,P); return P;
  }
  // Wie lange liegt ein Gefallener schon? (Kampfsekunden)
  function bfiSeitKo(plan,u){
    const a=plan.ko.get(u.bfIdx); if(!a)return 99;
    let letzte=null; for(const x of a)if(x<=t+0.05)letzte=x;
    return letzte==null?99:Math.max(0,t-letzte);
  }
  const BFI_FALL=1.6, BFI_WEG=2.6;                     // so lange liegt er sichtbar, dann blendet er aus
  const bfiAlphaGefallen=(seit)=>seit<BFI_FALL?1:Math.max(0,(BFI_WEG-seit)/(BFI_WEG-BFI_FALL));

  // Fernkampf oder Nahkampf (nur fuer das Bild): dieselbe Rolle/Waffe wie in den Profilen
  // KAMPF-ROLLEN (82-06): mit Stempel gilt die gerechnete Rolle, sonst die Bild-Rolle.
  const bfiNah=(u)=>{ const g=KP&&KP.pod&&KP.pod.replay&&KP.pod.replay.g, r=(g&&g.rollen&&g.rollen[u.bfIdx])||kampfRolle(u); return r==="nahkampf"||r==="assassine"; };
  const bfiGeschoss=(u)=>{ const w=kampfWaffe(u); return w==="bogen"?"pfeil":w==="kanone"?"lava":w==="schusswaffe"?"kugel":"zauber"; };

  // ---- Figuren: Platz in der Welt --------------------------------------------------------------------------------------
  const bfiStand=new WeakMap();                       // Figur -> {t, ox, oy, gx, gy, vx, vy, unten}
  // Zu welchem Ort gehoert die Figur gerade (Leinwandpunkte der Simulation)? null = unterwegs oder im Lager.
  function bfiOrtVon(u){
    let best=null, bd=150;
    KP.orte.forEach((o,i)=>{ const d=Math.hypot(u.x-o.x,(u.y-o.y)*1.6); if(d<bd){ bd=d; best=i; } });
    return best;
  }
  // Bildschirm-Versatz (Pixel, vor der Kamera) -> Welt
  const bfiVonBild=(kr,sx,sy)=>[sx/kr.T+2*sy/kr.T, 2*sy/kr.T-sx/kr.T];
  const bfiCampX=[0,1,-1,0];                          // Bildlage der Lager je Seite (oben, rechts, links, unten)
  // Platz je Kaempfer an einem Ort: zwei Teams stehen sich links und rechts gegenueber, drei bzw. vier Teams bekommen je eine eigene Seite
  function bfiAufstellung(kr,seiten,side,j,m,mitte){
    let sx, sy;
    if(seiten.length<=2){
      // ein oder zwei Teams: links und rechts gegenueber, Zweierreihen nach aussen (ein einzelnes Team steht links unten)
      const o=seiten.slice().sort((a,b)=>bfiCampX[a%4]-bfiCampX[b%4]||a-b), links=seiten.length<=1||o.indexOf(side)===0;
      const spalte=Math.floor(j/2), reihe=j%2;
      sx=(links?-1:1)*((mitte?60:36)+spalte*42); sy=(m>1?(reihe-0.5)*36:0)+spalte*7+(seiten.length<=1?10:0);
    }else{
      // drei oder vier Teams: jedes bekommt ein eigenes Viertel (links oben, rechts oben, links unten, rechts unten)
      const quart=[[-1,-1],[1,-1],[-1,1],[1,1]][side%4];
      sx=quart[0]*((mitte?60:40)+j%3*44+Math.floor(j/3)*22); sy=quart[1]*((mitte?30:24)+Math.floor(j/3)*32+(j%2)*10);
    }
    return bfiVonBild(kr,sx,sy);
  }
  function bfiPlaetze(kr,plan){
    const orte=new Map(); for(const u of U)if(u.bfIdx!=null)orte.set(u,bfiOrtVon(u));
    const seitenAm=KP.orte.map((_,oi)=>[...new Set(U.filter(u=>!u.down&&orte.get(u)===oi).map(u=>u.side))].sort((a,b)=>a-b));
    const liste=[];
    for(const u of U){
      if(u.bfIdx==null)continue;
      let st=bfiStand.get(u);
      // Gefallene bleiben liegen, wo sie fielen
      if(u.down&&st){ st.unten=true; st.t=t; liste.push({u,gx:st.gx,gy:st.gy,vx:0,vy:0,ort:orte.get(u),hx:st.gx,hy:st.gy}); continue; }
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
      }else if(oi!=null&&!KR_AM_PLATZ.has(u)){   // mit Kampf-Rollen steht die Figur schon auf ihrem gerechneten Platz
        const am=U.filter(x=>x.side===u.side&&orte.get(x)===oi), m=am.length, j=am.indexOf(u);
        const [cx,cy]=bfiWelt(KP.orte[oi].x,KP.orte[oi].y);
        const seiten=seitenAm[oi].includes(u.side)?seitenAm[oi]:[...seitenAm[oi],u.side];
        const [ax,ay]=bfiAufstellung(kr,seiten,u.side,j,m,oi===2);
        const sp=bfd5ReplayPlatz(u,oi,{k:{[u.bfIdx]:{ort:oi}}});
        const naehe=Math.max(0,Math.min(1,(150-Math.hypot(u.x-sp.x,u.y-sp.y))/100));
        zx=(cx+ax-roh[0])*naehe; zy=(cy+ay-roh[1])*naehe;
      }
      // Versatz weich nachfuehren (Kampfzeit), damit niemand springt, wenn Kameraden dazukommen oder gehen; nach dem Respawn sofort
      const dt=st?t-st.t:-1;
      const frisch=!st||st.unten||dt<0||dt>1.5;
      const q=frisch?1:1-Math.exp(-dt*5);
      const ox=frisch?zx:st.ox+(zx-st.ox)*q, oy=frisch?zy:st.oy+(zy-st.oy)*q;
      const gx=Math.max(0.6,Math.min(BFI_N-0.6,roh[0]+ox)), gy=Math.max(0.6,Math.min(BFI_N-0.6,roh[1]+oy));
      let vx=0, vy=0;
      if(!frisch&&dt>0.001){ vx=(gx-st.gx)/dt; vy=(gy-st.gy)/dt; }
      else if(!frisch){ vx=st.vx; vy=st.vy; }
      st={t,ox,oy,gx,gy,vx,vy,unten:false};
      bfiStand.set(u,st);
      liste.push({u,gx,gy,vx,vy,ort:oi,hx:gx,hy:gy});
    }
    bfiEntzerren(kr,liste);
    bfiAngriffe(kr,plan,liste);
    return {liste,seitenAm};
  }
  // ABSTAND (29.12., nur Bild): an einem Ort rueckt die Fernkampf-Reihe weiter hinaus, Heiler noch weiter, und wer in einem
  // anderen stuende, wird zur Seite geschoben. Die Nahkaempfer laufen beim Schlag trotzdem an ihr Ziel (bfiAngriffe).
  function bfiEntzerren(kr,liste){
    const stehend=liste.filter(e=>!e.u.down&&e.ort!=null);
    for(const e of stehend){
      const r=bfiRolleName(e.u), f=r==="heiler"?1.25:(r==="fernkampf"||r==="magie")?1.15:1.0;
      const [cx,cy]=bfiWelt(KP.orte[e.ort].x,KP.orte[e.ort].y);
      e.gx=cx+(e.gx-cx)*f; e.gy=cy+(e.gy-cy)*f;
    }
    const mx=38*kr.fig, my=20*kr.fig, p=stehend.map(e=>bfiP(kr,e.gx,e.gy));
    for(let runde=0;runde<8;runde++)for(let i=0;i<p.length;i++)for(let j=i+1;j<p.length;j++){
      let dx=p[j][0]-p[i][0], dy=p[j][1]-p[i][1];
      const n=Math.hypot(dx/mx,dy/my); if(n>=1)continue;
      if(n<0.01){ dx=(j%2?1:-1); dy=(i%2?0.4:-0.4); }
      const l=Math.hypot(dx/mx,dy/my), s=(1-n)/2/l;
      p[i]=[p[i][0]-dx*s,p[i][1]-dy*s]; p[j]=[p[j][0]+dx*s,p[j][1]+dy*s];
    }
    stehend.forEach((e,i)=>{ const q=bfiP(kr,e.gx,e.gy), [ax,ay]=bfiVonBild(kr,p[i][0]-q[0],p[i][1]-q[1]);
      e.gx=Math.max(0.6,Math.min(BFI_N-0.6,e.gx+ax)); e.gy=Math.max(0.6,Math.min(BFI_N-0.6,e.gy+ay)); e.hx=e.gx; e.hy=e.gy; });
  }

  // NAHKAMPF: fuer den Schlag laeuft der Angreifer neben das Ziel und zurueck. FERNKAMPF bleibt stehen (Geschoss, s. bfiWirkungen).
  const bfiGlatt=(x)=>x<=0?0:x>=1?1:x*x*(3-2*x);
  const BFI_HIN=0.55, BFI_DA=0.12, BFI_BLEIBT=0.18, BFI_ZURUECK=0.55;
  function bfiAngriffe(kr,plan,liste){
    const je=new Map(liste.map(e=>[e.u.bfIdx,e])), seit=new Map();
    const fenster=plan.liste.filter(p=>p.schlag&&t>=p.t-BFI_HIN&&t<=p.t+BFI_ZURUECK);
    for(const p of fenster){
      const A=je.get(p.e.wer), Z=je.get(p.e.ziel); if(!A||!Z||A===Z||A.u.down)continue;
      A.ziel=A.ziel&&Math.abs(A.ziel.p.t-t)<=Math.abs(p.t-t)?A.ziel:{p,Z};
      (Z.angreifer||(Z.angreifer=[])).push({A,p});
    }
    for(const A of liste){
      if(!A.ziel||!bfiNah(A.u))continue;
      const {p,Z}=A.ziel;
      const w=t<p.t-BFI_DA?bfiGlatt((t-(p.t-BFI_HIN))/(BFI_HIN-BFI_DA)):t<=p.t+BFI_BLEIBT?1:bfiGlatt(((p.t+BFI_ZURUECK)-t)/(BFI_ZURUECK-BFI_BLEIBT));
      if(w<=0)continue;
      // Platz neben dem Ziel: auf der Seite, von der er kommt; der zweite Angreifer auf der anderen, der dritte davor
      const reihe=(Z.angreifer||[]).filter(q=>bfiNah(q.A.u)&&Math.abs(q.p.t-p.t)<0.7).map(q=>q.A);
      const k=Math.max(0,reihe.indexOf(A));
      const sx0=(A.hx-Z.hx-(A.hy-Z.hy))>=0?1:-1;
      // Mit Kampf-Rollen stehen die Paare schon quer nebeneinander: nicht wieder halb uebereinander ziehen.
      const [ox,oy]=(KR_AM_PLATZ.has(A.u)?[[58*sx0,3],[-58*sx0,3],[20*sx0,34],[-20*sx0,-32]]:[[30*sx0,3],[-30*sx0,3],[6*sx0,22],[-6*sx0,-20]])[k%4];
      // Verrat ist der Stich in den Ruecken: der Verraeter steht dicht am Opfer, nicht eine Armlaenge daneben.
      const [ax,ay]=bfiVonBild(kr,p.e.typ==="verrat"?30*sx0:ox,p.e.typ==="verrat"?3:oy);
      A.gx=A.hx+(Z.hx+ax-A.hx)*w; A.gy=A.hy+(Z.hy+ay-A.hy)*w;
      if(w>0&&w<1){ const dir=t<p.t?1:-1; A.vx=(Z.hx+ax-A.hx)*dir*3; A.vy=(Z.hy+ay-A.hy)*dir*3; } else { A.vx=0; A.vy=0; }
    }
  }

  // ---- Figur zeichnen ----------------------------------------------------------------------------------------------------
  // Blick im Bild: beim Schlag zum Ziel bzw. zum Angreifer, sonst Laufrichtung, sonst zum Ziel, sonst zur Mitte des eigenen Ortes bzw. des Feldes.
  function bfiFigur(kr,e,je,x,y,seitKo){
    const u=e.u;
    // GEFALLEN: die Pixel-Figur kippt um und liegt (einige Tod-Streifen bleiben stehen, darum die Standpose gekippt); Figuren ohne eigenes Bild nutzen ihren Liege-Streifen.
    if(u.down&&pixelFigurBereit(u.n)){
      const k=bfiGlatt(Math.min(1,seitKo/0.45)), richtung=(u.side%2===0)?-1:1;
      const d0=u.down, lu=u.lunge, vx=u.vx, vy=u.vy;
      u.down=false; u.lunge=0; u.vx=0; u.vy=0;
      ctx.save();
      try{
        ctx.translate(x,y-7*kr.fig*k); ctx.rotate(richtung*k*Math.PI/2); ctx.translate(0,7*kr.fig*k*0.3); ctx.scale(kr.fig,kr.fig*(1-0.12*k)); ctx.imageSmoothingEnabled=false;
        try{ ctx.filter="grayscale("+(0.55*k).toFixed(2)+") brightness("+(1-0.25*k).toFixed(2)+")"; }catch(e){}
        zeichneSprite(ctx,u,0,-kr.koerperHoch);
      }finally{ ctx.restore(); u.down=d0; u.lunge=lu; u.vx=vx; u.vy=vy; }
      return;
    }
    let ziel=null, lunge=null;
    if(!u.down&&e.ziel&&Math.abs(t-e.ziel.p.t)<0.45){ ziel=e.ziel.Z; const l=t-(e.ziel.p.t-0.25); if(l>=0&&l<=0.45)lunge=Math.max(0.001,0.2*(1-l/0.45)); }
    else if(!u.down&&e.angreifer){ const q=e.angreifer.find(q=>Math.abs(t-q.p.t)<0.3); if(q)ziel=q.A; }
    const geht=!ziel&&Math.hypot(e.vx,e.vy)>0.55&&!u.down;
    let dx=e.vx, dy=e.vy;
    if(!geht){
      let c=[11,11];
      if(!ziel&&u.tgt&&!u.tgt.down){ const z=je.get(u.tgt.bfIdx); if(z&&Math.hypot(z.gx-e.gx,z.gy-e.gy)<9)ziel=z; }
      if(ziel){ c=[ziel.gx,ziel.gy]; }
      else if(e.ort!=null){ c=bfiWelt(KP.orte[e.ort].x,KP.orte[e.ort].y); }
      dx=c[0]-e.gx; dy=c[1]-e.gy;
    }
    const sx=kr.ans.a*dx+kr.ans.c*dy, sy=kr.ans.b*dx+kr.ans.d*dy;
    const r=blickAusWinkel(u,sx,sy);
    const vx0=u.vx, vy0=u.vy, lu0=u.lunge, sp=geht?12:2.9;
    u.vx=(r===1)?-sp:(r===3)?sp:0;
    u.vy=(r===0)?-sp:(r===2)?sp:0;
    u.lunge=lunge!=null?lunge:0;
    // Getroffen: kurzes Zucken
    let zuck=0;
    if(!u.down&&e.angreifer)for(const q of e.angreifer)if((q.p.e.typ==="treffer"||q.p.e.typ==="schwachstelle"||q.p.e.typ==="verrat")&&t>=q.p.t&&t<q.p.t+0.22)zuck=Math.sin((t-q.p.t)*70)*2.5;
    ctx.save();
    try{
      ctx.translate(x+zuck,y); ctx.scale(kr.fig,kr.fig); ctx.imageSmoothingEnabled=false;
      if(!u.down&&!pixelFigurBereit(u.n))bfd5Kontur(u,0,-kr.koerperHoch,kampfSeitenFarbe(u.side));
      zeichneSprite(ctx,u,0,-kr.koerperHoch);
    }finally{ ctx.restore(); u.vx=vx0; u.vy=vy0; u.lunge=lu0; }
  }

  // ---- Wirkungen: Geschosse, Treffer, Zahlen, Texte, Respawn -------------------------------------------------------------
  const BFI_FX=Object.freeze({pfeil:{w:108,h:24,n:8,sp:3,ax:54,ay:12},zauber:{w:78,h:35,n:8,sp:3,ax:53,ay:17},lava:{w:83,h:44,n:12,sp:4,ax:51,ay:22},respawn:{w:64,h:112,n:12,sp:4,ax:32,ay:98}});
  function bfiFx(name,x,y,f,winkel,alpha,ctx0){
    const g=ctx0||ctx;
    const im=bfiBild(name), fx=BFI_FX[name]; if(!im||!fx)return;
    const fr=Math.floor(t*12)%fx.n, sx=(fr%fx.sp)*fx.w, sy=Math.floor(fr/fx.sp)*fx.h;
    g.save(); g.translate(x,y); if(winkel)g.rotate(winkel); if(alpha!=null)g.globalAlpha=alpha; g.imageSmoothingEnabled=false;
    g.drawImage(im,sx,sy,fx.w,fx.h,-fx.ax*f,-fx.ay*f,fx.w*f,fx.h*f); g.restore();
  }
  // Waagerechter Streifen mit n quadratischen Bildern (Blut, Funken)
  function bfiStreifen(name,anteil,x,y,mass){
    const im=bfiBild(name); if(!im||anteil<0||anteil>=1)return;
    const h=im.naturalHeight, n=Math.max(1,Math.round(im.naturalWidth/h)), f=Math.min(n-1,Math.floor(anteil*n));
    ctx.save(); ctx.imageSmoothingEnabled=false; ctx.drawImage(im,f*h,0,h,h,x-h*mass/2,y-h*mass/2,h*mass,h*mass); ctx.restore();
  }
  const bfiBlutAn=()=>BLUT_AKTIV&&blutMenge!=="aus";
  const bfiRot=(u)=>blutStoffVon(u.n)==="rot";
  // Lachen unter den Gefallenen (vor den Figuren)
  function bfiLachen(kr,liste,plan){
    if(!bfiBlutAn())return;
    const im=bfiBild("lache"); if(!im)return;
    for(const e of liste){
      const u=e.u; if(!u.down||!bfiRot(u))continue;
      const seit=bfiSeitKo(plan,u), al=bfiAlphaGefallen(seit); if(al<=0)continue;
      const p=bfiP(kr,e.gx,e.gy), h=im.naturalHeight, n=Math.round(im.naturalWidth/h), f=Math.min(n-1,Math.floor(seit/1.2*n));
      ctx.save(); ctx.globalAlpha=al*0.9; ctx.imageSmoothingEnabled=false; ctx.drawImage(im,f*h,0,h,h,p[0]-h*kr.fig*0.6,p[1]-h*kr.fig*0.45,h*kr.fig*1.2,h*kr.fig*0.7); ctx.restore();
    }
  }
  // Geschosse und Treffereffekte (nach den Figuren)
  let bfiTonT=null, bfiTonPlan=null;
  function bfiWirkungen(kr,liste,plan){
    const vorT=bfiTonPlan===plan?bfiTonT:null; bfiTonPlan=plan; bfiTonT=t;
    const je=new Map(liste.map(e=>[e.u.bfIdx,e])), brust=26*kr.fig;
    for(const p of plan.liste){
      const e=p.e;
      if(p.schlag){
        const vor=0.55;   // Flugzeit: das Geschoss startet so lange vor dem gerechneten Treffer
        if(t<p.t-vor||t>p.t+0.7)continue;
        const A=je.get(e.wer), Z=je.get(e.ziel); if(!A||!Z)continue;
        const a=bfiP(kr,A.gx,A.gy), z=bfiP(kr,Z.gx,Z.gy), daneben=e.typ==="daneben"||e.typ==="leer";
        const zx=z[0]+(daneben?26*(z[0]>=a[0]?1:-1):0), zy=z[1]-brust-(daneben?16:0);
        const fern=!bfiNah(A.u);   // Ton: Angriff beim Abschuss bzw. Ausholen, Einschlag beim sichtbaren Treffer
        if(tkKante(vorT,t,p.t-(fern?vor:0.15)))klangAngriff(A.u.n,fern);
        if(!daneben&&tkKante(vorT,t,p.t))klangEinschlag(A.u.n,Z.u.n,fern);
        if(!bfiNah(A.u)&&!A.u.down&&t<=p.t+(daneben?0.14:0)){
          const q=Math.min(1.35,(t-(p.t-vor))/vor), x=a[0]+(zx-a[0])*q, y=a[1]-brust+(zy-(a[1]-brust))*q-Math.sin(Math.min(1,q)*Math.PI)*14;
          const w=Math.atan2(zy-(a[1]-brust)-Math.cos(Math.min(1,q)*Math.PI)*40,zx-a[0]), art=bfiGeschoss(A.u), c=kampfSeitenFarbe(A.u.side);
          // Leuchtspur in der Teamfarbe, damit man sieht, wer schiesst
          ctx.save(); ctx.lineCap="round"; ctx.strokeStyle=c; ctx.globalAlpha=0.75; ctx.lineWidth=art==="kugel"?3:2;
          ctx.beginPath(); ctx.moveTo(x-Math.cos(w)*(art==="kugel"?26:18),y-Math.sin(w)*(art==="kugel"?26:18)); ctx.lineTo(x,y); ctx.stroke(); ctx.restore();
          if(art==="kugel"){ ctx.fillStyle="#ffe9a8"; ctx.beginPath(); ctx.arc(x,y,2.6,0,6.2832); ctx.fill(); }
          else if(!(art==="zauber"&&tdmVfxZeichne(tdmVfxFuer(A.u,kampfRolle(A.u)).geschoss,t*1000,x,y,w,1,kr.fig*1.1)))bfiFx(art,x,y,kr.fig*(art==="pfeil"?0.42:0.55),w);
        }
        if(!daneben&&t>=p.t&&t<p.t+0.35){
          const an=(t-p.t)/0.35;
          if(bfiBlutAn()&&bfiRot(Z.u))bfiStreifen("spritzer",an,z[0],z[1]-brust,kr.fig*(e.typ==="schwachstelle"?1.9:1.35));
          else bfiStreifen("funken",an,z[0],z[1]-brust,kr.fig*0.9);
        }
        // Zauber: Einschlag im Element des Schuetzen, genau ab dem Treffer
        if(!daneben&&t>=p.t&&t<p.t+0.7&&fern&&bfiGeschoss(A.u)==="zauber")tdmVfxZeichne(tdmVfxFuer(A.u,kampfRolle(A.u)).einschlag,(t-p.t)*1000,z[0],z[1]-brust,0,1,kr.fig*1.1);
      }else if(e.typ==="respawn"&&t>=p.t&&t<p.t+1.0){
        const Z=je.get(e.wer); if(!Z)continue; const z=bfiP(kr,Z.gx,Z.gy);
        bfiFx("respawn",z[0],z[1],kr.fig*0.85,0,Math.min(1,(p.t+1.0-t)*2.5));
      }else if(e.typ==="erobert"&&t>=p.t&&t<p.t+0.9){
        const o=KP.orte[e.ort]; if(!o)continue;
        const [gx,gy]=bfiWelt(o.x,o.y), an=(t-p.t)/0.9;
        ctx.save(); ctx.globalAlpha=1-an; ctx.strokeStyle=kampfSeitenFarbe(e.side); ctx.lineWidth=5; bfiEllipse(kr,gx,gy,bfiOrtRadius(e.ort)+an*1.6); ctx.stroke(); ctx.restore();
      }
    }
  }
  // Schwebeschrift (in Bildschirm-Pixeln, nach der Kamera)
  function bfiSchrift(kr,liste,plan,S){
    const je=new Map(liste.map(e=>[e.u.bfIdx,e])), R=KP.pod&&KP.pod.replay; if(!R)return;
    const zahl=new Map(), gesagt=new Set();
    ctx.save(); ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.lineJoin="round";
    const schreib=(x,y,txt,farbe,px0,al)=>{ const px=Math.round(px0*(bfiCam.z>1.35?1.45:1)); ctx.globalAlpha=al; ctx.font="700 "+px+"px 'Barlow Condensed',sans-serif"; ctx.lineWidth=3.5; ctx.strokeStyle="rgba(6,9,14,.9)"; ctx.strokeText(txt,x,y); ctx.fillStyle=farbe; ctx.fillText(txt,x,y); };
    for(const p of plan.liste){
      const e=p.e, an=(t-p.t)/1.1; if(an<0||an>=1)continue;
      const al=an<0.7?1:(1-an)/0.3;
      if(e.typ==="erobert"){ const o=KP.orte[e.ort]; if(!o||(bfiDuJetzt&&bfiCam.z>1.35))continue; /* nah: steht am Rand */ const [gx,gy]=bfiWelt(o.x,o.y), q=S(bfiP(kr,gx,gy)); schreib(q[0],q[1]-34-an*14,BFI_ORT_KURZ(e.side)+" nimmt "+o.name,kampfSeitenFarbe(e.side),17,al); continue; }
      if(e.typ==="daneben"||e.typ==="bund"||e.typ==="bundende")continue;
      const idx=e.typ==="atem"||e.typ==="position"||e.typ==="respawn"?e.wer:e.ziel;
      const Z=je.get(idx); if(!Z)continue;
      if(bfiDuJetzt&&bfiCam.z>1.35&&idx!==bfiDuJetzt.a&&idx!==bfiDuJetzt.z)continue;
      if(e.typ==="leer"||e.typ==="position"){ const k=e.typ+idx; if(gesagt.has(k))continue; gesagt.add(k); }
      const n=zahl.get(idx)||0; zahl.set(idx,n+1);
      const q=S(bfiP(kr,Z.gx,Z.gy)), x=q[0]+(n%2?14:-2)*(n?1:0), y=q[1]-56*kr.fig*bfiCam.z-an*22-n*(bfiCam.z>1.35?22:15);
      if(e.typ==="treffer"||e.typ==="schwachstelle"||e.typ==="verrat"){
        const k=R.g.kaempfer[e.ziel], d=e.wucht/Math.max(1e-9,k.stand0)*Z.u.max;
        schreib(x,y,"−"+Math.round(d),e.typ==="verrat"?"#ff6a63":e.typ==="schwachstelle"?"#ffd37a":"#fff",e.typ==="treffer"?15:e.typ==="verrat"?26:20,al);
      }else if(e.typ==="leer")schreib(x,y,"ausgewichen","#cfd6e2",13,al);
      else if(e.typ==="position")schreib(x,y,"stellt sich klug","#9fd8ff",13,al);
      else if(e.typ==="atem")schreib(x,y,"letzter Atem","#ffd37a",15,al);
      else if(e.typ==="ko")schreib(x,y-6,"K.o.","#ff8a7a",22,al);
      else if(e.typ==="respawn")schreib(x,y,"zurück · "+Math.round((e.hp!=null?e.hp:1)*100)+" % HP",kampfSeitenFarbe(Z.u.side),13,al);
    }
    ctx.restore();
  }

  // ---- REGIE (29.12.): nah an den entscheidenden Kampf, lange halten, dazwischen kurze Totale ---------------------------------
  const BFI_ZOOM_MAX=1.25, BFI_ZOOM_NAH=2.7;
  const BFI_DAUER=3.0, BFI_TOTALE=0.6, BFI_HOECHSTENS=2;          // Kampfsekunden (Bildschirm = mal 2,4)
  const BFI_WEITE_NAH=4.6, BFI_WEITE_FERN=6.0;                  // Reichweite in Welteinheiten: nur solche Paare werden gezeigt
  // Das gezeigte Duell bekommt Luft: die beiden stehen mindestens eine Figurenbreite nebeneinander, Umstehende weichen aus (nur Bild).
  function bfiDuellPlatz(kr,liste,du){
    if(!du)return;
    const A=liste.find(e=>e.u.bfIdx===du.a), Z=liste.find(e=>e.u.bfIdx===du.z); if(!A||!Z)return;
    const w=bfiGlatt((t-Math.max(du.seit,bfiDu.totalBis))/0.4);
    const schieb=(e,dx,dy)=>{ const [ax,ay]=bfiVonBild(kr,dx*w,dy*w); e.gx=Math.max(0.6,Math.min(BFI_N-0.6,e.gx+ax)); e.gy=Math.max(0.6,Math.min(BFI_N-0.6,e.gy+ay)); };
    let a=bfiP(kr,A.gx,A.gy), z=bfiP(kr,Z.gx,Z.gy);
    const seite=a[0]<=z[0]?-1:1, luecke=72*kr.fig-Math.abs(a[0]-z[0]);
    if(luecke>0){ schieb(A,seite*luecke/2,0); schieb(Z,-seite*luecke/2,0); a=bfiP(kr,A.gx,A.gy); z=bfiP(kr,Z.gx,Z.gy); }
    for(const e of liste){
      if(e===A||e===Z||e.u.down)continue;
      const q=bfiP(kr,e.gx,e.gy);
      for(const m of [a,z]){
        const dx=q[0]-m[0], dy=q[1]-m[1], n=Math.hypot(dx/(52*kr.fig),dy/(44*kr.fig));
        if(n>=1)continue;
        schieb(e,(dx>=0?1:-1)*(1-n)*52*kr.fig,(dy>=0?1:-1)*(1-n)*20*kr.fig); break;
      }
    }
  }

  // Die Rechnung steht im Protokoll: die Regie waehlt daraus EIN Duell, haelt es, und zeigt dazwischen kurz das ganze Feld.
  // Zustand nur fuer das Bild (bei Ruecksprung oder neuem Spiel neu).
  let bfiDu={plan:null,t:-1,cur:null,totalBis:0,orte:[]};
  // Welcher Ort ist es, wo die Figur im Bild steht?
  function bfiOrtBeiBild(gx,gy){
    let best=null, bd=4.6;
    KP.orte.forEach((o,i)=>{ const [ox,oy]=bfiWelt(o.x,o.y), d=Math.hypot(gx-ox,gy-oy); if(d<bd){ bd=d; best=i; } });
    return best;
  }
  function bfiWeite(p,A,Z){ return Math.hypot(A.hx-Z.hx,A.hy-Z.hy)<=(bfiNah(A.u)?BFI_WEITE_NAH:BFI_WEITE_FERN); }
  function bfiKoNach(plan,ziel,ab,bis){ return plan.liste.find(q=>q.e.typ==="ko"&&q.e.ziel===ziel&&q.t>=ab&&q.t<=bis)||null; }
  function bfiRegie(liste,plan){
    if(bfiDu.plan!==plan||t<bfiDu.t||t-bfiDu.t>3)bfiDu={plan,t,cur:null,totalBis:0,orte:[]};
    bfiDu.t=t;
    const je=new Map(liste.map(e=>[e.u.bfIdx,e]));
    let c=bfiDu.cur;
    const v=bfiVerrat(plan);
    if(v&&(!c||c.p!==v)){ c={a:v.e.wer,z:v.e.ziel,p:v,seit:t,ende:v.t+BFI_VERRAT_NACH}; bfiDu.cur=c; bfiDu.totalBis=0; }
    if(c){
      // K.o. des Ziels: noch kurz stehen lassen, dann weiter.
      const ko=bfiKoNach(plan,c.z,c.seit-0.2,t);
      if(ko){ c.ko=ko; c.ende=Math.min(c.ende,ko.t+1.4); }
      const A=je.get(c.a), Z=je.get(c.z);
      if(!A||!Z||t>=c.ende||(!ko&&c.p!==v&&!bfiWeite(c.p,A,Z)&&t>c.p.t+0.6))c=null;
      bfiDu.cur=c;
    }
    if(!c){
      let best=null, bw=-Infinity;
      for(const p of plan.liste){
        if(!p.schlag||p.e.typ==="daneben"||p.e.typ==="leer"||p.t<t+0.55||p.t>t+2.4)continue;
        const A=je.get(p.e.wer), Z=je.get(p.e.ziel); if(!A||!Z||A===Z||A.u.down||Z.u.down||!bfiWeite(p,A,Z))continue;
        const ko=bfiKoNach(plan,p.e.ziel,p.t,p.t+1.5), ort=bfiOrtBeiBild(Z.hx,Z.hy);
        const oft=bfiDu.orte.slice(-BFI_HOECHSTENS).filter(o=>o===ort).length>=BFI_HOECHSTENS;
        const w=(ko?100:0)+(p.e.typ==="schwachstelle"?20:0)+(bfiNah(A.u)?30:0)+(p.e.wucht||0)*0.01-(oft?200:0)-(p.t-t)*5;
        if(w>bw){ bw=w; best={p,ort}; }
      }
      if(best){
        const p=best.p, wechsel=best.ort!==bfiDu.orte[bfiDu.orte.length-1];
        bfiDu.totalBis=wechsel&&bfiDu.orte.length?t+BFI_TOTALE:0;
        bfiDu.orte.push(best.ort);
        bfiDu.cur=c={a:p.e.wer,z:p.e.ziel,p,seit:t,ende:Math.max(p.t+1.5,t+BFI_DAUER)};
      }
    }
    return c&&t>=bfiDu.totalBis?c:null;
  }

  // ---- Kamera: sanft dorthin, wo gekaempft wird ------------------------------------------------------------------------
  let bfiCam={t:-1,z:1,cx:0,cy:0}, bfiDuJetzt=null;
  const bfiGrenze=(z,cx,cy)=>({cx:Math.max(W/2/z,Math.min(W-W/2/z,cx)),cy:Math.max(H/2/z,Math.min(H-H/2/z,cy))});
  function bfiKameraZiel(kr,liste,seitenAm,plan){
    const je=new Map(liste.map(e=>[e.u.bfIdx,e]));
    const du=bfiDuJetzt; if(!du)return {z:1,cx:W/2,cy:H/2,schnell:true};
    // Nahaufnahme: BEIDE ganz im Bild, mit Platz fuer Namen, die Tafel oben und den Satz unten.
    const drin=[je.get(du.a),je.get(du.z)].filter(Boolean);
    let x0=Infinity, x1=-Infinity, y0=Infinity, y1=-Infinity;
    for(const e of drin){ const q=bfiP(kr,e.gx,e.gy); x0=Math.min(x0,q[0]-18*kr.fig); x1=Math.max(x1,q[0]+18*kr.fig); y0=Math.min(y0,q[1]-72*kr.fig); y1=Math.max(y1,q[1]+14*kr.fig); }
    const oben=78, unten=64;
    const z=Math.max(1,Math.min(BFI_ZOOM_NAH,(W*0.62)/(x1-x0),(H-oben-unten)/(y1-y0)));
    return {z,schnell:true,...bfiGrenze(z,(x0+x1)/2,(y0+y1)/2+(unten-oben)/2/z)};
  }
  function bfiKameraSchritt(kr,liste,seitenAm,plan){
    const ziel=bfiKameraZiel(kr,liste,seitenAm,plan);
    const dt=t-bfiCam.t;
    if(bfiCam.t<0||dt<0||dt>3){ bfiCam={t,z:ziel.z,cx:ziel.cx,cy:ziel.cy}; return bfiCam; }
    const q=1-Math.exp(-Math.min(0.3,dt)*(ziel.schnell?5.5:3.5));
    const z=bfiCam.z+(ziel.z-bfiCam.z)*q;
    bfiCam={t,z,...bfiGrenze(z,bfiCam.cx+(ziel.cx-bfiCam.cx)*q,bfiCam.cy+(ziel.cy-bfiCam.cy)*q)};
    return bfiCam;
  }

  // ---- Buendnis und Verrat (82-07): wer mit wem, wie lange noch, und der Verrat als eigener Moment ------------------------------
  // Der laufende Pakt aus dem Protokoll (nie aus dem Stand der Rechnung vorweg): ab dem Bund-Ereignis bis Ende oder Stich.
  function bfiPakt(plan){
    let pakt=null;
    for(const p of plan.liste){
      if(p.t>t)break;
      if(p.e.typ==="bund")pakt={a:p.e.a,b:p.e.b,gegen:p.e.gegen,bis:p.e.bis,seit:p.t};
      else if(p.e.typ==="bundende"||p.e.typ==="verrat")pakt=null;
    }
    return pakt;
  }
  const bfiPartner=(pakt,side)=>!pakt?null:pakt.a===side?pakt.b:pakt.b===side?pakt.a:null;
  const BFI_VERRAT_VOR=0.9, BFI_VERRAT_NACH=2.6, BFI_BUND_SEK=2.2;
  const bfiVerrat=(plan)=>plan.liste.find(p=>p.e.typ==="verrat"&&t>=p.t-BFI_VERRAT_VOR&&t<p.t+BFI_VERRAT_NACH)||null;
  // Restzeit des Pakts in Anzeige-Sekunden (er endet am Beginn seines letzten Takts, ein Verrat kommt frueher).
  function bfiPaktRest(pakt){
    const R=KP.pod&&KP.pod.replay; if(!R)return 0;
    const D=bfPodTaktSek(), ende=Math.min(R.ende,BF_REPLAY_ANMARSCH+(pakt.bis-1)*D+0.04*D);
    return Math.max(0,Math.ceil((ende-t)*zeitFaktor()));
  }
  // Bund-Linie am Boden zwischen den beiden Lagern, abwechselnd in beiden Teamfarben.
  function bfiBundLinie(kr,pakt){
    if(!pakt)return;
    const a=BFI_LAGER[pakt.a%4], b=BFI_LAGER[pakt.b%4];
    const m=[(a[0]+b[0])/2,(a[1]+b[1])/2], w=[m[0]+(11-m[0])*-0.55,m[1]+(11-m[1])*-0.55];   // nach aussen gebogen, damit sie die Orte frei laesst
    const P=(q)=>{ const u=1-q; return bfiP(kr,u*u*a[0]+2*u*q*w[0]+q*q*b[0],u*u*a[1]+2*u*q*w[1]+q*q*b[1]); };
    ctx.save(); ctx.lineCap="round";
    const zug=()=>{ ctx.beginPath(); for(let i=0;i<=40;i++){ const p=P(i/40); if(i)ctx.lineTo(p[0],p[1]); else ctx.moveTo(p[0],p[1]); } };
    zug(); ctx.strokeStyle="rgba(6,9,14,.75)"; ctx.lineWidth=9; ctx.stroke();
    ctx.lineDashOffset=-t*26;
    zug(); ctx.setLineDash([16,16]); ctx.strokeStyle=kampfSeitenFarbe(pakt.a); ctx.lineWidth=5; ctx.stroke();
    ctx.lineDashOffset=-t*26+16; zug(); ctx.strokeStyle=kampfSeitenFarbe(pakt.b); ctx.stroke();
    ctx.restore();
  }
  // Ein Band aus Textstuecken [text, farbe], mittig um (x,y). Rueckgabe: das belegte Rechteck.
  function bfiBand(x,y,teile,px,rand){
    ctx.font="700 "+px+"px 'Barlow Condensed',sans-serif"; ctx.textAlign="left"; ctx.textBaseline="middle";
    const breiten=teile.map(q=>ctx.measureText(q[0]).width), b=breiten.reduce((u,v)=>u+v,0)+px*1.4, h=px*1.55;
    ctx.fillStyle="rgba(6,9,14,.90)"; ctx.beginPath(); ctx.roundRect(x-b/2,y-h/2,b,h,6); ctx.fill();
    ctx.strokeStyle=rand; ctx.lineWidth=2; ctx.stroke();
    let cx=x-b/2+px*0.7;
    teile.forEach((q,i)=>{ ctx.fillStyle=q[1]; ctx.fillText(q[0],cx,y+1); cx+=breiten[i]; });
    return {x0:x-b/2,x1:x+b/2,y0:y-h/2,y1:y+h/2};
  }
  const bfiBundOben=()=>hudErlebnisTraegtPod()?24:48;  // im HUD direkt unter der oberen Tafel, knapp unter dem weichen Rand der Leinwand
  // Die Ansage zum neuen Buendnis steht gut 2 Sekunden Spielzeit am Schirm; solange ersetzt sie die Dauerzeile.
  const bfiBundNeu=(plan)=>plan.liste.find(p=>p.e.typ==="bund"&&t>=p.t&&(t-p.t)*zeitFaktor()<BFI_BUND_SEK)||null;
  // Dauerhafte Zeile, solange ein Pakt laeuft, und die beiden grossen Momente (Buendnis, Verrat).
  function bfiBundAnzeige(plan,pakt,belegt){
    const weiss="#f4f6fa", grau="#aeb7c6", name=(s)=>kampfTeamName(s);
    ctx.save();
    const v=bfiVerrat(plan), neu=v?null:bfiBundNeu(plan);
    if(pakt&&!neu){
      const r=bfiBand(W-118,bfiBundOben()+38,[["Bund ",grau],[BFI_ORT_KURZ(pakt.a),kampfSeitenFarbe(pakt.a)],[" + ",weiss],[BFI_ORT_KURZ(pakt.b),kampfSeitenFarbe(pakt.b)],
        [" gegen ",grau],[BFI_ORT_KURZ(pakt.gegen),kampfSeitenFarbe(pakt.gegen)],[" · "+bfiPaktRest(pakt)+" s",grau]],13,"rgba(244,246,250,.3)");
      if(belegt)belegt.push(r);
    }
    if(neu){
      const seit=(t-neu.t)*zeitFaktor();
      ctx.globalAlpha=Math.min(1,(BFI_BUND_SEK-seit)*2.5,seit*6+0.2);
      bfiBand(W/2,bfiBundOben()+19,[["BÜNDNIS! ",weiss],[name(neu.e.a),kampfSeitenFarbe(neu.e.a)],[" und ",weiss],[name(neu.e.b),kampfSeitenFarbe(neu.e.b)],
        [" gegen ",weiss],[name(neu.e.gegen),kampfSeitenFarbe(neu.e.gegen)]],26,"#f4e6c4");
      bfiBand(W/2,bfiBundOben()+52,[["Die beiden greifen sich jetzt nicht mehr an und kämpfen gemeinsam gegen den Führenden.",weiss]],15,"rgba(244,230,196,.5)");
      ctx.globalAlpha=1;
    }
    if(v&&t>=v.t-0.1){
      const R=KP.pod.replay, A=R.g.kaempfer[v.e.wer], Z=R.g.kaempfer[v.e.ziel];
      ctx.globalAlpha=Math.min(1,(v.t+BFI_VERRAT_NACH-t)*2.5,(t-v.t+0.1)*8);
      bfiBand(W/2,H*0.76,[["VERRAT!","#ff6a63"]],48,"#ff6a63");
      bfiBand(W/2,H*0.76+54,[[A.n+" ("+name(v.e.side)+")",kampfSeitenFarbe(v.e.side)],[" fällt ",weiss],[Z.n+" ("+name(v.e.opfer)+")",kampfSeitenFarbe(v.e.opfer)],[" in den Rücken",weiss]],21,"rgba(255,106,99,.6)");
      ctx.globalAlpha=1;
    }
    ctx.restore();
  }

  // ---- WER GEGEN WEN (29.12.): ein Satz unter dem Kampf, den die Kamera gerade zeigt ------------------------------------
  function bfiKampfSatz(plan,liste){
    const du=bfiDuJetzt; if(!du||bfiCam.z<1.35||bfiVerrat(plan))return;
    const R=KP.pod.replay, A=R.g.kaempfer[du.a], Z=R.g.kaempfer[du.z]; if(!A||!Z)return;
    const zz=liste.find(e=>e.u.bfIdx===du.z); if(!zz)return;
    const oi=bfiOrtBeiBild(zz.hx,zz.hy), o=oi==null?null:KP.orte[oi], grau="#aeb7c6";
    const ort=o==null?"ZWISCHEN DEN PUNKTEN":o.name==="Mitte"?"AN DER MITTE (zählt doppelt)":"AN PUNKT "+o.name.toUpperCase();
    const a=[A.n+" ("+BFI_ORT_KURZ(A.side)+")",kampfSeitenFarbe(A.side)], b=[Z.n+" ("+BFI_ORT_KURZ(Z.side)+")",kampfSeitenFarbe(Z.side)];
    const ko=du.ko, teile=ko&&ko.e.wer===du.a?[a,["  hat  ",grau],b,["  ausgeschaltet","#ff8a7a"]]:ko||zz.u.down?[b,["  ist ausgeschaltet","#ff8a7a"]]:[a,["  greift  ",grau],b,["  an",grau]];
    ctx.save();
    bfiBand(W/2,H-26,[["DUELL "+ort+"   ","#f4f6fa"],...teile],19,"rgba(244,246,250,.45)");
    ctx.restore();
  }

  // ---- FUEHRUNG OBEN und was abseits der Kamera passiert ------------------------------------------------------------------
  function bfiFuehrung(plan){
    if(bfiBundNeu(plan)||bfiVerrat(plan))return;
    const rang=KP.punkte.map((p,s)=>[p,s]).filter(x=>U.some(u=>u.side===x[1])).sort((a,b)=>b[0]-a[0]); if(!rang.length)return;
    const erst=rang[0], zwei=rang[1], vor=zwei?Math.round(erst[0])-Math.round(zwei[0]):0, grau="#aeb7c6";
    const teile=Math.round(erst[0])<=0?[["Noch ohne Punkte",grau]]:vor<=0?[["Gleichstand an der Spitze bei "+Math.round(erst[0])+" Punkten",grau]]
      :[[kampfTeamName(erst[1]),kampfSeitenFarbe(erst[1])],["  führt mit "+Math.round(erst[0])+" Punkten, "+vor+" vor "+BFI_ORT_KURZ(zwei[1]),"#f4f6fa"]];
    teile.push(["   ·   Ziel "+KP.punkteZumSieg,grau]);
    ctx.save(); bfiBand(W/2,bfiBundOben()+10,teile,17,"rgba(244,246,250,.35)"); ctx.restore();
  }
  // K.o. und Einnahmen, die ausserhalb des Bildes passieren, als kurze Zeile am linken Rand.
  function bfiAbseits(kr,liste,plan,S){
    if(!bfiDuJetzt||bfiCam.z<1.35)return;
    const R=KP.pod.replay, je=new Map(liste.map(e=>[e.u.bfIdx,e])), zeilen=[];
    const draussen=(p)=>{ const q=S(p); return q[0]<0||q[0]>W||q[1]<0||q[1]>H; };
    for(const p of plan.liste){
      const e=p.e; if(p.t>t||t-p.t>1.6)continue;
      if(e.typ==="ko"){ const Z=je.get(e.ziel), k=R.g.kaempfer[e.ziel]; if(Z&&k&&draussen(bfiP(kr,Z.gx,Z.gy)))zeilen.push([["K.o. ","#ff8a7a"],[k.n,kampfSeitenFarbe(k.side)]]); }
      else if(e.typ==="erobert"){ const o=KP.orte[e.ort]; if(o){ zeilen.push([[BFI_ORT_KURZ(e.side),kampfSeitenFarbe(e.side)],[" nimmt "+o.name,"#f4f6fa"]]); } }
    }
    ctx.save();
    zeilen.slice(-4).forEach((z,i)=>{ ctx.font="700 14px 'Barlow Condensed',sans-serif"; const b=z.reduce((u,q)=>u+ctx.measureText(q[0]).width,0)+20; bfiBand(12+b/2,bfiBundOben()+40+i*24,z,14,"rgba(244,246,250,.3)"); });
    ctx.restore();
  }

  // ---- Rollenzeichen an der Figur: dieselben Zeichen und Farben wie im HUD (ArenaHudKampf.tsx) ------------------------------------
  const BFI_ROLLEN=Object.freeze({nahkampf:{f:"#ff6a63",d:"M18.5 5.5 9 15m-3-1 4 4M5 19l2-2"},fernkampf:{f:"#62d394",d:"M6 18 18 6m0 0h-6m6 0v6"},
    magie:{f:"#b48cff",d:"m12 4.5 2 5.5 5.5 2-5.5 2-2 5.5-2-5.5-5.5-2 5.5-2z",voll:true},heiler:{f:"#f0c35a",d:"M12 5.5v13M5.5 12h13",dick:4},
    assassine:{f:"#eef2f8",d:"m12 4 3 9-3 7-3-7zM8.5 13h7"}});
  const bfiRolleName=(u)=>{ const g=KP&&KP.pod&&KP.pod.replay&&KP.pod.replay.g; return (g&&g.rollen&&g.rollen[u.bfIdx])||tdmKoerperRolleVon(u); };
  const bfiRolle=(u)=>BFI_ROLLEN[bfiRolleName(u)]||BFI_ROLLEN.nahkampf;
  const bfiPfade=new Map();
  function bfiRollenZeichen(x,y,r,rolle){
    ctx.save();
    ctx.fillStyle="rgba(10,13,20,.96)"; ctx.beginPath(); ctx.arc(x,y,r,0,6.2832); ctx.fill();
    ctx.strokeStyle=rolle.f; ctx.lineWidth=1.6; ctx.stroke();
    let pfad=bfiPfade.get(rolle.d); if(!pfad&&typeof Path2D!=="undefined")bfiPfade.set(rolle.d,pfad=new Path2D(rolle.d));
    if(pfad){
      const m=r*1.55/18; ctx.translate(x-12*m,y-12*m); ctx.scale(m,m);
      ctx.lineCap="round"; ctx.lineJoin="round"; ctx.lineWidth=rolle.dick||2.6; ctx.fillStyle=rolle.f; ctx.stroke(pfad); if(rolle.voll)ctx.fill(pfad);
    }
    ctx.restore();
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
  function bfiPille(x,y,b,h,rand,text,farbe,ctx0){
    const g=ctx0||ctx;
    g.fillStyle="rgba(6,9,14,.88)"; g.beginPath(); g.roundRect(x-b/2,y-h/2,b,h,4); g.fill();
    g.strokeStyle=rand; g.lineWidth=1.5; g.stroke();
    g.fillStyle=farbe; g.fillText(text,x,y+0.5);
  }
  const BFI_ORT_KURZ=(s)=>{ const v=VEREIN[s]; return (v&&v.kurz)||kampfTeamName(s); };
  function bfiSchilder(kr,liste,plan,S,z,belegt0){
    const du=bfiDuJetzt, nah=!!du&&z>1.35, handelnde=new Set(du?[du.a,du.z]:[]);
    const figurH=62*kr.fig*z, figurB=30*kr.fig*z, belegt=belegt0||[];
    if(!hudErlebnisTraegtPod())belegt.push({x0:0,x1:W,y0:0,y1:48});
    const stand=[];
    for(const e of liste){
      const u=e.u, q=S(bfiP(kr,e.gx,e.gy));
      if(u.down){ if(bfiSeitKo(plan,u)<BFI_WEG){ belegt.push({x0:q[0]-figurH/2,x1:q[0]+figurH/2,y0:q[1]-figurB,y1:q[1]+4}); if(nah&&handelnde.has(u.bfIdx))stand.push({u,q,oben:figurB}); } continue; }
      // Ohne eigene Figur (Baukasten) haengt noch das Portraet ueber dem Kopf
      const extra=pixelFigurBereit(u.n)?0:24*kr.fig*z;
      belegt.push({x0:q[0]-figurB/2,x1:q[0]+figurB/2,y0:q[1]-figurH-extra,y1:q[1]+2});
      stand.push({u,q,oben:figurH+extra});
    }
    ctx.save(); ctx.textAlign="center"; ctx.textBaseline="middle";
    KP.orte.forEach((o,oi)=>{
      const [gx,gy]=bfiWelt(o.x,o.y), r=bfiOrtRadius(oi), p=S(bfiP(kr,gx,gy)), ry=r*kr.T*0.35355*z, rx=r*kr.T*0.7071*z;
      const txt=o.name+(r>3?" ×2":"")+" · "+(o.besitz!=null?BFI_ORT_KURZ(o.besitz):"frei");
      ctx.font="700 13px 'Barlow Condensed',sans-serif";
      const b=ctx.measureText(txt).width+12, h=17;
      if(nah&&(p[0]<-20||p[0]>W+20||p[1]<0||p[1]>H))return;
      const wahl=bfiFrei([[p[0],p[1]+ry+11],[p[0],p[1]-ry-11],[p[0]+rx+b/2+4,p[1]],[p[0]-rx-b/2-4,p[1]],[p[0]+rx*0.75+b/2,p[1]+ry],[p[0]-rx*0.75-b/2,p[1]+ry],[p[0]+rx*0.75+b/2,p[1]-ry],[p[0]-rx*0.75-b/2,p[1]-ry],[p[0],p[1]+ry+29],[p[0],p[1]-ry-29]],b,h,belegt);
      belegt.push(wahl.r);
      bfiPille(wahl.x,wahl.y,b,h,o.besitz!=null?kampfSeitenFarbe(o.besitz):"rgba(207,214,226,.6)",txt,"#f4f6fa");
    });
    // Handelnde zuerst: sie bekommen den freien Platz.
    stand.sort((a,b)=>(handelnde.has(b.u.bfIdx)?1:0)-(handelnde.has(a.u.bfIdx)?1:0));
    for(const {u,q,oben} of stand){
      if(q[0]<-10||q[0]>W+10||q[1]<0||q[1]>H+20)continue;
      const c=kampfSeitenFarbe(u.side), anteil=Math.max(0,Math.min(1,u.hp/u.max)), name=nah&&handelnde.has(u.bfIdx);
      const balken=(x,y,b,h)=>{ ctx.fillStyle="rgba(6,9,14,.9)"; ctx.fillRect(x-b/2,y,b,h); ctx.fillStyle=anteil<0.34?css("--crit"):css("--ok"); ctx.fillRect(x-b/2+1,y+1,(b-2)*anteil,h-2); };
      if(!name){
        // Alle anderen: nur Rollenzeichen und Lebensbalken, damit die Handelnden auffallen.
        balken(q[0]+5,q[1]+6,nah?30:18,nah?5:3);
        bfiRollenZeichen(q[0]-(nah?17:10),q[1]+8,nah?8:6,bfiRolle(u));
        continue;
      }
      const txt=String(u.n||kernKuerzel(u))+(u.down?" · K.o.":"");
      ctx.font="700 16px 'Barlow Condensed',sans-serif";
      const bt=ctx.measureText(txt).width+12, b=bt+20, h=21;
      // Am Boden liegt die Figur quer: das Schild steht rechts daneben oder darueber, nie beim Nachbarn links.
      const wahl=bfiFrei(u.down?[[q[0]+figurH/4,q[1]+19],[q[0]+figurH/2+b/2,q[1]-8],[q[0]+figurH/4,q[1]-figurB-16]]:[[q[0],q[1]+17],[q[0],q[1]-oben-14],[q[0]+figurB/2+b/2+2,q[1]-12],[q[0]-figurB/2-b/2-2,q[1]-12],[q[0],q[1]+42],[q[0]+figurB/2+b/2+2,q[1]+16],[q[0]-figurB/2-b/2-2,q[1]+16],[q[0],q[1]-oben-42]],b,h+5,belegt);
      belegt.push(wahl.r);
      bfiPille(wahl.x,wahl.y,b,h,c,"","#fff");
      ctx.lineWidth=2.5; ctx.strokeStyle=c; ctx.strokeRect(wahl.x-b/2,wahl.y-h/2,b,h);
      ctx.fillStyle="#fff"; ctx.fillText(txt,wahl.x+10,wahl.y+1);
      bfiRollenZeichen(wahl.x-b/2+10,wahl.y,9,bfiRolle(u));
      balken(wahl.x,wahl.y+h/2+1,b,6);
    }
    ctx.restore();
  }

  // ---- Das Bild --------------------------------------------------------------------------------------------------------
  function bfIsoZeichnen(){
    bfiBilderStart();
    const kr=bfiKamera();
    const plan=bfiPlan();
    const {liste,seitenAm}=bfiPlaetze(kr,plan);
    bfiDuJetzt=bfiRegie(liste,plan);
    bfiDuellPlatz(kr,liste,bfiDuJetzt);
    const cam=bfiKameraSchritt(kr,liste,seitenAm,plan), z=cam.z;
    const S=(p)=>[(p[0]-cam.cx)*z+W/2,(p[1]-cam.cy)*z+H/2];
    ctx.save();
    ctx.translate(W/2,H/2); ctx.scale(z,z); ctx.translate(-cam.cx,-cam.cy);
    bfiBodenZeichnen(kr);
    bfiOrteBoden(kr,seitenAm);
    const pakt=bfiPakt(plan);
    if(bfiBundNeu(plan))bfiBundLinie(kr,pakt);   // nur beim Abschluss: danach reichen der zweite Ring und die kleine Zeile
    bfiLachen(kr,liste,plan);
    const wo=new Map(liste.map(e=>[e.u.bfIdx,e])), paar=bfiDuJetzt?[bfiDuJetzt.a,bfiDuJetzt.z]:null;
    // Tiefensortierung: Gefallene zuunterst, dann nach Bild-y; Requisiten und Fahnen reihen sich mit ein
    const dinge=liste.map((e,i)=>({e,i,y:bfiP(kr,e.gx,e.gy)[1]-(e.u.down?1e4:0)}));
    KP.orte.forEach((o,oi)=>{ const [ox,oy]=bfiWelt(o.x,o.y), gx=ox-bfiOrtRadius(oi)*0.68, gy=oy-bfiOrtRadius(oi)*0.68; dinge.push({fahne:oi,gx,gy,i:100+oi,y:bfiP(kr,gx,gy)[1]}); });
    BFI_LAGER.forEach(([lx,ly],s)=>{ if(!U.some(u=>u.side===s))return; const [vx,vy]=BFI_LAGERFAHNE[s], gx=lx+vx, gy=ly+vy; dinge.push({lager:s,gx,gy,i:200+s,y:bfiP(kr,gx,gy)[1]}); });
    bfiRequisiten().forEach((d,i)=>dinge.push({req:d,i:300+i,y:bfiP(kr,d.gx,d.gy)[1]}));
    if(paar)for(const d of dinge)if(d.e&&paar.includes(d.e.u.bfIdx))d.y+=d.e.u.down?1e5:2e5;
    dinge.sort((p,q)=>p.y-q.y||p.i-q.i);
    for(const d of dinge){
      if(d.req){ bfiRequisitZeichnen(kr,d.req); continue; }
      if(d.fahne!=null){ const o=KP.orte[d.fahne]; bfiFahne(kr,d.gx,d.gy,o.besitz!=null?kampfSeitenFarbe(o.besitz):"#b9c0cc",bfiOrtRadius(d.fahne)>3?1.3:1); continue; }
      if(d.lager!=null){ bfiFahne(kr,d.gx,d.gy,kampfSeitenFarbe(d.lager),1.15); continue; }
      const e=d.e, u=e.u, p=bfiP(kr,e.gx,e.gy), c=kampfSeitenFarbe(u.side);
      const seitKo=u.down?bfiSeitKo(plan,u):99;
      const al=u.down?bfiAlphaGefallen(seitKo):1;
      if(al<=0.01)continue;
      ctx.save();
      ctx.globalAlpha=al*(u.down?0.10:0.30); ctx.fillStyle=c; ctx.beginPath(); ctx.ellipse(p[0],p[1],kr.T*0.52,kr.T*0.26,0,0,6.2832); ctx.fill();
      ctx.globalAlpha=al*(u.down?0.5:1); ctx.strokeStyle="rgba(0,0,0,.6)"; ctx.lineWidth=4; ctx.stroke(); ctx.strokeStyle=c; ctx.lineWidth=2.2; if(u.down)ctx.setLineDash([4,4]); ctx.stroke(); ctx.setLineDash([]);
      // Verbuendete tragen einen zweiten Ring in der Farbe ihres Partners.
      const partner=u.down?null:bfiPartner(pakt,u.side);
      if(partner!=null){ ctx.beginPath(); ctx.ellipse(p[0],p[1],kr.T*0.70,kr.T*0.35,0,0,6.2832); ctx.setLineDash([9,6]); ctx.strokeStyle="rgba(0,0,0,.6)"; ctx.lineWidth=4; ctx.stroke(); ctx.strokeStyle=kampfSeitenFarbe(partner); ctx.lineWidth=2.6; ctx.stroke(); ctx.setLineDash([]); }
      // Das Duell der Einstellung bekommt einen hellen Ring, damit man es im Gewimmel findet.
      if(paar&&cam.z>1.35&&paar.includes(u.bfIdx)&&!u.down){ ctx.beginPath(); ctx.ellipse(p[0],p[1],kr.T*0.82,kr.T*0.41,0,0,6.2832); ctx.strokeStyle="rgba(255,255,255,.95)"; ctx.lineWidth=3.5/Math.sqrt(cam.z); ctx.stroke(); }
      ctx.restore();
      ctx.save();
      ctx.globalAlpha=al;
      bfiFigur(kr,e,wo,p[0],p[1],seitKo);
      ctx.restore();
    }
    bfiWirkungen(kr,liste,plan);
    ctx.restore();
    const belegt=[];
    // Platz der Bund-Zeile bzw. der Ansage, damit die Namensschilder ausweichen.
    if(pakt||bfiBundNeu(plan))belegt.push({x0:W*0.18,x1:W*0.82,y0:bfiBundOben()-2,y1:bfiBundOben()+(bfiBundNeu(plan)?40:27)});
    if(z>1.35)belegt.push({x0:W*0.1,x1:W*0.9,y0:H-42,y1:H},{x0:W*0.28,x1:W*0.72,y0:bfiBundOben()-4,y1:bfiBundOben()+24});
    bfiSchilder(kr,liste,plan,S,z,belegt);
    bfiSchrift(kr,liste,plan,S);
    bfiBundAnzeige(plan,pakt);
    bfiKampfSatz(plan,liste);
    bfiFuehrung(plan);
    bfiAbseits(kr,liste,plan,S);
    zeichneBfPodTafel();   // die bekannte Vier-Team-Tafel (im HUD-Modus traegt sie das HUD)
  }
  // </hash-aus>
