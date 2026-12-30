  // <hash-aus> CLIMBING MAUERSTURM -- BUEHNE ZWEI BURGEN (30.12.): beide Teams klettern gleichzeitig, jedes an seiner Burg. Links die
  // Uhrwerkfestung (Messing, Zahnraeder, Dampf), rechts die Dornenburg (Wurzeln, Ranken); oben auf jeder Burg steht ein Werfer der
  // Gegenseite und 0 bis 2 Schiris. REINE ANZEIGE zur Schnittstelle /mnt/project-files/mauersturm/schnittstelle-zwei-burgen.md:
  // liest MS.burgen[b] {kletterer, werfer, schiris, seil, wuerfe}, kein rr(), kein Feld an Objekten der Rechnung.
  // RAEUME: Welt in Weltpixeln; jede Burg hat eine eigene lokale Raute P(x,y,z) (x entlang der Mauer, y davor, z Hoehe in m), die rechte
  // wird normal gezeichnet ("\"), die linke gespiegelt ("/") -- so stehen beide Mauern einander gegenueber.
  const MWB=Object.freeze({PPM:19, KX:24, FIG:92, L:10.8, H:12, X0:1.2, SX:2.1, ABSTAND:150, BW:760, BH:660, OX:200, OY:420});
  const mwbP=(x,y,z)=>[(x-y)*MWB.KX, (x+y)*MWB.KX/2-(z||0)*MWB.PPM];
  const mwbKl=(v,a,b)=>v<a?a:v>b?b:v;
  const mwbLerp=(a,b,t)=>a+(b-a)*t;
  const mwbHash=(x,y,s)=>{ let h=(Math.imul(x|0,374761393)+Math.imul(y|0,668265263)+Math.imul(s|0,2246822519))|0; h=Math.imul(h^(h>>>13),1274126177); return ((h^(h>>>16))>>>0)/4294967296; };
  const mwbDe=(v)=>Number(v).toFixed(1).replace(".",",");
  const mwbCanvas=(w,h)=>{ const c=document.createElement("canvas"); c.width=Math.ceil(w); c.height=Math.ceil(h); c.getContext("2d").imageSmoothingEnabled=false; return c; };

  // Aufbau der beiden Burgen: Index = Seite, die hier klettert
  const MWB_BURG=Object.freeze([
    {name:"Uhrwerkfestung", spiegel:true,  art:"uhr"},
    {name:"Dornenburg",     spiegel:false, art:"dorn"}]);
  // Weltpunkt aus lokalem Burgpunkt
  const mwbW=(b,p)=>[MWB_BURG[b].spiegel?-MWB.ABSTAND-p[0]:MWB.ABSTAND+p[0], p[1]];

  const MWB_PFAD=Object.freeze({stein:"tdm/stein_oben.png", wiese:"boden_wiese.png", erde:"boden_erde.png", pflaster:"boden_pflaster.png",
    bloecke:"climbing/canyon_bloecke.png", fass:"falle_fass.png", standarte:"takeshi-hof/hof_standarte.png", fackel:"takeshi-hof/hof_fackel.png",
    zelt:"vielfalt/viel-zelt.png", faesser:"vielfalt/viel-faesser.png", kisten:"vielfalt/viel-kisten.png", feuer:"vielfalt/viel-lagerfeuer.png",
    volk_a:"tdm/publikum_sitz_a.png", volk_b:"tdm/publikum_sitz_b.png", jubel:"tdm/publikum_jubel_a.png",
    b1:"baum_1.png", b2:"baum_2.png", b3:"baum_3.png"});
  const mwbBilder={}; let mwbGebacken=null, mwbGeladen=false;
  function mwbBilderLaden(){
    if(mwbGeladen)return; mwbGeladen=true;
    engineBilderHochstufen();
    for(const k in MWB_PFAD)mwbBilder[k]=engineBild("../sprites/arena/"+MWB_PFAD[k]);
    for(const n of ["__schiri/south","__schiri/south-east","__schiri/pfiff-south"])mwbBilder[n]=engineBild("../sprites/figuren/"+n+".png");
  }
  const mwbBild=(k)=>{ const im=mwbBilder[k]; return (im&&im.complete&&im.naturalWidth>0)?im:null; };
  const mwbAlleDa=()=>Object.keys(MWB_PFAD).every(k=>mwbBild(k));

  // ---------------- Zeichenhelfer ----------------
  function mwbKopie(img,w,h){ const c=mwbCanvas(w||img.width,h||img.height), g=c.getContext("2d"); g.imageSmoothingEnabled=!!w; g.drawImage(img,0,0,c.width,c.height); return c; }
  function mwbPixel(c,f){ try{ const g=c.getContext("2d"), d=g.getImageData(0,0,c.width,c.height), a=d.data; for(let i=0;i<a.length;i+=4)if(a[i+3])f(a,i); g.putImageData(d,0,0); }catch(e){} return c; }
  function mwbFlaeche(g,tex,O,U,V,w,h,opt){
    opt=opt||{}; const s=opt.s||28;
    const o=mwbP(O[0],O[1],O[2]), a=mwbP(O[0]+U[0],O[1]+U[1],O[2]+U[2]), b=mwbP(O[0]+V[0],O[1]+V[1],O[2]+V[2]);
    g.save();
    g.transform((a[0]-o[0])/s,(a[1]-o[1])/s,(b[0]-o[0])/s,(b[1]-o[1])/s,o[0],o[1]);
    if(tex){ const pat=g.createPattern(tex,"repeat"); g.fillStyle=pat; g.fillRect(0,0,w*s+0.6,h*s+0.6); }
    if(opt.farbe){ g.fillStyle=opt.farbe; g.fillRect(0,0,w*s+0.6,h*s+0.6); }
    if(opt.mal){ g.beginPath(); g.rect(0,0,w*s,h*s); g.clip(); opt.mal(g,w*s,h*s,s); }
    g.restore();
  }
  function mwbVieleck(g,pts,farbe,rand,breite){
    g.beginPath(); pts.forEach((p,i)=>{ const q=p.length===3?mwbP(p[0],p[1],p[2]):p; i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]); }); g.closePath();
    if(farbe){ g.fillStyle=farbe; g.fill(); } if(rand){ g.strokeStyle=rand; g.lineWidth=breite||1; g.stroke(); }
  }
  function mwbQuader(g,x0,x1,y0,y1,z0,z1,tex,opt){
    opt=opt||{};
    mwbFlaeche(g,tex,[x0,y1,z1],[1,0,0],[0,0,-1],x1-x0,z1-z0,{farbe:opt.vorne||"rgba(255,190,120,.10)"});
    mwbFlaeche(g,tex,[x1,y1,z1],[0,-1,0],[0,0,-1],y1-y0,z1-z0,{farbe:opt.seite||"rgba(14,12,40,.52)"});
    mwbFlaeche(g,tex,[x0,y0,z1],[1,0,0],[0,1,0],x1-x0,y1-y0,{farbe:opt.oben||"rgba(255,224,170,.34)"});
    mwbVieleck(g,[[x0,y1,z1],[x1,y1,z1],[x1,y0,z1],[x0,y0,z1]],null,opt.kante||"rgba(255,226,170,.55)",1);
    mwbVieleck(g,[[x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1]],null,"rgba(18,12,14,.6)",1);
    mwbVieleck(g,[[x1,y1,z0],[x1,y0,z0],[x1,y0,z1],[x1,y1,z1]],null,"rgba(18,12,14,.6)",1);
  }
  function mwbZylinder(g,cx,cy,r,z0,z1,tex){
    const c=mwbP(cx,cy,0), rx=r*MWB.KX*Math.SQRT2, ry=rx/2, h=(z1-z0)*MWB.PPM;
    for(let px=-Math.floor(rx);px<rx;px+=2){
      const nx=mwbKl((px+1)/rx,-1,1), w=Math.asin(nx), yb=c[1]+Math.cos(w)*ry-z0*MWB.PPM, u=((w+Math.PI/2)/Math.PI)*Math.PI*r*28;
      g.save(); g.beginPath(); g.rect(c[0]+px,yb-h,2.2,h); g.clip();
      g.translate(c[0]+px-u,yb-h); g.fillStyle=g.createPattern(tex,"repeat"); g.fillRect(u-1,0,4,h); g.restore();
      const licht=Math.cos(w+0.62);
      g.fillStyle=licht>0.72?"rgba(255,196,128,"+(0.2*(licht-0.72)/0.28).toFixed(3)+")":"rgba(14,12,40,"+mwbKl((0.72-licht)*0.62,0,0.7).toFixed(3)+")";
      g.fillRect(c[0]+px,yb-h,2.2,h);
    }
  }
  function mwbLinie(g,a,b,farbe,dicke){
    let x0=Math.round(a[0]), y0=Math.round(a[1]); const x1=Math.round(b[0]), y1=Math.round(b[1]), d=dicke||1;
    const dx=Math.abs(x1-x0), sx=x0<x1?1:-1, dy=-Math.abs(y1-y0), sy=y0<y1?1:-1; let err=dx+dy, n=0; g.fillStyle=farbe;
    for(;;){ g.fillRect(x0-(d>>1),y0-(d>>1),d,d); if((x0===x1&&y0===y1)||++n>3000)break; const e2=2*err; if(e2>=dy){ err+=dy; x0+=sx; } if(e2<=dx){ err+=dx; y0+=sy; } }
  }
  function mwbGlut(g,x,y,rx,ry,rgb,a){
    g.save(); g.translate(x,y); g.scale(1,ry/rx); const gr=g.createRadialGradient(0,0,0,0,0,rx);
    gr.addColorStop(0,"rgba("+rgb+","+a+")"); gr.addColorStop(1,"rgba("+rgb+",0)"); g.fillStyle=gr; g.beginPath(); g.arc(0,0,rx,0,7); g.fill(); g.restore();
  }
  // Zahnrad in Flaechenkoordinaten (rund in der Ebene, wird durch die Flaechentransformation isometrisch)
  function mwbZahnrad(g,x,y,r,zaehne,dreh,farbe,dunkel){
    g.save(); g.translate(x,y); g.rotate(dreh||0);
    g.beginPath();
    for(let i=0;i<zaehne*4;i++){ const w=i/(zaehne*4)*6.28319, rr2=(i%4<2)?r:r*0.8; g[i?"lineTo":"moveTo"](Math.cos(w)*rr2,Math.sin(w)*rr2); }
    g.closePath(); g.fillStyle=dunkel; g.fill(); g.lineWidth=2.5; g.strokeStyle="#1d0f06"; g.stroke();
    g.beginPath(); g.arc(0,0,r*0.62,0,7); g.fillStyle=farbe; g.fill(); g.stroke();
    for(let i=0;i<4;i++){ const w=i*1.5708; g.fillStyle=dunkel; g.beginPath(); g.ellipse(Math.cos(w)*r*0.36,Math.sin(w)*r*0.36,r*0.13,r*0.13,0,0,7); g.fill(); }
    g.beginPath(); g.arc(0,0,r*0.15,0,7); g.fillStyle="#ffd98a"; g.fill(); g.stroke();
    g.restore();
  }
  // Wurzel/Ranke: dicke, sich verjuengende Linie mit Dornen und Blaettern, in Flaechenkoordinaten
  function mwbRanke(g,pts,w0,w1,saat){
    const n=pts.length-1;
    for(const [farbe,plus] of [["#14100a",3],["#4a3522",0],["#6b5031",-3]]){
      for(let i=0;i<n;i++){ const b=mwbLerp(w0,w1,i/n)+plus; if(b<1)continue; g.strokeStyle=farbe; g.lineWidth=b; g.lineCap="round"; g.beginPath(); g.moveTo(pts[i][0],pts[i][1]); g.lineTo(pts[i+1][0],pts[i+1][1]); g.stroke(); }
    }
    for(let i=1;i<n;i++){
      const [x,y]=pts[i], s=mwbHash(i,saat,5)>0.5?1:-1, b=mwbLerp(w0,w1,i/n);
      g.fillStyle="#e7d3a8"; g.beginPath(); g.moveTo(x+s*b*0.45,y-3); g.lineTo(x+s*(b*0.45+9),y-7); g.lineTo(x+s*b*0.45,y+3); g.fill();
      if(mwbHash(i,saat,6)>0.45){ g.fillStyle=mwbHash(i,saat,7)>0.5?"#4f8a35":"#70a43c"; g.beginPath(); g.ellipse(x-s*(b*0.55+4),y+2,7,4,s*0.5,0,7); g.fill(); }
      if(mwbHash(i,saat,8)>0.85){ g.fillStyle="#e0455f"; g.beginPath(); g.arc(x-s*4,y-5,4,0,7); g.fill(); g.fillStyle="#ffd36a"; g.fillRect(x-s*4-1,y-6,2,2); }
    }
  }
  const mwbKurve=(von,bis,n,wellen,amp,saat)=>{ const L=[]; for(let i=0;i<=n;i++){ const r=i/n; L.push([mwbLerp(von[0],bis[0],r)+Math.sin(r*wellen+saat)*amp*(0.3+r*0.7), mwbLerp(von[1],bis[1],r)+Math.cos(r*wellen*1.3+saat)*amp*0.4]); } return L; };

  // ---------------- die Burgen: je einmal gebacken ----------------
  function mwbSteinBauen(){
    const roh=mwbKopie(mwbBild("stein")), rg=roh.getContext("2d");
    try{ const d=rg.getImageData(0,0,256,256), a=d.data, q=new Uint8ClampedArray(a);
      for(let y=0;y<256;y++)for(let x=0;x<256;x++){ const i=(y*256+x)*4; if(q[i]>q[i+1]*1.3+6){ for(const dx of [128,64,192,96,160,32]){ const j=(y*256+((x+dx)%256))*4; if(!(q[j]>q[j+1]*1.3+6)){ a[i]=q[j]; a[i+1]=q[j+1]; a[i+2]=q[j+2]; break; } } } }
      rg.putImageData(d,0,0);
    }catch(e){}
    const t=(fr,fg,fb,pr,pg,pb)=>mwbPixel(mwbKopie(roh,128,128),(a,i)=>{ const l=(a[i]+a[i+1]+a[i+2])/3; a[i]=mwbKl(l*fr+(a[i]-l)*0.6+pr,0,255); a[i+1]=mwbKl(l*fg+(a[i+1]-l)*0.6+pg,0,255); a[i+2]=mwbKl(l*fb+(a[i+2]-l)*0.6+pb,0,255); });
    return {uhr:t(1.34,1.05,0.66,26,10,0), dorn:t(0.74,0.92,0.82,-4,8,8)};
  }
  function mwbBurgBacken(art,stein){
    const c=mwbCanvas(MWB.BW,MWB.BH), g=c.getContext("2d"); g.translate(MWB.OX,MWB.OY);
    const uhr=art==="uhr", L=MWB.L, H=MWB.H;
    const holz=mwbCanvas(64,64), h=holz.getContext("2d");
    for(let y=0;y<64;y+=8){ h.fillStyle=uhr?["#8a5a2e","#7a4f28","#94643a","#83552d"][(y/8)%4]:["#5a4026","#4c361f","#644a2c","#533b23"][(y/8)%4]; h.fillRect(0,y,64,8); h.fillStyle="#2a1a10"; h.fillRect(0,y+7,64,1); h.fillStyle=uhr?"#c99a55":"#7c6038"; h.fillRect(0,y,64,1); }
    const messing=mwbCanvas(32,32), m=messing.getContext("2d"); m.fillStyle="#b8842c"; m.fillRect(0,0,32,32); m.fillStyle="#e0b455"; m.fillRect(0,0,32,3); m.fillStyle="#7d5718"; m.fillRect(0,29,32,3); m.fillStyle="#f4d488"; m.fillRect(6,12,3,3); m.fillRect(22,12,3,3); m.fillStyle="#6a4712"; m.fillRect(6,15,3,1); m.fillRect(22,15,3,1);
    const zinne=(x0,x1,y0,y1,z0,z1,tex,opt)=>mwbQuader(g,x0,x1,y0,y1,z0,z1,tex,opt);
    const glut=mwbGlut;
    // Schatten der Burg auf dem Boden
    mwbVieleck(g,[[-0.6,0,0],[L,0,0],[L+1.2,1.4,0],[0,1.6,0]],"rgba(8,6,20,.45)");
    // Mauerflaeche mit Schmuck in Wandkoordinaten (s=28 je m, u entlang, v von oben)
    mwbFlaeche(g,stein,[0,0,H],[1,0,0],[0,0,-1],L,H,{mal:(q,ww,hh,s)=>{
      for(let i=0;i<70;i++){ const x=mwbHash(i,1,5)*ww, y=mwbHash(i,2,5)*hh, r=8+mwbHash(i,3,5)*34, hell=mwbHash(i,4,5)>0.6; glut(q,x,y,r,r*0.7,hell?"255,214,160":"20,14,30",hell?0.14:0.24); }
      if(uhr){
        // Messingbaender mit Nieten, grosse Zahnraeder, Kupferrohre
        for(const v of [0.6*s, 4.35*s, 8.35*s]){ q.fillStyle="#1d0f06"; q.fillRect(0,v-7,ww,14); q.fillStyle="#b8842c"; q.fillRect(0,v-5,ww,10); q.fillStyle="#e8bf62"; q.fillRect(0,v-5,ww,2); for(let x=8;x<ww;x+=22){ q.fillStyle="#f6dc96"; q.fillRect(x,v-2,4,4); q.fillStyle="#6a4712"; q.fillRect(x,v+2,4,1); } }
        for(const [x,y,r,z,d] of [[0.9,2.3,1.35,12,0.1],[2.55,1.15,0.7,9,0.35],[11.0,6.4,1.6,14,0.0],[9.6,7.9,0.8,9,0.25],[5.9,10.4,1.2,11,0.2]])mwbZahnrad(q,x*s,y*s,r*s,z,d,"#d9a441","#9c6c1e");
        for(const [x,v0,v1] of [[3.9,0.6,7.4],[8.05,4.35,12],[11.8,0.6,4.35]]){ q.fillStyle="#1d0f06"; q.fillRect(x*s-8,v0*s,16,(v1-v0)*s); q.fillStyle="#a8542a"; q.fillRect(x*s-6,v0*s,12,(v1-v0)*s); q.fillStyle="#e28a50"; q.fillRect(x*s-4,v0*s,3,(v1-v0)*s); for(let v=v0*s+18;v<v1*s;v+=46){ q.fillStyle="#1d0f06"; q.fillRect(x*s-10,v-5,20,10); q.fillStyle="#d9a441"; q.fillRect(x*s-9,v-4,18,8); } }
      } else {
        // Moos und lebende Wurzeln, von unten und oben her
        for(let i=0;i<2600;i++){ const n=Math.floor(i/130), cx=mwbHash(n,1,9)*ww, cy=n<11?hh-mwbHash(n,2,9)*44:mwbHash(n,2,9)*hh, x=cx+(mwbHash(i,3,9)-0.5)*40, y=cy+(mwbHash(i,4,9)-0.5)*(mwbHash(i,6,9)*22); q.fillStyle=["#3f6030","#5c8236","#2d4a26","#77983f"][Math.floor(mwbHash(i,5,9)*4)]; q.fillRect(Math.floor(x),Math.floor(y),3,3); }
        const wu=(a,b,w0,w1,saat,amp)=>mwbRanke(q,mwbKurve([a[0]*s,a[1]*s],[b[0]*s,b[1]*s],22,9,amp,saat),w0,w1,saat);
        wu([0.2,12],[1.7,2.4],26,7,1,14); wu([0.4,12],[3.6,7.3],18,5,2,16); wu([12.4,12],[10.2,3.1],28,7,3,14); wu([12.4,11.2],[7.4,9.0],20,5,4,12); wu([4.4,12],[6.6,6.0],15,4,5,18); wu([12.4,0.2],[8.6,1.6],14,4,6,10); wu([0.0,0.4],[4.2,1.1],13,4,7,10);
      }
      const gr=q.createLinearGradient(0,0,0,hh); gr.addColorStop(0,uhr?"rgba(255,186,100,.22)":"rgba(150,255,190,.08)"); gr.addColorStop(0.45,"rgba(255,160,110,.02)"); gr.addColorStop(1,"rgba(20,16,50,.38)"); q.fillStyle=gr; q.fillRect(0,0,ww,hh);
    }});
    // Seitenflaeche am offenen Ende und Wehrgang oben
    mwbFlaeche(g,stein,[L,0,H],[0,-1,0],[0,0,-1],2.6,H,{farbe:"rgba(16,12,42,.56)"});
    mwbFlaeche(g,uhr?holz:stein,[0,-2.6,H],[1,0,0],[0,1,0],L,2.6,{farbe:uhr?"rgba(255,206,150,.14)":"rgba(120,200,120,.16)",mal:(q,ww,hh)=>{ const gr=q.createLinearGradient(0,0,0,hh*0.5); gr.addColorStop(0,"rgba(16,10,30,.55)"); gr.addColorStop(1,"rgba(16,10,30,0)"); q.fillStyle=gr; q.fillRect(0,0,ww,hh); }});
    mwbVieleck(g,[[L,0,0],[L,0,H]],null,"rgba(255,214,160,.55)",2);
    // hintere Zinnen
    zinne(0,L,-2.6,-2.35,H,H+0.4,stein,{});
    for(let x=0.2;x<L-0.4;x+=1.5){ if(uhr){ zinne(x,x+0.8,-2.6,-2.35,H+0.4,H+0.95,stein,{}); zinne(x+0.05,x+0.75,-2.6,-2.35,H+0.95,H+1.08,messing,{}); }
      else { const p=mwbP(x+0.4,-2.5,H+0.4); for(let k=0;k<5;k++){ mwbLinie(g,[p[0]+(k-2)*4,p[1]],[p[0]+(k-2)*7,p[1]-12-mwbHash(x*10,k,3)*11],"#1c120a",5); mwbLinie(g,[p[0]+(k-2)*4,p[1]],[p[0]+(k-2)*7,p[1]-12-mwbHash(x*10,k,3)*11],"#5a4026",3); } } }
    // Gesims unter der Krone
    for(let x=0.35;x<L-0.2;x+=0.95)mwbQuader(g,x,x+0.34,0,0.3,H-0.5,H-0.15,stein,{});
    mwbQuader(g,0,L+0.1,0,0.34,H-0.15,H+0.05,uhr?messing:stein,{});
    // Sockel
    mwbFlaeche(g,stein,[0,0,1.1],[1,0,0],[0,0.5,-0.78],L,1.35,{farbe:uhr?"rgba(255,200,140,.16)":"rgba(70,150,80,.3)"});
    mwbVieleck(g,[[0,0,1.1],[L,0,1.1]],null,"rgba(255,226,170,.6)",2); mwbVieleck(g,[[0,0.65,0],[L,0.65,0]],null,"rgba(12,8,16,.8)",2);
    // Turm am hinteren Ende (in der Bildmitte)
    const cx=-1.2, cy=-1.0, r=1.55, z=13.4, cp=mwbP(cx,cy,0), rx=r*MWB.KX*Math.SQRT2;
    glut(g,cp[0]+8,cp[1]+6,rx*1.5,rx*0.8,"10,8,24",0.55);
    mwbZylinder(g,cx,cy,r+0.2,0,1.1,stein); mwbZylinder(g,cx,cy,r,1.0,z,stein);
    if(uhr){
      for(const hz of [4.2,8.4,11.6])mwbZylinder(g,cx,cy,r+0.12,hz,hz+0.4,messing);
      mwbZylinder(g,cx,cy,r+0.22,z-0.7,z,stein);
      // Kegeldach aus Messing
      const top=cp[1]-z*MWB.PPM, R=(r+0.3)*MWB.KX*Math.SQRT2;
      for(let i=0;i<9;i++){ const y=top-i*5, rr2=R*(1-i/10); g.fillStyle=i%2?"#a5732a":"#d09a3e"; g.beginPath(); g.ellipse(cp[0],y,rr2,rr2/2.4,0,0,7); g.fill(); g.strokeStyle="#4a2f0a"; g.lineWidth=1; g.stroke(); }
      g.fillStyle="#f6dc96"; g.fillRect(cp[0]-2,top-60,4,18); g.beginPath(); g.arc(cp[0],top-62,5,0,7); g.fill();
      // Uhr am Turm
      const ux=cp[0]+2, uy=cp[1]-10.0*MWB.PPM+rx*0.42; g.fillStyle="#1d0f06"; g.beginPath(); g.arc(ux,uy,27,0,7); g.fill(); g.fillStyle="#d9a441"; g.beginPath(); g.arc(ux,uy,24,0,7); g.fill(); g.fillStyle="#f8ecc8"; g.beginPath(); g.arc(ux,uy,19,0,7); g.fill();
      for(let i=0;i<12;i++){ const w=i*0.5236; g.fillStyle="#3a2410"; g.fillRect(ux+Math.cos(w)*15-1.5,uy+Math.sin(w)*15-1.5,3,3); }
      mwbLinie(g,[ux,uy],[ux+2,uy-14],"#1d0f06",3); mwbLinie(g,[ux,uy],[ux+11,uy+4],"#1d0f06",3);
      for(const [dx,hz,rr2,za] of [[-22,6.2,15,9],[18,3.0,11,8]])mwbZahnrad(g,cp[0]+dx,cp[1]-hz*MWB.PPM+rx*0.4,rr2,za,0.2,"#d9a441","#9c6c1e");
    } else {
      // Turm als verwachsener Stamm: Wurzelstraenge und Baumkrone mit Bluete
      const top=cp[1]-z*MWB.PPM, R=(r+0.3)*MWB.KX*Math.SQRT2;
      mwbRanke(g,mwbKurve([cp[0]-rx*0.8,cp[1]+4],[cp[0]+rx*0.5,top+40],26,11,16,1),20,7,11);
      mwbRanke(g,mwbKurve([cp[0]+rx*0.9,cp[1]+8],[cp[0]-rx*0.6,top+20],26,10,14,3),16,6,12);
      mwbRanke(g,mwbKurve([cp[0]+rx*0.1,cp[1]+12],[cp[0]-rx*0.2,top+90],22,8,18,5),12,4,13);
      for(let i=0;i<110;i++){ const a=mwbHash(i,1,31)*6.28, d=Math.sqrt(mwbHash(i,2,31)); const x=cp[0]+Math.cos(a)*d*(R+24), y=top-18+Math.sin(a)*d*40; g.fillStyle=["#22391f","#2f4d26","#416a2e","#59853a"][Math.floor(mwbHash(i,3,31)*4)]; g.beginPath(); g.ellipse(x,y,13,9,mwbHash(i,4,31)*3,0,7); g.fill(); }
      for(let i=0;i<14;i++){ const x=cp[0]+(mwbHash(i,1,33)-0.5)*R*2.1, y=top-20+(mwbHash(i,2,33)-0.5)*64; g.fillStyle="#e0455f"; g.beginPath(); g.arc(x,y,4,0,7); g.fill(); g.fillStyle="#ffd36a"; g.fillRect(x-1,y-1,2,2); }
      glut(g,cp[0],top-18,70,42,"190,255,140",0.14);
    }
    for(const [wi,hz] of [[0.45,2.4],[-0.3,7.2]]){ const x=cp[0]+Math.sin(wi)*rx, y=cp[1]+Math.cos(wi)*rx/2-hz*MWB.PPM; g.fillStyle=uhr?"#d9b98a":"#9bc07a"; g.fillRect(x-4,y-21,8,24); g.fillStyle="#130c14"; g.fillRect(x-2,y-19,5,20); g.fillStyle=uhr?"#ffb45c":"#b7ff7a"; g.fillRect(x-1,y-12,2,6); }
    // vordere Zinnen als eigene Ebene (Werfer und Schiris stehen dahinter)
    const vorn=mwbCanvas(MWB.BW,MWB.BH), v=vorn.getContext("2d"); v.translate(MWB.OX,MWB.OY);
    mwbQuader(v,0,L,-0.34,0.02,H,H+0.3,stein,{});
    for(let x=0.3;x<L-0.6;x+=2.35){ if(uhr){ mwbQuader(v,x,x+0.5,-0.34,0.02,H+0.3,H+0.66,stein,{}); mwbQuader(v,x+0.03,x+0.47,-0.34,0.02,H+0.66,H+0.76,messing,{}); }
      else { mwbQuader(v,x,x+0.42,-0.34,0.02,H+0.3,H+0.62,stein,{vorne:"rgba(70,140,70,.34)"}); const p=mwbP(x+0.2,-0.1,H+0.62); v.fillStyle="#58863a"; v.beginPath(); v.ellipse(p[0],p[1]-2,8,4,0,0,7); v.fill(); } }
    return {hinten:c, vorn, stein, holz, messing};
  }

  // ---------------- Landschaft ----------------
  const MWB_LAND={x0:-1150,y0:-620,w:2300,h:1180};
  function mwbLandBacken(){
    const c=mwbCanvas(MWB_LAND.w,MWB_LAND.h), g=c.getContext("2d"); g.translate(-MWB_LAND.x0,-MWB_LAND.y0);
    const HOR=-150, x0=MWB_LAND.x0, W0=MWB_LAND.w;
    { const gr=g.createLinearGradient(0,-620,0,HOR); gr.addColorStop(0,"#151a3c"); gr.addColorStop(0.45,"#39315f"); gr.addColorStop(0.72,"#874a6a"); gr.addColorStop(0.9,"#d67a58"); gr.addColorStop(1,"#f4bd76"); g.fillStyle=gr; g.fillRect(x0,-620,W0,HOR+620+60); }
    mwbGlut(g,0,HOR-30,260,150,"255,214,140",0.7); g.fillStyle="#ffe3a8"; g.beginPath(); g.arc(0,HOR-86,18,0,7); g.fill();
    for(let i=0;i<100;i++){ g.fillStyle="rgba(255,240,220,"+(0.25+mwbHash(i,3,51)*0.5)+")"; g.fillRect(Math.floor(mwbHash(i,1,51)*W0+x0),Math.floor(-620+mwbHash(i,2,51)*220),2,2); }
    const hang=(basis,hoehe,farbe,saat,welle)=>{ g.fillStyle=farbe; for(let x=x0;x<x0+W0;x+=3){ const y=basis-hoehe*(0.5+0.32*Math.sin(x/welle+saat)+0.18*Math.sin(x/(welle*0.37)+saat*2.1))-mwbHash(Math.floor(x/9),saat,3)*3; g.fillRect(x,Math.floor(y),3,HOR+90-y); } };
    hang(HOR-12,110,"#6a4068",2,190); hang(HOR+2,70,"#4c3355",5,120); hang(HOR+16,40,"#33304a",9,80);
    // Wiese
    const gras=mwbPixel(mwbKopie(mwbBild("wiese")),(a,i)=>{ a[i]=a[i]*0.55+30; a[i+1]=a[i+1]*0.46+34; a[i+2]=a[i+2]*0.6+22; });
    g.save(); g.beginPath(); g.rect(x0,HOR+22,W0,800); g.clip();
    g.save(); g.scale(1,0.5); g.fillStyle=g.createPattern(gras,"repeat"); g.fillRect(x0,(HOR+22)*2,W0,1600); g.restore();
    for(let i=0;i<700;i++)mwbGlut(g,x0+mwbHash(i,1,21)*W0,HOR+22+mwbHash(i,2,21)*720,20+mwbHash(i,3,21)*60,10+mwbHash(i,4,21)*24,mwbHash(i,5,21)>0.55?"170,160,60":"14,28,22",0.3);
    for(let i=0;i<3200;i++){ const x=x0+mwbHash(i,1,41)*W0, y=HOR+26+mwbHash(i,2,41)*700, art=mwbHash(i,3,41); g.fillStyle=art<0.6?"#3c5a2c":art<0.9?"#6f8236":art<0.95?"#c9b45a":"#b9b2a0"; g.fillRect(Math.floor(x),Math.floor(y),art<0.9?1:2,art<0.9?3:2); }
    // Graben zwischen den Burgen (Wasser), weitet sich nach vorn
    const ufer=(s)=>{ const L=[]; for(let y=20;y<=520;y+=20){ const br=16+(y-20)*0.19+Math.sin(y/37+s)*7; L.push([s*br+Math.sin(y/90)*22,y]); } return L; };
    const l=ufer(-1), r=ufer(1);
    const fluss=(pad,farbe)=>{ g.fillStyle=farbe; g.beginPath(); l.forEach((p,i)=>g[i?"lineTo":"moveTo"](p[0]-pad,p[1])); r.slice().reverse().forEach(p=>g.lineTo(p[0]+pad,p[1])); g.closePath(); g.fill(); };
    fluss(12,"#4a3a2a"); fluss(6,"#6b563a"); fluss(0,"#27486a");
    for(let i=0;i<220;i++){ const y=24+mwbHash(i,1,61)*490, br=12+(y-20)*0.17, x=Math.sin(y/90)*22+(mwbHash(i,2,61)-0.5)*2*br; g.fillStyle=mwbHash(i,3,61)>0.8?"#cfe4ff":"#5f8fc4"; g.fillRect(Math.floor(x),Math.floor(y),6+mwbHash(i,4,61)*10,2); }
    g.restore();
    const gr2=g.createLinearGradient(0,HOR,0,HOR+180); gr2.addColorStop(0,"rgba(120,74,110,.92)"); gr2.addColorStop(1,"rgba(120,74,110,0)"); g.fillStyle=gr2; g.fillRect(x0,HOR+20,W0,180);
    for(let i=0;i<320;i++){ const x=x0+mwbHash(i,1,71)*W0, y=HOR+26+mwbHash(i,2,71)*22-8, im=mwbBild(["b1","b2","b3"][i%3]), f=0.55+mwbHash(i,3,71)*0.4; g.filter="brightness(.42) saturate(.6)"; g.drawImage(im,x,y-im.height*f,im.width*f,im.height*f); g.filter="none"; }
    const baum=(x,y,f,i,filt)=>{ const im=mwbBild(["b1","b2","b3"][i%3]); mwbGlut(g,x,y,16*f,7*f,"10,8,20",0.45); g.filter=filt; g.drawImage(im,Math.round(x-im.width*f/2),Math.round(y-im.height*f+3),Math.round(im.width*f),Math.round(im.height*f)); g.filter="none"; };
    for(const [x,y,f] of [[-820,-40,1.5],[-740,30,1.9],[-660,-70,1.3],[-890,130,2.1],[-760,250,2.0],[-590,-90,1.1],[800,-60,1.5],[720,10,1.8],[640,-90,1.2],[880,110,2.1],[760,240,1.9],[560,-100,1.0],[-1010,60,2.2],[1020,40,2.2],[-30,-110,0.9],[36,-112,0.8]])baum(x,y,f,Math.abs(x|0),"brightness(.74) saturate(.8)");
    // Lager und Publikum am Rand
    const ding=(k,x,y,f)=>{ const im=mwbBild(k); if(!im)return; mwbGlut(g,x,y-3,im.width*f*0.5,im.width*f*0.22,"12,8,20",0.55); g.drawImage(im,Math.round(x-im.width*f/2),Math.round(y-im.height*f),Math.round(im.width*f),Math.round(im.height*f)); };
    ding("zelt",-600,110,1.2); ding("zelt",610,120,1.1); ding("kisten",-520,200,0.9); ding("faesser",535,205,0.9);
    ding("volk_a",-545,135,1.2); ding("volk_b",-470,235,1.25); ding("volk_b",500,140,1.2); ding("volk_a",430,240,1.25);
    ding("feuer",-80,205,0.7); ding("fackel",-132,75,1.0); ding("fackel",132,75,1.0);
    return c;
  }

  // ---------------- Wurfgut: je Burg eigene Bilder, gleiche Wirkung ----------------
  function mwbWaffenBauen(){
    const bau=(w,h,mal)=>{
      const c=mwbCanvas(w+2,h+2), q=c.getContext("2d"), roh=mwbCanvas(w,h), r=roh.getContext("2d");
      mal((x,y,bw,bh,f)=>{ r.fillStyle=f; r.fillRect(x,y,bw,bh); });
      const um=mwbPixel(mwbKopie(roh),(a,i)=>{ a[i]=18; a[i+1]=10; a[i+2]=14; a[i+3]=255; });
      q.imageSmoothingEnabled=false; for(const [dx,dy] of [[0,1],[2,1],[1,0],[1,2]])q.drawImage(um,dx,dy); q.drawImage(roh,1,1); return c;
    };
    const rad=bau(17,17,(R)=>{ for(const [x,y,w,h] of [[7,0,3,3],[7,14,3,3],[0,7,3,3],[14,7,3,3],[2,2,3,3],[12,2,3,3],[2,12,3,3],[12,12,3,3]])R(x,y,w,h,"#9c6c1e");
      R(4,3,9,11,"#d9a441"); R(3,4,11,9,"#d9a441"); R(5,4,5,2,"#f6dc96"); R(6,6,5,5,"#5a3c10"); R(7,7,3,3,"#2a1a06"); });
    const kessel=bau(18,15,(R)=>{ R(1,2,16,2,"#d9a441"); R(2,4,14,7,"#8a5e22"); R(3,11,12,2,"#6a4618"); R(5,13,8,1,"#4a3010"); R(3,5,2,5,"#c99a4a"); R(0,5,2,3,"#f6dc96"); R(16,5,2,3,"#f6dc96"); R(3,0,12,3,"#f0a818"); R(5,0,6,1,"#ffe27a"); R(7,3,3,6,"#e8960c"); R(8,9,2,3,"#f7b52a"); });
    const messingfass=bau(14,18,(R)=>{ R(3,0,8,1,"#f6dc96"); R(2,1,10,2,"#d9a441"); R(1,3,12,12,"#b8842c"); R(2,15,10,2,"#8a5e18"); R(3,17,8,1,"#6a4712"); R(3,1,2,16,"#f0cc72"); R(7,3,1,12,"#7d5718"); R(10,3,1,12,"#7d5718"); R(1,4,12,2,"#a8542a"); R(1,12,12,2,"#a8542a"); R(2,4,3,1,"#e28a50"); R(2,12,3,1,"#e28a50"); });
    const wespen=bau(17,16,(R)=>{ R(4,3,9,10,"#b8842c"); R(3,5,11,6,"#d9a441"); R(5,1,7,2,"#8a5e18"); R(5,13,7,2,"#8a5e18"); R(6,6,5,4,"#2a1808"); R(7,7,3,2,"#ffb03a"); for(const [x,y] of [[0,2],[14,0],[15,9],[0,13]]){ R(x,y,2,2,"#d9a441"); R(x+1,y,1,2,"#fff0b0"); R(x,y-1,1,1,"#e8f4ff"); } });
    const rohr=bau(44,11,(R)=>{ R(2,1,40,9,"#a8542a"); R(2,1,40,2,"#e28a50"); R(2,8,40,2,"#6a2f14"); R(0,0,4,11,"#d9a441"); R(40,0,4,11,"#d9a441"); R(12,0,3,11,"#d9a441"); R(29,0,3,11,"#d9a441"); R(1,1,2,3,"#f6dc96"); });
    const knolle=bau(17,15,(R)=>{ R(4,2,9,11,"#4c6a2e"); R(2,4,13,7,"#5c7c36"); R(5,3,4,3,"#88a850"); R(6,9,6,3,"#35501f"); for(const [x,y,w,h] of [[8,0,2,3],[0,6,3,2],[14,6,3,2],[3,1,2,2],[12,1,2,2],[3,12,2,3],[12,12,2,3],[8,13,2,2]])R(x,y,w,h,"#e7d3a8"); });
    const harz=bau(18,15,(R)=>{ R(2,3,14,10,"#6a4a2a"); R(3,13,12,1,"#4a3018"); R(2,3,14,2,"#8a6a3a"); R(3,0,12,3,"#e8a01c"); R(5,0,5,1,"#ffd66a"); R(7,3,3,8,"#d68a10"); R(8,11,2,3,"#f0a820"); R(12,4,2,4,"#c97c10"); });
    const moorfass=bau(14,18,(R)=>{ R(3,0,8,1,"#8a7450"); R(2,1,10,2,"#6a5030"); R(1,3,12,12,"#57422a"); R(2,15,10,2,"#453422"); R(3,17,8,1,"#35281a"); R(1,4,12,2,"#2c4a22"); R(1,12,12,2,"#2c4a22"); R(2,2,5,3,"#5f8a34"); R(8,9,4,4,"#4a7228"); R(7,3,1,12,"#3a2a18"); });
    const korb=bau(17,16,(R)=>{ R(6,0,5,2,"#e8c058"); R(4,2,9,2,"#d9a83a"); R(3,4,11,3,"#efc654"); R(2,7,13,3,"#d69f30"); R(1,10,15,3,"#eabc48"); R(2,13,13,2,"#b9861f"); R(4,3,9,1,"#8a5e14"); R(3,6,11,1,"#8a5e14"); R(2,9,13,1,"#8a5e14"); R(1,12,15,1,"#8a5e14"); R(7,10,3,4,"#2a1808"); for(const [x,y] of [[0,2],[14,0],[15,7],[0,13]]){ R(x,y,2,2,"#1a1206"); R(x+1,y,1,2,"#ffd21a"); R(x,y-1,1,1,"#e8f4ff"); } });
    const stamm=bau(44,11,(R)=>{ R(2,1,40,9,"#7a5030"); R(2,1,40,2,"#9e6e40"); R(2,8,40,2,"#4e3018"); for(let x=5;x<40;x+=7){ R(x,3,4,1,"#5a3820"); R(x+2,6,3,1,"#5a3820"); } R(0,1,4,9,"#c99a60"); R(1,3,2,5,"#7a5030"); R(40,1,4,9,"#c99a60"); R(9,0,3,3,"#5f8a34"); R(28,0,4,2,"#5f8a34"); });
    return {uhr:{stein:rad,oel:kessel,fass:messingfass,bienen:wespen,balken:rohr}, dorn:{stein:knolle,oel:harz,fass:moorfass,bienen:korb,balken:stamm}};
  }
  function mwbWaffe(g,art,burg,x,y,f,dreh){
    const im=mwbGebacken.waffen[MWB_BURG[burg].art][art]; if(!im)return; const s=2.0*(f||1);
    g.save(); g.imageSmoothingEnabled=false; g.translate(Math.round(x),Math.round(y)); if(dreh)g.rotate(dreh); g.drawImage(im,-im.width*s/2,-im.height*s/2,im.width*s,im.height*s); g.restore();
  }

  // ---------------- Figuren ----------------
  const mwbSil=new WeakMap();
  function mwbSilhouette(im,farbe){
    let m=mwbSil.get(im); if(!m){ m=new Map(); mwbSil.set(im,m); }
    let c=m.get(farbe);
    if(!c){ c=mwbCanvas(im.naturalWidth,im.naturalHeight); const q=c.getContext("2d"); q.drawImage(im,0,0); q.globalCompositeOperation="source-in"; q.fillStyle=farbe; q.fillRect(0,0,c.width,c.height); m.set(farbe,c); }
    return c;
  }
  // o={art:"walk"|"angriff"|"treffer"|null, dir, frame, rot, streck, saum, silhouette, alpha}
  function mwbFigur(g,k,x,y,o){
    const u=k.u||k, z=pixelFigurBereit(u.n), FIG=o.hoch||MWB.FIG;
    g.save(); g.translate(Math.round(x),Math.round(y));
    if(o.rot){ g.translate(0,-26); g.rotate(o.rot); g.translate(0,26); }
    if(o.alpha!=null)g.globalAlpha*=o.alpha;
    let pb=null, dir=o.dir||"south", spiegel=false;
    if(z){
      const west={"south-west":"south-east","north-west":"north-east",west:"east"}[dir];
      if(west&&(o.art||!z.fig.r.includes(dir))){ dir=west; spiegel=true; }
      const basis=dir.startsWith("north")?"north":dir.startsWith("south")?"south":"east";
      if(o.art){ for(const d of [dir,basis]){ const def=z.fig.a&&z.fig.a[o.art]&&z.fig.a[o.art][d]; if(def){ pb=canyonPoseBild(z,o.art+"-"+d); if(pb&&pb.n>1)break; pb=null; } } }
      if(!pb)pb=canyonPoseBild(z,dir);
    }
    if(pb){
      const grund=pixelGrundBild(z), m=pb.e.mass, gm=grund.mass;
      const sk=Math.min(FIG/Math.max(1,gm.hoehe), FIG*1.1/Math.max(1,gm.breite));
      const f=pb.n>1?((((o.frame||0)|0)%pb.n)+pb.n)%pb.n:0;
      if(spiegel)g.scale(-1,1);
      if(o.streck)g.scale(2-o.streck,o.streck);
      const bild=(im,dx,dy,c)=>{ try{ g.drawImage(c||im,f*m.fw,0,m.fw,m.fh,-m.mitteX*sk+dx,-m.unten*sk+dy,m.fw*sk,m.fh*sk); }catch(e){} };
      g.imageSmoothingEnabled=false;
      if(o.silhouette)bild(pb.e.im,0,0,mwbSilhouette(pb.e.im,o.silhouette));
      else {
        if(o.saum){ const rand=mwbSilhouette(pb.e.im,"#0a0610"), s=mwbSilhouette(pb.e.im,o.saum);
          for(const [dx,dy] of [[3.2,0],[-3.2,0],[0,-3.2],[0,3.2],[2.3,2.3],[-2.3,-2.3],[2.3,-2.3],[-2.3,2.3]])bild(pb.e.im,dx,dy,rand);
          for(const [dx,dy] of [[2,0],[-2,0],[0,-2],[0,2],[1.4,1.4],[-1.4,-1.4],[1.4,-1.4],[-1.4,1.4]])bild(pb.e.im,dx,dy,s); }
        bild(pb.e.im,0,0);
      }
    } else {
      try{ g.scale(.9,.9); zeichneSprite(g,{n:u.n,id:u.id,vx:0,vy:-4,side:u.seite,hp:1,max:1},0,-24); }catch(e){}
    }
    g.restore();
  }

  // ---------------- eine Burg samt Besatzung ----------------
  const mwbWx=(x)=>MWB.X0+x*MWB.SX;
  const mwbFarben=()=>[css("--home")||"#F2A03D", css("--away")||"#45B0C9"];
  const mwbKopfZiel=(w)=>[mwbWx(w.x),0.45,Math.min(MWB.H,w.y)+1.1];
  // wo ein Werfer bzw. Schiri auf der Krone steht (lokal)
  const mwbObenX=(v)=>mwbKl(mwbWx(v.x),0.9,MWB.L-0.9);
  const mwbMeterSchnitt=(F)=>F.kletterer.length?F.kletterer.reduce((a,k)=>a+Math.max(0,k.y),0)/F.kletterer.length:0;
  const mwbKurz=(n)=>{ const w=String(n).split(/[\s-]+/).filter(x=>!/^(the|von|van|de|der|sir)$/i.test(x)); const t=(w[0]==="King"&&w[1])?w[1]:w[0]; return t.length>10?t.slice(0,9)+".":t; };
  function mwbStandSumme(F){ return Math.round(F.kletterer.reduce((a,k)=>a+Math.max(0,k.y),0)*10)/10; }
  function mwbZurWelt(b,p,schilder,q){ const w=mwbW(b,p); schilder.push(Object.assign({x:w[0],y:w[1]},q)); }

  function mwbBurgZeichnen(g,b,farbe,schilder){
    const F=MS.burgen[b], T=mwbGebacken.burgen[b], P=MWB, uhr=MWB_BURG[b].art==="uhr", t=rennT;
    g.save(); g.translate(MWB_BURG[b].spiegel?-P.ABSTAND:P.ABSTAND,0); if(MWB_BURG[b].spiegel)g.scale(-1,1);
    g.drawImage(T.hinten,-P.OX,-P.OY);
    if(uhr){ // Dampf
      for(const [x,z,s] of [[3.9,12.8,1],[11.8,12.9,2]])for(let i=0;i<5;i++){ const f=(t*0.35+i/5+s*0.3)%1, p=mwbP(x+f*0.8,-2.4,z+f*2.6); g.fillStyle="rgba(235,230,220,"+(0.4*(1-f))+")"; g.beginPath(); g.arc(p[0],p[1],5+f*14,0,7); g.fill(); }
    } else { // Gluehwuermchen
      for(let i=0;i<14;i++){ const p=mwbP(mwbHash(i,1,3)*P.L,0.6+mwbHash(i,2,3),1+mwbHash(i,3,3)*11); g.fillStyle="rgba(200,255,140,"+(0.4+0.4*Math.sin(t*3+i))+")"; g.fillRect(p[0]|0,p[1]|0,3,3); }
    }
    // Banner der Kletterer am Turm
    { const a=mwbP(-1.2,-1.0,13.4), oben=uhr?a[1]-82:a[1]-64; mwbLinie(g,[a[0],a[1]-30],[a[0],oben],"#241a1c",3); for(let i=0;i<36;i+=2){ const w=Math.sin(t*5+i*0.25)*2.4*i/36; g.fillStyle=farbe[b]; g.fillRect(a[0]+2+i,oben+w,2,22-i*0.35); g.fillStyle="rgba(0,0,0,.3)"; if(i%10<4)g.fillRect(a[0]+2+i,oben+w,2,22-i*0.35); } }

    // ----- oben: Werfer (Gegenseite) und Schiris, hinter den vorderen Zinnen
    const wuerfe=F.wuerfe||[], oben=[];
    const werfer=F.werfer;
    if(werfer){ const w=wuerfe.find(q=>q.von===werfer), plan=werfer.plan; oben.push({v:werfer,x:mwbObenX(werfer),schiri:false,w,plan}); }
    for(const s of F.schiris||[]){ oben.push({v:s,x:mwbObenX(s),schiri:true,w:wuerfe.find(q=>q.von===s),plan:s.plan}); }
    for(const q of oben){
      const ziel=q.w?q.w.ziel:q.plan&&q.plan.ziel, zx=ziel?mwbWx(ziel.x):q.x, dir=zx>q.x+0.7?"south-east":zx<q.x-0.7?"south-west":"south";
      const p=mwbP(q.x,-0.75,P.H);
      mwbGlut(g,p[0],p[1],17,8,"14,8,22",0.6);
      if(q.schiri){
        const key=q.w?"__schiri/south":"__schiri/south-east", im=mwbBild(key);
        if(im){ const h=im.naturalHeight, n=Math.max(1,Math.round(im.naturalWidth/h)), f=n>1?Math.floor(t*9)%n:0, s=P.FIG*1.15/h; g.save(); g.translate(p[0],p[1]); if(dir==="south-west")g.scale(-1,1); g.drawImage(im,f*h,0,h,h,-h*s/2,-h*s*0.86,h*s,h*s); g.restore(); }
      } else mwbFigur(g,q.v,p[0],p[1],{dir,saum:farbe[1-b],art:q.w||q.plan?"angriff":null,frame:q.w?4:1,rot:q.w?0.1:0});
    }
    g.drawImage(T.vorn,-P.OX,-P.OY);
    // Vorrat hinten auf dem Wehrgang: was noch da ist
    { const v=F.vorrat||{}; let dx=0; for(const art of ["stein","oel","fass","bienen","balken"]){ const n=Math.min(3,v[art]|0); for(let i=0;i<n;i++){ const p=mwbP(1.0+dx+i*0.5,-2.0,P.H+0.5); mwbWaffe(g,art,b,p[0],p[1],art==="balken"?0.5:0.55); } if(n)dx+=n*0.5+0.9; } }

    // Gegner-Marke: so hoch ist das andere Team im Schnitt
    { const andere=MS.burgen[1-b], h=mwbMeterSchnitt(andere);
      if(h>0.3){ g.save(); g.globalAlpha=0.45; mwbVieleck(g,[[0.3,0.04,h+0.2],[P.L-0.1,0.04,h+0.2],[P.L-0.1,0.04,h-0.2],[0.3,0.04,h-0.2]],farbe[1-b]); g.restore();
        const a=mwbP(0.3,0.05,h), z=mwbP(P.L-0.1,0.05,h); for(let i=0;i<26;i++){ const r=i/26; mwbLinie(g,[mwbLerp(a[0],z[0],r),mwbLerp(a[1],z[1],r)],[mwbLerp(a[0],z[0],r+0.02),mwbLerp(a[1],z[1],r+0.02)],"#0a0610",7); mwbLinie(g,[mwbLerp(a[0],z[0],r),mwbLerp(a[1],z[1],r)],[mwbLerp(a[0],z[0],r+0.02),mwbLerp(a[1],z[1],r+0.02)],farbe[1-b],5); }
        mwbZurWelt(b,[z[0]+4,z[1]+2],schilder,{text:"Gegner Ø "+mwbDe(h)+" m",farbe:farbe[1-b],art:"marke",anker:MWB_BURG[b].spiegel?"rechts":"links"}); } }
    // Absaetze bei 4 und 8 m
    for(const h of [4,8]){ mwbVieleck(g,[[0.4,0,h-0.3],[P.L+0.2,0,h-0.3],[P.L+0.2,0,h-1.1],[0.7,0,h-0.8]],"rgba(10,6,24,.3)"); for(let x=0.7;x<P.L-0.2;x+=3.7)mwbQuader(g,x,x+0.22,0,0.42,h-0.55,h-0.22,T.stein,{}); mwbQuader(g,0.3,P.L,0,0.55,h-0.22,h,uhr?T.messing:T.holz,{}); 
      const a=mwbP(0.3,0.57,h); mwbZurWelt(b,[a[0],a[1]-2],schilder,{text:h+" m",farbe:"#f4e6c4",art:"hoehe"}); }

    // ----- Kletterer: Schatten, Ring in Teamfarbe, Figur
    const orte=F.kletterer.map(k=>({x:mwbWx(k.x),y:0.3,z:Math.max(0,k.y)}));
    // Schattenring unter dem, was kommt
    for(const w of wuerfe){ const z=mwbKopfZiel(w), p=mwbP(z[0],0.03,z[2]-1.0), rx=Math.max(0.7,w.radius||0.7)*MWB.KX*1.1;
      g.save(); g.translate(p[0],p[1]); g.transform(1,0.5,0,1,0,0); g.fillStyle="rgba(6,2,10,.45)"; g.beginPath(); g.ellipse(0,0,rx,rx*0.62,0,0,7); g.fill(); g.setLineDash([7,4]); g.strokeStyle="rgba(26,6,4,.85)"; g.lineWidth=4; g.stroke(); g.strokeStyle="#ff5a3c"; g.lineWidth=2; g.stroke(); g.setLineDash([]); g.restore(); }
    g.save(); mwbVieleck(g,[[0,0,0],[P.L,0,0],[P.L,0,P.H],[0,0,P.H]],null); g.clip();
    F.kletterer.forEach((k,i)=>{ const o=orte[i], p=mwbP(o.x,o.y,o.z); mwbFigur(g,k,p[0]+8,p[1]+3,{dir:"north-east",silhouette:"#0c0618",alpha:0.4}); });
    g.restore();
    // Seil: eine Kette in Array-Reihenfolge, am oberen Ende am Haken
    const seil=(a,z,farbeS)=>{ const d=Math.hypot(a[0]-z[0],a[1]-z[1]); const L=[]; for(let i=0;i<=14;i++){ const r=i/14; L.push(mwbP(mwbLerp(a[0],z[0],r),mwbLerp(a[1],z[1],r),0)); }
      const pts=[]; for(let i=0;i<=14;i++){ const r=i/14, s=Math.sin(r*Math.PI); pts.push(mwbP(mwbLerp(a[2],z[2],r)+s*0.1,0.4,mwbLerp(a[3],z[3],r)-s*0.5)); }
      for(let i=1;i<pts.length;i++)mwbLinie(g,pts[i-1],pts[i],"#140b04",7); for(let i=1;i<pts.length;i++)mwbLinie(g,pts[i-1],pts[i],"#fff0c4",4); for(let i=1;i<pts.length;i+=2)mwbLinie(g,pts[i-1],pts[i],farbeS,4); };
    // Figuren von oben nach unten im Bild
    F.kletterer.map((k,i)=>({k,o:orte[i]})).sort((a,c)=>a.o.z-c.o.z).forEach(({k,o})=>{
      const p=mwbP(o.x,o.y,o.z);
      g.save(); g.translate(p[0],p[1]); g.scale(1,0.45); g.fillStyle=farbe[b]; g.globalAlpha=0.75; g.beginPath(); g.arc(0,0,17,0,7); g.fill(); g.globalAlpha=1; g.strokeStyle="#0a0610"; g.lineWidth=3; g.stroke(); g.restore();
      const zielt=wuerfe.some(w=>w.ziel===k), treffer=k.pause>0.4;
      mwbFigur(g,k,p[0],p[1],{dir:zielt?"north":"north-east",saum:farbe[b],art:treffer?"treffer":null,frame:2,rot:treffer?0.18:(k.id%2?0.08:-0.06),streck:zielt?0.92:1});
      if(k.oel>0){ mwbGlut(g,p[0],p[1]-24,26,30,"255,190,40",0.55); for(let j=0;j<5;j++){ g.fillStyle="rgba(200,140,20,.9)"; g.fillRect(p[0]-12+j*6,p[1]-30+((j*13)%34),3,7); } }
      if(zielt){ const x=p[0]+22, y=p[1]-P.FIG-4; g.fillStyle="#1a0604"; g.fillRect(x-7,y-15,14,28); g.fillStyle="#ffd25a"; g.fillRect(x-3,y-12,6,13); g.fillRect(x-3,y+4,6,6); }
      mwbZurWelt(b,[p[0],p[1]+13],schilder,{text:mwbKurz(k.u.n),farbe:farbe[b],art:"name"});
    });
    // Seil am Guertel, VOR den Figuren (wir sehen sie von hinten)
    const haengt=F.kletterer.map((k,i)=>({k,o:orte[i]})).filter(q=>!q.k.verletzt&&!q.k.ab);
    const huefte=(o)=>[o.x+0.02,0.3,o.x+0.02,o.z+0.95];
    const kette=(a,z)=>seil([a.x,0.3,a.x,a.z+0.95],[z.x,0.3,z.x,z.z+0.95],farbe[b]);
    for(let i=1;i<haengt.length;i++)kette(haengt[i-1].o,haengt[i].o);
    if(haengt.length){ const top=haengt.reduce((a,q)=>q.o.z>a.o.z?q:a,haengt[0]), hk=F.haken||{x:top.k.x,y:P.H}; kette(top.o,{x:mwbWx(hk.x),z:P.H-0.55}); const p=mwbP(mwbWx(hk.x),0.38,P.H-0.2); g.fillStyle="#14121a"; g.fillRect(p[0]-5,p[1]-5,11,11); g.fillStyle=uhr?"#f6dc96":"#d7dde6"; g.fillRect(p[0]-3,p[1]-3,7,7); }
    // Wurfgut im Flug: Bogen von der Krone zum Ziel
    for(const w of wuerfe){
      const q=oben.find(o=>o.v===w.von); if(!q)continue;
      const start=[q.x,-0.6,P.H+1.6], ziel=mwbKopfZiel(w), dauer=2.0, r=mwbKl(1-w.rest/dauer,0.05,0.95);
      const pos=(r)=>{ const k=[ziel[0],0.75,start[2]-0.4]; if(r<0.34){ const u=r/0.34; return [mwbLerp(start[0],k[0],u),mwbLerp(start[1],k[1],u),mwbLerp(start[2],k[2],u)+Math.sin(u*Math.PI)*0.6]; } const u=(r-0.34)/0.66; return [ziel[0],mwbLerp(k[1],ziel[1],u),mwbLerp(k[2],ziel[2],u*u)]; };
      for(let j=1;j<28;j++){ const c=mwbP(...pos(j/28)); if(j%2)continue; g.fillStyle="#1a0604"; g.fillRect(Math.round(c[0])-3,Math.round(c[1])-3,7,7); g.fillStyle=j/28<r?"#fff0c4":"#ff8a4c"; g.fillRect(Math.round(c[0])-2,Math.round(c[1])-2,5,5); }
      for(let j=1;j<=7;j++){ const rj=r-j*0.04; if(rj<0)break; const c=mwbP(...pos(rj)); g.fillStyle="rgba(255,226,180,"+(0.7-j*0.08)+")"; g.fillRect(Math.round(c[0])-4,Math.round(c[1])-4,9-j,9-j); }
      const c=mwbP(...pos(r)); mwbWaffe(g,w.art,b,c[0],c[1],w.art==="balken"?1:1.25,w.art==="stein"?0.5:w.art==="fass"?0.8:0.15);
    }
    // Namen oben
    for(const q of oben){ const p=mwbP(q.x,-0.75,P.H); mwbZurWelt(b,[p[0],p[1]-P.FIG-12],schilder,q.schiri?{text:"Schiri",farbe:"#f4f0e6",art:"schiri"}:{text:mwbKurz(q.v.u.n)+" wirft",farbe:farbe[1-b],art:"name"}); }
    mwbZurWelt(b,[mwbP(P.L*0.5,0.7,0)[0],mwbP(P.L*0.5,0.7,0)[1]+30],schilder,{text:MWB_BURG[b].name,farbe:farbe[b],art:"burg"});
    g.restore();
  }

  // ---------------- Kamera, Schrift, Kopfanzeige ----------------
  function mwbHudMasse(){
    let s=1; try{ const v=parseFloat(getComputedStyle(cv).getPropertyValue("--hud-skala")); if(v>0.3&&v<2)s=v; }catch(e){}
    let leiste=0, oben=0, kl=8, kr=8, hud=false;
    try{ const cb=cv.getBoundingClientRect();
      if(cb.height&&cb.width&&cv.parentElement){
        const fy=H/cb.height, fx=W/cb.width, mass=(sel)=>{ const e=document.querySelector(sel); if(!e||e.hidden)return null; const r=e.getBoundingClientRect(); return r.width&&r.height&&r.bottom>cb.top&&r.top<cb.bottom?r:null; };
        for(const k of cv.parentElement.querySelectorAll(":scope > .ctrl")){ const kb=k.getBoundingClientRect(); if(kb.height&&kb.top>cb.top+cb.height*0.5&&kb.top<cb.bottom)leiste=Math.max(leiste,(cb.bottom-kb.top)*fy); }
        for(const sel of ["#bbug",".oly-hud-erlebnis .hud.sb"]){ const b=mass(sel); if(b&&b.top<cb.top+cb.height*0.4){ oben=Math.max(oben,(b.bottom-cb.top)*fy); if(sel!=="#bbug")hud=true; } }
        const l=mass(".oly-hud-erlebnis .kol.l"), r=mass(".oly-hud-erlebnis .kol.r");
        if(l)kl=Math.max(kl,(l.right-cb.left)*fx+4); if(r)kr=Math.max(kr,(cb.right-r.left)*fx+4);
      }
    }catch(e){}
    return {s, leiste, kl, kr, hud, oben:Math.round(Math.max(oben+6,(hud?10:96)*s)), unten:Math.round(4*s+leiste)};
  }
  // beide Burgen ganz im Bild
  function mwbKamera(M){
    const x0=-485, x1=485, y0=-345, y1=166;
    const l=M.kl+4, r=W-M.kr-4, t=M.oben, b=H-M.unten;
    const z=mwbKl(Math.min((r-l)/(x1-x0),(b-t)/(y1-y0)),0.5,2.6);
    return {x:(x0+x1)/2-((l+r)/2-W/2)/z, y:(y0+y1)/2-((t+b)/2-H/2)/z, z};
  }
  function mwbKasten(x,y,w,h,r,fuell,rand,breite){ ctx.beginPath(); ctx.roundRect(x,y,w,h,r); ctx.fillStyle=fuell; ctx.fill(); if(rand){ ctx.strokeStyle=rand; ctx.lineWidth=breite||1; ctx.stroke(); } }
  function mwbText(t,x,y,px,farbe,align,gewicht,schrift){
    setzeFont(ctx,(gewicht||700)+" "+Math.round(px)+"px "+(schrift||"'Barlow Condensed',sans-serif")); ctx.fillStyle=farbe; ctx.textAlign=align||"left"; ctx.textBaseline="middle"; ctx.fillText(String(t),x,y);
  }
  function mwbSchilder(M,schilder,kam){
    const s=M.s, gesetzt=[];
    const rang={burg:0,marke:1,hoehe:2,schiri:3,name:4};
    for(const q of schilder.map(t=>({...t,x:(t.x-kam.x)*kam.z+W/2,y:(t.y-kam.y)*kam.z+H/2})).sort((a,c)=>rang[a.art]-rang[c.art]||c.y-a.y)){
      const px=(q.art==="burg"?15:q.art==="name"?13:12)*s; setzeFont(ctx,"700 "+Math.round(px)+"px 'Barlow Condensed',sans-serif");
      const w=ctx.measureText(q.text).width+px*0.9, h=px*1.35;
      let x=q.anker==="links"?q.x+w/2:q.anker==="rechts"?q.x-w/2:q.x; x=mwbKl(x,M.kl+w/2+2,W-M.kr-w/2-2);
      let y=mwbKl(q.y,M.oben+h/2,H-M.unten-h/2);
      for(let i=0;i<8;i++){ const o=gesetzt.find(o=>Math.abs(o.x-x)<(o.w+w)/2+2&&Math.abs(o.y-y)<(o.h+h)/2+1); if(!o)break; y=o.y+(y>=o.y?1:-1)*((o.h+h)/2+2); }
      y=mwbKl(y,M.oben+h/2,H-M.unten-h/2);
      gesetzt.push({x,y,w,h});
      const voll=q.art==="name"||q.art==="burg";
      mwbKasten(x-w/2,y-h/2,w,h,h*0.28,voll?q.farbe:"rgba(10,12,20,.86)",q.art==="burg"?"#0a0610":q.farbe,q.art==="burg"?3:1);
      mwbText(q.text,x,y+1,px,voll?"#140d05":q.farbe,"center");
    }
  }
  // Kopfanzeige (nur ohne das Arena-HUD): beide Hoehenmeter und der Abstand
  function mwbKopfanzeige(M,farbe){
    if(M.hud)return;
    const s=M.s, st=[mwbStandSumme(MS.burgen[0]),mwbStandSumme(MS.burgen[1])], d=Math.round((st[0]-st[1])*10)/10, w=780*s, x=W/2-w/2, y=10*s, h=74*s;
    mwbKasten(x,y,w,h,10*s,"rgba(10,11,20,.92)","rgba(240,195,90,.6)");
    for(const b of [0,1]){ const links=b===0, ax=links?x+16*s:x+w-16*s;
      let px=18*s; setzeFont(ctx,"400 "+Math.round(px)+"px RaniraSeason,serif"); const bn=ctx.measureText(hudSeitenName(b)).width, max=w/2-200*s; if(bn>max)px*=max/bn;
      mwbText(hudSeitenName(b),ax,y+26*s,px,farbe[b],links?"left":"right",400,"RaniraSeason,serif");
      mwbText(MWB_BURG[b].name,ax,y+52*s,15*s,"#c9c2b0",links?"left":"right");
      mwbText(mwbDe(st[b])+" m",links?x+w/2-66*s:x+w/2+66*s,y+38*s,40*s,farbe[b],links?"right":"left"); }
    mwbText(Math.floor((90-MS.t)/60)+":"+String(Math.floor((90-MS.t)%60)).padStart(2,"0"),W/2,y+20*s,20*s,"#f6f1e4","center");
    mwbText(Math.abs(d)<0.05?"Gleichauf":(d>0?"◀ ":"")+mwbDe(Math.abs(d))+" m"+(d<0?" ▶":""),W/2,y+52*s,22*s,Math.abs(d)<0.05?"#f6f1e4":farbe[d>0?0:1],"center");
  }

  function mauersturmZeichnen(){
    if(!MS||!MS.burgen)return;
    mwbBilderLaden();
    if(cv.dataset.mwb!=="1"){ cv.dataset.mwb="1"; cv.title="Mauersturm: Beide Teams klettern gleichzeitig an ihrer Burg. Oben werfen ein Gegner und die Schiris. Es zählen nur Höhenmeter."; }
    ctx.save(); ctx.imageSmoothingEnabled=false; ctx.fillStyle="#171a30"; ctx.fillRect(0,0,W,H);
    if(!mwbGebacken&&mwbAlleDa()){ const stein=mwbSteinBauen(); mwbGebacken={land:mwbLandBacken(), burgen:[mwbBurgBacken("uhr",stein.uhr),mwbBurgBacken("dorn",stein.dorn)], waffen:mwbWaffenBauen()}; }
    if(!mwbGebacken){ ctx.restore(); return; }
    const farbe=mwbFarben(), M=mwbHudMasse(), kam=mwbKamera(M), schilder=[];
    ctx.save();
    ctx.translate(W/2,H/2); ctx.scale(kam.z,kam.z); ctx.translate(-kam.x,-kam.y);
    ctx.drawImage(mwbGebacken.land,MWB_LAND.x0,MWB_LAND.y0);
    mwbBurgZeichnen(ctx,0,farbe,schilder);
    mwbBurgZeichnen(ctx,1,farbe,schilder);
    ctx.restore();
    const vg=ctx.createRadialGradient(W/2,H*0.52,H*0.45,W/2,H*0.52,W*0.62); vg.addColorStop(0,"rgba(10,8,24,0)"); vg.addColorStop(1,"rgba(10,8,24,.45)"); ctx.fillStyle=vg; ctx.fillRect(0,0,W,H);
    mwbSchilder(M,schilder,kam);
    mwbKopfanzeige(M,farbe);
    ctx.restore();
  }

  // ---------------- Standbild (nur Sichtung/Test): nachgestellter Zustand nach der Schnittstelle, aus den aufgestellten Spielern ----------------
  function mwbProbeStand(k){
    const teams=[0,1].map(s=>LAEUFER.filter(u=>u.seite===s).slice(0,k));
    const schiris=k>=5?2:k>=3?1:0;
    const hoehen=[[9.3,7.6,6.0,4.3,2.1],[7.4,5.9,4.2,2.8,1.0]];
    const burgen=[0,1].map(b=>{
      const n=teams[b].length-1;
      const hs=n===1?[b?5.2:7.1]:hoehen[b].slice(5-n);
      const kletterer=teams[b].slice(0,n).map((u,i)=>({u,id:b*10+i,x:n===1?2.1:i*(4.0/Math.max(1,n-1)),y:hs[i],spur:i,pause:0,oel:0,verletzt:false}));
      const gegner=teams[1-b][teams[1-b].length-1];
      const werfer={u:gegner,id:b*10+9,x:n>1?1.5:2.1,y:12,lad:0,plan:null};
      const sch=Array.from({length:schiris},(_,i)=>({u:{n:"Schiri",seite:-1},id:-(b+1)*10-i,x:schiris===1?3.4:(i?3.9:0.2),y:12,lad:1,plan:null}));
      return {seite:b,kletterer,werfer,schiris:sch,vorrat:{stein:3,oel:1,fass:1,bienen:2,balken:1},wuerfe:[],haken:{x:kletterer[0].x,y:12}};
    });
    burgen.forEach((F,b)=>{
      const ziel=F.kletterer[Math.min(F.kletterer.length-1,b?0:1)];
      F.wuerfe.push({von:F.werfer,ziel,art:b?"oel":"stein",radius:b?0.8:0.6,x:ziel.x,y:ziel.y,rest:b?0.55:0.7});
      if(F.schiris.length){ const z2=F.kletterer[F.kletterer.length-1]; F.wuerfe.push({von:F.schiris[F.schiris.length-1],ziel:z2,art:"fass",radius:1.1,x:z2.x,y:z2.y,rest:0.8}); }
    });
    return {t:38,burgen,probe:true};
  }
  function sondenMauersturmBuehne(){ return {
    mauersturmStandbild:(k)=>{ MS=mwbProbeStand(k||6); bahnMauersturmAktiv=true; rennT=38; mauersturmZeichnen(); return !!mwbGebacken; },
  }; }
  // </hash-aus>
