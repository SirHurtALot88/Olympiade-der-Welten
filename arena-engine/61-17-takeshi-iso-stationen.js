  // <hash-aus> TAKESHI ISO-STATIONEN (Iso-Bau Scheibe 2, 18.12.): reine Anzeige der Stationen Fegearm, Gabelung, Kanone (Bildfolgen, Boden-Effekte, Vordergrund, Einblender); kein rr(), nichts an Laeufer-/Spielerobjekten, nichts beim Laden; zaehlt nicht zum Motor-Hash.
  // ==================== TAKESHI: STATIONEN GEZEICHNET (Fegearm, Bruecke, Tueren, Schlamm, Kanone) ====================
  // Plan: docs/design/takeshi-iso-bau-18-12.md (Scheibe 2). Welt und Figuren: 61-15, Zeitplan: 61-16. Alles aus der Schleifenzeit t gerechnet (kein Zustand).
  const TKI_ANIM=Object.freeze({
    fegearm:Object.freeze({n:16,fx:126,fy:142}), kanone:Object.freeze({n:11,fx:67,fy:128,fps:12}), bruecke:Object.freeze({n:9,fx:56,fy:62,fps:10}), tuer:Object.freeze({n:8,fx:40,fy:100,fps:11})
  });
  let tkiAnimSpeicher=null, tkiTuerMaske=null, tkiPappeBild=null, tkiStSaat=7, tkiBrueckeBelegt=false;
  function tkiAnimLaden(){
    if(tkiAnimSpeicher)return tkiAnimSpeicher;
    tkiAnimSpeicher={};
    for(const nm of Object.keys(TKI_ANIM)){ const L=[]; for(let i=0;i<TKI_ANIM[nm].n;i++)L.push(engineBild(TKI_ORDNER+"anim/"+nm+"/"+nm+"-"+String(i).padStart(2,"0")+".png")); tkiAnimSpeicher[nm]=L; }
    return tkiAnimSpeicher;
  }
  function tkiAnimGeladen(){ const A=tkiAnimLaden(); for(const nm of Object.keys(A))for(const im of A[nm])if(!(im&&im.complete&&im.naturalWidth>0))return false; return true; }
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
    for(let i=0;i<3;i++)add("tuer",tu.x[i],tu.gy,tu.sc,{fn:"tuer",v:i===tu.pappe?"pappe":(i===tu.echt?"echt":"wand"),key:tu.x[i]+tu.gy+0.02,schatten:0});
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

  // ---- Stationen zeichnen (Aufruf aus tkiPropZeichnen) -------------------------------------------------------------------------------------
  function tkiStationProp(p,t,plan){
    const X=plan.extra;
    if(p.fn==="feg"){ tkiAnimZeichnen("fegearm",tkiFegBild(t),p.gx,p.gy,p.sc); return true; }
    if(p.fn==="bruecke"){
      const cut=X.seil&&t>=X.seil.tKappt, d=TKI_ANIM.bruecke;
      const fr=tkiBrueckeBelegt?Math.floor(t*d.fps*0.8+p.j*3)%d.n:0;
      const sag=cut?tkiGl(X.seil.tKappt,X.seil.tKappt+0.5,t):0;
      tkiAnimZeichnen("bruecke",fr,p.gx,p.gy,p.sc,{dy:sag*0.09,rot:sag*0.05*(p.j-1)});
      return true;
    }
    if(p.fn==="tuer"){
      const M=tkiTuerMaskeHolen(), tE=X.tuerEcht, tP=X.tuerPappe, tW=X.tuerWand;
      let fr=0, pappe=false, schein=0;
      if(p.v==="echt"){ fr=tkiK(Math.floor((t-tE.t)*TKI_ANIM.tuer.fps),0,7); if(t<tE.t)fr=0; schein=(t>tE.t-3.2&&t<tE.t)?(0.5+0.5*Math.sin(t*5.3)):0; }
      else if(p.v==="pappe"){ pappe=t<tP.t; fr=7; }
      else fr=0;
      const wackel=(p.v==="wand"&&t>=tW.t&&t<tW.t+0.5)?Math.sin((t-tW.t)*40)*(1-(t-tW.t)/0.5)*0.012:0;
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
  function tkiFegWinkel(f,start,n){                                                // Winkel (Welt) eines Endes ueber die naechsten n Bilder; die Enden vertauschen im Datensatz
    const E=TKI_FEG.enden, out=[]; let w=Math.atan2(E[f][start*2+1],E[f][start*2]); out.push(w);
    for(let j=1;j<=n;j++){
      const e=E[(f+j)%16]; let best=null, bd=9;
      for(const s of [0,1]){ const a=Math.atan2(e[s*2+1],e[s*2]); let d=a-w; while(d>3.1416)d-=6.2832; while(d<-3.1416)d+=6.2832; if(Math.abs(d)<bd){ bd=Math.abs(d); best=w+d; } }
      w=best; out.push(w);
    }
    return out;
  }
  function tkiBodenEffekte(t,plan){
    const X=plan.extra, T=tkiF.T, F=TKI_FEG, h=F.nabe, f=tkiFegBild(t), e=F.enden[f];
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
      const R=F.bahn+0.55;
      ctx.save(); tkiBodenRing(h[0],h[1],R,"rgba(236,222,170,.07)","rgba(236,222,170,.5)",Math.max(1.4,T*0.03));
      const aA=Math.atan2(e[1],e[0]), nA=Math.round((((aA%6.2832)+6.2832)%6.2832)/(6.2832/16))%16;
      for(let k=0;k<16;k++){
        const a=k*6.2832/16, an=(k===nA||k===(nA+8)%16), r0=R-(an?0.55:0.3), r1=R+(an?0.22:0.12);
        const p0=tkiBildPunkt(h[0]+Math.cos(a)*r0,h[1]+Math.sin(a)*r0,0), p1=tkiBildPunkt(h[0]+Math.cos(a)*r1,h[1]+Math.sin(a)*r1,0);
        ctx.strokeStyle=an?"rgba(255,226,140,.95)":"rgba(236,222,170,.55)"; ctx.lineWidth=an?Math.max(2.2,T*0.05):Math.max(1.4,T*0.028); ctx.beginPath(); ctx.moveTo(p0[0],p0[1]); ctx.lineTo(p1[0],p1[1]); ctx.stroke();
      }
      ctx.restore();
      // roter Keil: der Bereich, den der Balken in den naechsten drei Vierteln einer Sekunde ueberstreicht (Vorwarnung)
      ctx.save();
      for(const s of [0,1]){
        const W8=tkiFegWinkel(f,s,6), r=F.bahn+0.4;
        for(let j=0;j<6;j++){
          const a0=W8[j], a1=W8[j+1]; if(Math.abs(a1-a0)>1.0)continue;
          tkiPoly([[h[0],h[1]],[h[0]+Math.cos(a0)*r,h[1]+Math.sin(a0)*r],[h[0]+Math.cos((a0+a1)/2)*r*1.01,h[1]+Math.sin((a0+a1)/2)*r*1.01],[h[0]+Math.cos(a1)*r,h[1]+Math.sin(a1)*r]],0);
          ctx.fillStyle="rgba(226,52,40,"+(0.40*(1-j/6.5)).toFixed(3)+")"; ctx.fill();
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
    // Schlamm: aufsteigende Blasen
    const S=TKI_KURS.gabel.schlamm, qs=tkiBildPunkt(S.gx,(S.gy0+S.gy1)/2,0);
    if(qs[0]>-T*8&&qs[0]<W+T*8&&qs[1]>-T*10&&qs[1]<H+T*10){
      ctx.save(); ctx.lineWidth=Math.max(1.2,T*0.025);
      for(let i=0;i<14;i++){
        const per=2.2+kernHash(i,3,6), ph=((t/per+kernHash(i,4,6))%1), gx=S.gx+(kernHash(i,1,6)-0.5)*S.halb*1.5, gy=S.gy0+0.8+kernHash(i,2,6)*(S.gy1-S.gy0-1.6);
        const q=tkiBildPunkt(gx,gy,0), r=T*(0.05+0.16*ph);
        ctx.globalAlpha=ph<0.8?0.7*(1-ph):0; ctx.strokeStyle="#d3b48c"; ctx.beginPath(); ctx.ellipse(q[0],q[1],r,r*0.5,0,0,6.2832); ctx.stroke();
      }
      ctx.restore();
    }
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
    const X=plan.extra, T=tkiF.T, K=TKI_KURS, M=K.mauer, bk=K.gabel.bruecke, pos=(i,tt)=>tkiLaeuferBei(plan.spuren[i],tt);
    const hand=(a,b)=>{};
    // Fegearm: Aufprall, Staub, Schrift
    for(const k of ["feg1","feg2"]){ const e=X[k]; if(!e)continue;
      tkiTrefferStern(e.gx,e.gy,1.0,e.t,t); tkiStaubGross(e.gx-0.5,e.gy,e.t+0.1,t,1.5); tkiPopText("−12 Nerven",e.gx-0.5,e.gy,2.0,e.t,t,"#ff7a68",1.9);
    }
    if(X.feg2){ const e=X.feg2; tkiPopText("Schubs!",e.gx-1.3,e.gy,2.1,e.tPush-0.05,t,"#ffd25a",1.4,0.9); tkiTrefferStern(e.gx-0.7,e.gy,1.0,e.tPush,t,"#ffe9a8"); }
    for(const e of plan.ereignisse){
      if(e.id==="fegTreffer"||e.id==="fegSchub"){
        const wer=e.id==="fegTreffer"?e.wer:e.ziel, sp=plan.spuren[wer], l=sp.K; const z=pos(wer,e.tH+1.2);
        tkiStaub(z.gx,z.gy,0.05,e.tH+0.5,t,1.2);
      }
    }
    // Bruecke: Sturz, Spritzer, Halteseil
    if(X.fallA){ tkiSpritzer(X.fallA.gx,X.fallA.gy,X.fallA.t+0.25,t); tkiPopText("Platsch!",X.fallA.gx+0.8,X.fallA.gy,2.0,X.fallA.t+0.3,t,"#bfeeff",1.5); }
    const sl=X.seil;
    if(sl){
      const post=[sl.pfosten[0],sl.pfosten[1]], a=[bk.gx+0.95,sl.gy-0.9];
      const D=pos(sl.D,t), cut=t>=sl.tKappt;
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
    // Tueren: Staub, Pappe, Wand
    const tu=K.gabel.tueren;
    if(X.tuerEcht&&t>X.tuerEcht.t-3.2&&t<X.tuerEcht.t){
      const a=X.tuerEcht.t-t; ctx.save(); ctx.fillStyle="#d9c79c";
      for(let i=0;i<7;i++){ const ph=((t*0.9+kernHash(i,1,3))%1), q=tkiBildPunkt(X.tuerEcht.x+(kernHash(i,2,3)-0.5)*0.7,tu.gy,2.5-ph*1.6); ctx.globalAlpha=0.5*(1-ph)*(a>2.9?(3.2-a)/0.3:1); ctx.beginPath(); ctx.ellipse(q[0],q[1],T*0.04,T*0.05,0,0,6.2832); ctx.fill(); }
      ctx.restore();
    }
    if(X.tuerEcht)tkiPopText("echt",X.tuerEcht.x,tu.gy+0.2,2.7,X.tuerEcht.t,t,"#9be07a",1.2,0.8);
    if(X.tuerPappe){ const e=X.tuerPappe, a=t-e.t;
      if(a>=0&&a<1.0){ ctx.save();
        for(let i=0;i<12;i++){ const w=-1.1+kernHash(i,1,4)*2.2, v=1.5+2.2*kernHash(i,2,4), hh=1.0+1.7*a-3.6*a*a*0.9; const q=tkiBildPunkt(e.x+Math.sin(w)*v*a*0.8,tu.gy+1.0-Math.cos(w)*v*a*0.5+a*1.2,Math.max(0,hh*kernHash(i,3,4)+0.1));
          ctx.save(); ctx.translate(q[0],q[1]); ctx.rotate(a*(4+kernHash(i,5,4)*6)); ctx.globalAlpha=1-a; ctx.fillStyle=i%2?"#c69a62":"#e1bb82"; ctx.fillRect(-T*0.06,-T*0.04,T*0.12*(0.6+kernHash(i,6,4)),T*0.08); ctx.restore(); }
        ctx.restore(); }
      tkiStaubGross(e.x,tu.gy+0.4,e.t,t,1.4); tkiPopText("Durch die Pappe",e.x,tu.gy+0.3,2.5,e.t,t,"#ffd9a0",1.8);
    }
    if(X.tuerWand){ const e=X.tuerWand; tkiTrefferStern(e.x,tu.gy+1.1,1.1,e.t,t,"#fff3c4"); tkiStaubGross(e.x,tu.gy+1.2,e.t+0.05,t,1.4); tkiPopText("Wand!",e.x,tu.gy+1.1,2.3,e.t,t,"#ff7a68",1.7); }
    // Schlamm: Name fehlt nicht; Spritzer-Klumpen am Eintritt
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
    // Mauer: Haende der Raeuberleiter, Landestaub, Helferpunkt (wie Scheibe 1)
    for(const ev of [plan.roll.A,plan.roll.C,plan.roll.B]){
      if(t>=ev.t1&&t<=ev.t2+0.4){ const z=pos(ev.h,t), q=tkiBildPunkt(z.gx,z.gy+0.2,0.85); ctx.save(); ctx.fillStyle="#f3d9a4"; ctx.strokeStyle="#4a3418"; ctx.lineWidth=1.2; ctx.beginPath(); ctx.ellipse(q[0],q[1],T*0.1,T*0.05,0,0,6.2832); ctx.fill(); ctx.stroke(); ctx.restore(); }
      tkiStaub(ev.lx,M.gy-1.9,0,ev.tAbK+0.8,t,1.2); tkiStaub(ev.lx,M.gy-1.9,0,ev.tAbH+0.9,t,1.2);
      if(t>=ev.t3&&t<=ev.t3+1.5){ const z=pos(ev.h,t); tkiPopText("Helfer +1",z.gx,z.gy,1.9,ev.t3,t,"#ffd25a",1.5,0.9); }
    }
    if(X.mauerSeil){ for(const [i,tt] of [[X.mauerSeil.B1,X.mauerSeil.tB[1]],[X.mauerSeil.A1,X.mauerSeil.tA[1]]]){ tkiStaub(K.bahnen.seil,M.gy-1.9,0,tt+0.9,t,1.2); } }
    // Ziel: Bandfetzen sind im Prop, hier nur Jubel-Schrift
    if(t>=plan.tReiss&&t<plan.tReiss+2.2)tkiPopText("Ziel!",K.zielLinie,K.zielTor.gy,2.6,plan.tReiss,t,"#ffffff",2.0,1.3);
  }

  // ---- Einblender je Station ------------------------------------------------------------------------------------------------------------------
  function tkiEinblenderWahl(t,plan,laeufer){
    const nm=(i)=>laeufer[i].n, hin=(id)=>TK_HINDERNISSE.find(h=>h.id===id), fam=(h)=>TK_FAMILIEN[h.familie];
    const etik=(id,extra)=>{ const h=hin(id); return id+" "+h.name.split(" ")[0]+" · "+fam(h).name+(extra?" · "+extra:""); };
    if(t<2.6)return {id:"start",titel:"Start",zeile:"Welle 1: acht Läufer, zwei Teams zu vier",farbe:"#e0a13a",etikett:""};
    // das Ereignis, das der Kamera am naechsten liegt (zwei Stationen koennen gleichzeitig laufen)
    let best=null, bd=1e9;
    for(const e of plan.ereignisse){
      if(!(t>=e.t0&&t<=e.t1)||e.gx==null)continue;
      const d=Math.hypot(0.5*(e.gx-e.gy)-tkiF.cx,0.25*(e.gx+e.gy)-tkiF.cy)*tkiF.T;
      if(d<bd){ bd=d; best=e; }
    }
    if(!best||bd>Math.max(W,H)*0.62)return null;
    const e=best, id=e.id, X=plan.extra;
    const mk=(titel,zeile,hid,farbe,ex)=>({id,titel,zeile,farbe:farbe||fam(hin(hid)).farbe,etikett:hid?etik(hid,ex):(ex||"")});
    if(id==="fegTreffer")return mk("Fegearm",t<e.tH?nm(e.wer)+" rennt in den Takt":nm(e.wer)+" wird gefegt: −12 Nerven","O01");
    if(id==="gabelWahl")return mk("Gabelung","Drei Wege: Brücke, Türenwand oder Schlammpfad","O03");
    if(id==="fegSchub")return mk("Fegearm",t<e.tPush+0.4?nm(e.wer)+" schubst "+nm(e.ziel)+" in den Takt":nm(e.ziel)+" wird gefegt: −12 Nerven","O01");
    if(id==="brueckeFall")return mk("Gabelung · Brücke",nm(e.wer)+" fällt ins Wasser","O03");
    if(id==="vonVorn")return mk("Gabelung · Brücke","Von vorn, kein Wechsel: "+nm(e.wer)+" beginnt neu","O03","#58b2d8","kein Ausscheiden");
    if(id==="seil")return mk("Gabelung · Halteseil",t<e.tK?nm(e.wer)+" kappt das Seil hinter "+nm(e.ziel):nm(e.ziel)+" fällt und beginnt von vorn","O03");
    if(id==="tuerLesen")return mk("Gabelung · Türenwand",nm(e.wer)+" liest die Türen (3 s)","O03");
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
