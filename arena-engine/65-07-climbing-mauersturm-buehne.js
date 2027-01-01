  // <hash-aus> CLIMBING MAUERSTURM -- BUEHNE ZWEI BURGEN (30.12.): beide Teams klettern gleichzeitig, jedes an seiner Burg. Links die
  // Uhrwerkfestung (Messing, Zahnraeder, Dampf), rechts die Dornenburg (Wurzeln, Ranken); oben auf jeder Burg steht ein Werfer der
  // Gegenseite und 0 bis 2 Schiris. REINE ANZEIGE zur Schnittstelle /mnt/project-files/mauersturm/schnittstelle-zwei-burgen.md:
  // liest MS.burgen[b] {kletterer, werfer, schiris, seil, wuerfe}, kein rr(), kein Feld an Objekten der Rechnung.
  // RAEUME: Welt in Weltpixeln; jede Burg hat eine eigene lokale Raute P(x,y,z) (x entlang der Mauer, y davor, z Hoehe in m), die rechte
  // wird normal gezeichnet ("\"), die linke gespiegelt ("/") -- so stehen beide Mauern einander gegenueber.
  const MWB=({PPM:24, EX:54, EY:13, DX:19, DY:15, FIG:120, L:13, H:12, X0:1.2, SX:2.65, ABSTAND:104, BW:1180, BH:840, OX:260, OY:520, TR:30, FUSS:232});   // L, SX, FIG richten sich nach der Teamgroesse (mwbLayout)
  // Kleine Teams: kuerzere Mauer und groessere Figuren, damit niemand verloren wirkt
  function mwbLayout(n){ const g=n<=1?[10.5,2.1,165,170,2.6]:n<=3?[12,2.4,140,200,0.8]:[13,2.65,120,232,0]; MWB.L=g[0]; MWB.SX=g[1]; MWB.FIG=g[2]; MWB.FUSS=g[3]; MWB.VERSATZ=g[4]; }   // VERSATZ: Werfer rueckt entlang der Krone, damit er ganz im Bild bleibt
  const mwbP=(x,y,z)=>[x*MWB.EX-y*MWB.DX, x*MWB.EY+y*MWB.DY-(z||0)*MWB.PPM];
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
    volk_a:"tdm/publikum_sitz_a.png", volk_b:"tdm/publikum_sitz_b.png", jubel:"tdm/publikum_jubel_a.png", jubel_b:"tdm/publikum_jubel_b.png",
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
    const c=mwbP(cx,cy,0), rx=r*MWB.TR, ry=rx*0.42, h=(z1-z0)*MWB.PPM;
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
    g.save(); g.translate(x,y); g.scale(0.66,1); g.rotate(dreh||0);
    g.beginPath();
    for(let i=0;i<zaehne*4;i++){ const w=i/(zaehne*4)*6.28319, rr2=(i%4<2)?r:r*0.8; g[i?"lineTo":"moveTo"](Math.cos(w)*rr2,Math.sin(w)*rr2); }
    g.closePath(); g.fillStyle=dunkel; g.fill(); g.lineWidth=2.5; g.strokeStyle="#1d0f06"; g.stroke();
    g.beginPath(); g.arc(0,0,r*0.62,0,7); g.fillStyle=farbe; g.fill(); g.stroke();
    for(let i=0;i<4;i++){ const w=i*1.5708; g.fillStyle=dunkel; g.beginPath(); g.ellipse(Math.cos(w)*r*0.36,Math.sin(w)*r*0.36,r*0.13,r*0.13,0,0,7); g.fill(); }
    g.beginPath(); g.arc(0,0,r*0.15,0,7); g.fillStyle="#ffd98a"; g.fill(); g.stroke();
    g.restore();
  }
  // Wurzel/Ranke: dicke, sich verjuengende Linie mit Dornen und Blaettern, in Flaechenkoordinaten
  function mwbRanke(g,pts,w0,w1,saat,schlicht){   // schlicht: nur Holz und wenige Dornen (ruhige Mauerflaeche, Chris 30.12.)
    const n=pts.length-1;
    for(const [farbe,plus] of [["#14100a",3],["#4a3522",0],["#6b5031",-3]]){
      for(let i=0;i<n;i++){ const b=mwbLerp(w0,w1,i/n)+plus; if(b<1)continue; g.strokeStyle=farbe; g.lineWidth=b; g.lineCap="round"; g.beginPath(); g.moveTo(pts[i][0],pts[i][1]); g.lineTo(pts[i+1][0],pts[i+1][1]); g.stroke(); }
    }
    for(let i=1;i<n;i++){
      if(schlicht&&i%5!==2)continue;
      const [x,y]=pts[i], s=mwbHash(i,saat,5)>0.5?1:-1, b=mwbLerp(w0,w1,i/n);
      g.fillStyle="#e7d3a8"; g.beginPath(); g.moveTo(x+s*b*0.45,y-3); g.lineTo(x+s*(b*0.45+9),y-7); g.lineTo(x+s*b*0.45,y+3); g.fill();
      if(!schlicht&&mwbHash(i,saat,6)>0.45){ g.fillStyle=mwbHash(i,saat,7)>0.5?"#4f8a35":"#70a43c"; g.beginPath(); g.ellipse(x-s*(b*0.55+4),y+2,7,4,s*0.5,0,7); g.fill(); }
      if(!schlicht&&mwbHash(i,saat,8)>0.85){ g.fillStyle="#e0455f"; g.beginPath(); g.arc(x-s*4,y-5,4,0,7); g.fill(); g.fillStyle="#ffd36a"; g.fillRect(x-s*4-1,y-6,2,2); }
    }
  }
  const mwbKurve=(von,bis,n,wellen,amp,saat)=>{ const L=[]; for(let i=0;i<=n;i++){ const r=i/n; L.push([mwbLerp(von[0],bis[0],r)+Math.sin(r*wellen+saat)*amp*(0.3+r*0.7), mwbLerp(von[1],bis[1],r)+Math.cos(r*wellen*1.3+saat)*amp*0.4]); } return L; };

  // Blattbueschel mit hoechstens einer Bluete (Rand und Krone der Dornenburg)
  function mwbBueschel(g,x,y,r,saat,bluete){
    for(let i=0;i<26;i++){ const a=mwbHash(i,1,saat)*6.28, d=Math.sqrt(mwbHash(i,2,saat))*r; g.fillStyle=["#24421f","#35602a","#4b7d33"][(mwbHash(i,3,saat)*3)|0]; g.beginPath(); g.ellipse(x+Math.cos(a)*d,y+Math.sin(a)*d*0.6,8,5,mwbHash(i,4,saat)*3,0,7); g.fill(); }
    if(bluete){ g.fillStyle="#e0455f"; g.beginPath(); g.arc(x+4,y-3,5,0,7); g.fill(); g.fillStyle="#ffd36a"; g.fillRect(x+3,y-4,3,3); }
  }
  function mwbDorn(g,a,b,breite){
    const dx=b[0]-a[0], dy=b[1]-a[1], l=Math.hypot(dx,dy)||1, nx=-dy/l*breite/2, ny=dx/l*breite/2;
    g.beginPath(); g.moveTo(a[0]+nx,a[1]+ny); g.lineTo(b[0],b[1]); g.lineTo(a[0]-nx,a[1]-ny); g.closePath(); g.fillStyle="#d9c393"; g.fill(); g.strokeStyle="#160f08"; g.lineWidth=2; g.stroke();
  }
  // dicker geflochtener Wurzelwulst entlang der Mauer
  function mwbWulst(g,z,y,saat){
    for(let k=0;k<2;k++){ const pts=[]; for(let i=0;i<=40;i++){ const x=-0.2+i/40*(MWB.L+0.5); pts.push(mwbP(x,y,z+Math.sin(x*2.3+k*3.1)*0.2)); } mwbRanke(g,pts,13,11,saat+k); }
  }
  // Krone aus verschlungenen Wurzelspitzen: unregelmaessiger Umriss statt Zinnen
  function mwbDornKrone(g,y,z,gross,saat){
    for(let x=0.2,i=0;x<MWB.L-0.1;x+=0.75,i++){
      const h=(0.45+mwbHash(i,1,saat)*1.05)*gross, neig=(mwbHash(i,2,saat)-0.5)*1.1, a=mwbP(x,y,z), m=mwbP(x+neig*0.3,y,z+h*0.7), b=mwbP(x+neig,y,z+h);
      mwbRanke(g,[a,[(a[0]+m[0])/2+4,(a[1]+m[1])/2],m,b],11*gross+3,3,saat+i);
      mwbDorn(g,m,[m[0]+(i%2?14:-14)*gross,m[1]-8*gross],6*gross);
      mwbDorn(g,b,[b[0]+neig*8,b[1]-12*gross],5*gross);
    }
  }
  // Uhrwerk: grosse Zahnraeder auf der Wand, drehen sich (ineinandergreifend gegenlaeufig)
  const MWB_RAEDER=Object.freeze([[1.0,2.4,1.55,13,1],[3.05,1.2,0.85,9,-1.6],[11.6,7.0,1.75,15,1],[9.8,8.6,0.95,9,-1.7],[6.2,10.5,1.35,12,-0.8],[7.7,9.6,0.6,8,1.9]]);
  function mwbRaederZeichnen(g,t){
    mwbFlaeche(g,null,[0,0,MWB.H],[1,0,0],[0,0,-1],MWB.L,MWB.H,{mal:(q,ww,hh,s)=>{ for(const [x,y,r,z,v] of MWB_RAEDER)if(x+r<MWB.L+0.2)mwbZahnrad(q,x*s,y*s,r*s,z,t*v*0.7,"#e0aa46","#9c6c1e"); }});
  }

  // ---------------- die Burgen: je einmal gebacken ----------------
  function mwbSteinBauen(){
    const roh=mwbKopie(mwbBild("stein")), rg=roh.getContext("2d");
    try{ const d=rg.getImageData(0,0,256,256), a=d.data, q=new Uint8ClampedArray(a);
      for(let y=0;y<256;y++)for(let x=0;x<256;x++){ const i=(y*256+x)*4; if(q[i]>q[i+1]*1.3+6){ for(const dx of [128,64,192,96,160,32]){ const j=(y*256+((x+dx)%256))*4; if(!(q[j]>q[j+1]*1.3+6)){ a[i]=q[j]; a[i+1]=q[j+1]; a[i+2]=q[j+2]; break; } } } }
      rg.putImageData(d,0,0);
    }catch(e){}
    const t=(fr,fg,fb,pr,pg,pb)=>mwbPixel(mwbKopie(roh,128,128),(a,i)=>{ const l=(a[i]+a[i+1]+a[i+2])/3; a[i]=mwbKl(l*fr+(a[i]-l)*0.6+pr,0,255); a[i+1]=mwbKl(l*fg+(a[i+1]-l)*0.6+pg,0,255); a[i+2]=mwbKl(l*fb+(a[i+2]-l)*0.6+pb,0,255); });
    return {uhr:t(1.34,1.05,0.66,26,10,0), dorn:t(0.66,0.84,0.80,6,15,17)};
  }
  function mwbBurgBacken(art,stein){
    const c=mwbCanvas(MWB.BW,MWB.BH), g=c.getContext("2d"); g.translate(MWB.OX,MWB.OY);
    const uhr=art==="uhr", L=MWB.L, H=MWB.H;
    const holz=mwbCanvas(64,64), h=holz.getContext("2d");
    for(let y=0;y<64;y+=8){ h.fillStyle=uhr?["#8a5a2e","#7a4f28","#94643a","#83552d"][(y/8)%4]:["#5a4026","#4c361f","#644a2c","#533b23"][(y/8)%4]; h.fillRect(0,y,64,8); h.fillStyle="#2a1a10"; h.fillRect(0,y+7,64,1); h.fillStyle=uhr?"#c99a55":"#7c6038"; h.fillRect(0,y,64,1); }
    const messing=mwbCanvas(32,32), m=messing.getContext("2d"); m.fillStyle="#b8842c"; m.fillRect(0,0,32,32); m.fillStyle="#e0b455"; m.fillRect(0,0,32,3); m.fillStyle="#7d5718"; m.fillRect(0,29,32,3); m.fillStyle="#f4d488"; m.fillRect(6,12,3,3); m.fillRect(22,12,3,3); m.fillStyle="#6a4712"; m.fillRect(6,15,3,1); m.fillRect(22,15,3,1);
    // heller Stein fuer die Oberkante der Dornenburg: die Mauerlinie muss gegen Himmel und Wiese lesbar sein
    const hell=mwbCanvas(32,32), he=hell.getContext("2d"); he.fillStyle="#b9c6c0"; he.fillRect(0,0,32,32); he.fillStyle="#dbe6dc"; he.fillRect(0,0,32,4); he.fillStyle="#55655f"; he.fillRect(0,28,32,4); he.fillRect(0,0,2,32);
    const zinne=(x0,x1,y0,y1,z0,z1,tex,opt)=>mwbQuader(g,x0,x1,y0,y1,z0,z1,tex,opt);
    const glut=mwbGlut;
    // Felssockel: die Mauer steht auf einem Felsen mit waagrechtem Fuss, so fuellt die Burg auch den unteren Bildteil
    { const oben=[mwbP(-1.9,0,0)]; for(let x=0;x<=L+0.01;x+=L/12)oben.push(mwbP(x,0.65,0)); const ende=mwbP(L+0.35,0,0), F=MWB.FUSS, pts=oben.concat([[ende[0]+4,ende[1]-4],[ende[0]+16,F-4]]);
      const x0=oben[0][0]+34, x1=ende[0]+16; for(let i=13;i>=0;i--)pts.push([mwbLerp(x0,x1,i/14),F+(mwbHash(i,1,91)-0.5)*16]);
      const weg=()=>{ g.beginPath(); pts.forEach((p,i)=>g[i?"lineTo":"moveTo"](p[0],p[1])); g.closePath(); };
      g.save(); weg(); g.clip();
      g.fillStyle=uhr?"#4a3836":"#2f423a"; g.fillRect(-200,-60,1200,F+100);
      // gewachsener Fels: versetzte, unregelmaessige Brocken mit Licht oben und Schatten unten
      const toene=uhr?["#6e554a","#5d4740","#7c6152","#53403c"]:["#4c6252","#3e5347","#58705a","#364a42"];
      for(let zeile=0,y=-50;y<F+30;zeile++,y+=30)for(let i=0,x=-170+(zeile%2)*26;x<x1+30;i++){
        const w=30+mwbHash(i,zeile,92)*42, h=34+mwbHash(i,zeile,94)*16, j=(k)=>(mwbHash(i*7+k,zeile,95)-0.5)*14;
        const e=[[x+j(1),y+10+j(2)],[x+w*0.45+j(3),y+j(4)],[x+w+j(5),y+8+j(6)],[x+w*0.92+j(7),y+h+j(8)],[x+w*0.3+j(9),y+h+6+j(10)],[x+j(11),y+h*0.7+j(12)]];
        g.fillStyle=toene[(mwbHash(i,zeile,96)*4)|0]; g.beginPath(); e.forEach((p,n)=>g[n?"lineTo":"moveTo"](p[0],p[1])); g.closePath(); g.fill();
        mwbLinie(g,e[0],e[1],"rgba(255,226,196,.28)",3); mwbLinie(g,e[1],e[2],"rgba(255,226,196,.18)",3); mwbLinie(g,e[3],e[4],"rgba(8,4,14,.55)",3); mwbLinie(g,e[4],e[5],"rgba(8,4,14,.5)",2);
        x+=w-3;
      }
      for(let i=0;i<60;i++){ const x=mwbLerp(oben[0][0],x1,mwbHash(i,1,97)), y=x*MWB.EY/MWB.EX+12+mwbHash(i,2,97)*22; g.fillStyle=mwbHash(i,3,97)>0.5?"#587a34":"#35542c"; g.fillRect(x|0,y|0,6+mwbHash(i,4,97)*14|0,3); }
      const gr=g.createLinearGradient(0,0,0,F); gr.addColorStop(0,"rgba(10,6,18,0)"); gr.addColorStop(1,"rgba(10,6,18,.42)"); g.fillStyle=gr; g.fillRect(-200,-60,1200,F+100);
      g.restore(); weg(); g.strokeStyle="rgba(12,8,16,.85)"; g.lineWidth=2; g.stroke();
      for(let i=0;i<90;i++){ const r=mwbHash(i,1,93), x=mwbLerp(x0,x1,r), y=F+(mwbHash(i,2,93)-0.5)*12; g.fillStyle=mwbHash(i,3,93)>0.5?"#4f7030":"#2f4a26"; g.fillRect(x|0,(y-5)|0,3,8+mwbHash(i,4,93)*5|0); }
    }
    // Schatten der Burg auf dem Boden
    mwbVieleck(g,[[-0.6,0,0],[L,0,0],[L+1.2,1.4,0],[0,1.6,0]],"rgba(8,6,20,.45)");
    // Mauerflaeche mit Schmuck in Wandkoordinaten (s=28 je m, u entlang, v von oben)
    mwbFlaeche(g,stein,[0,0,H],[1,0,0],[0,0,-1],L,H,{mal:(q,ww,hh,s)=>{
      for(let i=0;i<70;i++){ const x=mwbHash(i,1,5)*ww, y=mwbHash(i,2,5)*hh, r=8+mwbHash(i,3,5)*34, hell=mwbHash(i,4,5)>0.6; glut(q,x,y,r,r*0.7,hell?"255,214,160":"20,14,30",hell?0.14:0.24); }
      if(uhr){
        // Messingbaender mit Nieten, grosse Zahnraeder, Kupferrohre
        for(const v of [0.6*s, 4.35*s, 8.35*s]){ q.fillStyle="#1d0f06"; q.fillRect(0,v-7,ww,14); q.fillStyle="#b8842c"; q.fillRect(0,v-5,ww,10); q.fillStyle="#e8bf62"; q.fillRect(0,v-5,ww,2); for(let x=8;x<ww;x+=22){ q.fillStyle="#f6dc96"; q.fillRect(x,v-2,4,4); q.fillStyle="#6a4712"; q.fillRect(x,v+2,4,1); } }
        for(const [x,v0,v1] of [[3.9,0.6,7.4],[8.05,4.35,12],[12.6,0.6,4.35]]){ q.fillStyle="#1d0f06"; q.fillRect(x*s-8,v0*s,16,(v1-v0)*s); q.fillStyle="#a8542a"; q.fillRect(x*s-6,v0*s,12,(v1-v0)*s); q.fillStyle="#e28a50"; q.fillRect(x*s-4,v0*s,3,(v1-v0)*s); for(let v=v0*s+18;v<v1*s;v+=46){ q.fillStyle="#1d0f06"; q.fillRect(x*s-10,v-5,20,10); q.fillStyle="#d9a441"; q.fillRect(x*s-9,v-4,18,8); } }
      } else {
        // RUHIGE Steinmauer (Chris, 30.12.: „schwer zu erkennen“): klare Steinreihen, wenige dicke Wurzeln als grosse Formen, Moos nur am Fuss
        for(let v=0,z=0;v<hh;v+=0.75*s,z++){ q.fillStyle="rgba(6,12,14,.62)"; q.fillRect(0,v,ww,3); q.fillStyle="rgba(214,232,226,.2)"; q.fillRect(0,v+3,ww,2);
          for(let x=(z%2)*0.8*s;x<ww;x+=1.6*s){ q.fillStyle="rgba(6,12,14,.55)"; q.fillRect(x,v,3,0.75*s); q.fillStyle="rgba(214,232,226,.14)"; q.fillRect(x+3,v+5,2,0.75*s-6); } }
        for(let i=0;i<260;i++){ const x=mwbHash(i,1,9)*ww, y=hh-mwbHash(i,2,9)*mwbHash(i,6,9)*40; q.fillStyle=["#3f6030","#2d4a26","#56783a"][(mwbHash(i,5,9)*3)|0]; q.fillRect(Math.floor(x),Math.floor(y),7,4); }
        const wu=(a,b,w0,w1,saat,amp)=>mwbRanke(q,mwbKurve([a[0]*s,a[1]*s],[b[0]*s,b[1]*s],22,7,amp,saat),w0,w1,saat,true);
        wu([0.2,12],[1.9,2.6],26,8,1,12); wu([12.4,12],[10.4,3.4],26,8,3,12); wu([5.2,12],[7.4,6.2],20,6,5,14); wu([-0.2,1.4],[4.6,0.3],14,7,7,8);
      }
      if(!uhr){ q.fillStyle="rgba(8,12,22,.16)"; q.fillRect(0,0,ww,hh); }   // die Wand bleibt hinter den Figuren
      const gr=q.createLinearGradient(0,0,0,hh); gr.addColorStop(0,uhr?"rgba(255,186,100,.22)":"rgba(210,235,255,.12)"); gr.addColorStop(0.45,"rgba(255,160,110,.02)"); gr.addColorStop(1,"rgba(20,16,50,.38)"); q.fillStyle=gr; q.fillRect(0,0,ww,hh);
    }});
    // Seitenflaeche am offenen Ende und Wehrgang oben
    mwbFlaeche(g,stein,[L,0,H],[0,-1,0],[0,0,-1],2.6,H,{farbe:"rgba(16,12,42,.56)"});
    mwbFlaeche(g,uhr?holz:stein,[0,-2.6,H],[1,0,0],[0,1,0],L,2.6,{farbe:uhr?"rgba(255,206,150,.14)":"rgba(14,10,28,.34)",mal:(q,ww,hh)=>{ const gr=q.createLinearGradient(0,0,0,hh*0.5); gr.addColorStop(0,"rgba(16,10,30,.55)"); gr.addColorStop(1,"rgba(16,10,30,0)"); q.fillStyle=gr; q.fillRect(0,0,ww,hh); }});
    mwbVieleck(g,[[L,0,0],[L,0,H]],null,"rgba(255,214,160,.55)",2);
    // hintere Zinnen
    if(uhr)zinne(0,L,-2.6,-2.35,H,H+0.4,stein,{});
    if(!uhr)mwbDornKrone(g,-2.5,H,1.0,71);
    for(let x=0.2;uhr&&x<L-0.4;x+=1.5){ if(uhr){ zinne(x,x+0.8,-2.6,-2.35,H+0.4,H+0.95,stein,{}); zinne(x+0.05,x+0.75,-2.6,-2.35,H+0.95,H+1.08,messing,{}); }
      else { const p=mwbP(x+0.4,-2.5,H+0.4); for(let k=0;k<5;k++){ mwbLinie(g,[p[0]+(k-2)*4,p[1]],[p[0]+(k-2)*7,p[1]-12-mwbHash(x*10,k,3)*11],"#1c120a",5); mwbLinie(g,[p[0]+(k-2)*4,p[1]],[p[0]+(k-2)*7,p[1]-12-mwbHash(x*10,k,3)*11],"#5a4026",3); } } }
    // Gesims unter der Krone
    for(let x=0.35;uhr&&x<L-0.2;x+=0.95)mwbQuader(g,x,x+0.34,0,0.3,H-0.5,H-0.15,stein,{});
    if(uhr)mwbQuader(g,0,L+0.1,0,0.34,H-0.15,H+0.05,messing,{});
    else mwbQuader(g,0,L+0.1,0,0.34,H-0.3,H+0.05,hell,{});
    // Sockel
    mwbFlaeche(g,stein,[0,0,1.1],[1,0,0],[0,0.5,-0.78],L,1.35,{farbe:uhr?"rgba(255,200,140,.16)":"rgba(70,150,80,.3)"});
    mwbVieleck(g,[[0,0,1.1],[L,0,1.1]],null,"rgba(255,226,170,.6)",2); mwbVieleck(g,[[0,0.65,0],[L,0.65,0]],null,"rgba(12,8,16,.8)",2);
    // Dornenburg: Stacheln und Wurzelarme ueber den Umriss hinaus
    if(!uhr){
      mwbVieleck(g,[[0,0,H],[L,0,H],[L,0,0],[0,0,0]],null,"rgba(8,8,14,.9)",4);
      for(let i=0;i<6;i++){ const p=mwbP(L-0.1,0.05,1.2+i*2.1); mwbBueschel(g,p[0],p[1],24,120+i,i%3===1); }
      for(let z=0.8;z<H;z+=0.9){ const a=mwbP(L,-0.3-mwbHash(z*10,1,3)*1.8,z); mwbDorn(g,a,[a[0]+14+mwbHash(z*10,2,3)*16,a[1]-6-mwbHash(z*10,3,3)*14],6); }
      mwbRanke(g,mwbKurve(mwbP(L-0.2,0,0.3),mwbP(L+1.6,0.8,0.0),14,7,7,4),17,4,81);
      mwbRanke(g,mwbKurve(mwbP(L,-1.6,H-1.0),mwbP(L+0.9,-1.6,H+1.6),12,7,8,2),14,3,82);
      mwbRanke(g,mwbKurve(mwbP(L,0,7.0),mwbP(L+1.2,0,8.4),10,8,6,3),10,3,83);
      for(const x of [2.2,6.1,9.8])mwbRanke(g,mwbKurve(mwbP(x,0.1,0.8),mwbP(x+1.3,1.5,0),12,8,5,x),15,3,84+(x|0));
    }
    // Turm am hinteren Ende (in der Bildmitte)
    const cx=-1.2, cy=-1.0, r=1.55, z=12.7, cp=mwbP(cx,cy,0), rx=r*MWB.TR;
    glut(g,cp[0]+8,cp[1]+6,rx*1.5,rx*0.8,"10,8,24",0.55);
    mwbZylinder(g,cx,cy,r+0.2,0,1.1,stein); mwbZylinder(g,cx,cy,r,1.0,z,stein);
    if(uhr){
      for(const hz of [4.2,8.4,11.0])mwbZylinder(g,cx,cy,r+0.12,hz,hz+0.4,messing);
      mwbZylinder(g,cx,cy,r+0.22,z-0.7,z,stein);
      // Kegeldach aus Messing
      const top=cp[1]-z*MWB.PPM, R=(r+0.3)*MWB.TR;
      for(let i=0;i<9;i++){ const y=top-i*5, rr2=R*(1-i/10); g.fillStyle=i%2?"#a5732a":"#d09a3e"; g.beginPath(); g.ellipse(cp[0],y,rr2,rr2/2.4,0,0,7); g.fill(); g.strokeStyle="#4a2f0a"; g.lineWidth=1; g.stroke(); }
      g.fillStyle="#f6dc96"; g.fillRect(cp[0]-2,top-60,4,18); g.beginPath(); g.arc(cp[0],top-62,5,0,7); g.fill();
      // Uhr am Turm
      const ux=cp[0]+2, uy=cp[1]-10.0*MWB.PPM+rx*0.42; g.fillStyle="#1d0f06"; g.beginPath(); g.arc(ux,uy,27,0,7); g.fill(); g.fillStyle="#d9a441"; g.beginPath(); g.arc(ux,uy,24,0,7); g.fill(); g.fillStyle="#f8ecc8"; g.beginPath(); g.arc(ux,uy,19,0,7); g.fill();
      for(let i=0;i<12;i++){ const w=i*0.5236; g.fillStyle="#3a2410"; g.fillRect(ux+Math.cos(w)*15-1.5,uy+Math.sin(w)*15-1.5,3,3); }
      mwbLinie(g,[ux,uy],[ux+2,uy-14],"#1d0f06",3); mwbLinie(g,[ux,uy],[ux+11,uy+4],"#1d0f06",3);
      for(const [dx,hz,rr2,za] of [[-22,6.2,15,9],[18,3.0,11,8]])mwbZahnrad(g,cp[0]+dx,cp[1]-hz*MWB.PPM+rx*0.4,rr2,za,0.2,"#d9a441","#9c6c1e");
    } else {
      // Turm als verwachsener Stamm: Wurzelstraenge und Baumkrone mit Bluete
      const top=cp[1]-z*MWB.PPM, R=(r+0.3)*MWB.TR;
      mwbRanke(g,mwbKurve([cp[0]-rx*0.8,cp[1]+4],[cp[0]+rx*0.5,top+40],26,11,16,1),20,7,11);
      mwbRanke(g,mwbKurve([cp[0]+rx*0.9,cp[1]+8],[cp[0]-rx*0.6,top+20],26,10,14,3),16,6,12);
      mwbRanke(g,mwbKurve([cp[0]+rx*0.1,cp[1]+12],[cp[0]-rx*0.2,top+90],22,8,18,5),12,4,13);
      for(let i=0;i<130;i++){ const a=mwbHash(i,1,31)*6.28, d=Math.sqrt(mwbHash(i,2,31)); const x=cp[0]+Math.cos(a)*d*(R+24), y=top+2+Math.sin(a)*d*32; g.fillStyle=["#22391f","#2f4d26","#416a2e","#59853a"][Math.floor(mwbHash(i,3,31)*4)]; g.beginPath(); g.ellipse(x,y,13,9,mwbHash(i,4,31)*3,0,7); g.fill(); }
      for(let i=0;i<14;i++){ const x=cp[0]+(mwbHash(i,1,33)-0.5)*R*2.1, y=top-8+(mwbHash(i,2,33)-0.5)*54; g.fillStyle="#e0455f"; g.beginPath(); g.arc(x,y,4,0,7); g.fill(); g.fillStyle="#ffd36a"; g.fillRect(x-1,y-1,2,2); }
      glut(g,cp[0],top-18,70,42,"190,255,140",0.14);
    }
    for(const [wi,hz] of [[0.45,2.4],[-0.3,7.2]]){ const x=cp[0]+Math.sin(wi)*rx, y=cp[1]+Math.cos(wi)*rx*0.42-hz*MWB.PPM; g.fillStyle=uhr?"#d9b98a":"#9bc07a"; g.fillRect(x-4,y-21,8,24); g.fillStyle="#130c14"; g.fillRect(x-2,y-19,5,20); g.fillStyle=uhr?"#ffb45c":"#b7ff7a"; g.fillRect(x-1,y-12,2,6); }
    // vordere Zinnen als eigene Ebene (Werfer und Schiris stehen dahinter)
    const vorn=mwbCanvas(MWB.BW,MWB.BH), v=vorn.getContext("2d"); v.translate(MWB.OX,MWB.OY);
    if(uhr)mwbQuader(v,0,L,-0.34,0.02,H,H+0.3,stein,{});
    if(!uhr){ mwbQuader(v,0,L,-0.34,0.02,H,H+0.24,hell,{});
      for(let x=1.4,i=0;x<L-0.8;x+=3.4,i++){ const p=mwbP(x,-0.1,H+0.3); mwbBueschel(v,p[0],p[1],20,110+i,i%2===0); mwbDorn(v,[p[0]+14,p[1]-2],[p[0]+26,p[1]-16],7); } }
    for(let x=0.3;uhr&&x<L-0.6;x+=2.35){ if(uhr){ mwbQuader(v,x,x+0.5,-0.34,0.02,H+0.3,H+0.66,stein,{}); mwbQuader(v,x+0.03,x+0.47,-0.34,0.02,H+0.66,H+0.76,messing,{}); }
      }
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

  // ---------------- eigener Speicher (nur Anzeige): geglaettete Lagen ----------------
  let mwbSt=null;
  const mwbZustand=()=>{ if(!mwbSt||mwbSt.fuer!==MS)mwbSt={fuer:MS, sicht:new Map(), kam:null, kamT:0, figuren:[]}; return mwbSt; };
  function mwbOrt(b,k){
    const S=mwbZustand(), key=b+":"+k.id, t=MS.t; let q=S.sicht.get(key);
    if(!q){ q={y:k.y,x:k.x,fall:null,quer:null}; S.sicht.set(key,q); }
    if(q.y-k.y>0.3)q.fall={von:q.y,t}; if(Math.abs(q.x-k.x)>0.12)q.quer={von:q.x,t};
    q.y=k.y; q.x=k.x;
    let x=k.x, z=k.y, faellt=false, pendel=0;
    if(q.quer&&t-q.quer.t<0.28)x=mwbLerp(q.quer.von,k.x,(t-q.quer.t)/0.28);
    if(q.fall){ const r=t-q.fall.t, zf=q.fall.von-9*r*r; if(zf>z){ z=zf; faellt=true; } else if(r<2.4)pendel=Math.sin(r*5.5)*0.28*Math.exp(-r*1.3); }
    return {x:mwbWx(x+pendel),y:0.3,z:Math.max(0,z),faellt,pendel};
  }
  // Flugzeit eines Wurfs: die Rechnung (64-11) fuehrt sie je Waffe, die nachgestellte Szene je Wurf
  const mwbDauer=(w)=>w.dauer||(MS_P&&MS_P[w.art]&&MS_P[w.art].flug)||2;
  // Ereignisse der letzten `dauer` Sekunden auf Burg b
  const mwbJetzt=(b,art,dauer)=>(MS.protokoll||[]).filter(e=>e.burg===b&&(!art||art.includes(e.art))&&MS.t-e.t>=0&&MS.t-e.t<dauer);

  // ---------------- eine Burg samt Besatzung ----------------
  const mwbWx=(x)=>MWB.X0+x*MWB.SX;
  const mwbFarben=()=>[css("--home")||"#F2A03D", css("--away")||"#45B0C9"];
  const mwbKopfZiel=(w)=>[mwbWx(w.x),0.45,Math.min(MWB.H,w.y)+1.1];
  // wo ein Werfer bzw. Schiri auf der Krone steht (lokal)
  const mwbObenX=(v)=>mwbKl(mwbWx(v.x)+(MWB.VERSATZ||0),2.4,MWB.L-5.2);   // die Plaetze daneben gehoeren den Schiris
  // Schiris haben feste Plaetze an den Enden, damit sie nie mit dem Werfer oder untereinander verschmelzen
  // Wer oben angekommen ist, steht in Reihe am rechten Ende der Krone; Schiris und Werfer ruecken dafuer zusammen (30.12.: Angekommene
  // verdeckten Werfer und Schiri). Nur Anzeige.
  function mwbObenPlaetze(F){
    const oben=new Map(), da=F.kletterer.filter(k=>k.oben!=null&&!k.verletzt).sort((a,c)=>a.oben-c.oben);
    da.forEach((k,i)=>oben.set(k,MWB.L-0.5-i*1.25));
    const links=da.length?MWB.L-0.5-(da.length-1)*1.25:Infinity, zweiter=(F.schiris||[]).length>1;
    // Zweiter Schiri und Werfer stehen hinter der Mauerkante: wer kurz darunter haengt, verdeckt sie, also weichen beide auf die naechste freie Stelle aus (falls es eine gibt).
    const haengtHoch=F.kletterer.filter(k=>k.oben==null&&k.y>=10.5).map(k=>mwbWx(k.x)).concat([...oben.values()],[mwbSchiriX(0)]);
    const ausweichen=(x,belegt,min,max)=>{ const frei=(q)=>belegt.every(h=>Math.abs(h-q)>=1.3); if(frei(x))return x;
      for(let i=1;i<=30;i++){ const q=[x-i*0.2,x+i*0.2].find(v=>v>=min&&v<=max&&frei(v)); if(q!=null)return q; } return x; };
    const s1=ausweichen(Math.max(mwbSchiriX(0)+1.8,Math.min(mwbSchiriX(1),links-1.6)),haengtHoch,mwbSchiriX(0)+1.8,MWB.L-2);
    let w=F.werfer?mwbObenX(F.werfer):0;
    if(da.length)w=Math.max(mwbSchiriX(0)+1.6,Math.min(w,zweiter?s1-1.9:links-1.7));
    if(F.werfer)w=ausweichen(w,haengtHoch.concat(zweiter?[s1]:[]),2.4,MWB.L-2);
    return {oben, werfer:w, schiri:(i)=>i===0?mwbSchiriX(0):s1};
  }
  const mwbSchiriX=(i)=>i===0?1.6:MWB.L-3.4;   // nicht ganz aussen: dort liegen die Spielerkarten darueber
  const mwbMeterSchnitt=(F)=>F.kletterer.length?F.kletterer.reduce((a,k)=>a+Math.max(0,k.y),0)/F.kletterer.length:0;
  const mwbKurz=(n)=>{ const w=String(n).split(/[\s-]+/).filter(x=>!/^(the|von|van|de|der|sir)$/i.test(x)); const t=(w[0]==="King"&&w[1])?w[1]:w[0]; const g=String(n); return g.length<=13?g:t.length>12?t.slice(0,11)+".":t; };
  function mwbStandSumme(F){ return Math.round(F.kletterer.reduce((a,k)=>a+Math.max(0,k.y),0)*10)/10; }
  function mwbZurWelt(b,p,schilder,q){ const w=mwbW(b,p); schilder.push(Object.assign({x:w[0],y:w[1],burg:b},q)); }

  function mwbBurgZeichnen(g,b,farbe,schilder,klein){
    const F=MS.burgen[b], T=mwbGebacken.burgen[b], P=MWB, uhr=MWB_BURG[b].art==="uhr", t=rennT;
    g.save(); g.translate(MWB_BURG[b].spiegel?-P.ABSTAND:P.ABSTAND,0); if(MWB_BURG[b].spiegel)g.scale(-1,1);
    g.drawImage(T.hinten,-P.OX,-P.OY);
    if(uhr)mwbRaederZeichnen(g,t);
    if(uhr){ // Dampf
      for(const [x,z,s] of [[3.9,12.8,1],[11.8,12.9,2]])for(let i=0;i<5;i++){ const f=(t*0.35+i/5+s*0.3)%1, p=mwbP(x+f*0.8,-2.4,z+f*2.6); g.fillStyle="rgba(235,230,220,"+(0.4*(1-f))+")"; g.beginPath(); g.arc(p[0],p[1],5+f*14,0,7); g.fill(); }
    } else { // Gluehwuermchen
      for(let i=0;i<14;i++){ const p=mwbP(mwbHash(i,1,3)*P.L,0.6+mwbHash(i,2,3),1+mwbHash(i,3,3)*11); g.fillStyle="rgba(200,255,140,"+(0.4+0.4*Math.sin(t*3+i))+")"; g.fillRect(p[0]|0,p[1]|0,3,3); }
    }
    // Banner der Kletterer am Turm
    { const a=mwbP(-1.2,-1.0,12.7), oben=uhr?a[1]-74:a[1]-58; mwbLinie(g,[a[0],a[1]-30],[a[0],oben],"#241a1c",3); for(let i=0;i<36;i+=2){ const w=Math.sin(t*5+i*0.25)*2.4*i/36; g.fillStyle=farbe[b]; g.fillRect(a[0]+2+i,oben+w,2,22-i*0.35); g.fillStyle="rgba(0,0,0,.3)"; if(i%10<4)g.fillRect(a[0]+2+i,oben+w,2,22-i*0.35); } }

    // ----- oben: Werfer (Gegenseite) und Schiris, hinter den vorderen Zinnen
    const wuerfe=F.wuerfe||[], oben=[];
    const werfer=F.werfer, platz=mwbObenPlaetze(F);
    if(werfer){ const w=wuerfe.find(q=>q.von===werfer&&q.rest>mwbDauer(q)-0.45), plan=werfer.plan; oben.push({v:werfer,x:platz.werfer,schiri:false,w,plan}); }
    for(const [i,s] of (F.schiris||[]).entries()){ oben.push({v:s,x:platz.schiri(i),schiri:true,w:wuerfe.find(q=>q.von===s&&q.rest>mwbDauer(q)-0.45),plan:s.plan}); }
    for(const q of oben){
      const ziel=q.w?q.w.ziel:q.plan&&q.plan.ziel, zx=ziel?mwbWx(ziel.x):q.x, dir=zx>q.x+0.7?"south-east":zx<q.x-0.7?"south-west":"south";
      const p=mwbP(q.x,-0.75,P.H);
      mwbGlut(g,p[0],p[1],17,8,"14,8,22",0.6);
      if(q.schiri){
        const key=q.w?"__schiri/south":"__schiri/south-east", im=mwbBild(key);
        if(im){ const h=im.naturalHeight, n=Math.max(1,Math.round(im.naturalWidth/h)), f=n>1?Math.floor(t*9)%n:0, s=P.FIG*1.15/h; g.save(); g.translate(p[0],p[1]); if(dir==="south-west")g.scale(-1,1); g.drawImage(im,f*h,0,h,h,-h*s/2,-h*s*0.86,h*s,h*s); g.restore(); }
      } else mwbFigur(g,q.v,p[0],p[1],{hoch:P.FIG*0.82,dir,saum:farbe[1-b],art:q.w||q.plan?"angriff":null,frame:q.w?4:1+((t*5|0)%2),rot:q.w?0.14:q.plan?-0.08:Math.sin(t*1.7+b)*0.04});
    }
    g.drawImage(T.vorn,-P.OX,-P.OY);
    // Vorrat hinten auf dem Wehrgang: was noch da ist
    { const v=F.vorrat||{}; let dx=0; for(const art of ["stein","oel","fass","bienen","balken"]){ const n=Math.min(3,v[art]|0); for(let i=0;i<n;i++){ const p=mwbP(1.0+dx+i*0.5,-2.0,P.H+0.5); mwbWaffe(g,art,b,p[0],p[1],art==="balken"?0.5:0.55); } if(n)dx+=n*0.5+0.9; } }

    // Gegner-Marke: so hoch ist das andere Team im Schnitt
    { const andere=MS.burgen[1-b], h=mwbMeterSchnitt(andere);
      if(h>0.3){ g.save(); g.globalAlpha=0.45; mwbVieleck(g,[[0.3,0.04,h+0.2],[P.L-0.1,0.04,h+0.2],[P.L-0.1,0.04,h-0.2],[0.3,0.04,h-0.2]],farbe[1-b]); g.restore();
        const a=mwbP(0.3,0.05,h), z=mwbP(P.L-0.1,0.05,h); for(let i=0;i<26;i++){ const r=i/26; mwbLinie(g,[mwbLerp(a[0],z[0],r),mwbLerp(a[1],z[1],r)],[mwbLerp(a[0],z[0],r+0.02),mwbLerp(a[1],z[1],r+0.02)],"#0a0610",7); mwbLinie(g,[mwbLerp(a[0],z[0],r),mwbLerp(a[1],z[1],r)],[mwbLerp(a[0],z[0],r+0.02),mwbLerp(a[1],z[1],r+0.02)],farbe[1-b],5); }
        mwbZurWelt(b,[z[0]+4,z[1]+2],schilder,{text:"Gegner hier: "+mwbDe(h)+" m",farbe:farbe[1-b],art:"marke",anker:MWB_BURG[b].spiegel?"rechts":"links"}); } }
    // Absaetze bei 4 und 8 m
    for(const h of [4,8]){ mwbVieleck(g,[[0.4,0,h-0.3],[P.L+0.2,0,h-0.3],[P.L+0.2,0,h-1.1],[0.7,0,h-0.8]],"rgba(10,6,24,.3)"); for(let x=0.7;x<P.L-0.2;x+=3.7)mwbQuader(g,x,x+0.22,0,0.42,h-0.55,h-0.22,T.stein,{}); mwbQuader(g,0.3,P.L,0,0.55,h-0.22,h,uhr?T.messing:T.holz,{}); 
      const a=mwbP(0.3,0.57,h); mwbZurWelt(b,[a[0],a[1]-2],schilder,{text:h+" m",farbe:"#f4e6c4",art:"hoehe"}); }

    // ----- Kletterer: Schatten, Ring in Teamfarbe, Figur
    const orte=F.kletterer.map(k=>{ const o=mwbOrt(b,k); return platz.oben.has(k)?Object.assign({},o,{x:platz.oben.get(k)}):o; });
    // Schattenring unter dem, was kommt
    for(const w of wuerfe){ const z=mwbKopfZiel(w), p=mwbP(z[0],0.03,z[2]-1.0), rx=Math.max(0.7,w.radius||0.7)*MWB.EX*0.8;
      g.save(); g.translate(p[0],p[1]); g.transform(1,MWB.EY/MWB.EX,0,1,0,0); g.fillStyle="rgba(6,2,10,.45)"; g.beginPath(); g.ellipse(0,0,rx,rx*0.62,0,0,7); g.fill(); g.setLineDash([7,4]); g.strokeStyle="rgba(26,6,4,.85)"; g.lineWidth=4; g.stroke(); g.strokeStyle="#ff5a3c"; g.lineWidth=2; g.stroke(); g.setLineDash([]); g.restore(); }
    g.save(); mwbVieleck(g,[[0,0,0],[P.L,0,0],[P.L,0,P.H],[0,0,P.H]],null); g.clip();
    F.kletterer.forEach((k,i)=>{ const o=orte[i], p=mwbP(o.x,o.y,o.z); mwbFigur(g,k,p[0]+8,p[1]+3,{dir:"north-east",silhouette:"#0c0618",alpha:0.4}); });
    g.restore();
    // Seil: eine Kette in Array-Reihenfolge, am oberen Ende am Haken
    const seil=(a,z,farbeS)=>{ const d=Math.hypot(a[0]-z[0],a[1]-z[1]); const L=[]; for(let i=0;i<=14;i++){ const r=i/14; L.push(mwbP(mwbLerp(a[0],z[0],r),mwbLerp(a[1],z[1],r),0)); }
      const pts=[]; for(let i=0;i<=14;i++){ const r=i/14, s=Math.sin(r*Math.PI); pts.push(mwbP(mwbLerp(a[2],z[2],r)+s*0.1,0.4,mwbLerp(a[3],z[3],r)-s*0.5)); }
      const straff=mwbJetzt(b,["halt"],1.4).length>0; if(straff)for(const pt of pts)pt[0]+=Math.sin(t*40)*1.2;
      for(let i=1;i<pts.length;i++)mwbLinie(g,pts[i-1],pts[i],"#140b04",5); for(let i=1;i<pts.length;i++)mwbLinie(g,pts[i-1],pts[i],"#e9d6a4",3); for(let i=1;i<pts.length;i+=3)mwbLinie(g,pts[i-1],pts[i],farbeS,3); };
    // Figuren von oben nach unten im Bild
    F.kletterer.map((k,i)=>({k,o:orte[i]})).sort((a,c)=>a.o.z-c.o.z).forEach(({k,o})=>{
      const p=mwbP(o.x,o.y,o.z);
      g.save(); g.translate(p[0],p[1]); g.scale(1,0.45); g.fillStyle=farbe[b]; g.globalAlpha=0.75; g.beginPath(); g.arc(0,0,17,0,7); g.fill(); g.globalAlpha=1; g.strokeStyle="#0a0610"; g.lineWidth=3; g.stroke(); g.restore();
      const zielt=wuerfe.some(w=>w.ziel===k&&w.rest<mwbDauer(w)-0.35), treffer=mwbJetzt(b,["treffer"],0.7).some(e=>e.z===k.id), sitzt=k.pause>0.2;
      const steigt=!sitzt&&!o.faellt&&k.y<P.H-0.05&&!zielt, takt=(k.y/0.5)%1, seite=Math.floor(k.y/0.5)%2, ruck=steigt?Math.sin(Math.min(1,takt/0.72)*Math.PI):0;
      let fig={dir:zielt?"north":"north-east",saum:farbe[b],art:null,frame:0,rot:(seite?0.14:-0.08)*(steigt?1:0),streck:1+ruck*0.09};
      if(o.faellt)fig=Object.assign(fig,{art:"treffer",frame:(t*10)|0,rot:Math.sin(t*9)*0.45,streck:1});
      else if(treffer)fig=Object.assign(fig,{art:"treffer",frame:(t*14)|0,rot:Math.sin(t*34)*0.18});
      else if(steigt&&ruck>0.05)fig=Object.assign(fig,{art:"walk",frame:(seite?0:4)+Math.floor(takt*4)});
      else if(sitzt)fig.rot=Math.sin(t*7+k.id)*0.14+o.pendel*0.5;
      else if(k.oben!=null)fig={dir:"south",saum:farbe[b],rot:Math.sin(t*6+k.id)*0.1};
      const zuck=zielt?Math.sin(t*24)*1.5:0;
      mwbFigur(g,k,p[0]+(seite?3:-3)*ruck+zuck,p[1]-ruck*4,fig);
      if(!klein){ const kopf=mwbW(b,[p[0],p[1]]); mwbZustand().figuren.push({x:kopf[0],y:kopf[1]-P.FIG/2,w:P.FIG*0.55,h:P.FIG}); }
      if(k.bienen>0)for(let j=0;j<9;j++){ const w=t*(5+j%3)+j*2.1, bx=(p[0]+Math.cos(w)*(18+j%4*5))|0, by=(p[1]-50+Math.sin(w*1.3)*(26+j%3*6))|0; g.fillStyle="#140e04"; g.fillRect(bx-1,by-1,6,5); g.fillStyle="#ffd21a"; g.fillRect(bx,by,4,3); g.fillStyle="#eef6ff"; g.fillRect(bx+1,by-3,2,2); }
      if(k.oel>0){ mwbGlut(g,p[0],p[1]-24,26,30,"255,190,40",0.55); for(let j=0;j<5;j++){ g.fillStyle="rgba(200,140,20,.9)"; g.fillRect(p[0]-12+j*6,p[1]-30+((j*13)%34),3,7); } }
      if(zielt){ const x=p[0]+22, y=p[1]-P.FIG-4; g.fillStyle="#1a0604"; g.fillRect(x-7,y-15,14,28); g.fillStyle="#ffd25a"; g.fillRect(x-3,y-12,6,13); g.fillRect(x-3,y+4,6,6); }
      mwbZurWelt(b,[p[0],p[1]+12],schilder,{text:mwbKurz(k.u.n),farbe:farbe[b],art:"name",kopf:p[1]-P.FIG-8,mitte:p[1]-P.FIG*0.4});
    });
    // Seil am Guertel, VOR den Figuren (wir sehen sie von hinten)
    const haengt=F.kletterer.map((k,i)=>({k,o:orte[i]})).filter(q=>!q.k.verletzt&&!q.k.ab&&q.k.oben==null);
    const huefte=(o)=>[o.x+0.02,0.3,o.x+0.02,o.z+0.95];
    const kette=(a,z)=>seil([a.x,0.3,a.x,a.z+0.95],[z.x,0.3,z.x,z.z+0.95],farbe[b]);
    for(let i=1;i<haengt.length;i++)kette(haengt[i-1].o,haengt[i].o);
    if(haengt.length){ const top=haengt.reduce((a,q)=>q.o.z>a.o.z?q:a,haengt[0]), hk=F.haken||{x:top.k.x,y:P.H}; kette(top.o,{x:mwbWx(hk.x),z:P.H-0.55}); const p=mwbP(mwbWx(hk.x),0.38,P.H-0.2); g.fillStyle="#14121a"; g.fillRect(p[0]-5,p[1]-5,11,11); g.fillStyle=uhr?"#f6dc96":"#d7dde6"; g.fillRect(p[0]-3,p[1]-3,7,7); }
    // Wurfgut im Flug: Bogen von der Krone zum Ziel
    for(const w of wuerfe){
      const q=oben.find(o=>o.v===w.von); if(!q)continue;
      const start=[q.x,-0.6,P.H+1.6], ziel=mwbKopfZiel(w), r=mwbKl(1-w.rest/mwbDauer(w),0.04,1);
      const pos=(r)=>{ const k=[ziel[0],0.75,start[2]-0.4]; if(r<0.34){ const u=r/0.34; return [mwbLerp(start[0],k[0],u),mwbLerp(start[1],k[1],u),mwbLerp(start[2],k[2],u)+Math.sin(u*Math.PI)*0.6]; } const u=(r-0.34)/0.66; return [ziel[0],mwbLerp(k[1],ziel[1],u),mwbLerp(k[2],ziel[2],u*u)]; };
      for(let j=1;j<28;j++){ const c=mwbP(...pos(j/28)); if(j%2)continue; g.fillStyle="#1a0604"; g.fillRect(Math.round(c[0])-3,Math.round(c[1])-3,7,7); g.fillStyle=j/28<r?"#fff0c4":"#ff8a4c"; g.fillRect(Math.round(c[0])-2,Math.round(c[1])-2,5,5); }
      for(let j=1;j<=7;j++){ const rj=r-j*0.04; if(rj<0)break; const c=mwbP(...pos(rj)); g.fillStyle="rgba(255,226,180,"+(0.7-j*0.08)+")"; g.fillRect(Math.round(c[0])-4,Math.round(c[1])-4,9-j,9-j); }
      const c=mwbP(...pos(r)); mwbWaffe(g,w.art,b,c[0],c[1],w.art==="balken"?1:1.25,w.art==="stein"?0.5:w.art==="fass"?0.8:0.15);
    }
    // Zurueckgeworfene Steine fliegen vom Kletterer hinauf zum Werfer
    for(const q of F.rueck||[]){ const o=mwbOrt(b,q.von), u=mwbKl(1-q.rest/((MS_P&&MS_P.zurueckFlug)||0.8),0,1), a=mwbP(o.x,o.y,o.z+1.6), z=mwbP(platz.werfer,-0.75,P.H+1.4);
      mwbWaffe(g,"stein",b,mwbLerp(a[0],z[0],u),mwbLerp(a[1],z[1],u)-Math.sin(u*Math.PI)*40,1.25,u*9); }
    // Rote Karte: wer das Seil gekappt hat und gesehen wurde, steht mit der Karte vor dem Schiri
    if(werfer&&werfer.rot){ const x=platz.werfer, p=mwbP(x,-0.75,P.H), sx=p[0]+P.FIG*0.45, sy=p[1]-P.FIG*0.95;
      g.fillStyle="#1a0604"; g.fillRect(sx-11,sy-16,22,32); g.fillStyle="#e23b2e"; g.fillRect(sx-8,sy-13,16,26);
      const im=mwbBild("__schiri/south"); if(im){ const h=im.naturalHeight, s2=P.FIG*1.15/h; g.drawImage(im,0,0,h,h,sx+14-h*s2/2,p[1]-h*s2*0.86,h*s2,h*s2); }
      mwbZurWelt(b,[sx,sy-30],schilder,{text:"Rote Karte!",farbe:"#ff7a6a",art:"ruf"}); }

    // ----- Folgen: Einschlag, Fehlwurf, Rufe (alles aus dem Protokoll)
    const kl=(id)=>F.kletterer.find(k=>k.id===id);
    for(const e of mwbJetzt(b,["treffer","vorbei"],0.8)){
      const k=kl(e.z); if(!k)continue; const rr2=t-e.t, p=mwbP(mwbWx(e.wx!=null?e.wx:k.x),0.45,(e.wy!=null?e.wy:k.y)+1.1), farben=e.art==="vorbei"?["200,210,225","160,170,190"]:e.waffe==="oel"?["240,168,24","255,226,122"]:e.waffe==="bienen"?["255,210,26","60,40,8"]:e.waffe==="fass"?["214,150,80","255,214,140"]:["255,236,180","214,160,110"];
      if(rr2<0.6){ const f=rr2/0.6, n=e.art==="vorbei"?10:34; for(let i=0;i<n;i++){ const w=i/n*6.28, d=8+f*(e.art==="vorbei"?20:30+mwbHash(i,1,93)*30); g.fillStyle="rgba("+farben[i%2]+","+(1-f)+")"; g.fillRect(p[0]+Math.cos(w)*d,p[1]+Math.sin(w)*d*0.7,7-f*4,i%5?7-f*4:13-f*7); }
        if(e.art==="treffer"&&rr2<0.18){ g.fillStyle="rgba(255,255,255,"+(0.8-rr2*4)+")"; g.beginPath(); g.arc(p[0],p[1],30,0,7); g.fill(); } }
      if(e.art==="vorbei"){ mwbWaffe(g,e.waffe,b,p[0]+rr2*40,p[1]+rr2*rr2*260,1,rr2*9); }
    }
    const wort={treffer:{stein:"Getroffen!",oel:"Im Harz!",fass:"Fass!",bienen:"Bienen!",balken:"Balken!"}};
    const ruf=(k,text,farbeT,dy)=>{ const o=mwbOrt(b,k), p=mwbP(o.x,o.y,o.z); mwbZurWelt(b,[p[0],p[1]-P.FIG-(dy||6)],schilder,{text,farbe:farbeT,art:"ruf"}); };
    for(const e of mwbJetzt(b,["treffer","vorbei","halt","warnung","ausweichen","oben","schild","raeuberleiter","zurueck","leiter","verletzt","abriss"],1.3)){
      const k=kl(e.art==="treffer"||e.art==="vorbei"||e.art==="leiter"||e.art==="verletzt"?e.z:e.a); if(!k)continue;
      if(e.art==="treffer")ruf(k,e.waffe==="oel"&&uhr?"Im Öl!":wort.treffer[e.waffe]||"Getroffen!","#ffd25a",14);
      else if(e.art==="vorbei")ruf(k,"Daneben!","#cfd8e6",14);
      else if(e.art==="halt")ruf(k,"Gehalten!","#8fe38f");
      else if(e.art==="warnung")ruf(k,"Achtung!","#ffe27a");
      else if(e.art==="ausweichen")ruf(k,"Weg da!","#ffffff",14);
      else if(e.art==="schild")ruf(k,"Schild!","#bfe6ff");
      else if(e.art==="raeuberleiter")ruf(k,"Räuberleiter!","#8fe38f");
      else if(e.art==="zurueck")ruf(k,"Gefangen!","#8fe38f",14);
      else if(e.art==="leiter")ruf(k,"Leiter weg!","#ff9d6a",14);
      else if(e.art==="verletzt")ruf(k,"Verletzt!","#ff7a6a",30);
      else if(e.art==="abriss")ruf(k,"Mitgerissen!","#ff9d6a",30);
      else ruf(k,"Oben!","#ffe27a",22);
    }

    // Namen oben
    for(const q of oben){ const p=mwbP(q.x,-0.75,P.H); mwbZurWelt(b,[p[0],p[1]-P.FIG*(q.schiri?1:0.82)-12],schilder,q.schiri?{text:"Schiri",farbe:"#f4f0e6",art:"schiri"}:{text:mwbKurz(q.v.u.n)+" wirft",farbe:farbe[1-b],art:"name"}); }
    g.restore();
  }

  // ---------------- Werte fuer HUD, Spielerkarten und Endtafel (nur Lesen) ----------------
  function mwbSpieler(id){
    for(const F of MS.burgen){ const k=F.kletterer.find(k=>k.u.id===id); if(k)return {F,k}; if(F.werfer&&F.werfer.u.id===id)return {F,werfer:F.werfer}; }
    return null;
  }
  function mwbWerte(u){
    const q=MS&&MS.burgen&&mwbSpieler(u.id); if(!q)return null;
    const P=MS.protokoll||[], ich=(q.k||q.werfer).id;
    const treffer=P.filter(e=>e.art==="treffer"&&e.a===ich&&q.werfer).length, kassiert=P.filter(e=>e.art==="treffer"&&e.z===ich&&q.k).length;
    return {hoehe:q.k?Math.round(q.k.y*10)/10:0, halt:q.k?P.filter(e=>e.art==="halt"&&e.a===ich).length:0, treffer, kassiert, geklettert:!!q.k, oben:!!(q.k&&q.k.oben!=null), verletzt:!!(q.k&&q.k.verletzt), rolle:done?"fertig":q.k?"klettert":"wirft"};
  }
  const mwbWert=(u)=>{ const w=mwbWerte(u); return w?w.hoehe+w.treffer*3+w.halt:0; };
  function mwbTeamstand(){
    const w=bahnRangliste();
    return {seiten:[mwbStandSumme(MS.burgen[0]),mwbStandSumme(MS.burgen[1])], suffix:"Höhenmeter", punkte:w.punkte, gewertet:true, vorStart:!!w.vorStart, bannerZusatz:null};
  }
  function mwbSuffix(){ return "Höhenmeter"; }
  function mwbBugZeile(){ if(!(MS&&MS.burgen))return ""; const d=mwbStandSumme(MS.burgen[0])-mwbStandSumme(MS.burgen[1]); return Math.abs(d)<0.05?"Gleichauf":hudSeitenName(d>0?0:1)+" führt mit "+mwbDe(Math.abs(d))+" m"; }
  function mwbWertungsTabelle(){
    const zeilen=()=>LAEUFER.map(u=>({n:u.n, side:u.seite, raus:false, eig:u.eig, u, w:mwbWerte(u)||{}}));
    const punkte=MS.fair?bahnRangliste().punkte:null;
    const spalten=[...(punkte?[{id:"wert",kopf:"Wert",titel:"Wertung: Klettern oder Werfen, danach wird gereiht",top:true,wert:z=>punkte.get(z.u.id)||0,fmt:v=>mwbDe(v)}]:[]),{id:"hoehe",kopf:"Höhe",titel:"erreichte Höhe",top:true,wert:z=>z.w.geklettert?z.w.hoehe:null,fmt:v=>mwbDe(v)+" m"},
      {id:"halt",kopf:"Halt",titel:"gehaltene Stürze eines Seilpartners",top:true,wert:z=>z.w.halt||null},
      {id:"treff",kopf:"Treff",titel:"Gegner von oben getroffen",top:true,wert:z=>z.w.treffer||null},
      {id:"kass",kopf:"Kass",titel:"selbst getroffen",wert:z=>z.w.kassiert||null},
      {id:"eig",kopf:"Eig",wert:z=>z.eig?Math.round(z.eig):null}];
    return {namen:"Kletterer", zeilen, spalten, sortierung:(a,b)=>MS.fair?msWert(b.u)-msWert(a.u):mwbWert(b.u)-mwbWert(a.u), fuss:""};
  }

  // ---------------- Kamera, Schrift, Kopfanzeige ----------------
  function mwbHudMasse(){
    let s=1; try{ const v=parseFloat(getComputedStyle(cv).getPropertyValue("--hud-skala")); if(v>0.3&&v<2)s=v; }catch(e){}
    let leiste=0, oben=0, hud=false; const kl=4, kr=4, karten=[];
    try{ const cb=cv.getBoundingClientRect();
      if(cb.height&&cb.width&&cv.parentElement){
        const fy=H/cb.height, fx=W/cb.width, mass=(sel)=>{ const e=document.querySelector(sel); if(!e||e.hidden)return null; const r=e.getBoundingClientRect(); return r.width&&r.height&&r.bottom>cb.top&&r.top<cb.bottom?r:null; };
        for(const k of cv.parentElement.querySelectorAll(":scope > .ctrl")){ const kb=k.getBoundingClientRect(); if(kb.height&&kb.top>cb.top+cb.height*0.5&&kb.top<cb.bottom)leiste=Math.max(leiste,(cb.bottom-kb.top)*fy); }
        { const e=document.querySelector(".oly-hud-erlebnis .hud.sb"); if(e&&e.getBoundingClientRect().height)hud=true; }   // das Arena-HUD zeigt den Stand, auch wenn es ueber der Leinwand steht
        for(const sel of ["#bbug",".oly-hud-erlebnis .hud.sb"]){ const b=mass(sel); if(b&&b.top<cb.top+cb.height*0.4){ oben=Math.max(oben,(b.bottom-cb.top)*fy); if(sel!=="#bbug")hud=true; } }
        const l=mass(".oly-hud-erlebnis .kol.l"), r=mass(".oly-hud-erlebnis .kol.r");
        for(const q of [l,r])if(q)karten.push({x:((q.left+q.right)/2-cb.left)*fx,y:((q.top+q.bottom)/2-cb.top)*fy,w:q.width*fx,h:q.height*fy});
      }
    }catch(e){}
    return {s, leiste, kl, kr, karten, hud, oben:Math.round(Math.max(oben+6,(hud?10:96)*s)), unten:Math.round(4*s+leiste)};
  }
  // Ausschnitte: beide Burgen ganz; bei Sturz und Fass kurz naeher an die eine (ruhig: je Ereignis ein fester Ausschnitt, weich angefahren)
  function mwbRahmen(M,x0,x1,y0,y1){
    const l=M.kl+4, r=W-M.kr-4, t=M.oben, b=H-M.unten;
    const z=mwbKl(Math.min((r-l)/(x1-x0),(b-t)/(y1-y0)),0.5,2.8);
    return {x:(x0+x1)/2-((l+r)/2-W/2)/z, y:(y0+y1)/2-((t+b)/2-H/2)/z, z};
  }
  function mwbNah(){
    // Nahaufnahme bei Sturz, Mitreissen, Fass-Treffer und roter Karte; bei Fass und Balken schon, waehrend sie noch fliegen
    const e=(MS.protokoll||[]).filter(e=>!e.schiri&&(e.art==="sturz"||e.art==="abriss"||e.art==="kappen_rot"||(e.art==="treffer"&&e.waffe==="fass"))&&MS.t>=e.t-1.0&&MS.t<e.t+1.7).pop();
    if(e)return {burg:e.burg,y:e.art==="kappen_rot"?MWB.H-3:e.zy!=null?e.zy:e.y!=null?e.y:6};
    for(const F of MS.burgen){ const w=(F.wuerfe||[]).find(w=>!(w.von&&w.von.schiri)&&(w.art==="fass"||w.art==="balken")&&w.rest<0.9); if(w)return {burg:F.seite,y:w.y}; }
    return null;
  }
  function mwbKamera(M){
    const S=mwbZustand(), breit=MWB.ABSTAND+MWB.L*MWB.EX+52, n=mwbNah();
    const obenW=-(12*MWB.PPM+Math.max(78,MWB.FIG+34)), untenW=MWB.FUSS+22;
    // ganze Breite: die Karten decken nur die oberen Ecken (Himmel); Schilder weichen ihnen aus
    const weit=mwbRahmen(M,-breit,breit,obenW,untenW);
    let ziel=weit;
    if(n){ const mitte=mwbW(n.burg,[MWB.L*MWB.EX*0.5,0])[0], hoch=mwbKl(n.y,3.5,9), z=weit.z*1.3, cy=MWB.L*0.5*MWB.EY-hoch*MWB.PPM-10;
      const hoehe=(H-M.unten-M.oben)/z, y0=Math.max(obenW,Math.min(untenW-hoehe,cy+MWB.DY+50-hoehe));   // oben bleibt der Werfer im Bild
      ziel={x:mitte, y:y0+hoehe/2-((M.oben+H-M.unten)/2-H/2)/z, z, burg:n.burg}; }
    const dt=MS.t-S.kamT; S.kamT=MS.t;
    if(!S.kam||dt<0||dt>0.6)S.kam={x:ziel.x,y:ziel.y,z:ziel.z};
    else { const k=1-Math.exp(-dt*5), C=S.kam; C.x+=(ziel.x-C.x)*k; C.y+=(ziel.y-C.y)*k; C.z*=Math.exp(Math.log(ziel.z/C.z)*k); }
    S.kam.burg=ziel.burg;
    return S.kam;
  }
  // kleines Bild der anderen Burg waehrend einer Nahaufnahme
  function mwbKleinbild(M,farbe,nah){
    const b=1-nah, s=M.s, w=280*s, h=176*s, x=nah===0?W-w-10*s:10*s, y=H-M.unten-h-6*s, z=Math.min(w/(MWB.L*MWB.EX+110),h/(12*MWB.PPM+MWB.L*MWB.EY+100));
    mwbKasten(x-3,y-3,w+6,h+6,8*s,"rgba(10,11,20,.95)",farbe[b],3);
    ctx.save(); ctx.beginPath(); ctx.rect(x,y,w,h); ctx.clip();
    const mitte=mwbW(b,[MWB.L*MWB.EX*0.5,0])[0];
    ctx.translate(x+w/2,y+h/2); ctx.scale(z,z); ctx.translate(-mitte,(12*MWB.PPM+40-MWB.L*MWB.EY)/2);
    ctx.drawImage(mwbGebacken.land,MWB_LAND.x0,MWB_LAND.y0); mwbBurgZeichnen(ctx,b,farbe,[],true);
    ctx.restore();
    const text=MWB_BURG[b].name+" · "+mwbDe(mwbStandSumme(MS.burgen[b]))+" m"; setzeFont(ctx,"700 "+Math.round(13*s)+"px 'Barlow Condensed',sans-serif"); const tw=ctx.measureText(text).width+14*s;
    mwbKasten(x+4*s,y+4*s,tw,19*s,5*s,"rgba(10,11,20,.9)"); mwbText(text,x+4*s+tw/2,y+14*s,13*s,farbe[b],"center");
  }
  function mwbKasten(x,y,w,h,r,fuell,rand,breite){ ctx.beginPath(); ctx.roundRect(x,y,w,h,r); ctx.fillStyle=fuell; ctx.fill(); if(rand){ ctx.strokeStyle=rand; ctx.lineWidth=breite||1; ctx.stroke(); } }
  function mwbText(t,x,y,px,farbe,align,gewicht,schrift){
    setzeFont(ctx,(gewicht||700)+" "+Math.round(px)+"px "+(schrift||"'Barlow Condensed',sans-serif")); ctx.fillStyle=farbe; ctx.textAlign=align||"left"; ctx.textBaseline="middle"; ctx.fillText(String(t),x,y);
  }
  function mwbSchilder(M,schilder,kam){
    const s=M.s, gesetzt=(M.karten||[]).map(k=>Object.assign({},k));
    const sx=(x)=>(x-kam.x)*kam.z+W/2, sy=(y)=>(y-kam.y)*kam.z+H/2;
    const figuren=mwbZustand().figuren.map(f=>({x:sx(f.x),y:sy(f.y),w:f.w*kam.z,h:f.h*kam.z}));
    const rang={ruf:0,name:1,schiri:2,marke:3,hoehe:4};
    const trifft=(a,o)=>Math.abs(a.x-o.x)<(a.w+o.w)/2+1&&Math.abs(a.y-o.y)<(a.h+o.h)/2+1;
    for(const q of schilder.slice().sort((a,c)=>rang[a.art]-rang[c.art]||c.y-a.y)){
      const px=(q.art==="ruf"?18:q.art==="name"?13:12)*s; setzeFont(ctx,"700 "+Math.round(px)+"px 'Barlow Condensed',sans-serif");
      const w=ctx.measureText(q.text).width+px*0.8, h=px*1.3;
      const x0=sx(q.x), y0=sy(q.y);
      const orte=q.art==="name"?[[x0,y0],[x0-w/2-24*kam.z,sy(q.mitte+(q.y-q.y))],[x0+w/2+24*kam.z,sy(q.mitte)],[x0,sy(q.kopf)],[x0-w/2-24*kam.z,y0],[x0+w/2+24*kam.z,y0],[x0,y0+h+2],[x0,sy(q.kopf)-h-2]]
        :q.art==="schiri"?[[x0,y0],[x0,y0-h-2]]   // "Schiri" steht immer ueber dem Kopf
        :q.anker==="links"?[[x0+w/2,y0],[x0+w/2,y0-h-2]]:q.anker==="rechts"?[[x0-w/2,y0],[x0-w/2,y0-h-2]]:[[x0,y0],[x0,y0-h-2],[x0+w*0.7,y0],[x0-w*0.7,y0],[x0,y0-2*h-4]];
      const passt=(o,streng)=>{ const a={x:mwbKl(o[0],M.kl+w/2+2,W-M.kr-w/2-2),y:mwbKl(o[1],M.oben+h/2,H-M.unten-h/2),w,h}; if(gesetzt.some(g2=>trifft(a,g2)))return null; if(streng&&figuren.some(f=>trifft(a,f)))return null; return a; };
      let a=null; for(const o of orte){ a=passt(o,q.art==="name"); if(a)break; }
      if(!a)for(const o of orte){ a=passt(o,false); if(a)break; }
      if(!a){ a={x:mwbKl(x0,M.kl+w/2+2,W-M.kr-w/2-2),y:mwbKl(y0,M.oben+h/2,H-M.unten-h/2),w,h}; for(let i=0;i<10&&gesetzt.some(g2=>trifft(a,g2));i++)a.y+=h+2; }
      gesetzt.push(a);
      const voll=q.art==="name"||q.art==="ruf";
      mwbKasten(a.x-w/2,a.y-h/2,w,h,h*0.28,q.art==="name"?q.farbe:q.art==="ruf"?"rgba(14,10,24,.94)":"rgba(10,12,20,.86)",q.farbe,q.art==="ruf"?2:1);
      mwbText(q.text,a.x,a.y+1,px,q.art==="name"?"#140d05":q.farbe,"center");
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

  // Zuschauer am Fuss der Felsen, so gross wie die Figuren daneben (Chris, 30.12.: „zuschauer sind bisschen klein vs die spieler“).
  // Nur nahe der Mitte: dort haengen die Kletterer hoch ueber ihnen. Wer jubelt, huepft.
  const MWB_VOLK=Object.freeze([["jubel",-150,0],["volk_a",-318,4],["jubel_b",-486,2],["jubel_b",150,2],["volk_b",318,4],["jubel",486,0]]);
  function mwbVolkZeichnen(g,t){
    const F=2.6;
    MWB_VOLK.forEach(([k,x,dy],i)=>{ const im=mwbBild(k); if(!im)return; const w=im.width*F, h=im.height*F, huepf=k.indexOf("jubel")===0?Math.round(Math.abs(Math.sin(t*5+i*1.7))*5):0;
      mwbGlut(g,x,MWB.FUSS+dy+14,w*0.5,14,"10,6,18",0.55); g.drawImage(im,Math.round(x-w/2),Math.round(MWB.FUSS+dy+18-h-huepf),w,h); });
  }
  // SPIELVERLAUF (30.12.): Treffer, Abstuerze, Ankuenfte und Fuehrungswechsel aus dem Protokoll der Rechnung als Hoehepunkte ins Protokoll
  // (#feed, liest die Endtafel). Kein Band ueber dem Bild (kind "mauersturm", 70-01): die Buehne zeigt das Ereignis selbst. Nur Anzeige.
  const MWB_WAFFE={stein:"Stein",oel:"Öl",fass:"Fass",bienen:"Bienenkorb",balken:"Balken"};
  function mwbVerlauf(){
    if(MWB.vMS!==MS){ MWB.vMS=MS; MWB.vI=0; MWB.vFuehrt=-1; }
    const P=MS.protokoll||[];
    const name=(id)=>{ const q=mwbSpieler(id); return q?mwbKurz((q.k||q.werfer).u.n):"Der Schiri"; };
    // Hoehepunkte sind nur Abstuerze und Ankuenfte (kind "mauersturm-moment", daraus waehlt 71-08 die Szene des Spiels) und Fuehrungswechsel; Treffer nur unter "Alles".
    const melde=(seite,txt)=>feed(seite,txt,true,undefined,"mauersturm-moment"), treffer=(seite,txt)=>feed(seite,txt,false,undefined,"mauersturm");
    for(;MWB.vI<P.length;MWB.vI++){
      const e=P[MWB.vI];
      if(e.art==="treffer")treffer(e.schiri?-1:1-e.burg,(e.schiri?"Der Schiri":name(e.a))+" trifft "+name(e.z)+(MWB_WAFFE[e.waffe]?" ("+MWB_WAFFE[e.waffe]+")":"")+".");
      else if(e.art==="sturz")melde(e.burg,name(e.a)+" stürzt ab.");
      else if(e.art==="abriss")melde(e.burg,name(e.a)+" reißt "+name(e.z)+" mit: Absturz am Seil.");
      else if(e.art==="oben")melde(e.burg,name(e.a)+" ist oben angekommen.");
    }
    const m=[0,1].map(b=>mwbStandSumme(MS.burgen[b])), d=m[0]-m[1];
    if(Math.abs(d)>=0.5){ const f=d>0?0:1;
      if(f!==MWB.vFuehrt){ if(MWB.vFuehrt>=0)feed(f,"Führungswechsel: "+hudSeitenName(f)+" liegt jetzt vorn ("+mwbDe(m[f])+" zu "+mwbDe(m[1-f])+" m).",true,undefined,"mauersturm"); MWB.vFuehrt=f; } }
  }
  function mauersturmZeichnen(){
    if(!MS||!MS.burgen)return;
    mwbVerlauf();
    mwbBilderLaden();
    cv.dataset.fortsetzungRuhig="1";   // ueber und unter der Leinwand nur Himmel bzw. Wiese, keine Spiegelung
    if(cv.dataset.mwb!=="1"){ cv.dataset.mwb="1"; cv.title="Mauersturm: Beide Teams klettern gleichzeitig an ihrer Burg. Oben werfen ein Gegner und die Schiris. Es zählen nur Höhenmeter."; }
    ctx.save(); ctx.imageSmoothingEnabled=false; ctx.fillStyle="#171a30"; ctx.fillRect(0,0,W,H);
    mwbLayout(Math.max(MS.burgen[0].kletterer.length,MS.burgen[1].kletterer.length));
    if(mwbAlleDa()&&(!mwbGebacken||mwbGebacken.L!==MWB.L)){ const stein=mwbSteinBauen(); mwbGebacken={L:MWB.L, land:mwbGebacken?mwbGebacken.land:mwbLandBacken(), burgen:[mwbBurgBacken("uhr",stein.uhr),mwbBurgBacken("dorn",stein.dorn)], waffen:mwbGebacken?mwbGebacken.waffen:mwbWaffenBauen()}; }
    if(!mwbGebacken){ ctx.restore(); return; }
    const farbe=mwbFarben(), M=mwbHudMasse(), kam=mwbKamera(M), schilder=[]; mwbZustand().figuren.length=0;
    ctx.save();
    ctx.translate(W/2,H/2); ctx.scale(kam.z,kam.z); ctx.translate(-kam.x,-kam.y);
    ctx.drawImage(mwbGebacken.land,MWB_LAND.x0,MWB_LAND.y0);
    mwbBurgZeichnen(ctx,0,farbe,schilder);
    mwbBurgZeichnen(ctx,1,farbe,schilder);
    mwbVolkZeichnen(ctx,rennT);
    ctx.restore();
    const vg=ctx.createRadialGradient(W/2,H*0.52,H*0.45,W/2,H*0.52,W*0.62); vg.addColorStop(0,"rgba(10,8,24,0)"); vg.addColorStop(1,"rgba(10,8,24,.45)"); ctx.fillStyle=vg; ctx.fillRect(0,0,W,H);
    mwbSchilder(M,kam.burg!=null?schilder.filter(q=>q.burg===kam.burg):schilder,kam);
    if(kam.burg!=null)mwbKleinbild(M,farbe,kam.burg);
    if(MS.probe){ const s=M.s, text="Nachgestellte Szene"; setzeFont(ctx,"700 "+Math.round(12*s)+"px 'Barlow Condensed',sans-serif"); const tw=ctx.measureText(text).width+14*s; mwbKasten(W/2-tw/2,H-M.unten-20*s,tw,17*s,4*s,"rgba(10,11,20,.85)"); mwbText(text,W/2,H-M.unten-11*s,12*s,"#c9c2b0","center"); }
    mwbKopfanzeige(M,farbe);
    ctx.restore();
  }

  // ---------------- Nachgestellte Szene (nur Sichtung/Test): Zustand nach der Schnittstelle, aus den aufgestellten Spielern, ohne Zufall.
  // Ersetzt die Rechnung NICHT; sobald 64-11 zwei Burgen fuehrt, zeichnet die Buehne deren MS. ----------------
  function mwbProbeStand(k){
    const teams=[0,1].map(s=>LAEUFER.filter(u=>u.seite===s).slice(0,k));
    const schiris=k>=5?2:k>=3?1:0;
    const burgen=[0,1].map(b=>{
      const n=teams[b].length-1;
      const kletterer=teams[b].slice(0,n).map((u,i)=>({u,id:u.id,x:n===1?2.0:i*(4.0/(n-1)),y:(n===1?0.6:(n-1-i)*1.5+0.2)+(b?0:0.15),spur:i,pause:0,oel:0,bienen:0,verletzt:false,oben:null,
        tempo:(n===1?0.2:0.19)+(b?-0.012:0.006)*1+((i*7+b*3)%5-2)*0.008}));
      const werfer={u:teams[1-b][teams[1-b].length-1],id:teams[1-b][teams[1-b].length-1].id,x:n===1?2.0:1.6,y:12,lad:0,plan:null};
      const sch=Array.from({length:schiris},(_,i)=>({u:{n:"Schiri",seite:-1},id:-(b+1)*10-i,x:schiris===1?3.4:(i?3.9:0.2),y:12,lad:1,plan:null}));
      return {seite:b,kletterer,werfer,schiris:sch,vorrat:{stein:4,oel:2,fass:2,bienen:2,balken:1},wuerfe:[],haken:{x:2,y:12}};
    });
    const id=new Map(); for(const F of burgen)for(const q of F.kletterer)id.set(q.id,q);
    // Drehbuch: [Zeit Abwurf, Burg, wer wirft (-1 Werfer, 0/1 Schiri), Platz des Ziels (0 oben .. ), Waffe, Ausgang]
    const d=[[2.5,0,-1,1,"stein","ausweichen"],[5.5,1,-1,0,"oel","treffer"],[10,0,1,2,"fass","ausweichen"],[10,1,1,2,"fass","treffer"],
      [15.5,0,-1,0,"stein","sturz"],[20.5,1,-1,3,"bienen","treffer"],[25,0,0,3,"stein","treffer"],[25,1,0,3,"stein","ausweichen"],[30.5,1,-1,0,"balken","sturz"],[31.5,0,-1,2,"oel","treffer"]];
    return {t:0,burgen,protokoll:[],probe:true,drehbuch:d.map(x=>({t:x[0],burg:x[1],wer:x[2],platz:x[3],waffe:x[4],aus:x[5]})),id};
  }
  function mwbProbeSchritt(dt){
    const t0=MS.t; MS.t+=dt; const t=MS.t, FLUG=1.7;
    const notiere=(art,burg,a,z,extra)=>MS.protokoll.push(Object.assign({t:MS.t,burg,art,a,z},extra||{}));
    for(const e of MS.drehbuch){
      const F=MS.burgen[e.burg], von=e.wer<0?F.werfer:F.schiris[Math.min(e.wer,F.schiris.length-1)];
      if(!von)continue;
      const platz=Math.min(e.platz,F.kletterer.length-1), z=F.kletterer[platz], nachbar=F.kletterer[platz===0?1:platz-1];
      if(t>=e.t-0.8&&t0<e.t-0.8){ von.plan={waffe:e.waffe,ziel:z}; }
      if(t>=e.t&&t0<e.t){ von.plan=null; const vy=Math.min(11,z.y+(z.pause>0?0:z.tempo*FLUG)); F.wuerfe.push({von,ziel:z,art:e.waffe,radius:e.waffe==="fass"||e.waffe==="balken"?1.2:0.8,x:z.x,y:vy,rest:FLUG,dauer:FLUG,aus:e.aus}); if(F.vorrat[e.waffe]>0&&e.wer<0)F.vorrat[e.waffe]--; notiere("wurf",e.burg,von.id,z.id,{waffe:e.waffe}); }
      if(nachbar&&t>=e.t+0.35&&t0<e.t+0.35&&e.wer<0)notiere("warnung",e.burg,nachbar.id,z.id);
      if(e.aus==="ausweichen"&&t>=e.t+FLUG-0.45&&t0<e.t+FLUG-0.45){ z.zurueck=z.x; z.x+=z.x>2?-0.75:0.75; z.pause=Math.max(z.pause,0.9); notiere("ausweichen",e.burg,z.id,z.id); }
    }
    MS.burgen.forEach((F,b)=>{
      for(let i=F.wuerfe.length-1;i>=0;i--){
        const w=F.wuerfe[i]; w.rest-=dt; if(w.rest>0)continue;
        F.wuerfe.splice(i,1); const z=w.ziel;
        if(w.aus==="ausweichen"){ notiere("vorbei",b,w.von.id,z.id,{waffe:w.art,x:w.x,y:w.y}); continue; }
        notiere("treffer",b,w.von.id,z.id,{waffe:w.art,x:z.x,y:z.y});
        if(w.art==="oel"){ z.oel=4; } else if(w.art==="bienen"){ z.bienen=5; } else z.pause=Math.max(z.pause,1.4);
        if(w.aus==="sturz"){
          const i=F.kletterer.indexOf(z), halter=F.kletterer[i===F.kletterer.length-1?i-1:i+1];
          notiere("sturz",b,z.id,z.id,{x:z.x,y:z.y}); z.y=Math.max(0,z.y-2.6); z.pause=2.6;
          if(halter){ halter.pause=Math.max(halter.pause,1.4); notiere("halt",b,halter.id,z.id); }
        } else if(w.art==="fass"){ z.y=Math.max(0,z.y-0.9); }
      }
      for(const k of F.kletterer){
        k.oel=Math.max(0,k.oel-dt); k.bienen=Math.max(0,k.bienen-dt);
        if(k.pause>0){ k.pause=Math.max(0,k.pause-dt); if(k.pause===0&&k.zurueck!=null){ k.x=k.zurueck; k.zurueck=null; } continue; }
        if(k.oben==null){ k.y=Math.min(12,k.y+k.tempo*dt*(k.oel>0?0.35:k.bienen>0?0.6:1)); if(k.y>=12){ k.oben=MS.t; notiere("oben",b,k.id,k.id); } }
      }
      // Seil: Nachbarn hoechstens 3 m auseinander
      for(let i=1;i<F.kletterer.length;i++){ const p=F.kletterer[i-1], q=F.kletterer[i]; if(p.y-q.y>3)q.y=p.y-3; }
      F.haken.x=F.kletterer[0].x;
    });
  }
  // Die Sichtung startet die Szene; ab dann laeuft sie ueber den normalen Schritt (64-02) und das HUD liest sie wie eine Rechnung.
  function mwbProbeStarten(k){ MS=mwbProbeStand(k||6); bahnMauersturmAktiv=true; rennT=0; done=false; mwbSt=null; }
  function sondenMauersturmBuehne(){ return {
    mauersturmLage:()=>MS&&MS.burgen?{t:MS.t,done,protokoll:MS.protokoll.map(e=>Object.assign({},e)),stand:[0,1].map(b=>mwbStandSumme(MS.burgen[b]))}:null,
    mauersturmProbe:(k)=>{ mwbProbeStarten(k); mauersturmZeichnen(); return true; },
    mauersturmStandbild:(k,bei)=>{ mwbProbeStarten(k); const ziel=bei!=null?bei:16.6; while(MS.t<ziel-1e-9){ mwbProbeSchritt(0.05); rennT=MS.t; } mauersturmZeichnen(); return !!mwbGebacken; },
    mauersturmSzene:(k,bis)=>{ if(!MS||!MS.probe||bis<MS.t-1e-6)mwbProbeStarten(k); while(MS.t<bis-1e-9){ mwbProbeSchritt(Math.min(0.05,bis-MS.t)); rennT=MS.t; mwbKamera(mwbHudMasse()); } mauersturmZeichnen(); return MS.protokoll.length; },
  }; }
  // </hash-aus>
