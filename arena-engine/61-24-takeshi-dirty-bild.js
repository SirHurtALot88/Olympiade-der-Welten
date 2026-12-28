  // <hash-aus> TAKESHI STREIT-BILD (28.12.): spielt die in 63-13 festgehaltenen Schritte ab; reine Anzeige, kein rr(), nichts an Spieler- oder Laeuferobjekten, nichts beim Laden; zaehlt nicht zum Motor-Hash.
  // ==================== TAKESHI: DAS BILD ZUR STREIT-SZENE (Gezeigt = gerechnet) ====================
  // Kamera nah heran, die Beteiligten stehen quer zum Bild (Bild-x der Szene = Bild-x am Schirm), Unbeteiligte blass, Sprueche und Duell-Tafel aus 20-08.
  const TKI_DS=Object.freeze({rein:0.7, raus:0.6, fig:0.4, tMin:90, tMax:270, blass:0.35, blassM:6.5, abstandM:1.15, abstand3M:1.45, stossM:1.5, nachS:8});
  const tkiDsWelt=(M,p)=>[M[0]+0.707*(p.x+p.y), M[1]+0.707*(p.y-p.x)];
  // Die Szene, die zur Zeit t laeuft (mit Uebergang davor und danach): {sz, q (Sekunden seit Beginn), mix 0..1}
  function tkiDsAktiv(plan,t){
    for(const sz of plan.streit||[]){
      const q=t-sz.tS;
      if(q<-TKI_DS.rein||q>sz.D+TKI_DS.raus)continue;
      return {sz,q,mix:tkiGl(-TKI_DS.rein,0,q)*tkiGl(sz.D+TKI_DS.raus,sz.D,q)};
    }
    return null;
  }
  const tkiDsNr=(a)=>Math.max(0,Math.min(a.sz.frames.length-1,Math.floor(a.q/TK_DS.dt)));
  function tkiDsRoh(a,id){
    const F=a.sz.frames, i=tkiDsNr(a), k=Math.max(0,Math.min(1,a.q/TK_DS.dt-i)), A=F[i].figuren[id], B=(F[i+1]||F[i]).figuren[id];
    return {x:A.x+(B.x-A.x)*k, y:A.y+(B.y-A.y)*k, pose:A.pose, liegt:A.liegt, geht:Math.hypot(B.x-A.x,B.y-A.y)>0.04};
  }
  // RUECKSTOSS (nur Bild): prallt ein Rempler ab, taumelt der Angreifer zurueck; sitzt er, stolpert der Gerempelte weg. Beide bleiben danach auf Abstand.
  function tkiDsStoss(a,id,o){
    let dx=0, taumel=0;
    for(const z of a.sz.zeilen){
      if(z.art!=="tackling"||z.sitzt===undefined||z.a==null||z.b==null)continue;
      const wer=z.sitzt?z.b:z.a, gegen=z.sitzt?z.a:z.b, seit=a.q-z.t-0.25;
      if(wer!==id||seit<=0)continue;
      const g=tkiDsRoh(a,gegen), k=tkiGl(0,0.4,seit);
      dx+=(o.x>=g.x?1:-1)*TKI_DS.stossM*k; if(seit<0.8)taumel=seit;
    }
    return {dx,taumel};
  }
  // Im Bild nie uebereinander (auch beim Dazwischenstellen): Nebeneinander stehende ruecken quer zum Bild auf Schulterbreite.
  function tkiDsOrt(a,id){
    const alle=a.sz.teil.map(u=>{ const o=tkiDsRoh(a,u), st=tkiDsStoss(a,u,o); return {u,...o,x:o.x+st.dx,taumel:st.taumel}; }).sort((p,q)=>p.x-q.x||(p.u<q.u?-1:1));
    const min=alle.length>2?TKI_DS.abstand3M:TKI_DS.abstandM;
    for(let n=0;n<3;n++)for(let i=1;i<alle.length;i++){
      const p=alle[i-1], q=alle[i], fehlt=min-(q.x-p.x);
      if(fehlt>0){ p.x-=fehlt/2; q.x+=fehlt/2; }
    }
    return alle.find(p=>p.u===id);
  }
  // NACH DER SZENE (nur Bild): die Beteiligten laufen versetzt weiter und finden erst nach einigen Sekunden auf ihre Spur zurueck.
  function tkiDsNach(plan,i,t){
    for(const sz of plan.streit||[]){
      const q=t-sz.tS-sz.D, j=sz.idx.indexOf(i); if(j<0||q<=0||q>=TKI_DS.nachS)continue;
      const a={sz,q:sz.D}, id=sz.teil[j], roh=tkiDsRoh(a,id), k=1-tkiGl(5.5,TKI_DS.nachS,q);
      const reihe=sz.teil.map(u=>({u,x:tkiDsOrt(a,u).x})).sort((p,r)=>p.x-r.x), n=reihe.findIndex(p=>p.u===id);
      const seite=n-(sz.teil.length-1)/2, auf=tkiGl(0,0.2,q);
      const dx=(tkiDsOrt(a,id).x-roh.x+seite*1.3*auf)*k;
      const w=tkiDsWelt([0,0],{x:dx,y:seite*1.6*auf*k});
      return {gx:w[0], gy:w[1]};
    }
    return null;
  }
  // Zustand eines Beteiligten im Bild: Ort, Blick und Pose aus dem festgehaltenen Schritt. null = er ist nicht dabei.
  function tkiDsZustand(plan,a,i,z){
    if(!a||a.q<0||a.q>a.sz.D)return null;
    const j=a.sz.idx.indexOf(i); if(j<0)return null;
    const id=a.sz.teil[j], o=tkiDsOrt(a,id), P=o.pose;
    let zu=P&&P.zu;
    if(!zu){   // ohne Ziel schaut er zum naechsten Beteiligten
      let bd=1e9; for(const x of a.sz.teil)if(x!==id){ const p=tkiDsOrt(a,x), d=Math.hypot(p.x-o.x,p.y-o.y); if(d<bd){ bd=d; zu=x; } }
    }
    let x=o.x, y=o.y, fx=0.707, fy=0.707;
    if(zu){
      const p=tkiDsOrt(a,zu), l=Math.hypot(p.x-x,p.y-y)||1, ex=(p.x-x)/l, ey=(p.y-y)/l, s=P&&P.weg?-1:1;
      const vor=(P&&P.vor)||0; x+=ex*vor; y+=ey*vor;
      fx=s*0.707*(ex+ey); fy=s*0.707*(ey-ex);
    }
    if(P&&P.zittern)x+=Math.sin(a.q*47+j*2)*0.02*P.zittern;
    if(o.taumel){ x+=Math.sin(o.taumel*26)*0.07*(1-o.taumel); }
    const pose=o.taumel&&!o.liegt&&(!P||P.pose==="steh"||P.pose==="walk"||P.pose==="treffer")?{pose:"treffer",prog:Math.min(0.9,o.taumel/0.8),taumel:o.taumel}:P;
    const w=tkiDsWelt(a.sz.M,{x,y}), geht=o.geht||(P&&P.pose==="walk");
    return {gx:w[0], gy:w[1], z:z.z, m:geht?"l":"s", dx:fx, dy:fy, s:z.s+a.q*(geht?2.4:0), pose, liegt:o.liegt};
  }
  // Pose an der Figur: Schuetzen und Zauberer rempeln (ihre Angriffs-Bilder schiessen), umfallen nur mit unblutigen Bildern.
  function tkiDsPose(u,ds){
    const P=ds&&ds.pose; if(!P||P.pose==="walk"||P.pose==="steh")return ()=>{};
    const alt={art:u.vizArt, prog:u.vizArtProg};
    let art=P.pose, prog=P.prog!=null?P.prog:Math.min(0.999,(P.seit||0)/0.6), kipp=0, sprung=0;
    if(art==="angriff"&&typeof isiDsRempler==="function"&&isiDsRempler(u)){ art=null; sprung=Math.sin(Math.PI*Math.min(1,prog))*tkiF.T*0.09; }
    if(P.taumel)kipp=0.55*Math.sin(Math.PI*Math.min(1,P.taumel/0.8));
    if(art==="tod"&&!(typeof isiDsKannFallen==="function"&&isiDsKannFallen(u))){ art="treffer"; prog=0.45; kipp=0.9; }
    if(art){ u.vizArt=art; u.vizArtProg=Math.max(0,Math.min(0.999,prog)); }
    return Object.assign(()=>{ if(alt.art===undefined)delete u.vizArt; else u.vizArt=alt.art; if(alt.prog===undefined)delete u.vizArtProg; else u.vizArtProg=alt.prog; },{kipp,sprung});
  }
  // Kamera: weich von der Regie auf die Streitenden. Massstab so, dass eine Figur rund ein Drittel des Bildes hoch ist (wie bei I-Spy und Wettessen).
  function tkiDsKamera(a,kam){
    const sz=a.sz, q={...a,q:Math.max(0,Math.min(sz.D,a.q))};
    let gx=0, gy=0, xMin=1e9, xMax=-1e9;
    for(const id of sz.teil){ const o=tkiDsOrt(q,id), w=tkiDsWelt(sz.M,o); gx+=w[0]/sz.teil.length; gy+=w[1]/sz.teil.length; xMin=Math.min(xMin,o.x); xMax=Math.max(xMax,o.x); }
    const duell=sz.zeilen.some(z=>z.art==="duell");
    const T=Math.max(TKI_DS.tMin,Math.min(TKI_DS.tMax,H*(duell?0.34:TKI_DS.fig)/1.62,W*0.75/Math.max(1,(xMax-xMin)*0.71+1))), m=a.mix;
    return {name:"streit", gx:kam.gx+(gx-kam.gx)*m, gy:kam.gy+(gy-kam.gy)*m, T:kam.T+(T-kam.T)*m, h:(kam.h||0)+((duell?2.1:1.2)-(kam.h||0))*m};
  }
  // Duell-Tafel, Sprueche, Schildchen: der Kern (20-08) zeichnet aus dem festgehaltenen Schritt.
  let TKI_DS_KARTEN=null;
  function tkiDsOverlay(a,plan,laeufer){
    if(!a||a.q<0||a.q>a.sz.D||typeof dsZeichne!=="function")return;
    const sz=a.sz, F=sz.frames[tkiDsNr(a)];
    const lf=(id)=>laeufer[sz.idx[sz.teil.indexOf(id)]];
    const ort=(id)=>{ const o=F.figuren[id]; return o?{x:o.x,y:o.y}:{x:0,y:0}; };
    const karte=(x)=>({...x, kraft:x.kraft?new Map(x.kraft):undefined});
    const d={t:sz.tS+a.q, frustAn:true, szenen:F.szenen.map(karte), nachbild:F.nachbild?{...karte(F.nachbild), bis:sz.tS+a.q+F.nachbild.bis}:null,
      zeichen:F.zeichen.map(x=>({...x,bis:1e9})), wuensche:new Map(), helfer:[], gesten:[], schiriF:null, c:{ort,bild:ort},
      figuren:{get:(id)=>({u:id,name:lf(id).n}), values:()=>sz.teil.map(id=>({u:id,liegt:false,trickBis:-1e9}))}};
    if(!TKI_DS_KARTEN)TKI_DS_KARTEN={gelb:engineBild("../sprites/dirty-sport/karte-gelb.png"), rot:engineBild("../sprites/dirty-sport/karte-rot.png")};
    const ok=(im)=>im&&im.complete&&im.naturalWidth>0?im:null;
    const schirm=(id)=>{ const i=sz.idx[sz.teil.indexOf(id)], z=tkiDsZustand(plan,a,i,{z:0,s:0}), q=tkiBildPunkt(z.gx,z.gy,0); return {x:q[0], y:q[1], h:tkiF.T*1.62}; };
    const M=Math.max(H,820);
    dsZeichne(ctx,d,{w:W,h:M,schirm,farbe:(id)=>bahnSeitenFarbe(lf(id).seite),oben:H*0.02*1080/M,spruchOben:H*0.14,tafel:true,karten:{gelb:ok(TKI_DS_KARTEN.gelb),rot:ok(TKI_DS_KARTEN.rot)}});
  }
  // Der Einblender zur Szene: die letzte Meldung des Kerns (wer was tut und wie es ausging).
  function tkiDsEinblender(a){
    if(!a||a.q<-0.3)return null;
    const sz=a.sz, F=sz.frames[tkiDsNr(a)];
    if(F.szenen.some(x=>x.art==="duell")||F.nachbild)return false;   // die Duell-Tafel sagt es selbst, kein zweites Schild darueber
    const titel=sz.typ==="stoss"?"Stören am Weg":"Nach dem Sturz";
    let zeile=null;
    for(const z of sz.zeilen)if(z.t<=Math.max(0,a.q)+0.05&&z.art!=="duell-ende"||z.t<=a.q)zeile=z.text;
    if(!zeile)zeile=sz.typ==="stoss"?"Zwei geraten aneinander":sz.typ==="rache"?"Das lässt er nicht auf sich sitzen":"Der Sturz sitzt noch in den Knochen";
    return {id:"streit"+sz.nr, titel, zeile, farbe:"#ff9a3d", etikett:""};
  }
  // </hash-aus>
