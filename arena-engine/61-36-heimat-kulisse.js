  // <hash-aus> HEIMAT-KULISSE (H1, 28.12.): beim Heimspiel traegt die Halle den Ort des Klubs; reine Anzeige, kein rr(), kein Schreibzugriff auf Spielerobjekte, zaehlt nicht zum Motor-Hash.
  // ==================== HEIMAT-ARENA: DIE STADT DES HEIMKLUBS HINTER HALLE UND RAENGEN ===================================================
  // Probe: nur Vigilante Wranglers (Nachtburg), nur Basketball (61-32, Dreier 61-33). Die Waende der fernen Seiten werden zur niedrigen
  // Bruestung, darueber liegen Nachthimmel und die Stadt im Dunst. Spielflaeche, Figuren und Anzeigen bleiben ungefaerbt.
  // Die Stadt steht IMMER auf der Bruestungslinie (Fuss aus der Wandgeraden gerechnet, Bruestung danach gemalt): bei jeder Kamerafahrt
  // und jedem Zoom schwebt nichts. Sie zieht langsamer mit als die Halle (Ferne). Rueckweg: OLY_HEIMAT_ARENA=aus (Server),
  // ?heimat=0 bzw. localStorage "olyHeimatArena"="0".
  const HEIMAT_ARENEN={"V-W":{ort:"nachtburg", bild:"/sprites/welten/heimat/nachtburg.png",
    himmel:["#1c1742","#40377a"], dunst:"128,112,196", schleier:"rgba(74,52,156,.22)", ton:"rgba(62,44,124,",
    fenster:"#ffdf7a", boden:"#1d1832", wand:["#2a2350","#332a5e"], leiste:["#574a92","#483d7e"],
    rang:["#4a4470","#423c66"], stufe:"#292447", bande:"#211d40"}};
  const HEIMAT_BRUESTUNG=2.55;   // Meter Wandhoehe unter dem Himmel
  let heimatBildRoh=null, heimatStadtFertig=null, heimatDunstBild=null;
  function heimatAbgeschaltet(){
    try{
      if(echterKader&&echterKader.meta&&echterKader.meta.heimatArena===false)return true;
      const q=typeof location!=="undefined"&&/[?&]heimat=([01])\b/.exec(location.search||"");
      if(q)return q[1]==="0";
      return typeof localStorage!=="undefined"&&localStorage.getItem("olyHeimatArena")==="0";
    }catch(e){ return false; }
  }
  let heimatMerk;   // je Motorlauf einmal entschieden
  function heimatArena(){
    if(heimatMerk===undefined){
      const kurz=echteVereine&&echteVereine[0].kurz;
      heimatMerk=kurz&&HEIMAT_ARENEN[kurz]&&!heimatAbgeschaltet()?HEIMAT_ARENEN[kurz]:null;
      if(heimatMerk)heimatBildRoh=feldIsoBild(heimatMerk.bild);
    }
    return heimatMerk;
  }
  // Die Stadt einmal vorgerendert: ohne die runde Grundplatte des Kartenzeichens, Unterkante ausgeblendet, je Ferne eine Toenung.
  const HEIMAT_AUS={x:86,y:28,w:256,h:320};   // Ausschnitt im 400er-Bild
  const HEIMAT_UMRISS=[[86,28],[342,28],[342,285],[305,322],[258,346],[170,346],[122,322],[86,285]];   // schneidet die Platte ab
  function heimatStadtBacken(h){
    if(heimatStadtFertig)return heimatStadtFertig;
    if(!feldIsoDa(heimatBildRoh))return null;
    const A=HEIMAT_AUS, leinwand=()=>{ const c=document.createElement("canvas"); c.width=A.w; c.height=A.h; return c; };
    const roh=leinwand(), rg=roh.getContext("2d");
    rg.save(); rg.beginPath(); HEIMAT_UMRISS.forEach(([x,y],i)=>i?rg.lineTo(x-A.x,y-A.y):rg.moveTo(x-A.x,y-A.y)); rg.closePath(); rg.clip();
    rg.drawImage(heimatBildRoh,-A.x,-A.y); rg.restore();
    // erleuchtete Fenster merken: sie duerfen im Dunst weiter leuchten
    const licht=leinwand(), lg=licht.getContext("2d");
    try{
      const d=rg.getImageData(0,0,A.w,A.h), p=d.data;
      for(let i=0;i<p.length;i+=4)if(!(p[i+3]>200&&p[i]>190&&p[i+1]>170&&p[i+2]<120))p[i+3]=0;
      lg.putImageData(d,0,0);
    }catch(e){}
    const fertig=(deck,fensterDeck)=>{
      const c=leinwand(), g=c.getContext("2d"); g.drawImage(roh,0,0);
      g.globalCompositeOperation="source-atop"; g.fillStyle=h.ton+deck+")"; g.fillRect(0,0,A.w,A.h);
      g.globalCompositeOperation="source-over"; g.globalAlpha=fensterDeck; g.drawImage(licht,0,0);
      g.shadowColor=h.fenster; g.shadowBlur=6; g.drawImage(licht,0,0); g.shadowBlur=0; g.globalAlpha=1;
      g.globalCompositeOperation="destination-out";
      const v=g.createLinearGradient(0,A.h-70,0,A.h-4); v.addColorStop(0,"rgba(0,0,0,0)"); v.addColorStop(1,"rgba(0,0,0,1)");
      g.fillStyle=v; g.fillRect(0,A.h-70,A.w,70);
      return c;
    };
    heimatStadtFertig={nah:fertig(0.32,1),fern:fertig(0.72,0.55)};
    return heimatStadtFertig;
  }
  function heimatDunstBacken(h){
    if(heimatDunstBild)return heimatDunstBild;
    const c=document.createElement("canvas"); c.width=256; c.height=96;
    const g=c.getContext("2d"); g.translate(128,48); g.scale(1,0.375);
    const v=g.createRadialGradient(0,0,8,0,0,128); v.addColorStop(0,"rgba("+h.dunst+",.46)"); v.addColorStop(1,"rgba("+h.dunst+",0)");
    g.fillStyle=v; g.fillRect(-128,-128,256,256);
    return (heimatDunstBild=c);
  }
  // Die beiden Oberkanten der Bruestung im Bild: Ecke, ein Punkt auf der Stirnwand (links) und einer auf der Rueckwand (rechts).
  function heimatKante(kr){
    const G=BB_HALLE, hinten=G.vorn-G.reihen*G.reihe, H0=HEIMAT_BRUESTUNG;
    const e=fbIsoHoch(kr,G.x0,hinten,H0), l=fbIsoHoch(kr,G.x0,hinten+400,H0), r=fbIsoHoch(kr,G.x0+400,hinten,H0);
    const ml=(l[1]-e[1])/(l[0]-e[0]), mr=(r[1]-e[1])/(r[0]-e[0]);
    return {e, ml, mr, y:(x)=>e[1]+(x-e[0])*(x<e[0]?ml:mr)};
  }
  // Skyline: Versatz zur Hallenecke (Bildpunkte bei Zoom 1), Groesse, fern?, gespiegelt?, Versinken hinter der Bruestung.
  // Hinten eine dichte Stadtsilhouette, davor wenige groessere Viertel mit der Burg. Die Reihe wiederholt sich, damit jeder
  // Kameraausschnitt Stadt zeigt.
  const HEIMAT_PERIODE=1500;
  const HEIMAT_SKYLINE=[];
  for(let i=0;i<13;i++)HEIMAT_SKYLINE.push([-750+i*115+(kernHash(i,3,311)-0.5)*44, 0.22+kernHash(i,5,313)*0.15, 1, i%2, 4+kernHash(i,9,317)*14]);
  HEIMAT_SKYLINE.push([-600,0.36,0,1,14],[-370,0.70,0,0,12],[-260,0.34,0,1,18],[250,0.33,0,1,12],[540,0.58,0,1,14],[640,0.32,0,0,16]);
  // Himmel und Stadt, VOR den Waenden gemalt: nur die Flaeche oberhalb der Bruestungskante. In der nahen Kamera liegt die Kante oft
  // ganz ueber dem Bild: dann wird nichts davon gemalt (Bildrate).
  function heimatHimmel(kr,h){
    const k=heimatKante(kr), z=0.5+0.5*Math.sqrt(kr.T/72), weit=4000;
    ctx.fillStyle=h.boden; ctx.fillRect(0,0,W,H);
    if(k.y(0)<=0&&k.y(W)<=0)return;
    ctx.save();
    const v=ctx.createLinearGradient(0,0,0,H*0.62); v.addColorStop(0,h.himmel[0]); v.addColorStop(1,h.himmel[1]);
    ctx.fillStyle=v; ctx.beginPath();
    ctx.moveTo(k.e[0]-weit,k.e[1]-weit*k.ml); ctx.lineTo(k.e[0],k.e[1]); ctx.lineTo(k.e[0]+weit,k.e[1]+weit*k.mr);
    ctx.lineTo(k.e[0]+weit,-weit*2); ctx.lineTo(k.e[0]-weit,-weit*2); ctx.closePath(); ctx.fill();
    // Sterne: praktisch unendlich fern, stehen still (kein Mond: er laege in der App unter den Spielerkarten und saehe wie ein Fleck aus)
    ctx.fillStyle="rgba(226,220,255,.55)";
    for(let i=0;i<60;i++){ const x=kernHash(i,7,301)*W, y=kernHash(i,11,307)*H*0.55; ctx.fillRect(x,y,i%7?1:2,i%7?1:2); }
    const stadt=heimatStadtBacken(h), dunst=heimatDunstBacken(h);
    if(stadt){
      const A=HEIMAT_AUS;
      for(const [dx,g,fern,spiegel,tief] of HEIMAT_SKYLINE){
        const par=fern?0.6:0.82;   // Anteil, mit dem die Schicht der Halle folgt
        let x=(k.e[0]-W/2)*par+W/2+dx*z;
        const per=HEIMAT_PERIODE*z, w=A.w*g*z, ho=A.h*g*z;
        x-=Math.ceil((x+w)/per-1)*per;
        for(;x-w<W;x+=per){
          const fuss=k.y(x)+tief*z+8*z;   // ein Stueck hinter der Bruestung
          if(fuss-ho>H||fuss<0||x+w<0)continue;
          ctx.save(); ctx.translate(x,fuss); if(spiegel)ctx.scale(-1,1);
          ctx.globalAlpha=fern?0.8:0.96; ctx.drawImage(fern?stadt.fern:stadt.nah,-w/2,-ho,w,ho); ctx.restore();
        }
      }
    }
    // Dunst am Fuss der Stadt: ziehende Schwaden entlang der Kante
    const schritt=130*z, lauf=(fsT*5)%schritt, x0=k.e[0]-Math.ceil(k.e[0]/schritt+1)*schritt+lauf;
    for(let x=x0,i=0;x<W+schritt;x+=schritt,i++){
      const y=k.y(x)-10*z;
      if(y<-60||y>H+60)continue;
      ctx.drawImage(dunst,x-150*z,y-46*z,300*z,92*z);
    }
    ctx.restore();
  }
  // Ortsfarbe auf den Zuschauern: je Bild einmal eingefaerbt (ein Schleier ueber die ganze Leinwand kostete je Frame zu viel).
  const heimatGetoent=new WeakMap();
  function heimatFan(im){
    let c=heimatGetoent.get(im);
    if(!c){
      c=document.createElement("canvas"); c.width=im.naturalWidth||im.width; c.height=im.naturalHeight||im.height;
      const g=c.getContext("2d"); g.drawImage(im,0,0); g.globalCompositeOperation="source-atop"; g.fillStyle=heimatArena().schleier; g.fillRect(0,0,c.width,c.height);
      heimatGetoent.set(im,c);
    }
    return c;
  }
  // </hash-aus>
