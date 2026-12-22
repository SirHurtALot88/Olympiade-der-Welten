  // <hash-aus> TAKESHI ISO-STATIONEN (Iso-Bau Scheibe 2, 18.12.): reine Anzeige der Stationen Fegearm, Gabelung, Kanone (Bildfolgen, Boden-Effekte, Vordergrund, Einblender); kein rr(), nichts an Laeufer-/Spielerobjekten, nichts beim Laden; zaehlt nicht zum Motor-Hash.
  // ==================== TAKESHI: STATIONEN GEZEICHNET (Fegearm, Bruecke, Tueren, Schlamm, Kanone) ====================
  // Plan: docs/design/takeshi-iso-bau-18-12.md (Scheibe 2). Welt und Figuren: 61-15, Zeitplan: 61-16. Alles aus der Schleifenzeit t gerechnet (kein Zustand).
  const TKI_ANIM=Object.freeze({
    fegearm:Object.freeze({n:16,fx:126,fy:142}), kanone:Object.freeze({n:11,fx:67,fy:128,fps:12}), bruecke:Object.freeze({n:9,fx:56,fy:62,fps:10}), tuer:Object.freeze({n:8,fx:40,fy:100,fps:11}), schlamm:Object.freeze({n:8,fx:96,fy:56,fps:6})
  });
  let tkiAnimSpeicher=null, tkiTuerMaske=null, tkiPappeBild=null, tkiStSaat=7, tkiBrueckeBelegt=false;
  function tkiAnimLaden(){
    if(tkiAnimSpeicher)return tkiAnimSpeicher;
    tkiAnimSpeicher={};
    for(const nm of Object.keys(TKI_ANIM)){ const L=[]; for(let i=0;i<TKI_ANIM[nm].n;i++)L.push(engineBild(TKI_ORDNER+"anim/"+nm+"/"+nm+"-"+String(i).padStart(2,"0")+".png")); tkiAnimSpeicher[nm]=L; }
    return tkiAnimSpeicher;
  }
  function tkiAnimGeladen(){ const A=tkiAnimLaden(); for(const nm of Object.keys(A))for(const im of A[nm])if(!(im&&im.complete&&im.naturalWidth>0))return false; return true; }
  // Schlamm-Folge (Grube mit Blasen und Wellenringen): nur das, was sich gegenueber Bild 0 aendert (Blasen, Ringe), als Overlay je Bild; die Grube selbst bleibt dem gemalten Streifen
  let tkiSchlammOver=null;
  function tkiSchlammOverlay(){
    if(tkiSchlammOver)return tkiSchlammOver;
    const A=tkiAnimLaden().schlamm; if(!A||!A.length||!A[0]||!A[0].complete||!A[0].naturalWidth||A.some(im=>!(im&&im.complete&&im.naturalWidth)))return null;
    try{
      const w=A[0].naturalWidth, h=A[0].naturalHeight, c0=document.createElement("canvas"); c0.width=w; c0.height=h; const x0=c0.getContext("2d"); x0.drawImage(A[0],0,0); const d0=x0.getImageData(0,0,w,h).data, out=[null];
      for(let f=1;f<A.length;f++){
        const c=document.createElement("canvas"); c.width=w; c.height=h; const x=c.getContext("2d"); x.drawImage(A[f],0,0);
        const id=x.getImageData(0,0,w,h), d=id.data; let n=0;
        for(let i=0;i<w*h;i++){ const j=i*4; if(d[j+3]>200&&Math.abs(d[j]-d0[j])+Math.abs(d[j+1]-d0[j+1])+Math.abs(d[j+2]-d0[j+2])>60){ n++; if(d[j]>180&&d[j+1]>150&&d[j+2]<140){ d[j]=190; d[j+1]=158; d[j+2]=118; } } else d[j+3]=0; }   // gelbe Ringe zu blassem Sand (sonst wie das Ziel der Kanone)
        x.putImageData(id,0,0); out.push(n?c:null);
      }
      tkiSchlammOver=out;
    }catch(e){ tkiSchlammOver=[]; }
    return tkiSchlammOver;
  }
  // Ein Bild der Folge am Boden-Punkt (gx,gy); nach: Rueckruf im selben Koordinatensystem (Ursprung = Fusspunkt, Einheit k)
  function tkiAnimZeichnen(nm,fr,gx,gy,sc,opt){
    const d=TKI_ANIM[nm], im=tkiAnimLaden()[nm][Math.max(0,Math.min(d.n-1,fr|0))];
    if(!im||!im.complete||!im.naturalWidth)return false;
    const T=tkiF.T, k=T/48*sc, q=tkiBildPunkt(gx,gy,0), w=im.naturalWidth*k, h=im.naturalHeight*k;
    if(q[0]<-w||q[0]>W+w||q[1]<-60||q[1]>H+h)return true;
    const o=opt||{};
    ctx.save(); ctx.imageSmoothingEnabled=false; ctx.translate(Math.round(q[0]),Math.round(q[1]+(o.dy||0)*T));
    if(o.rot)ctx.rotate(o.rot);
    if(o.vorher)o.vorher(k,d,im);
    ctx.drawImage(im,-d.fx*k,-d.fy*k,w,h);
    if(o.nach)o.nach(k,d,im);
    ctx.restore();
    return true;
  }
  const tkiPoly=(pts,h)=>{ ctx.beginPath(); pts.forEach((p,i)=>{ const q=tkiBildPunkt(p[0],p[1],h||0); if(i)ctx.lineTo(q[0],q[1]); else ctx.moveTo(q[0],q[1]); }); };
  const tkiKreisPunkte=(gx,gy,r,n,a0)=>{ const P=[]; for(let i=0;i<n;i++){ const a=(a0||0)+i*6.2832/n; P.push([gx+r*Math.cos(a),gy+r*Math.sin(a)]); } return P; };
  // Ring am Boden (ein Weltkreis ist in der Raute eine Ellipse 0,707 T r mal 0,354 T r)
  function tkiBodenRing(gx,gy,r,fuell,strich,breit){
    const q=tkiBildPunkt(gx,gy,0), T=tkiF.T;
    ctx.beginPath(); ctx.ellipse(q[0],q[1],T*0.7071*r,T*0.3536*r,0,0,6.2832);
    if(fuell){ ctx.fillStyle=fuell; ctx.fill(); }
    if(strich){ ctx.strokeStyle=strich; ctx.lineWidth=breit||1.5; ctx.stroke(); }
  }
  // Schrift die aufsteigt und verblasst (Nerven, Wand, Helferpunkt ...)
  function tkiPopText(txt,gx,gy,h0,t0,t,farbe,dauer,gross){
    const D=dauer||1.7, a=t-t0; if(a<0||a>D)return;
    const q=tkiBildPunkt(gx,gy,h0+a*0.5), px=Math.max(15,Math.round(tkiF.T*0.3*(gross||1)*(a<0.14?0.6+a/0.14*0.4:1)));
    ctx.save(); ctx.globalAlpha=1-tkiK((a-D*0.55)/(D*0.45),0,1); ctx.font="800 "+px+"px 'Barlow Condensed',sans-serif"; ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.lineWidth=Math.max(3,px*0.2); ctx.lineJoin="round"; ctx.strokeStyle="rgba(8,10,14,.92)"; ctx.strokeText(txt,q[0],q[1]); ctx.fillStyle=farbe; ctx.fillText(txt,q[0],q[1]); ctx.restore();
  }
  // Treffer-Stern: kurze Strahlen vom Aufprall (0,3 s)
  function tkiTrefferStern(gx,gy,h,t0,t,farbe){
    const a=t-t0; if(a<0||a>0.32)return;
    const q=tkiBildPunkt(gx,gy,h), T=tkiF.T, f=a/0.32;
    ctx.save(); ctx.globalAlpha=1-f; ctx.strokeStyle=farbe||"#fff3c4"; ctx.lineWidth=Math.max(2,T*0.045); ctx.lineCap="round";
    for(let i=0;i<9;i++){ const w=i*0.698+0.3, r0=T*(0.14+0.2*f), r1=T*(0.3+0.45*f)*(0.7+0.3*kernHash(i,5,9)); ctx.beginPath(); ctx.moveTo(q[0]+Math.cos(w)*r0,q[1]+Math.sin(w)*r0*0.7); ctx.lineTo(q[0]+Math.cos(w)*r1,q[1]+Math.sin(w)*r1*0.7); ctx.stroke(); }
    ctx.restore();
  }
  // Spritzer im Wasser: Tropfen im Bogen und zwei Ringe
  function tkiSpritzer(gx,gy,t0,t){
    const a=t-t0; if(a<0||a>1.3)return;
    const T=tkiF.T, f=a/1.3;
    ctx.save();
    for(let j=0;j<2;j++){ const r=0.3+(a-j*0.18)*1.5; if(a-j*0.18<0)continue; tkiBodenRing(gx,gy,r,null,"rgba(226,246,244,"+(0.75*(1-f)).toFixed(2)+")",1.6); }
    if(a<0.95){
      for(let i=0;i<16;i++){
        const w=i*0.393+kernHash(i,3,11)*0.3, v=0.9+1.6*kernHash(i,4,11), hh=Math.max(0,2.5*a*(1.15-a)*(0.6+0.7*kernHash(i,5,11))*2.2);
        const q=tkiBildPunkt(gx+Math.cos(w)*v*a*0.9,gy+Math.sin(w)*v*a*0.9,0.3+hh);
        ctx.globalAlpha=1-a/0.95; ctx.fillStyle=i%3?"#d8f1f2":"#ffffff"; ctx.beginPath(); ctx.ellipse(q[0],q[1],T*0.045,T*0.06,0,0,6.2832); ctx.fill();
      }
    }
    ctx.restore();
  }
  function tkiStaubGross(gx,gy,t0,t,s){ tkiStaub(gx,gy,0.1,t0,t,s||1.6); tkiStaub(gx+0.3,gy-0.2,0.1,t0+0.05,t,(s||1.6)*0.8); }

  // ---- Statische Stationen -------------------------------------------------------------------------------------------------------------
  function tkiStationenStatisch(add,fans,saat){
    tkiStSaat=saat; tkiAnimLaden();
    const K=TKI_KURS, F=TKI_FEG, G=K.gabel, bk=G.bruecke, KA=K.kanone, tu=G.tueren, P=G.teich;
    // Fegearm: eine Saeule mit Balken (Bildfolge, aus der Zeit); Felsen am Rand des Feldes, Wegweiser davor, Zuschauer dahinter
    add("feg",F.nabe[0],F.nabe[1],F.sc,{fn:"feg",key:F.nabe[0]+F.nabe[1]+0.3,schatten:0});
    for(const [x,y,n,s] of [[29,78.6,"fels_klein",1.7],[33.5,79.6,"busch",1.7],[38.5,78.4,"fels",1.0],[45.5,79.2,"fels_klein",1.8],[50,80.4,"busch",1.6],[30.5,98,"fels_klein",1.7],[36,98.6,"busch",1.7],[44,98.2,"fels_klein",1.9],[50.5,97.6,"busch",1.6],[26,81.8,"pflanze",1.7],[52.5,95.8,"pflanze",1.6]])
      add(n,x,y,s,{flip:kernHash(x|0,y|0,saat)<0.5,schatten:0.6});
    fans(7,28.5,75.6,2.3,0,1,1.45); add("tribuene",42,74.4,2.0,{schatten:0.5}); add("tribuene",50.5,76.6,2.0,{schatten:0.5,flip:true});
    // Gabelung: Wegweiser am Abzweig, Bruecke aus drei Modulen ueber dem Teich, drei Tueren, Schlammpfad mit Randsteinen
    add("wegweiser",G.wegweiser[0],G.wegweiser[1],1.35,{schatten:0.7});
    for(let j=0;j<bk.module;j++)add("bruecke",bk.gx,bk.gy0+(j-(bk.module-1)/2)*bk.laenge,bk.sc,{fn:"bruecke",j,key:bk.gx+bk.gy0+(j-(bk.module-1)/2)*bk.laenge+0.02,schatten:0});
    add("holz",G.bruecke.gx+1.5,bk.gy0-bk.laenge*1.5-0.1,1.0,{schatten:0.5});
    for(let i=0;i<3;i++)add("tuer",tu.x[i],tu.gy,tu.sc,{fn:"tuer",ti:i,v:i===tu.pappe?"pappe":(i===tu.echt?"echt":"wand"),key:tu.x[i]+tu.gy+0.02,schatten:0});
    // Schilf und Buesche um den Teich (nicht an den Brueckenenden)
    for(let i=0;i<30;i++){
      const w=i*0.2094+kernHash(i,1,saat+60)*0.12, r=1.22+0.3*kernHash(i,2,saat+60), gx=P.cx+Math.cos(w)*P.rx*r, gy=P.cy+Math.sin(w)*P.ry*r;
      if(Math.abs(gx-bk.gx)<3.6&&Math.abs(gy-P.cy)>P.ry*0.8)continue;
      if(gx>P.cx+P.rx*1.45)continue;
      add(i%3?"pflanze":"busch",gx,gy,1.3+0.4*kernHash(i,3,saat+60),{flip:i%2===0,schatten:0.4});
    }
    fans(5,33.6,60.5,0,-2.3,1,1.4); fans(7,64,29.4,2.6,0,0,1.45);
    // Kanone: Plattform am Rand der Strecke, schiesst nach Norden ueber die Bahn; Zuschauer und Felsen dahinter
    add("kanone",KA.pos[0],KA.pos[1],KA.sc*1.35,{fn:"kanone",key:KA.pos[0]+KA.pos[1]+0.02,schatten:0});
    fans(5,77,54.2,2.4,0,0,1.45); add("tribuene",88.5,52.5,2.0,{schatten:0.5,flip:true}); add("tribuene",62.4,52.3,2.0,{schatten:0.5});
    for(const [x,y,n,s] of [[70,52.6,"busch",1.7],[81,52.2,"fels_klein",1.8],[88.5,48,"busch",1.6],[66.5,34.5,"fels_klein",1.7],[75,33.2,"busch",1.7],[86.5,34.2,"pflanze",1.6]])add(n,x,y,s,{flip:kernHash(x|0,y|0,saat)<0.5,schatten:0.6});
    if(K.name==="lang")tkiStationenStatischNeu(add,fans,saat);          // Scheibe 4 (61-19): Dornenhecke, Leuchtpfad, Band
  }

  // ---- Tuer: Maske der Blattflaeche (Unterschied zwischen geschlossen und offen) und Pappe ------------------------------------------------------
  function tkiTuerMaskeHolen(){
    if(tkiTuerMaske!==null)return tkiTuerMaske;
    const A=tkiAnimLaden().tuer, a=A[0], b=A[7];
    if(!(a&&b&&a.complete&&b.complete&&a.naturalWidth))return null;
    try{
      const w=a.naturalWidth, h=a.naturalHeight, c1=document.createElement("canvas"), c2=document.createElement("canvas"); c1.width=c2.width=w; c1.height=c2.height=h;
      const x1=c1.getContext("2d"), x2=c2.getContext("2d"); x1.drawImage(a,0,0); x2.drawImage(b,0,0);
      const d1=x1.getImageData(0,0,w,h).data, d2=x2.getImageData(0,0,w,h).data, m=new Uint8Array(w*h);
      let n=0;
      for(let i=0;i<w*h;i++){ const j=i*4; if(d1[j+3]>200&&Math.abs(d1[j]-d2[j])+Math.abs(d1[j+1]-d2[j+1])+Math.abs(d1[j+2]-d2[j+2])>80){ m[i]=1; n++; } }
      tkiTuerMaske={w,h,m,n};
    }catch(e){ tkiTuerMaske={w:0,h:0,m:new Uint8Array(0),n:0}; }
    return tkiTuerMaske;
  }
  // Pappe: ein Bild nur aus den Maskenpixeln (hellbraune Pappe mit Naht und Risskante)
  function tkiPappeHolen(){
    if(tkiPappeBild)return tkiPappeBild;
    const M=tkiTuerMaskeHolen(); if(!M||!M.n)return null;
    const c=document.createElement("canvas"); c.width=M.w; c.height=M.h; const x=c.getContext("2d"), im=x.createImageData(M.w,M.h);
    let y0=1e9; for(let i=0;i<M.w*M.h;i++)if(M.m[i]){ const yy=(i/M.w)|0; if(yy<y0)y0=yy; }
    for(let i=0;i<M.w*M.h;i++){
      if(!M.m[i])continue; const px=i%M.w, py=(i/M.w)|0, j=i*4;
      const n=kernHash(px,py,77), seam=(px%13===0)?0.78:1, fleck=n>0.93?0.8:(n<0.06?1.12:1), hell=1.12-(py-y0)*0.004;
      im.data[j]=Math.min(255,198*seam*fleck*hell); im.data[j+1]=Math.min(255,154*seam*fleck*hell); im.data[j+2]=Math.min(255,98*seam*fleck*hell); im.data[j+3]=255;
    }
    x.putImageData(im,0,0); tkiPappeBild=c; return c;
  }

  // ---- Szene: was die Stationen zeigen, als Listen (Scheibe 3c) ---------------------------------------------------------------------------------
  // Der Rechnungsplan (61-18) bringt plan.szene mit; der gestellte Plan (61-16, Rueckfall) bekommt dieselben Listen aus plan.extra und plan.roll.
  // Alle Zeichenfunktionen unten lesen nur noch die Listen: feg[{t,wer,gx,gy}], schubs[{t,wer,ziel,gx,gy}], faelle[{t,wer,gx,gy}], seil{pfosten,gx,gy,tKappt,D,E},
  // tueren{echt,pappe,wand:[{t,wer,x}]}, rollen[3] (Rolle je Tuer), kanone{schuesse}, schlamm{lanen[{x,wer,t0,t1}],steckt[{wer,tSinkt,tFest,gx,gy}]},
  // leitern[{h,k,lx,t1,t2,t3,...}], landungen[{gx,gy,t}], seilMauer[{gx,gy,t}]
  const tkiSzeneSpeicher=new WeakMap();
  function tkiSzene(plan){
    if(plan.szene)return plan.szene;
    let S=tkiSzeneSpeicher.get(plan); if(!S){ S=tkiSzeneAusGestellt(plan); tkiSzeneSpeicher.set(plan,S); }
    return S;
  }
  function tkiSzeneAusGestellt(plan){
    const X=plan.extra, K=TKI_KURS, tu=K.gabel.tueren, M=K.mauer, pos=(i,t)=>tkiLaeuferBei(plan.spuren[i],t);
    const S={feg:[],schubs:[],faelle:[],seil:{pfosten:[0,0],gx:0,gy:0,tKappt:null,D:null,E:null},tueren:{echt:[],pappe:[],wand:[]},rollen:[0,1,2].map(i=>i===tu.pappe?"pappe":(i===tu.echt?"echt":"wand")),
      kanone:X.kanone,schlamm:{lanen:[],steckt:[]},leitern:[plan.roll.A,plan.roll.C,plan.roll.B],landungen:[],seilMauer:[]};
    for(const k of ["feg1","feg2"])if(X[k])S.feg.push({t:X[k].t,wer:X[k].wer,gx:X[k].gx,gy:X[k].gy});
    if(X.feg2){ const e=X.feg2, zz=pos(e.wer,e.tPush), pp=pos(e.schubser,e.tPush); S.schubs.push({t:e.tPush,wer:e.schubser,ziel:e.wer,gx:(zz.gx+pp.gx)/2,gy:(zz.gy+pp.gy)/2}); }
    if(X.fallA)S.faelle.push({t:X.fallA.t,wer:X.fallA.wer,gx:X.fallA.gx,gy:X.fallA.gy});
    if(X.seil)S.seil={pfosten:X.seil.pfosten,gx:X.seil.gx,gy:X.seil.gy,tKappt:X.seil.tKappt,D:X.seil.D,E:X.seil.E};
    if(X.tuerEcht)S.tueren.echt.push(X.tuerEcht); if(X.tuerPappe)S.tueren.pappe.push(X.tuerPappe); if(X.tuerWand)S.tueren.wand.push(X.tuerWand);
    if(X.schlamm){ const Sc=X.schlamm;
      S.schlamm.lanen.push({x:Sc.gx6,wer:6,t0:Sc.t0,t1:Sc.t1,basis:0.35},{x:Sc.t7.gx7,wer:7,t0:Sc.t7.t0,t1:Sc.t7.t1,basis:0.55});
      S.schlamm.steckt.push({wer:6,tSinkt:Sc.tSinkt,tFest:Sc.tFest,gx:Sc.gx6,gy:Sc.gyStopp}); }
    for(const ev of S.leitern){ S.landungen.push({gx:ev.lx,gy:M.gy-1.9,t:ev.tAbK+0.8},{gx:ev.lx,gy:M.gy-1.9,t:ev.tAbH+0.9}); }
    if(X.mauerSeil){ for(const tt of [X.mauerSeil.tB[1],X.mauerSeil.tA[1]])S.landungen.push({gx:K.bahnen.seil,gy:M.gy-1.9,t:tt+0.9}); }
    return S;
  }

  // ---- Stationen zeichnen (Aufruf aus tkiPropZeichnen) -------------------------------------------------------------------------------------
  function tkiStationProp(p,t,plan){
    if(p.fn.charAt(1)==="_")return tkiStationPropNeu(p,t,plan);          // n_dornen, n_pfad, n_band (61-19)
    const X=tkiSzene(plan);
    if(p.fn==="feg"){ tkiAnimZeichnen("fegearm",tkiFegBild(t),p.gx,p.gy,p.sc); return true; }
    if(p.fn==="bruecke"){
      const cut=X.seil.tKappt!=null&&t>=X.seil.tKappt, d=TKI_ANIM.bruecke;
      const fr=tkiBrueckeBelegt?Math.floor(t*d.fps*0.8+p.j*3)%d.n:0;
      const sag=cut?tkiGl(X.seil.tKappt,X.seil.tKappt+0.5,t):0;
      tkiAnimZeichnen("bruecke",fr,p.gx,p.gy,p.sc,{dy:sag*0.09,rot:sag*0.05*(p.j-1)});
      return true;
    }
    if(p.fn==="tuer"){
      const M=tkiTuerMaskeHolen(), rolle=(p.ti!=null&&X.rollen[p.ti])||p.v, xT=TKI_KURS.gabel.tueren.x[p.ti!=null?p.ti:0];
      const meine=(l)=>l.filter(e=>Math.abs(e.x-xT)<0.01).sort((a,b)=>a.t-b.t), tE=meine(X.tueren.echt)[0], tP=meine(X.tueren.pappe)[0], tWs=meine(X.tueren.wand);
      let fr=0, pappe=false, schein=0, wackel=0;
      if(rolle==="echt"){ if(tE){ fr=tkiK(Math.floor((t-tE.t)*TKI_ANIM.tuer.fps),0,7); if(t<tE.t)fr=0; schein=(t>tE.t-3.2&&t<tE.t)?(0.5+0.5*Math.sin(t*5.3)):0; } }
      else if(rolle==="pappe"){ pappe=!tP||t<tP.t; fr=7; }
      else fr=0;
      for(const w of tWs)if(rolle==="wand"&&t>=w.t&&t<w.t+0.5)wackel=Math.sin((t-w.t)*40)*(1-(t-w.t)/0.5)*0.012;
      tkiAnimZeichnen("tuer",fr,p.gx,p.gy,p.sc,{rot:wackel,nach:(k,d)=>{
        if(!M||!M.n)return;
        if(pappe){ const pc=tkiPappeHolen(); if(pc){ ctx.drawImage(pc,-d.fx*k,-d.fy*k,M.w*k,M.h*k); } }
        if(schein>0){
          // Lichtspalt am rechten Rand des Blattes
          ctx.fillStyle="rgba(255,236,170,"+(0.55+0.35*schein).toFixed(2)+")";
          for(let yy=0;yy<M.h;yy++){ let xx=-1; for(let x=M.w-1;x>=0;x--)if(M.m[yy*M.w+x]){ xx=x; break; } if(xx>=0)ctx.fillRect((xx-1-d.fx)*k,(yy-d.fy)*k,Math.max(1,k*1.6),Math.ceil(k)+0.5); }
        }
      }});
      return true;
    }
    if(p.fn==="kanone"){
      let fr=0; const S=X.kanone.schuesse;
      for(const s of S){ const a=t-s.tFeuer; if(a>=0&&a<11/TKI_ANIM.kanone.fps)fr=Math.floor(a*TKI_ANIM.kanone.fps); }
      tkiAnimZeichnen("kanone",fr,p.gx,p.gy,p.sc);
      return true;
    }
    return false;
  }
  // Tiefenschluessel von Figuren an Stationen: auf der Bruecke vor dem Modul (Gelaender hinter und vor der Figur ist nicht zu loesen: die Figur steht auf dem Deck)
  function tkiStationTiefe(key,z,i,plan){
    const bk=TKI_KURS.gabel.bruecke, gl=bk.laenge*bk.module/2;
    if(Math.abs(z.gx-bk.gx)<1.0&&Math.abs(z.gy-bk.gy0)<gl+0.3&&z.z>-0.05)return key+1.0;
    return key;
  }

  // ---- Boden-Effekte (unter den Figuren) ------------------------------------------------------------------------------------------------------
  // Dellen der Vorlaeufer: zwei Spuren (links 6, rechts 7); Grundtiefe von frueheren Wellen, je Durchgang eines Laeufers tiefer (Anzeige, keine Wertung)
  function tkiSchlammTiefe(sp,y,t){ if(!sp)return 0; const z=tkiLaeuferBei(sp,t); return (z.gy<y-0.15&&z.gx>0)?1:0; }
  function tkiSchlammZeichnen(t,plan,S){
    const T=tkiF.T, X=tkiSzene(plan).schlamm, mx=(S.gy0+S.gy1)/2;
    ctx.save();
    // je Spur, auf der jemand durch den Schlamm geht: Grundtiefe, mit jedem Durchgang tiefer (gestellt: links schwach, rechts schon tiefer vorgetreten)
    for(const L of X.lanen){
      const ln=L.x, wer=L.wer, base=L.basis!=null?L.basis:0.4, sp=plan.spuren[wer];
      for(let k=0,y=S.gy1-0.3;y>S.gy0+0.2;y-=0.85,k++){
        const px=ln+((k%2)?0.24:-0.24), d=Math.min(1,base+0.4*tkiSchlammTiefe(sp,y,t)), q=tkiBildPunkt(px,y,0), rx=T*0.14, ry=T*0.07;
        ctx.fillStyle="rgba(26,16,10,"+(0.30+0.5*d).toFixed(2)+")"; ctx.beginPath(); ctx.ellipse(q[0],q[1]+ry*0.15,rx,ry,0,0,6.2832); ctx.fill();
        ctx.strokeStyle="rgba(186,150,112,"+(0.25+0.45*d).toFixed(2)+")"; ctx.lineWidth=Math.max(1.2,T*0.026); ctx.beginPath(); ctx.ellipse(q[0],q[1],rx*1.12,ry*1.12,0,Math.PI*1.1,Math.PI*1.9); ctx.stroke();
      }
    }
    // das Loch, in dem Laeufer 6 steckt: waechst mit dem Einsinken, bleibt danach
    for(const st of X.steckt)if(t>=st.tSinkt){ const u=tkiGl(st.tSinkt,st.tSinkt+0.8,t), q=tkiBildPunkt(st.gx,st.gy,0);
      ctx.fillStyle="rgba(22,13,8,.62)"; ctx.beginPath(); ctx.ellipse(q[0],q[1]+T*0.01,T*(0.18+0.26*u),T*(0.09+0.13*u),0,0,6.2832); ctx.fill();
      ctx.strokeStyle="rgba(170,136,102,.55)"; ctx.lineWidth=Math.max(1.4,T*0.03); ctx.beginPath(); ctx.ellipse(q[0],q[1],T*(0.2+0.3*u),T*(0.1+0.15*u),0,Math.PI*1.08,Math.PI*1.92); ctx.stroke(); }
    // Blasen und Ringe (Bildfolge schlamm): drei Stellen entlang des Streifens, versetzt im Takt
    const OV=tkiSchlammOverlay(), d=TKI_ANIM.schlamm;
    if(OV&&OV.length){
      const k=tkiGanzK(T/48*1.0);
      for(let j=0;j<3;j++){
        const fr=1+(Math.floor(t*d.fps+j*2.3)%7), im=OV[fr]; if(!im)continue;
        const gy=S.gy0+2.0+j*4.0, gx=S.gx+(j===1?0.5:-0.4), q=tkiBildPunkt(gx,gy,0), x0=Math.round(q[0]*tkiKx)/tkiKx, y0=Math.round(q[1]*tkiKx)/tkiKx;
        ctx.save(); ctx.imageSmoothingEnabled=false; ctx.globalAlpha=0.9; ctx.drawImage(im,x0-d.fx*k,y0-d.fy*k,im.width*k,im.height*k); ctx.restore();
      }
    }
    ctx.restore();
  }
  function tkiGanzK(k){ return Math.max(1,Math.round(k*tkiKx))/tkiKx; }
  function tkiBodenEffekte(t,plan){
    const X=tkiSzene(plan), T=tkiF.T, F=TKI_FEG, h=F.nabe, f=tkiFegBild(t), e=F.enden[f];
    tkiBrueckeBelegt=false;
    const bk=TKI_KURS.gabel.bruecke;
    for(const sp of plan.spuren){ const z=tkiLaeuferBei(sp,t); if(Math.abs(z.gx-bk.gx)<1.2&&Math.abs(z.gy-bk.gy0)<4)tkiBrueckeBelegt=true; }
    const qh=tkiBildPunkt(h[0],h[1],0);
    if(qh[0]>-T*7&&qh[0]<W+T*7&&qh[1]>-T*4&&qh[1]<H+T*4){
      // Schatten des Balkens auf dem Boden
      ctx.save(); ctx.fillStyle="rgba(10,14,8,.22)";
      for(const s of [0,1]){ const ex=e[s*2]*F.sc, ey=e[s*2+1]*F.sc, nx=-ey, ny=ex, nl=Math.hypot(nx,ny)||1, bw=0.28; tkiPoly([[h[0]+0.5,h[1]+0.5],[h[0]+ex+0.5+nx/nl*bw,h[1]+ey+0.5+ny/nl*bw],[h[0]+ex+0.5-nx/nl*bw,h[1]+ey+0.5-ny/nl*bw]],0); ctx.fill(); }
      ctx.restore();
      // Zifferblatt: Ring und 16 Striche, der Strich unter dem Balken leuchtet
      const R=F.keilR+0.1;
      ctx.save(); tkiBodenRing(h[0],h[1],R,"rgba(236,222,170,.07)","rgba(236,222,170,.5)",Math.max(1.4,T*0.03));
      const aA=Math.atan2(e[1],e[0]), nA=Math.round((((aA%6.2832)+6.2832)%6.2832)/(6.2832/16))%16;
      for(let k=0;k<16;k++){
        const a=k*6.2832/16, an=(k===nA||k===(nA+8)%16), r0=R-(an?0.55:0.3), r1=R+(an?0.22:0.12);
        const p0=tkiBildPunkt(h[0]+Math.cos(a)*r0,h[1]+Math.sin(a)*r0,0), p1=tkiBildPunkt(h[0]+Math.cos(a)*r1,h[1]+Math.sin(a)*r1,0);
        ctx.strokeStyle=an?"rgba(255,226,140,.95)":"rgba(236,222,170,.55)"; ctx.lineWidth=an?Math.max(2.2,T*0.05):Math.max(1.4,T*0.028); ctx.beginPath(); ctx.moveTo(p0[0],p0[1]); ctx.lineTo(p1[0],p1[1]); ctx.stroke();
      }
      ctx.restore();
      // roter Keil: ab dem Balken (ein Stueck dahinter) bis dorthin, wo er in den naechsten drei Vierteln einer Sekunde ist (Vorwarnung); Geometrie aus tkiFegKeile (61-16)
      ctx.save();
      for(const k of tkiFegKeile(t)){
        const r=F.keilR, n=7, aw=(k.a1-k.a0);
        for(let j=0;j<n;j++){
          const a0=k.a0+aw*j/n, a1=k.a0+aw*(j+1)/n; if(Math.abs(aw)>2.2)continue;
          tkiPoly([[h[0],h[1]],[h[0]+Math.cos(a0)*r,h[1]+Math.sin(a0)*r],[h[0]+Math.cos((a0+a1)/2)*r*1.01,h[1]+Math.sin((a0+a1)/2)*r*1.01],[h[0]+Math.cos(a1)*r,h[1]+Math.sin(a1)*r]],0);
          ctx.fillStyle="rgba(226,52,40,"+(0.42*(1-0.55*j/(n-1))).toFixed(3)+")"; ctx.fill();
        }
      }
      ctx.restore();
    }
    // Wasser: Glanzstriche im Teich
    const P=TKI_KURS.gabel.teich, qp=tkiBildPunkt(P.cx,P.cy,0);
    if(qp[0]>-T*10&&qp[0]<W+T*10&&qp[1]>-T*6&&qp[1]<H+T*6){
      ctx.save();
      for(let i=0;i<18;i++){
        const gx=P.cx+(kernHash(i,1,5)-0.5)*P.rx*1.7, gy=P.cy+(kernHash(i,2,5)-0.5)*P.ry*1.7;
        if(tkiTeichWert(gx,gy,tkiStSaat)>0.82)continue;
        const al=0.45+0.4*Math.sin(t*1.7+i*2.3); if(al<=0.1)continue; const q=tkiBildPunkt(gx,gy,0);
        ctx.globalAlpha=al; ctx.fillStyle="#e4f6f4"; ctx.fillRect(Math.round(q[0]),Math.round(q[1]),Math.max(2,Math.round(T*0.14)),Math.max(1,Math.round(T*0.03)));
      }
      ctx.restore();
    }
    // Schlamm: Spuren der Vorlaeufer (Dellen, mit jedem Durchgang tiefer) und die Blasen und Ringe der Bildfolge entlang des Streifens
    const S=TKI_KURS.gabel.schlamm, qs=tkiBildPunkt(S.gx,(S.gy0+S.gy1)/2,0);
    if(qs[0]>-T*9&&qs[0]<W+T*9&&qs[1]>-T*9&&qs[1]<H+T*9)tkiSchlammZeichnen(t,plan,S);
    // Kanone: Zielring und Krater
    const KA=TKI_KURS.kanone;
    for(const s of X.kanone.schuesse){
      if(t>=s.tImpact){ const q=tkiBildPunkt(s.aufschlag[0],s.aufschlag[1],0);
        ctx.save(); ctx.fillStyle="rgba(24,16,10,.62)"; ctx.beginPath(); ctx.ellipse(q[0],q[1],T*0.66,T*0.33,0,0,6.2832); ctx.fill();
        ctx.fillStyle="rgba(8,6,4,.55)"; ctx.beginPath(); ctx.ellipse(q[0],q[1]+T*0.02,T*0.44,T*0.22,0,0,6.2832); ctx.fill();
        ctx.strokeStyle="rgba(120,92,58,.8)"; ctx.lineWidth=Math.max(1.6,T*0.04); ctx.beginPath(); ctx.ellipse(q[0],q[1],T*0.69,T*0.345,0,0,6.2832); ctx.stroke(); ctx.restore();
      }
      if(t>=s.tRing0&&t<s.tImpact){
        const u=tkiGl(s.tRing0,s.tRast,t), z0=tkiLaeuferBei(plan.spuren[s.ziel],Math.min(t,s.tRast)), gx=z0.gx+(s.aufschlag[0]-z0.gx)*u, gy=z0.gy+(s.aufschlag[1]-z0.gy)*u;
        const einger=t>=s.tRast, r=einger?0.95:(2.3-1.35*u), fl=einger?(0.6+0.4*Math.sin((t-s.tRast)*26)):1;
        const farbe=einger?"rgba(255,64,44,"+(0.95*fl).toFixed(2)+")":"rgba(255,176,60,.92)";
        ctx.save(); tkiBodenRing(gx,gy,r,einger?"rgba(255,48,32,.16)":"rgba(255,170,50,.07)",farbe,Math.max(2,T*0.05));
        const q=tkiBildPunkt(gx,gy,0), rx=T*0.7071*r, ry=T*0.3536*r;
        ctx.strokeStyle=farbe; ctx.lineWidth=Math.max(1.6,T*0.035); ctx.beginPath(); ctx.moveTo(q[0]-rx*1.3,q[1]); ctx.lineTo(q[0]-rx*0.35,q[1]); ctx.moveTo(q[0]+rx*0.35,q[1]); ctx.lineTo(q[0]+rx*1.3,q[1]); ctx.moveTo(q[0],q[1]-ry*1.35); ctx.lineTo(q[0],q[1]-ry*0.35); ctx.moveTo(q[0],q[1]+ry*0.35); ctx.lineTo(q[0],q[1]+ry*1.35); ctx.stroke();
        ctx.restore();
      }
    }
  }

  // ---- Vordergrund (ueber den Figuren) --------------------------------------------------------------------------------------------------------
  function tkiVordergrund(t,plan,laeufer){
    const X=tkiSzene(plan), T=tkiF.T, K=TKI_KURS, M=K.mauer, bk=K.gabel.bruecke, tu=K.gabel.tueren, pos=(i,tt)=>tkiLaeuferBei(plan.spuren[i],tt);
    // Fegearm: Aufprall, Staub, Schrift (je Treffer der Liste), Schubs (zwei Figuren, eine stoesst die andere in den Arm)
    for(const e of X.feg){
      tkiTrefferStern(e.gx,e.gy,1.0,e.t,t); tkiStaubGross(e.gx-0.5,e.gy,e.t+0.1,t,1.5); tkiPopText("−12 Nerven",e.gx-0.5,e.gy,2.0,e.t,t,"#ff7a68",1.9);
      const z=pos(e.wer,e.t+1.2); tkiStaub(z.gx,z.gy,0.05,e.t+0.5,t,1.2);
    }
    for(const e of X.schubs){ tkiPopText("Schubs!",e.gx-0.2,e.gy-0.3,2.3,e.t-0.05,t,"#ffd25a",1.4,0.9); tkiTrefferStern(e.gx+0.1,e.gy,1.0,e.t,t,"#ffe9a8"); }
    // Bruecke: Sturz, Spritzer, Halteseil
    for(const f of X.faelle){ tkiSpritzer(f.gx,f.gy,f.t+0.25,t); tkiPopText("Platsch!",f.gx+0.8,f.gy,2.0,f.t+0.3,t,"#bfeeff",1.5); }
    const sl=X.seil;
    {
      const post=[sl.pfosten[0],sl.pfosten[1]], a=[bk.gx+0.95,sl.gy-0.9], cut=sl.tKappt!=null&&t>=sl.tKappt;
      ctx.save(); ctx.lineCap="round"; ctx.lineJoin="round";
      const seil=(p,q,h0,h1,hang,farbe)=>{ const A=tkiBildPunkt(p[0],p[1],h0), B=tkiBildPunkt(q[0],q[1],h1); ctx.strokeStyle="#2b1a0e"; ctx.lineWidth=Math.max(4,T*0.1); ctx.beginPath(); ctx.moveTo(A[0],A[1]); ctx.quadraticCurveTo((A[0]+B[0])/2,(A[1]+B[1])/2+hang*T,B[0],B[1]); ctx.stroke(); ctx.strokeStyle=farbe||"#d8ae6c"; ctx.lineWidth=Math.max(2,T*0.055); ctx.stroke(); };
      if(!cut){ seil(post,a,1.05,1.05,0.28); }
      else{
        const g=tkiGl(sl.tKappt,sl.tKappt+0.5,t);
        seil(post,[post[0]+0.9*g,post[1]+0.5*g],1.0,0.9-0.75*g,0.15+0.2*g,"#e6bf80");
        seil(a,[a[0]-0.9*g,a[1]+0.9*g],1.0,1.0-1.0*g,0.1+0.3*g,"#e6bf80");
        tkiTrefferStern(post[0],post[1],0.9,sl.tKappt,t,"#fff0c0");
        tkiPopText("Seil gekappt",post[0]-0.2,post[1]-0.3,2.3,sl.tKappt,t,"#ffd25a",1.8);
        tkiSpritzer(sl.gx,sl.gy,sl.tKappt+0.55,t);
      }
      ctx.restore();
    }
    // Tueren: Staub (vor der ersten echten Tuer), Pappe, Wand; je Ereignis der Liste
    const tE=X.tueren.echt.slice().sort((a,b)=>a.t-b.t)[0];
    if(tE&&t>tE.t-3.2&&t<tE.t){
      const a=tE.t-t; ctx.save(); ctx.fillStyle="#d9c79c";
      for(let i=0;i<7;i++){ const ph=((t*0.9+kernHash(i,1,3))%1), q=tkiBildPunkt(tE.x+(kernHash(i,2,3)-0.5)*0.7,tu.gy,2.5-ph*1.6); ctx.globalAlpha=0.5*(1-ph)*(a>2.9?(3.2-a)/0.3:1); ctx.beginPath(); ctx.ellipse(q[0],q[1],T*0.04,T*0.05,0,0,6.2832); ctx.fill(); }
      ctx.restore();
    }
    for(const e of X.tueren.echt)tkiPopText("echt",e.x,tu.gy+0.2,2.7,e.t,t,"#9be07a",1.2,0.8);
    for(const e of X.tueren.pappe){ const a=t-e.t;
      if(a>=0&&a<1.0){ ctx.save();
        for(let i=0;i<12;i++){ const w=-1.1+kernHash(i,1,4)*2.2, v=1.5+2.2*kernHash(i,2,4), hh=1.0+1.7*a-3.6*a*a*0.9; const q=tkiBildPunkt(e.x+Math.sin(w)*v*a*0.8,tu.gy+1.0-Math.cos(w)*v*a*0.5+a*1.2,Math.max(0,hh*kernHash(i,3,4)+0.1));
          ctx.save(); ctx.translate(q[0],q[1]); ctx.rotate(a*(4+kernHash(i,5,4)*6)); ctx.globalAlpha=1-a; ctx.fillStyle=i%2?"#c69a62":"#e1bb82"; ctx.fillRect(-T*0.06,-T*0.04,T*0.12*(0.6+kernHash(i,6,4)),T*0.08); ctx.restore(); }
        ctx.restore(); }
      tkiStaubGross(e.x,tu.gy+0.4,e.t,t,1.4); tkiPopText("Durch die Pappe",e.x,tu.gy+0.3,2.5,e.t,t,"#ffd9a0",1.8);
    }
    for(const e of X.tueren.wand){ tkiTrefferStern(e.x,tu.gy+1.1,1.1,e.t,t,"#fff3c4"); tkiStaubGross(e.x,tu.gy+1.2,e.t+0.05,t,1.4); tkiPopText("Wand!",e.x,tu.gy+1.1,2.3,e.t,t,"#ff7a68",1.7); }
    // Schlamm: Spritzer an den Fuessen der Gehenden, Blubb beim Einsinken
    if(X.schlamm.lanen.length){
      ctx.save();
      for(const L of X.schlamm.lanen){ const wer=L.wer;
        for(let k=0;k<5;k++){
          const te=Math.floor(t/0.26)*0.26-k*0.26, a=t-te; if(a<0||a>0.62)continue;
          const z0=pos(wer,te); if(z0.m!=="l"||!tkiImSchlamm(z0.gx,z0.gy))continue;
          for(let j=0;j<4;j++){
            const h1=kernHash(Math.round(te*100)+j,wer,31), h2=kernHash(Math.round(te*100)+j,wer,32), vx=(h1-0.5)*2.2, vy=(h2-0.35)*1.4, hh=Math.max(0,1.5*a*(0.62-a)*(0.6+h1));
            const q=tkiBildPunkt(z0.gx+vx*a,z0.gy+vy*a,hh+0.12); ctx.globalAlpha=Math.max(0,1-a/0.62); ctx.fillStyle=(j%2)?"#4a3422":"#7b5c3e"; const r=Math.max(2,T*(0.04+0.02*h2)); ctx.fillRect(q[0]-r,q[1]-r*0.8,r*2,r*1.6);
          }
        }
      }
      ctx.restore();
    }
    for(const Sc of X.schlamm.steckt){
      if(t>=Sc.tSinkt&&t<Sc.tFest+1.2){ const z=pos(Sc.wer,t); for(let k=0;k<3;k++){ const per=0.9, ph=((t/per+k/3)%1), q=tkiBildPunkt(z.gx+(k-1)*0.28,z.gy+0.1,0.1+ph*0.25), r=T*(0.03+0.07*ph); ctx.save(); ctx.globalAlpha=0.8*(1-ph); ctx.strokeStyle="#d3b48c"; ctx.lineWidth=Math.max(1.2,T*0.022); ctx.beginPath(); ctx.ellipse(q[0],q[1],r,r*0.55,0,0,6.2832); ctx.stroke(); ctx.restore(); } }
      tkiPopText("Steckt fest!",Sc.gx,Sc.gy-0.4,2.4,Sc.tSinkt+0.5,t,"#e0c08a",1.7);
    }
    // Kanone: Kugel, Einschlag
    const KA=K.kanone;
    for(const s of X.kanone.schuesse){
      const u=(t-s.tFeuer)/(s.tImpact-s.tFeuer);
      if(u>=0&&u<=1){
        const mx=KA.pos[0]+0.1, my=KA.pos[1]-1.5, gx=mx+(s.aufschlag[0]-mx)*u, gy=my+(s.aufschlag[1]-my)*u, hh=1.15*(1-u)+3.4*4*u*(1-u);
        const q=tkiBildPunkt(gx,gy,hh), qs=tkiBildPunkt(gx,gy,0);
        ctx.save(); ctx.fillStyle="rgba(0,0,0,.35)"; ctx.beginPath(); ctx.ellipse(qs[0],qs[1],T*0.12,T*0.06,0,0,6.2832); ctx.fill();
        for(let j=1;j<=5;j++){ const uu=Math.max(0,u-j*0.045), g2=mx+(s.aufschlag[0]-mx)*uu, g3=my+(s.aufschlag[1]-my)*uu, h2=1.15*(1-uu)+3.4*4*uu*(1-uu), qq=tkiBildPunkt(g2,g3,h2);
          ctx.globalAlpha=0.35*(1-j/6); ctx.fillStyle="#9a9a98"; ctx.beginPath(); ctx.arc(qq[0],qq[1],T*0.1*(1+j*0.15),0,6.2832); ctx.fill(); }
        ctx.globalAlpha=1; ctx.fillStyle="#17181c"; ctx.beginPath(); ctx.arc(q[0],q[1],Math.max(4,T*0.11),0,6.2832); ctx.fill(); ctx.fillStyle="rgba(255,255,255,.55)"; ctx.beginPath(); ctx.arc(q[0]-T*0.035,q[1]-T*0.04,T*0.035,0,6.2832); ctx.fill();
        ctx.restore();
      }
      const a=t-s.tImpact;
      if(a>=0&&a<1.0){
        const q=tkiBildPunkt(s.aufschlag[0],s.aufschlag[1],0.2), f=a/1.0;
        ctx.save();
        if(a<0.18){ ctx.globalAlpha=1-a/0.18; const g=ctx.createRadialGradient(q[0],q[1],0,q[0],q[1],T*0.9); g.addColorStop(0,"#fffbe0"); g.addColorStop(0.35,"#ffb43c"); g.addColorStop(1,"rgba(255,80,20,0)"); ctx.fillStyle=g; ctx.beginPath(); ctx.arc(q[0],q[1],T*0.9,0,6.2832); ctx.fill(); }
        ctx.globalAlpha=1; tkiBodenRing(s.aufschlag[0],s.aufschlag[1],0.4+3.2*f,null,"rgba(255,238,200,"+(0.8*(1-f)).toFixed(2)+")",Math.max(2,T*0.05*(1-f)+1));
        for(let i=0;i<14;i++){ const w=i*0.449+kernHash(i,1,8)*0.3, v=1.4+2.2*kernHash(i,2,8), hh=Math.max(0,3.4*a*(0.9-a)*(0.5+kernHash(i,3,8))); const qq=tkiBildPunkt(s.aufschlag[0]+Math.cos(w)*v*a,s.aufschlag[1]+Math.sin(w)*v*a,hh);
          ctx.globalAlpha=1-f; ctx.fillStyle=i%3?"#6b5238":"#3b2c1e"; ctx.fillRect(qq[0]-T*0.03,qq[1]-T*0.03,T*0.07,T*0.06); }
        ctx.restore();
      }
      if(a>=0){ tkiStaubGross(s.aufschlag[0],s.aufschlag[1],s.tImpact,t,2.2); tkiStaubGross(s.aufschlag[0]+0.8,s.aufschlag[1]-0.4,s.tImpact+0.15,t,1.6);
        if(s.typ==="treffer")tkiPopText("−15 Nerven",s.aufschlag[0],s.aufschlag[1],2.1,s.tImpact,t,"#ff7a68",1.9);
        else tkiPopText("Ausgewichen!",s.aufschlag[0],s.aufschlag[1]+1.4,2.1,s.tImpact,t,"#9be07a",1.7); }
    }
    // Mauer: Haende der Raeuberleiter, Helferpunkt, Landestaub (Liste der Leitern und der Landungen)
    for(const ev of X.leitern){
      if(t>=ev.t1&&t<=ev.t2+0.4){ const z=pos(ev.h,t), q=tkiBildPunkt(z.gx,z.gy+0.2,0.85); ctx.save(); ctx.fillStyle="#f3d9a4"; ctx.strokeStyle="#4a3418"; ctx.lineWidth=1.2; ctx.beginPath(); ctx.ellipse(q[0],q[1],T*0.1,T*0.05,0,0,6.2832); ctx.fill(); ctx.stroke(); ctx.restore(); }
      if(t>=ev.t3&&t<=ev.t3+1.5){ const z=pos(ev.h,t); tkiPopText("Helfer +1",z.gx,z.gy,1.9,ev.t3,t,"#ffd25a",1.5,0.9); }
    }
    for(const l of X.landungen)tkiStaub(l.gx,l.gy,0,l.t,t,1.2);
    // Ziel: Bandfetzen sind im Prop, hier nur Jubel-Schrift
    if(t>=plan.tReiss&&t<plan.tReiss+2.2)tkiPopText("Ziel!",K.zielLinie,K.zielTor.gy,2.6,plan.tReiss,t,"#ffffff",2.0,1.3);
    if(plan.kurs==="lang")tkiVordergrundNeu(t,plan,laeufer);          // Scheibe 4 (61-19)
  }

  // ---- Einblender je Station ------------------------------------------------------------------------------------------------------------------
  function tkiEinblenderWahl(t,plan,laeufer){
    const nm=(i)=>laeufer[i].n, hin=(id)=>TK_HINDERNISSE.find(h=>h.id===id), fam=(h)=>TK_FAMILIEN[h.familie];
    const etik=(id,extra)=>{ const h=hin(id); return id+" "+h.name.split(" ")[0]+" · "+fam(h).name+(extra?" · "+extra:""); };
    if(t<2.6)return {id:"start",titel:"Start",zeile:plan.welle?"Welle "+(plan.erg.wellen.indexOf(plan.welle)+1)+" von "+plan.erg.wellen.length+": "+laeufer.length+" Läufer aus "+plan.welle.teams.length+" Teams":"Welle 1: acht Läufer, zwei Teams zu vier",farbe:"#e0a13a",etikett:""};
    // das Ereignis, das der Kamera am naechsten liegt (zwei Stationen koennen gleichzeitig laufen)
    let best=null, bd=1e9;
    for(const e of plan.ereignisse){
      if(!(t>=e.t0&&t<=e.t1)||e.gx==null||e.zeigen===false)continue;
      const d=Math.hypot(0.5*(e.gx-e.gy)-tkiF.cx,0.25*(e.gx+e.gy)-tkiF.cy)*tkiF.T;
      if(d<bd){ bd=d; best=e; }
    }
    if(!best||bd>Math.max(W,H)*0.62)return null;
    // Rechnungsplan: Text aus der Ereignisart (61-18), Familien-Etikett aus dem Karteiblatt
    if(plan.quelle==="rechnung"){
      const tx=tkrEinblenderText(best,t,nm); if(!tx)return null; const h=tx.hid?hin(tx.hid):null;
      return {id:best.id,titel:tx.titel,zeile:tx.zeile,farbe:tx.farbe||(h?fam(h).farbe:"#e0a13a"),etikett:h?etik(tx.hid,tx.ex):(tx.ex||"")};
    }
    const e=best, id=e.id, X=plan.extra;
    const mk=(titel,zeile,hid,farbe,ex)=>({id,titel,zeile,farbe:farbe||fam(hin(hid)).farbe,etikett:hid?etik(hid,ex):(ex||"")});
    if(id==="fegTreffer")return mk("Fegearm",t<e.tH?nm(e.wer)+" rennt in den Takt":nm(e.wer)+" wird gefegt: −12 Nerven","O01");
    if(id==="gabelWahl")return mk("Gabelung","Drei Wege: Brücke, Türenwand oder Schlammpfad","O03");
    if(id==="fegSchub")return mk("Fegearm",t<e.tPush+0.4?nm(e.wer)+" schubst "+nm(e.ziel)+" in den Takt":nm(e.ziel)+" wird gefegt: −12 Nerven","O01");
    if(id==="brueckeFall")return mk("Gabelung · Brücke",nm(e.wer)+" fällt ins Wasser","O03");
    if(id==="vonVorn")return mk("Gabelung · Brücke","Von vorn, kein Wechsel: "+nm(e.wer)+" beginnt neu","O03","#58b2d8","kein Ausscheiden");
    if(id==="seil")return mk("Gabelung · Halteseil",t<e.tK?nm(e.wer)+" kappt das Seil hinter "+nm(e.ziel):nm(e.ziel)+" fällt und beginnt von vorn","O03");
    if(id==="tuerLesen")return mk("Gabelung · Türenwand",nm(e.wer)+" liest die Türen (3 s)","O03");
    if(id==="schlamm"){ const Sc=X.schlamm; return mk("Gabelung · Schlammpfad",t<Sc.t7.t1+0.3?nm(7)+" läuft in der vorgetretenen Spur und spart Zeit":(t<Sc.tSinkt?nm(6)+" betritt den Schlammpfad: langsam, aber ohne Risiko":(t<Sc.tFest+1.2?nm(6)+" sinkt bis zu den Knien ein":nm(6)+" zieht sich heraus")),"O03"); }
    if(id==="tuerWand")return mk("Gabelung · Türenwand",nm(e.wer)+" rennt in die Wand","O03");
    if(id==="tuerPappe")return mk("Gabelung · Türenwand",nm(e.wer)+" bricht durch die Pappe","O03");
    if(id==="kanone1"||id==="kanone2"){
      const s=X.kanone.schuesse[id==="kanone1"?0:1];
      if(t<s.tRast)return mk("Kanone","Der Ring wandert auf "+nm(s.ziel),"O02");
      if(t<s.tImpact)return mk("Kanone","Ring rastet ein: "+nm(s.ziel)+" hat 1 s","O02","#d9654f");
      return mk("Kanone",s.typ==="treffer"?"Einschlag bei "+nm(s.ziel)+": −15 Nerven":nm(s.ziel)+" weicht aus","O02");
    }
    if(id==="seilMauer")return mk("Mauer · Seil",nm(e.wer)+" klettert, "+nm(e.ziel)+" wartet dahinter","O04");
    if(id==="ziel")return {id,titel:"Zielband gerissen",zeile:nm(e.wer)+" ist als Erster im Ziel",farbe:"#f2f2ee",etikett:"Fotofinish"};
    if(id.startsWith("raeuber")){ const hoch=t>=e.tKrone+0.1; return mk("Räuberleiter",hoch?nm(e.ziel)+" zieht "+nm(e.wer)+" hoch":nm(e.wer)+" hebt "+nm(e.ziel),"O04",null,"Helferpunkt"); }
    return null;
  }
  // </hash-aus>
