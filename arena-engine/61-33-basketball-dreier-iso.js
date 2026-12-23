  // <hash-aus> BASKETBALL-DREIER ISO (23.12.): der Dreier-Shootout auf der Feld-Iso-Buehne (61-30); reine Anzeige aus BD (32-02), kein rr(), zaehlt nicht zum Motor-Hash.
  // ==================== DREIER IN DER RAUTE: ZWEI HALBFELDER, BALLSTAENDER, FLUG, TREFFER AM KORB =====================================
  // Beide Schuetzen werfen gleichzeitig auf ihren eigenen Korb, die Koerbe liegen 28 m auseinander. Deshalb zwei Teilbilder (cfg.fenster):
  // links das Halbfeld der Heimseite, rechts das der Gastseite, je mit eigener stehender Kamera. So stehen Werfer, Staender und Korb gross und
  // zusammen im Bild. Halle, Parkett, Zuschauer und Koerbe sind die des Feldspiels (61-32), neu sind nur Staender, Baelle und die Anzeigen.
  // Gezeigt wird nur, was der Motor vorab gerechnet hat: Wege (bdFigurenSetzen), Wuerfe (BD.wuerfe), Zaehler. Rueckweg wie 61-30: ?feldiso=0.
  const bdIsoZ=(seite)=>seite===0?1:-1;
  const BD_ISO_RAND=180;   // Leinwandpunkte am Aussenrand, die bei 1920 und HUD 80 % unter den Spielerlisten liegen
  const bdIsoKorbPunkt=(seite)=>({x:bdKorbX(seite),y:H/2});
  // Stellung in Metern relativ zum eigenen Korb (wie BD.wege): wx Richtung Feldmitte, wy quer.
  const bdIsoWelt=(u)=>({wx:(u.x-bdKorbX(u.side))*bdIsoZ(u.side)/BK_FIBA.mx, wy:(u.y-H/2)/BK_FIBA.my});
  // Warteplatz: wer nicht dran ist, steht hinter den Staendern Richtung Mittellinie im eigenen Halbfeld. So bleibt er ganz im Teilbild und
  // unter keiner Anzeige (die Bank der alten Ansicht laege am Bildrand unter den Spielerkarten).
  const bdIsoWarteplatz=(seite,i)=>bdPx(seite,11.3,-5.5+i*1.1);
  function bdIsoStellung(u){
    const w=bdIsoWelt(u), k=Math.max(0,Math.min(1,(-w.wy-6.2)/1.7));
    if(k<=0)return null;
    const p=bdIsoWarteplatz(u.side,Math.max(0,(FSTEAM[u.side]||[]).indexOf(u)));
    return {x:u.x+(p.x-u.x)*k, y:u.y+(p.y-u.y)*k};
  }
  // Ballstaender neben dem Werfer, auf der Seite, die im Bild hinter ihm liegt. Er zeigt zum Korb.
  function bdIsoStaenderOrt(seite,st,abstand){
    const sp=bdStaender(st), a=BD_WINKEL[st]*Math.PI/180;
    let tx=-Math.sin(a), ty=Math.cos(a);
    if(tx*bdIsoZ(seite)+ty>0){ tx=-tx; ty=-ty; }
    return {wx:sp.wx+tx*abstand, wy:sp.wy+ty*abstand, rx:Math.cos(a), ry:Math.sin(a)};
  }
  function bdIsoTiefOrt(seite,st){
    const tp=bdTiefPunkt(st), a=(BD_WINKEL[st]+BD_WINKEL[st+1])/2*Math.PI/180;
    let tx=-Math.sin(a), ty=Math.cos(a);
    if(tx*bdIsoZ(seite)+ty>0){ tx=-tx; ty=-ty; }
    return {wx:tp.wx+tx*0.75, wy:tp.wy+ty*0.75};
  }
  // Der Wurf, den ein Schuetze gerade vorbereitet (sonst sein letzter) - daraus die aktuelle Station.
  function bdIsoWurfJetzt(u,f,tt){
    let letzter=null;
    for(const e of BD.wuerfe){
      if(e.schuetze!==u||e.fenster!==f.nr)continue;
      if(e.tRel>tt){ return letzter&&tt<letzter.tRel+0.15?letzter:e; }
      letzter=e;
    }
    return letzter;
  }
  function bdIsoLetzterEinschlag(seite,dauer){
    for(let i=BD.wuerfe.length-1;i>=0;i--){ const e=BD.wuerfe[i]; if(e.seite===seite&&e.tAus<=fsT&&fsT-e.tAus<dauer)return e; }
    return null;
  }
  // Ring und Netz aus den Wuerfen (61-32 fragt hier, weil es im Dreier keine Korb-Effekte gibt).
  function bdIsoKorbStand(links){
    const aus={dx:0,dy:0,rot:0,netz:0}, e=BD?bdIsoLetzterEinschlag(links?0:1,0.7):null;
    if(!e)return aus;
    const d=fsT-e.tAus;
    if(e.tor)aus.netz=Math.sin(Math.min(1,d/0.5)*Math.PI);
    else if(e.p>=0.5){ const amp=3.4*Math.exp(-d*5.5); aus.dy=Math.sin(d*38)*amp; aus.dx=Math.sin(d*29+1)*amp*0.35; }
    return aus;
  }
  function bdIsoJubel(){
    for(let i=BD.wuerfe.length-1;i>=0;i--){ const e=BD.wuerfe[i]; if(e.tor&&e.tAus<=fsT&&fsT-e.tAus<1.2)return e.seite; }
    return -1;
  }

  // ---- Ball ----------------------------------------------------------------------------------------------------
  function bdIsoBallMalen(px,py,r,gold){
    bbIsoBallMalen(px,py,r);
    if(!gold)return;
    ctx.save(); ctx.globalAlpha=0.62; ctx.fillStyle="#ffcf2e"; ctx.beginPath(); ctx.arc(px,py,r,0,6.3); ctx.fill();
    ctx.globalAlpha=1; ctx.strokeStyle="#fff3b0"; ctx.lineWidth=1.6; ctx.beginPath(); ctx.arc(px,py,r+0.6,0,6.3); ctx.stroke(); ctx.restore();
  }
  const bdIsoGold=(art)=>art!=="normal";
  // Ball im Flug und nach dem Einschlag. Ziel: Ring (Treffer und Ringtreffer) oder daneben. Rueckgabe null, wenn er nicht mehr zu sehen ist.
  function bdIsoFlugLage(kr,e,tt){
    const kx=bdKorbX(e.seite), my=H/2, z=bdIsoZ(e.seite), hand=bdPx(e.seite,e.wx,e.wy), m=BK_FIBA.mx;
    const ring=!e.tor&&e.p>=0.5, vorbei=!e.tor&&!ring, quer=((e.idx+e.stand)%2?1:-1);
    // Zielpunkt am Boden (Leinwand) und Hoehe in Metern
    const zx=kx+(vorbei?quer*0.2*m:0), zy=my+(vorbei?quer*0.75*BK_FIBA.my:0), zh=vorbei?2.9:3.05;
    if(tt<e.tAus){
      const ph=Math.max(0,(tt-e.tRel)/Math.max(0.01,e.tAus-e.tRel)), dist=Math.hypot((hand.x-zx)/m,(hand.y-zy)/BK_FIBA.my);
      return {x:hand.x+(zx-hand.x)*ph, y:hand.y+(zy-hand.y)*ph, h:2.25+(zh-2.25)*ph+(0.9+dist*0.11)*4*ph*(1-ph), flug:true};
    }
    const d=tt-e.tAus; if(d>0.85)return null;
    const boden=(h)=>Math.max(0.15,h);
    if(e.tor){
      // durch den Ring, durchs Netz, auf den Boden
      if(d<0.22)return {x:kx,y:my,h:3.05-d/0.22*0.7};
      const q=(d-0.22)/0.4;
      return {x:kx+z*Math.min(1,q)*0.35*m, y:my, h:q<1?boden(2.35-2.2*q*q):boden(0.15+Math.sin(Math.min(1,(d-0.62)/0.23)*Math.PI)*0.4)};
    }
    if(ring){
      // vom Ring hoch und zurueck ins Feld
      const q=d/0.85, dx=(hand.x-kx)/(Math.hypot(hand.x-kx,hand.y-my)||1), dy=(hand.y-my)/(Math.hypot(hand.x-kx,hand.y-my)||1);
      return {x:kx+dx*q*1.9*m, y:my+dy*q*1.9*m*0.6+quer*q*0.4*BK_FIBA.my, h:boden(3.05+3.2*q-6.4*q*q)};
    }
    const q=d/0.85;
    return {x:zx+(zx-hand.x)*q*0.22, y:zy+(zy-hand.y)*q*0.22, h:boden(zh-zh*q*q*1.2)};
  }
  function bdIsoFlugMalen(kr,e,tt){
    const b=bdIsoFlugLage(kr,e,tt); if(!b)return;
    const r=7*kr.fig, gold=bdIsoGold(e.art), [px,py]=bbIsoP(kr,b.x,b.y,b.h), [sx,sy]=bbIsoP(kr,b.x,b.y,0);
    feldIsoSchatten(sx,sy,r*0.8);
    if(b.flug){
      for(let i=1;i<=6;i++){
        const t2=tt-i*0.045; if(t2<e.tRel)break;
        const q=bdIsoFlugLage(kr,e,t2), p=bbIsoP(kr,q.x,q.y,q.h);
        ctx.fillStyle=(gold?"rgba(255,200,60,":"rgba(255,246,220,")+(0.42-i*0.06).toFixed(2)+")"; ctx.beginPath(); ctx.arc(p[0],p[1],r*(0.62-i*0.06),0,6.3); ctx.fill();
      }
    }
    bdIsoBallMalen(px,py,r,gold);
  }

  // ---- Boden: Stationen, Staender, tiefe Baelle -----------------------------------------------------------------
  // Nummer der Station vor dem Kreis (der Staender steht dahinter, sie bleibt lesbar).
  function bdIsoStationZahl(kr,p,text,dran){
    bdText(text,p[0],p[1]+0.52*kr.T*0.62,{px:13,gewicht:"800",farbe:dran?"#10141d":"#eef2f8",box:dran?"#ffd23a":"rgba(13,19,29,.85)",pad:5});
  }
  function bdIsoStationMarke(kr,p,dran,farbe){
    const r=0.52*kr.T;
    ctx.save();
    if(dran){
      const puls=1+0.08*Math.sin(fsT*7);
      ctx.fillStyle="rgba(255,210,58,.45)"; ctx.beginPath(); ctx.ellipse(p[0],p[1],r*1.25*puls,r*0.625*puls,0,0,6.3); ctx.fill();
      feldIsoRing(kr,p[0],p[1],"#ffd23a",3,1,r*1.25*puls);
    } else {
      ctx.fillStyle="rgba(8,11,17,.34)"; ctx.beginPath(); ctx.ellipse(p[0],p[1],r,r*0.5,0,0,6.3); ctx.fill();
      feldIsoRing(kr,p[0],p[1],farbe,1.6,0.8,r);
    }
    ctx.restore();
  }
  // Gestell mit vier Baellen (der letzte ist der Moneyball in Gold). Die Baelle liegen in Richtung Korb hintereinander.
  function bdIsoStaenderMalen(kr,seite,o,uebrig){
    const ort=(k,h)=>{ const p=bdPx(seite,o.wx+o.rx*k,o.wy+o.ry*k); return bbIsoP(kr,p.x,p.y,h); };
    const fuss=ort(0,0);
    feldIsoSchatten(fuss[0],fuss[1],17*kr.fig);
    ctx.save(); ctx.lineCap="round";
    for(const k of [-0.62,0.62])bbIsoLinie([ort(k,0),ort(k,0.86)],"#10141d",5*kr.fig);
    for(const h of [0.4,0.8]){ bbIsoLinie([ort(-0.62,h),ort(0.62,h)],"#10141d",6*kr.fig); bbIsoLinie([ort(-0.62,h),ort(0.62,h)],"#8fa3c2",3*kr.fig); }
    ctx.restore();
    const baelle=[];
    for(let b=4-uebrig;b<4;b++){ const p=ort(-0.5+b*0.335,0.98); baelle.push({p,gold:b===3}); }
    baelle.sort((a,b)=>a.p[1]-b.p[1]);
    for(const b of baelle)bdIsoBallMalen(b.p[0],b.p[1],5.6*kr.fig,b.gold);
  }
  function bdIsoDingeSeite(kr,seite){
    const liste=bbIsoDinge(kr), R=BD_REGEL, tt=fsT, f=bdFensterJetzt(tt), s=f?f.schuetzen[seite]:null, farbe=bbIsoFarbe(seite);
    const mine=s?BD.wuerfe.filter(e=>e.schuetze===s&&e.fenster===f.nr):[];
    const jetzt=s&&tt>=f.ansage&&tt<f.ende?bdIsoWurfJetzt(s,f,tt):null;
    for(let st=0;st<R.staender;st++){
      const sp=bdStaender(st), c=bdPx(seite,sp.wx,sp.wy), p=kernPunkt(kr,c.x,c.y);
      const dran=!!jetzt&&jetzt.art!=="tief"&&jetzt.stand===st;
      liste.push({t:-2e9+st,zeichne:()=>bdIsoStationMarke(kr,p,dran,farbe)});
      liste.push({t:p[1]+0.52*kr.T*0.5,zeichne:()=>bdIsoStationZahl(kr,p,String(st+1),dran)});
      const o=bdIsoStaenderOrt(seite,st,1.05), q=bdPx(seite,o.wx,o.wy);
      const weg=mine.filter(e=>e.stand===st&&e.art!=="tief"&&tt>=e.t0).length;
      liste.push({t:kernPunkt(kr,q.x,q.y)[1],zeichne:()=>bdIsoStaenderMalen(kr,seite,o,Math.max(0,R.baelle-weg))});
      if(st<R.staender-1&&R.tiefNach.includes(st+1)){
        const tp=bdTiefPunkt(st), tc=bdPx(seite,tp.wx,tp.wy), pt=kernPunkt(kr,tc.x,tc.y);
        const dt=!!jetzt&&jetzt.art==="tief"&&jetzt.stand===st;
        liste.push({t:-1e9+st,zeichne:()=>bdIsoStationMarke(kr,pt,dt,"#6fb4ff")});
        liste.push({t:pt[1]+0.52*kr.T*0.5,zeichne:()=>bdIsoStationZahl(kr,pt,"3 P",dt)});
        const to=bdIsoTiefOrt(seite,st), tq=bdPx(seite,to.wx,to.wy), da=!mine.some(e=>e.stand===st&&e.art==="tief"&&tt>=e.t0);
        liste.push({t:kernPunkt(kr,tq.x,tq.y)[1],zeichne:()=>{
          const a=bbIsoP(kr,tq.x,tq.y,0), b=bbIsoP(kr,tq.x,tq.y,0.82);
          feldIsoSchatten(a[0],a[1],9*kr.fig);
          bbIsoLinie([a,b],"#10141d",6*kr.fig); bbIsoLinie([a,b],"#6fb4ff",3*kr.fig);
          if(da)bdIsoBallMalen(b[0],b[1]-5*kr.fig,6*kr.fig,true);
        }});
      }
    }
    return liste;
  }

  // ---- Figuren ------------------------------------------------------------------------------------------------
  // Wohin eine stehende Figur schaut. Der Werfer immer im Profil zur Korbseite: die rein rechnerische Richtung zeigt an den oberen Staendern
  // nach vorn oder hinten (zur Kamera), und das liest sich nicht als Blick zum Korb. Die Wartenden schauen zum Werfer.
  // `von`/`ziel` sind gezeigte Stellen; im Bild waagerecht = +1 m laengs und -1 m quer (Raute).
  function bdIsoBlick(u){
    const f=bdFensterJetzt(fsT), s=f&&fsT>=f.ansage?f.schuetzen[u.side]:null, von=bdIsoStellung(u)||u;
    if(s&&s!==u){ const z=bdIsoStellung(s)||s; return {x:u.x+(z.x-von.x), y:u.y+(z.y-von.y)}; }
    const F=BK_FIBA, k=bdIsoKorbPunkt(u.side), dx=(k.x-von.x)/F.mx, dy=(k.y-von.y)/F.my;
    const sx=dx-dy, sy=(dx+dy)/2;   // Raute: Bild-x = (dx-dy)/2, Bild-y = (dx+dy)/4
    if(Math.abs(sx)<0.3*Math.abs(sy))return {x:u.x+(k.x-von.x), y:u.y+(k.y-von.y)};
    const r=sx>0?1:-1;
    return {x:u.x+r*F.mx, y:u.y-r*F.my};
  }
  function bdIsoSchild(u){
    const f=bdFensterJetzt(fsT);
    if(!f||fsT<f.ansage||!f.schuetzen.includes(u))return kernKuerzel(u);
    const n=String(u.n||""); return n.length>16?n.slice(0,15)+"…":n;
  }
  function bdIsoSprungMeter(u){
    for(const e of BD.wuerfe)if(e.schuetze===u&&fsT>=e.tRel-0.3&&fsT<e.tRel+0.3)return 0.45*Math.sin(Math.PI*(fsT-e.tRel+0.3)/0.6);
    return 0;
  }
  const bdIsoSprung=(u)=>{ const h=bdIsoSprungMeter(u), kr=feldIsoKameraStand&&feldIsoKameraStand.kr; return h>0&&kr?h*bbIsoZpm(kr):0; };

  // ---- Zuoberst je Teilbild: Baelle, vorderer Ring, Treffer oder Fehlwurf, Station und Uhr ueber dem Werfer ----------
  function bdIsoMarkenSeite(kr,punkte,seite){
    const tt=fsT, R=BD_REGEL, f=bdFensterJetzt(tt), s=f?f.schuetzen[seite]:null, links=seite===0;
    const kp=bdIsoKorbPunkt(seite), ring=bbIsoP(kr,kp.x,kp.y,3.05);
    ctx.save();
    const q=s?punkte.find(o=>o.u===s):null;
    // Ball in der Hand: vom Staender genommen, bis zum Abwurf
    if(q){
      const e=BD.wuerfe.find(w=>w.schuetze===s&&w.t0<=tt&&tt<w.tRel);
      if(e){
        const d=Math.hypot(ring[0]-q.px,ring[1]-q.py)||1, hebt=Math.max(0,Math.min(1,(tt-e.t0)/Math.max(0.05,e.tRel-e.t0)));
        bdIsoBallMalen(q.px+(ring[0]-q.px)/d*13*kr.fig, q.py-q.hub-(28+hebt*34)*kr.fig, 7*kr.fig, bdIsoGold(e.art));
      }
    }
    for(const e of BD.wuerfe)if(e.seite===seite&&tt>=e.tRel&&tt<e.tAus+0.85)bdIsoFlugMalen(kr,e,tt);
    bbIsoKorb(kr,links,true);
    // Ausgang am Korb
    const ruf=bdIsoLetzterEinschlag(seite,1.1);
    if(ruf){
      const d=tt-ruf.tAus;
      if(ruf.tor){
        ctx.globalAlpha=Math.max(0,1-d/0.8); ctx.strokeStyle=ruf.art==="normal"?"#7ee08a":"#ffd23a"; ctx.lineWidth=3;
        for(let i=0;i<12;i++){ const w=i*Math.PI/6, r=16+Math.min(0.8,d)*44; ctx.beginPath(); ctx.moveTo(ring[0]+Math.cos(w)*r*0.65,ring[1]+Math.sin(w)*r*0.45); ctx.lineTo(ring[0]+Math.cos(w)*r,ring[1]+Math.sin(w)*r*0.7); ctx.stroke(); }
        ctx.globalAlpha=1;
        bdText("TREFFER +"+ruf.wert,ring[0],ring[1]+58*kr.fig+Math.min(1,d)*8,{px:24,haus:true,gewicht:"400",farbe:"#10141d",box:ruf.art==="normal"?"#7ee08a":"#ffd23a",rand:"#10141d",pad:10});
      } else {
        bdText(ruf.p>=0.5?"✕ RING":"✕ DANEBEN",ring[0],ring[1]+58*kr.fig,{px:19,haus:true,gewicht:"400",farbe:"#fff",box:"rgba(179,38,30,.95)",rand:"#10141d",pad:9});
      }
    }
    // Uhr und Station ueber dem Werfer
    if(q&&tt>=f.start&&tt<f.ende){
      const rest=f.start+R.sek-tt, e=bdIsoWurfJetzt(s,f,tt);
      const wo=e?(e.art==="tief"?"3-Punkte-Ball":"Station "+(e.stand+1)+"/"+R.staender):"Station 1/"+R.staender;
      const uhr=rest>0?hsKomma(rest)+" s":"letzter Ball";
      // Steht der Werfer oben am Rand, haengt die Uhr unter seinem Schild.
      const oben=q.py-108*kr.fig, y=oben<60?q.py+40*kr.fig:oben, txt=wo+" · "+uhr;
      // Die Uhr bleibt ganz in ihrem Teilbild, vor der Spielerliste am Rand (BD_ISO_RAND), und verdeckt weder Wartende noch den Treffer-Kasten:
      // sonst rueckt sie zur Seite.
      ctx.font="800 13px "+HS_SCHRIFT_ZAHL;
      const halb=ctx.measureText(txt).width/2+6;
      const x0=links?BD_ISO_RAND:W/2+6, x1=links?W/2-6:W-BD_ISO_RAND, innen=(x)=>Math.max(x0+halb,Math.min(x1-halb,x));
      const kasten=ruf?ring[1]+58*kr.fig:null;
      const frei=(x)=>!(kasten!=null&&Math.abs(ring[0]-x)<halb+75&&Math.abs(kasten-y)<30)&&!punkte.some(o=>o!==q&&Math.abs(o.px-x)<halb+18*kr.fig&&y>o.py-100*kr.fig&&y<o.py+28*kr.fig);
      const zumKorb=links?-1:1, x=[0,50,90,130,-50,-90,-130].map(d=>innen(q.px+zumKorb*d*kr.fig)).find(frei);
      bdText(txt,x==null?innen(q.px):x,y,{px:13,gewicht:"800",farbe:"#fff",box:rest>5?"rgba(13,19,29,.9)":"#b3261e",rand:bbIsoFarbe(seite),pad:6});
    }
    ctx.restore();
  }
  // Ueber beiden Teilbildern: Trennfuge und die Wurf-Leisten mit Uhr-Ring der alten Ansicht (gleiche Zaehler).
  function bdIsoUeber(){
    ctx.save();
    ctx.fillStyle="#0b0f17"; ctx.fillRect(W/2-3,0,6,H);
    ctx.fillStyle="rgba(232,194,90,.7)"; ctx.fillRect(W/2-1,0,2,H);
    ctx.restore();
    bdZeichneHud(bdFensterJetzt(fsT),fsT);
  }

  // ---- Anmeldung ----------------------------------------------------------------------------------------------
  function bdIsoPassen(seite){
    const kp=bdIsoKorbPunkt(seite), F=BK_FIBA, R=BD_REGEL;
    const punkte=[[kp.x,kp.y],[kp.x-1.5*F.mx,kp.y-1.5*F.my]];
    const dazu=(wx,wy)=>{ const p=bdPx(seite,wx,wy); punkte.push([p.x,p.y]); };
    for(let st=0;st<R.staender;st++){ const sp=bdStaender(st), o=bdIsoStaenderOrt(seite,st,1.05); dazu(sp.wx,sp.wy); dazu(o.wx,o.wy); }
    for(const t of R.tiefNach){ const tp=bdTiefPunkt(t-1); dazu(tp.wx,tp.wy); }   // auch die tiefen Baelle: sonst schneidet die Teilbildkante sie an
    const n=(FSTEAM[seite]||[]).length;
    for(let i=0;i<n;i++){ const p=bdIsoWarteplatz(seite,i); punkte.push([p.x,p.y]); }
    return punkte;
  }
  const bdIsoTeil=(seite)=>({
    T:66, Tmin:30, fig:1.2, abstand:40, versatz:40, rand:{links:seite===0?BD_ISO_RAND:24,rechts:seite===0?24:BD_ISO_RAND,oben:104,unten:104}, beideRichtungen:true,
    mass:()=>({mx:1/BK_FIBA.mx, my:1/BK_FIBA.my}),
    wer:(u)=>u.side===seite,
    passen:()=>bdIsoPassen(seite),
    hintergrund:bbIsoHintergrund, boden:bbIsoBoden, dinge:(kr)=>bdIsoDingeSeite(kr,seite),
    stellung:bdIsoStellung, laufGezeigt:true, sprung:bdIsoSprung, blick:bdIsoBlick, schild:bdIsoSchild,
    marken:(kr,punkte)=>bdIsoMarkenSeite(kr,punkte,seite)
  });
  const BD_ISO_TEILE=[bdIsoTeil(0),bdIsoTeil(1)];
  feldIsoAnmelden("basketball",{
    aktiv:()=>!!BD,
    fenster:()=>[{x:0,w:W/2,cfg:BD_ISO_TEILE[0]},{x:W/2,w:W/2,cfg:BD_ISO_TEILE[1]}]
  });
  // </hash-aus>
