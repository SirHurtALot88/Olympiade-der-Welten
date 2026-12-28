  // <hash-aus> EISKUNSTLAUF ISO (22.12.): gemalte isometrische Eishalle nach public/mockups/eiskunstlauf-varianten-15-12.html, Basisfassung.
  // Reine Anzeige: liest nur, was stepKuer()/stepBuehne() bereits geschrieben bzw. enthuellt haben (u.vizX/Y, u.vizRolle, u.aktuell, u.runden),
  // kein rr(), kein neues Feld an Teilnehmern (nur WeakMaps). Rechnung, Wertung und Ticker bleiben die alten.
  // Standard ist die NEUE Halle. Zurueck zur alten Ansicht: ?eisiso=0 in der Adresse oder localStorage "olyEisIso"="0" (Sonde eisIsoQa(false)).
  // Nicht gezeigt, weil nicht gerechnet (spaeterer Thread, Mockup A/B): beide Laeufer gleichzeitig im Duell, Kreuzungen, Kufen-Attacke,
  // Jury-Einzelnoten, Saboteur am Bandentor. Die Aufzeichnungs-Wiederholung der alten Ansicht entfaellt (flaches Seitenbild).
  let eisIsoQaWunsch=null;                                              // true/false = Sichtpruefung, null = Schalter lesen
  function eisIsoAktiv(){
    if(disc!=="eiskunstlauf"||typeof KERN_ANSICHTEN==="undefined")return false;
    if(eisIsoQaWunsch!==null)return eisIsoQaWunsch;
    try{
      const q=typeof location!=="undefined"&&/[?&]eisiso=([01])\b/.exec(location.search||"");
      if(q)return q[1]==="1";
      return !(typeof localStorage!=="undefined"&&localStorage.getItem("olyEisIso")==="0");
    }catch(e){ return true; }
  }

  // Masse in Welteinheiten: die Eisflaeche ist 2*EIX x 2*EIY, Schirm = (T*(gx-gy)/2, T*(gx+gy)/4) wie die Raute in 61-00.
  // Hinter den beiden fernen Banden (gy=-Y, gx=-X) stehen Stufentribuenen wie beim Hockey, vor den nahen eine Reihe Zuschauer.
  const EIS=Object.freeze({X:9.5,Y:5,ECKE:2.2,T0:76,BANDE:13,GLAS:30,REIHEN:5,TIEF:0.85,STUFE:15});
  const EIS_TRI=Object.freeze({y:-7.5,x:-10.8});                           // Vorderkante der ersten Reihe hinten rechts bzw. hinten links
  // Kampfgericht und Kiss-and-Cry stehen zwischen Bande und Tribuene, die Wartenden links daneben.
  const EIS_KISS=Object.freeze({gx:4.9,gy:-6.2});
  const EIS_JURY=Object.freeze({gx:0.2,gy:-6.1});
  const EIS_WARTE=Object.freeze({gx:-4.2,gy:-6.2});
  const eisIsoSt={bilder:Object.create(null),gestartet:false,bake:null,schluessel:"",weg:new WeakMap(),sicht:new WeakMap(),kam:null,stoss:null,treffer:[],hoert:false,richter:null,regie:null,zeiger:-1,gewertet:new WeakMap(),frisch:new WeakMap(),meldungen:[],verdeckt:false,bildT:0,bildQueue:null};

  const eisP=(k,gx,gy,z)=>[k.ex+k.T*(gx-gy)*0.5, k.ey+k.T*(gx+gy)*0.25-(z||0)*k.T/EIS.T0];
  function eisIsoBilderStart(){
    if(eisIsoSt.gestartet)return; eisIsoSt.gestartet=true;
    const q={eis:"../sprites/arena/boden_eis.png",pub_a:"../sprites/arena/tdm/publikum_sitz_a.png",pub_b:"../sprites/arena/tdm/publikum_sitz_b.png",jubel:"../sprites/arena/tdm/publikum_jubel_a.png",
      kiss:"../sprites/arena/eiskunst/kiss-and-cry.png",jury:"../sprites/arena/showcase/showcase-jurypult.png"};
    for(const n of Object.keys(q)){
      const im=engineBild(q[n]); eisIsoSt.bilder[n]=im;
      const fertig=()=>{ eisIsoSt.bake=null; try{ if(!running&&eisIsoAktiv())draw(); }catch(e){} };
      if(!(im.complete&&im.naturalWidth>0)){ im.addEventListener("load",fertig); im.addEventListener("error",fertig); }
    }
  }
  const eisBild=(n)=>{ const im=eisIsoSt.bilder[n]; return (im&&im.complete&&im.naturalWidth>0)?im:null; };

  // Umriss der Eisflaeche (abgerundetes Rechteck) als Punktfolge in Welteinheiten, `ein` = Abstand nach innen.
  function eisUmriss(ein){
    const X=EIS.X-ein, Y=EIS.Y-ein, r=Math.max(0.2,EIS.ECKE-ein), pts=[];
    const bogen=(cx,cy,a0)=>{ for(let i=0;i<=10;i++){ const a=a0+i/10*Math.PI/2; pts.push([cx+Math.cos(a)*r,cy+Math.sin(a)*r,Math.cos(a),Math.sin(a)]); } };
    bogen(X-r,Y-r,0); bogen(-X+r,Y-r,Math.PI/2); bogen(-X+r,-Y+r,Math.PI); bogen(X-r,-Y+r,Math.PI*1.5);
    return pts;
  }
  function eisPfad(g,k,pts,z){ g.beginPath(); pts.forEach((p,i)=>{ const s=eisP(k,p[0],p[1],z); i?g.lineTo(s[0],s[1]):g.moveTo(s[0],s[1]); }); g.closePath(); }
  function eisFlaeche(g,k,pts,farbe){
    g.beginPath(); pts.forEach((p,i)=>{ const s=eisP(k,p[0],p[1],p[2]||0); i?g.lineTo(s[0],s[1]):g.moveTo(s[0],s[1]); }); g.closePath(); g.fillStyle=farbe; g.fill();
  }
  // Bande: vorn=true die zur Kamera zeigenden Stuecke (niedrig, nach den Laeufern), sonst die hinteren mit Glas darueber.
  function eisBande(g,k,vorn){
    const pts=eisUmriss(0), h=EIS.BANDE, f=k.T/EIS.T0;
    for(let i=0;i<pts.length;i++){
      const a=pts[i], b=pts[(i+1)%pts.length], nx=(a[2]+b[2])/2, ny=(a[3]+b[3])/2;
      if((nx+ny>0.01)!==vorn)continue;
      const V=(p,z)=>[p[0],p[1],z];
      g.globalAlpha=vorn?0.88:1;
      eisFlaeche(g,k,[V(a,0),V(b,0),V(b,h),V(a,h)],"#e7ebf0");
      eisFlaeche(g,k,[V(a,0),V(b,0),V(b,h*0.24),V(a,h*0.24)],"#d6ac36");
      eisFlaeche(g,k,[V(a,h*0.82),V(b,h*0.82),V(b,h),V(a,h)],"#2c5fa8");
      g.globalAlpha=1;
      if(!vorn){
        eisFlaeche(g,k,[V(a,h),V(b,h),V(b,EIS.GLAS),V(a,EIS.GLAS)],"rgba(200,230,250,.13)");
        const o=eisP(k,a[0],a[1],EIS.GLAS), r=eisP(k,b[0],b[1],EIS.GLAS);
        g.strokeStyle="rgba(235,245,255,.7)"; g.lineWidth=1.3*f; g.beginPath(); g.moveTo(o[0],o[1]); g.lineTo(r[0],r[1]); g.stroke();
        if(i%3===0){ const u=eisP(k,a[0],a[1],h); g.beginPath(); g.moveTo(u[0],u[1]); g.lineTo(o[0],o[1]); g.stroke(); }
      }
    }
  }
  // Glattes, poliertes Eis (Farben und Kufenspuren wie die Hockey-Bahn), dezent Linien und Vereinsnamen.
  function eisBodenMalen(g,k,farben){
    const X=EIS.X, Y=EIS.Y;
    const um=eisUmriss(0), a=eisP(k,-X,-Y,0), b=eisP(k,X,Y,0);
    g.save(); eisPfad(g,k,um,0); g.clip();
    const lauf=g.createLinearGradient(a[0],a[1],b[0],b[1]); lauf.addColorStop(0,"#d7e7f2"); lauf.addColorStop(0.5,"#eef6fb"); lauf.addColorStop(1,"#cfe0ee");
    g.fillStyle=lauf; g.fillRect(0,0,9000,9000);
    g.save(); g.transform(k.T*0.5,k.T*0.25,-k.T*0.5,k.T*0.25,k.ex,k.ey);                // ab hier in Welteinheiten
    const ei=eisBild("eis");
    if(ei){ const s=0.9/ei.naturalWidth; g.save(); g.scale(s,s); g.globalAlpha=0.14; g.fillStyle=g.createPattern(ei,"repeat"); g.fillRect(-X/s,-Y/s,2*X/s,2*Y/s); g.restore(); }
    g.lineWidth=0.025; g.strokeStyle="rgba(105,140,180,.3)";
    for(let i=0;i<150;i++){
      const x=-X+kernHash(i,1,71)*2*X, y=-Y+kernHash(i,2,71)*2*Y, r=0.3+kernHash(i,3,71)*1.6, w=kernHash(i,4,71)*6.3;
      g.beginPath(); g.arc(x,y,r,w,w+0.7+kernHash(i,5,71)); g.stroke();
    }
    g.lineWidth=0.1; g.strokeStyle="rgba(198,42,48,.34)"; g.beginPath(); g.moveTo(0,-Y); g.lineTo(0,Y); g.stroke();
    g.strokeStyle="rgba(32,80,184,.34)"; g.beginPath(); g.arc(0,0,2.3,0,6.2832); g.stroke();
    for(const cx of [-5.6,5.6]){ g.beginPath(); g.arc(cx,0,1.6,0,6.2832); g.stroke(); }
    // Vereinsnamen: Heim an der fernen, Gast an der nahen Bande
    const namen=eisTeamKurz();
    for(const seite of [0,1]){
      g.save(); g.translate(0,seite?Y*0.72:-Y*0.72); g.scale(0.02,0.02); g.globalAlpha=0.2; g.fillStyle=farben[seite];
      g.font="400 40px 'RaniraSeason',Georgia,serif"; g.textAlign="center"; g.textBaseline="middle"; g.fillText(String(namen[seite]).toUpperCase(),0,0,420); g.restore();
    }
    g.restore(); g.restore();
  }
  // Stufen der beiden Tribuenen (ohne Menschen): fern zuerst, je Reihe Trittflaeche und Stirnseite.
  function eisTribuenenStufen(g,k){
    const bis=EIS.X+9, unten=EIS.Y+9;
    for(let r=EIS.REIHEN-1;r>=0;r--){
      const h0=4+r*EIS.STUFE, h1=h0+EIS.STUFE, ton=r%2?"#3f4556":"#393f4f";
      const y1=EIS_TRI.y-r*EIS.TIEF, y0=y1-EIS.TIEF, x1=EIS_TRI.x-r*EIS.TIEF, x0=x1-EIS.TIEF;
      eisFlaeche(g,k,[[x1,y0,h1],[bis,y0,h1],[bis,y1,h1],[x1,y1,h1]],ton);
      eisFlaeche(g,k,[[x1,y1,h1],[bis,y1,h1],[bis,y1,h0],[x1,y1,h0]],"#222734");
      eisFlaeche(g,k,[[x0,y1,h1],[x1,y1,h1],[x1,unten,h1],[x0,unten,h1]],ton);
      eisFlaeche(g,k,[[x1,y1,h1],[x1,unten,h1],[x1,unten,h0],[x1,y1,h0]],"#1d2230");
    }
  }
  // Werbebande vor der ersten Reihe und niedrige Absperrung vor der nahen Zuschauerreihe
  function eisBaender(g,k,farben){
    const bis=EIS.X+9, unten=EIS.Y+9, y=EIS_TRI.y, x=EIS_TRI.x;
    eisFlaeche(g,k,[[x,y,0],[bis,y,0],[bis,y,11],[x,y,11]],"#1c2230");
    eisFlaeche(g,k,[[x,y,0],[x,unten,0],[x,unten,11],[x,y,11]],"#181d2a");
    g.globalAlpha=0.55;
    for(let i=0,u=x+0.6;u<bis-2;i++,u+=3.4)eisFlaeche(g,k,[[u,y,2],[u+2.2,y,2],[u+2.2,y,9],[u,y,9]],farben[i%2]);
    for(let i=0,u=y+0.6;u<unten-2;i++,u+=3.4)eisFlaeche(g,k,[[x,u,2],[x,u+2.2,2],[x,u+2.2,9],[x,u,9]],farben[i%2]);
    g.globalAlpha=1;
  }
  function eisAbsperrung(g,k){
    const ax=EIS.X+1.1, ay=EIS.Y+1.1, b=3.6;
    eisFlaeche(g,k,[[-EIS.X-1,ay],[ax+b,ay],[ax+b,ay+b],[-EIS.X-1,ay+b]],"#393f4f");
    eisFlaeche(g,k,[[ax,-EIS.Y+0.5],[ax+b,-EIS.Y+0.5],[ax+b,ay],[ax,ay]],"#3f4556");
    eisFlaeche(g,k,[[-EIS.X-1,ay,0],[ax,ay,0],[ax,ay,9],[-EIS.X-1,ay,9]],"#232a3a");
    eisFlaeche(g,k,[[ax,-EIS.Y+0.5,0],[ax,ay,0],[ax,ay,9],[ax,-EIS.Y+0.5,9]],"#1f2534");
  }
  // Standbild der Halle (ohne Menschen): einmal je Bildsatz und Farben gebacken, in T0-Massstab; die Kamera skaliert es nur.
  const EIS_BAKE=Object.freeze({minX:-1360,minY:-700,b:2720,h:1560});  // Ausschnitt um den Weltursprung in T0-Punkten
  function eisBacken(farben){
    const c=document.createElement("canvas"); c.width=EIS_BAKE.b; c.height=EIS_BAKE.h;
    const g=c.getContext("2d"); g.imageSmoothingEnabled=false;
    g.fillStyle="#171c27"; g.fillRect(0,0,c.width,c.height);
    const k={T:EIS.T0,ex:-EIS_BAKE.minX,ey:-EIS_BAKE.minY};
    // Gummimatten rund um die Bande
    eisFlaeche(g,k,[[EIS_TRI.x,EIS_TRI.y],[EIS.X+1.1,EIS_TRI.y],[EIS.X+1.1,EIS.Y+1.1],[EIS_TRI.x,EIS.Y+1.1]],"#262c39");
    eisTribuenenStufen(g,k); eisBaender(g,k,farben);
    eisBodenMalen(g,k,farben);
    eisBande(g,k,false);
    return c;
  }

  // ---------------- Lage: wo steht jede Figur (Welteinheiten), ruhig nachgefuehrt ----------------
  const eisKlemm=(v,a,b)=>v<a?a:v>b?b:v;
  const eisElement=(i)=>KUER_ELEMENTE[i]||KUER_ELEMENTE[KUER_ELEMENTE.length-1];
  function eisLage(){
    const gruppen=kuerStartliste(); if(!gruppen.length)return null;
    const aktivB=kuerAktiverBesuch(kuerBesuchsliste()), aktiv=kuerAktiveGruppe(gruppen), B=kuerBahn();
    const roh=new Map();
    TEILNEHMER.forEach((u,i)=>{
      const gi=gruppen.findIndex(g=>g.includes(u)); let rolle=u.vizRolle||(gi===aktiv?"kuer":"warte");
      const partnerDrin=gruppen[gi]&&gruppen[gi].length>1, seite=partnerDrin?(gruppen[gi][0]===u?-1:1):0;
      let gx,gy,slot=0;
      if(rolle==="kuer"&&u.vizX!=null){
        gx=eisKlemm((u.vizX-B.cx)/B.ax*5.6,-8.6,10.6); gy=eisKlemm((u.vizY-B.cy)/B.ay*3.1,-4.2,4.2);
      } else if(rolle==="kiss"){
        gx=EIS_KISS.gx+seite*0.55; gy=EIS_KISS.gy+0.25;
      } else if(rolle==="weg"){                                        // geht von der Bank nach rechts und blendet aus
        gx=EIS_KISS.gx+2.4+seite*0.55; gy=EIS_KISS.gy+0.25;
      } else {
        slot=Math.min(4,Math.max(0,(u.vizGrp!=null?u.vizGrp:gi)-aktivB-1));
        gx=EIS_WARTE.gx-slot*1.7+seite*0.45; gy=EIS_WARTE.gy-seite*0.2;
      }
      // Nachklang: das letzte Element laeuft zu Ende (Landung!), bevor die Figur in die Ecke geht
      const w=rolle==="kiss"?eisIsoSt.weg.get(u):null;
      if(w&&w.akt>=0&&w.akt===u.aktuell&&buehneT-w.el<EIS_DAUER[eisElement(w.akt).typ]){ rolle="kuer"; gx=w.gx; gy=w.gy; }
      roh.set(u,{u,gi,rolle,gx,gy,seite,slot});
    });
    // Wertungsmoment (Regie): das fertige Paar geht schon in die Ecke, ein frueheres raeumt die Bank.
    const wp=eisWertungPhase();
    if(wp>=EIS_WERTUNG.ab){
      for(const e of roh.values()){
        const paar=eisIsoSt.regie.paar.includes(e.u);
        if(paar){ e.rolle="kiss"; e.gx=EIS_KISS.gx+e.seite*0.55; e.gy=EIS_KISS.gy+0.25; }
        else if(e.rolle==="kiss"){ e.rolle="weg"; e.gx=EIS_KISS.gx+2.4+e.seite*0.55; e.gy=EIS_KISS.gy+0.25; e.alpha=eisKlemm(1-(wp-EIS_WERTUNG.ab)/0.8,0,1); }
      }
    }
    // Paar auf dem Eis im Bild etwas auseinander (Figuren sind breit), Schwerpunkt bleibt
    for(const grp of gruppen){
      if(grp.length<2)continue;
      const a=roh.get(grp[0]), b=roh.get(grp[1]); if(!a||!b||a.rolle!=="kuer")continue;
      const mx=(a.gx+b.gx)/2, my=(a.gy+b.gy)/2;
      for(const e of [a,b]){ e.gx=mx+(e.gx-mx)*1.45; e.gy=my+(e.gy-my)*1.45; }
      // Schirm-Abstand quer ist (gx-gy): mindestens eine Figurenbreite, sonst verdecken sie sich
      const quer=(b.gx-a.gx)-(b.gy-a.gy), soll=2.2;
      if(quer<soll){ const d=(soll-quer)/4; a.gx-=d; a.gy+=d; b.gx+=d; b.gy-=d; }   // Partner 1 bleibt links: kein Kreuzen
      // Die Partner bleiben beieinander; liegt einer, wartet der andere neben ihm (Abstand quer, Seiten bleiben)
      const liegt=eisLiegt(a.u)?a:eisLiegt(b.u)?b:null;
      if(liegt){
        const s=eisIsoSt.weg.get(liegt.u), o=liegt===a?b:a, r=o===b?1:-1;
        liegt.gx=s.gx; liegt.gy=s.gy; o.gx=s.gx+r*2.3; o.gy=s.gy-r*2.3;
      } else {
        const weit=Math.hypot(a.gx-b.gx,a.gy-b.gy);
        if(weit>3.6){ const f=3.6/weit, cx=(a.gx+b.gx)/2, cy=(a.gy+b.gy)/2; for(const e of [a,b]){ e.gx=cx+(e.gx-cx)*f; e.gy=cy+(e.gy-cy)*f; } }
      }
    }
    // Streitszene (46-19): die Beteiligten stehen dort, wo die festgehaltenen Schritte sie haben.
    const j=typeof eisDsJetzt==="function"?eisDsJetzt():null;
    if(j)for(const e of roh.values()){
      const q=eisDsOrtVon(j,e.u); if(!q)continue;
      e.ds=q.o||{}; e.rolle="szene"; e.gx=q.x; e.gy=q.y; e.alpha=1;
    }
    return {gruppen,aktiv,aktivB,liste:[...roh.values()],szene:j};
  }
  // Nachfuehrung je Figur: hoechstens 8 Einheiten je Sekunde (Bahntempo der Rechnung ist darunter), Sprung nach Zeitsprung.
  function eisWeg(e){
    const u=e.u; let s=eisIsoSt.weg.get(u);
    if(!s||buehneT<s.t||buehneT-s.t>1.2){ s={gx:e.gx,gy:e.gy,t:buehneT,vx:0,vy:0,spur:[],akt:u.aktuell,el:-9}; eisIsoSt.weg.set(u,s); return s; }
    const dt=buehneT-s.t; s.t=buehneT;
    s.rolle=e.rolle;
    // Neues Element enthuellt: Uhr fuer die Bewegung dieses Elements
    if(u.aktuell!==s.akt){ s.akt=u.aktuell; s.el=buehneT; }
    if(e.rolle==="kuer"&&eisLiegt(u)){ s.vx=0; s.vy=0; }
    else if(e.rolle==="szene"){
      // Hinfahren, dann steht die Figur genau am Ort der Rechnung: Stoss und Bild fallen zusammen.
      const dx=e.gx-s.gx, dy=e.gy-s.gy, d=Math.hypot(dx,dy), schritt=Math.min(d,11*Math.max(0,dt));
      if(d>1e-4){ s.gx+=dx/d*schritt; s.gy+=dy/d*schritt; }
      const a=Math.min(1,dt*9); s.vx+=((d>0.05?dx/d*3:0)-s.vx)*a; s.vy+=((d>0.05?dy/d*3:0)-s.vy)*a;
    }
    else if(dt>0){
      // Wege zwischen Eis und hinterer Bande gehen gerade hoch bzw. runter, nie durch das Jurypult
      let zx=e.gx, zy=e.gy;
      if(e.gy<-5&&Math.abs(s.gx-e.gx)>0.3&&s.gy>-4.5){ zy=-4.4; }
      else if(e.gy>-4.5&&s.gy<-4.6&&Math.abs(s.gx-e.gx)>0.3){ zx=s.gx; zy=-4.4; }
      const dx=zx-s.gx, dy=zy-s.gy, d=Math.hypot(dx,dy), schritt=Math.min(d,(e.rolle==="kuer"&&s.gy<-4.6?16:e.rolle==="kiss"?10:8)*dt);   // vom Rand aufs Eis zuegig
      if(d>1e-4){ s.gx+=dx/d*schritt; s.gy+=dy/d*schritt; }
      const mx=d>0.02?dx/d*schritt/dt:0, my=d>0.02?dy/d*schritt/dt:0, a=Math.min(1,dt*7);
      s.vx+=(mx-s.vx)*a; s.vy+=(my-s.vy)*a;
    }
    if(e.rolle==="kuer"){
      const l=s.spur[s.spur.length-1];
      if(!l||Math.hypot(l[0]-s.gx,l[1]-s.gy)>0.12){ s.spur.push([s.gx,s.gy,buehneT]); if(s.spur.length>90)s.spur.shift(); }
      while(s.spur.length&&buehneT-s.spur[0][2]>5)s.spur.shift();
    } else s.spur.length=0;
    return s;
  }
  const EIS_DAUER=Object.freeze({sprung:0.8,pirouette:0.85,schritte:0.8,choreo:0.8,sturz:1.8});
  // ---------------- Spannung: Punkte erst bei der Landung (nur Anzeige) ----------------
  // Gebucht wird beim Enthuellen, das Bild zeigt den Sprung erst danach. Solange eine Figur in der Luft ist, fehlen ihre Punkte dieses
  // Elements ueberall in der Anzeige (Tafeln, Schilder, Kopfzahlen, Karten, Ticker, Einblendung). Die Summe wird dafuer nur fuer die
  // Dauer des Zeichnens zurueckgesetzt und gleich wiederhergestellt.
  function eisLande(u){
    const zug=u.aktuell>=0&&u.runden[u.aktuell]; if(!zug||eisElement(u.aktuell).typ!=="sprung")return 0;
    return eisIstSturz(u.aktuell,zug)?0.1*EIS_DAUER.sturz:0.82*EIS_DAUER.sprung;          // Aufprall bzw. Kufen auf dem Eis
  }
  function eisWartet(u){
    const e=eisIsoSt.frisch.get(u);
    return !!e&&!done&&e.i===u.aktuell&&buehneT>=e.t&&buehneT-e.t<eisLande(u)&&eisGezeigt();
  }
  function eisMitStand(fn){
    if(eisIsoSt.verdeckt)return fn();
    const offen=TEILNEHMER.filter(eisWartet); if(!offen.length)return fn();
    const alt=offen.map(u=>u.summe);
    for(const u of offen)u.summe-=u.runden[u.aktuell].punkte;
    eisIsoSt.verdeckt=true;
    try{ return fn(); } finally { eisIsoSt.verdeckt=false; offen.forEach((u,i)=>{ u.summe=alt[i]; }); }
  }
  // Fuer die Kopfzeilen- und Kartenfunktionen des Hosts: true, wenn sie erst jetzt mit verdecktem Stand neu laufen muessen.
  const eisOffen=()=>!eisIsoSt.verdeckt&&BB().duett&&TEILNEHMER.some(eisWartet);
  // Ticker-Zeile (und damit die grosse Einblendung) eines Sprungs: erst bei der Landung.
  function eisMelden(u,args){
    if(eisIsoAktiv()&&eisGezeigt()&&!done){
      eisIsoSt.frisch.set(u,{i:u.aktuell,t:buehneT});
      const d=eisLande(u);
      if(d>0){ eisIsoSt.meldungen.push({bis:buehneT+d,queue:buehneQueue,args}); return; }
    }
    feed(...args);
  }
  function eisMeldungenAus(){
    const m=eisIsoSt.meldungen;
    for(let i=0;i<m.length;){
      if(m[i].queue!==buehneQueue){ m.splice(i,1); continue; }                              // altes Spiel
      if(buehneT>=m[i].bis||!eisGezeigt()||done){ const x=m.splice(i,1)[0]; feed(...x.args); } else i++;
    }
  }
  // ---------------- Regie: kurze Halte (nur Anzeige) ----------------
  // Nach einem Sturz und nach der Kuer eines Paares wartet die naechste Enthuellung einen Moment (dieselbe Pause wie bei den
  // Zwischenstand-Tafeln: die gezeigte Uhr steht, die Laeufer bewegen sich weiter). Gerechnet ist laengst alles, Reihenfolge und Punkte
  // bleiben. Ohne neue Ansicht (?eisiso=0) gibt es keine Halte, und ebenso nicht in ungezeichneten Laeufen (Vorlauf, Messungen):
  // dort wird die Halle nie gemalt, Ablauf und Ergebnis sind Bit fuer Bit die alten.
  const eisGezeigt=()=>eisIsoSt.bildQueue===buehneQueue&&Math.abs(buehneT-eisIsoSt.bildT)<0.25;
  // Angehalten wird nur nach der SCHLUSSKUER jedes Paares, sonst dauert der Lauf ueber Chris' fuenf Minuten (gemessen 23.12.:
  // 4,3 min ohne Halt, 5,3 min mit Halt nach jeder Kuer). Alle frueheren Noten zeigt die Jury ohne Halt, waehrend das naechste Paar anlaeuft.
  const EIS_HALT=Object.freeze({sturz:1.15,wertung:2.6});
  const EIS_WERTUNG=Object.freeze({ab:0.5,note:1.0,jubel:1.3,kuerAb:12});   // Sekunden seit dem letzten Element; ab so vielen Enthuellungen am Stueck ist es eine Kuer
  const eisIstSturz=(i,zug)=>!!zug&&zug.ereignis===BB().failWort&&!zug.knapp&&eisElement(i).typ==="sprung";
  // KUERZER ZUSCHAUEN (28.12., nur Anzeige; Chris: hoechstens 3 Minuten). Je Auftritt eines Paares zeigt die Halle je Laeufer die
  // letzten beiden Elemente und jeden Sturz. Die ruhigen Elemente davor werden im selben Schritt mit enthuellt: Reihenfolge, Punkte
  // und Endstand sind dieselben. Vor einer Streitszene (46-19), einer Zwischenstand-Tafel und dem Paarwechsel wird nie gesprungen.
  // Ungezeichnete Laeufe (Vorlauf, Messungen) bleiben Schritt fuer Schritt wie vorher.
  const EIS_KURZ=Object.freeze({zeigen:2});
  function eisKurzGruppe(){
    if(!eisIsoAktiv()||!eisGezeigt())return 1;
    const z=buehneZeiger, q=buehneQueue, besuche=kuerBesuchsliste(), paar=besuche[kuerAktiverBesuch(besuche)];
    const erster=q[z]; if(!erster)return 1;
    const grp=paar&&paar.includes(erster)?paar:erster.duettN?[erster,TEILNEHMER.find(u=>u.n===erster.duettN&&u.side===erster.side)]:[erster];
    let ende=z; while(ende<q.length&&grp.includes(q[ende]))ende++;
    const dazu=new Map();
    for(let i=z;i<ende;i++){
      const u=q[i], nr=u.aktuell+1+(dazu.get(u)||0); dazu.set(u,(dazu.get(u)||0)+1);
      const sturz=eisIstSturz(nr,u.runden[nr]);
      const grenze=i>z&&((eisDs&&eisDs.szenen.has(i))||(buehneBlockGrenzen&&buehneBlockGrenzen.has(i)));
      if(grenze)return i-z;
      if(sturz||i>=ende-EIS_KURZ.zeigen*grp.length)return i-z+1;
    }
    return 1;
  }
  function eisRegie(){
    const st=eisIsoSt, z=buehneZeiger;
    eisMeldungenAus();
    if(eisIsoAktiv()&&typeof eisDsRegieTakt==="function")eisDsRegieTakt();
    if(!eisIsoAktiv()){ st.regie=null; st.zeiger=z; return; }
    if(!eisGezeigt()||z===st.zeiger)return;
    const vor=st.zeiger; st.zeiger=z; st.regie=null;
    if(z<=0||z<vor){ st.gewertet=new WeakMap(); if(z<=0)return; }
    const u=buehneQueue[z-1]; if(!u||u.aktuell<0)return;
    const besuche=kuerBesuchsliste(), paar=besuche[kuerAktiverBesuch(besuche)]; if(!paar)return;
    const naechster=buehneQueue[z];
    let amStueck=0; for(let i=z-1;i>=0&&paar.includes(buehneQueue[i]);i--)amStueck++;
    const kuerEnde=(!naechster||!paar.includes(naechster))&&amStueck>=EIS_WERTUNG.kuerAb&&!buehneQueue.slice(z).some(m=>paar.includes(m));
    const art=kuerEnde?"wertung":eisIstSturz(u.aktuell,u.runden[u.aktuell])?"sturz":null;
    if(!art)return;
    st.regie={art,u,paar,seit:buehneT,bis:buehneT+EIS_HALT[art]};
    if(art==="wertung")for(const m of paar)st.gewertet.set(m,m.vizGrp);
    buehneBlockPauseBis=Math.max(buehneBlockPauseBis,st.regie.bis);
  }
  // Haelt das Ende zurueck, bis auch das letzte Paar seine Wertung gezeigt hat.
  function eisRegieHaelt(){
    if(typeof eisDsHaelt==="function"&&eisDsHaelt())return true;                          // Szene noch nicht zu Ende gezeigt
    if(eisIsoSt.meldungen.length&&eisGezeigt())return true;                                // letzte Sprungzeile noch offen
    const r=eisIsoSt.regie; return !!r&&r.art==="wertung"&&eisIsoSt.bildQueue===buehneQueue&&eisIsoAktiv()&&buehneT<r.bis;
  }
  // Sekunden seit dem letzten Element des Paares, sonst -1
  function eisWertungPhase(){ const r=eisIsoSt.regie; return r&&r.art==="wertung"?buehneT-r.seit:-1; }
  // Liegt diese Figur gerade (Sturz laeuft noch, Aufstehen ausgenommen)?
  function eisLiegt(u){
    const s=eisIsoSt.weg.get(u);
    return !!s&&s.akt>=0&&s.akt===u.aktuell&&eisIstSturz(s.akt,u.runden[s.akt])&&buehneT-s.el<EIS_DAUER.sturz*0.86;
  }
  // Platz des Paares unter den bisher gelaufenen (dieselbe Reihenfolge wie der Zwischenstand)
  function eisPaarPlatz(L,grp){ return kuerZwischenstandZeilen(L.gruppen,L.aktiv).filter(z=>z.gelaufen).findIndex(z=>z.grp===grp||z.grp[0]===grp[0])+1; }
  const eisStuerze=(grp)=>grp.reduce((a,u)=>a+u.runden.slice(0,u.aktuell+1).filter((r,i)=>eisIstSturz(i,r)).length,0);
  // Was die Figur gerade tut: aus dem zuletzt enthuellten Durchgang (reine Ablesung).
  function eisTat(e,s){
    const u=e.u; if(e.rolle!=="kuer"||u.aktuell<0)return null;
    const zug=u.runden[u.aktuell]; if(!zug)return null;
    const el=eisElement(u.aktuell), fehl=zug.ereignis===BB().failWort;
    const art=fehl&&el.typ==="sprung"&&!zug.knapp?"sturz":el.typ;
    const q=(buehneT-s.el)/EIS_DAUER[art];
    if(q<0||q>=1)return {art,el,zug,fehl,q:1,aus:true};
    return {art,el,zug,fehl,q,aus:false};
  }
  function eisSichtFigur(u,blick,pose){
    let s=eisIsoSt.sicht.get(u); if(!s){ s=Object.create(u); eisIsoSt.sicht.set(u,s); }
    s.vx=blick===1?-2.9:blick===3?2.9:0; s.vy=blick===2?2.9:blick===0?-2.9:0; s.down=false; s.lunge=0;                          // keine Angriffspose: sie zeigt Waffen
    s.vizSturz=!!(pose&&pose.sturz); s.vizAniPhase=0; s.vizArt=null; s.tgt=null; s.vizOhneKufe=true;
    return s;
  }
  // Eine Figur an ihrem Fusspunkt zeichnen: Schatten, Sprunghoehe, Drehung, Sturz, Reaktion auf die Wertung.
  const EIS_DREH=[2,1,0,3];                                             // Blickfolge einer Drehung: Sued, West, Nord, Ost
  const EIS_FIGUR=Object.freeze({mitte:30,liege:9});                    // halbe Hoehe stehend bzw. halbe Breite liegend (vor dem Skalieren)
  // Band um eine drehende Figur: hinten=true zeichnet die Haelfte hinter ihr, sonst die davor.
  function eisWirbel(px,py,fig,farbe,hinten){
    ctx.save(); ctx.lineCap="round";
    for(let i=0;i<3;i++){
      const r=(27-i*3)*fig, y=py-(12+i*19)*fig, a0=(buehneT*13+i*2.1)%6.2832;
      for(let n=0;n<14;n++){
        const w=a0+n*0.24, m=((w%6.2832)+6.2832)%6.2832;
        if((m>Math.PI)!==hinten)continue;
        ctx.globalAlpha=0.25+0.7*n/14; ctx.strokeStyle=i===1?farbe:i?"#ffffff":"#4f8fd0"; ctx.lineWidth=(1.4+3*n/14)*fig/1.3;
        ctx.beginPath(); ctx.ellipse(px,y,r,r*0.32,0,w,w+0.26); ctx.stroke();
      }
    }
    ctx.restore();
  }
  // Eisstaub an einem Weltpunkt: Ring am Boden und hochspritzende Splitter, q 0..1
  function eisStaubWolke(k,gx,gy,q,seed){
    if(q<0||q>=1)return;
    const p=eisP(k,gx,gy,0), f=k.T/EIS.T0;
    ctx.save(); ctx.globalAlpha=Math.min(1,(1-q)*1.3); ctx.strokeStyle="#7fb6e6"; ctx.lineWidth=6*f;
    const ring=(20+q*52)*f;
    ctx.beginPath(); ctx.ellipse(p[0],p[1],ring,ring*0.45,0,0,6.2832); ctx.stroke(); ctx.strokeStyle="#ffffff"; ctx.lineWidth=3*f; ctx.stroke();
    for(let i=0;i<22;i++){
      const a=i*0.83+seed, weit=(10+q*(34+(i%5)*8))*f, hoch=Math.sin(Math.PI*Math.min(1,q*1.2))*(8+(i%4)*7)*f, g=(3.4+(i%3)*1.4)*f*(1-q*0.5);
      ctx.fillStyle=i%3===0?"#6fa9dd":i%3===1?"#ffffff":"#b9def5"; ctx.fillRect(p[0]+Math.cos(a)*weit-g/2,p[1]+Math.sin(a)*weit*0.45-hoch-g/2,g,g);
    }
    ctx.restore();
  }
  function eisFigur(k,e,s,farbe,reaktion){
    const u=e.u, tat=eisTat(e,s), p=eisP(k,s.gx,s.gy,0), px=p[0], py=p[1], fig=k.T*0.0205*(e.rolle==="warte"?0.82:1), f=k.T/EIS.T0;
    const bildX=(s.vx-s.vy)*0.5, bildY=(s.vx+s.vy)*0.25, geht=Math.hypot(s.vx,s.vy)>0.5;
    // Blick in die Laufrichtung; wer steht, behaelt ihn (auf der Bank nach vorn)
    if(geht)s.blick=blickAusWinkel(u,bildX,bildY); else if(e.rolle!=="kuer")s.blick=2;
    let blick=s.blick==null?2:s.blick;
    // In der Streitszene schaut man den anderen an.
    const dsO=e.ds&&e.ds.zu?eisIsoSt.weg.get(e.ds.zu):null;
    if(dsO&&(e.ds.schaut!==false)&&Math.hypot(s.vx,s.vy)<1.6)blick=s.blick=blickAusWinkel(u,((dsO.gx-s.gx)-(dsO.gy-s.gy))*0.5,((dsO.gx-s.gx)+(dsO.gy-s.gy))*0.25);
    let hoch=0, kipp=0, kippMass=1.5, rutsch=0, sx=1, sy=1, richtung=bildX<0?-1:1, geist=null, wirbel=false;
    if(tat&&!tat.aus){
      const q=tat.q;
      if(tat.art==="sprung"){
        const gipfel=tat.fehl?48:74;
        if(q<0.14){ sy=1-0.16*Math.sin(Math.PI*q/0.14); }
        else if(q<0.82){ const a=(q-0.14)/0.68; hoch=Math.sin(Math.PI*a)*gipfel; blick=EIS_DREH[Math.floor(a*8)%4]; sx=1.02; sy=1.05; }
        else sy=1-0.18*Math.sin(Math.PI*(q-0.82)/0.18);
        if(tat.fehl&&q>0.55)kipp=Math.sin(Math.PI*Math.min(1,(q-0.55)/0.45))*0.3, kippMass=1;
      } else if(tat.art==="pirouette"){
        const n=Math.floor(q*13); blick=EIS_DREH[n%4]; geist=EIS_DREH[(n+3)%4]; wirbel=true;
        sx=0.84+0.16*Math.abs(Math.cos(q*Math.PI*6.5));
        if(/Sitz/.test(tat.el.name))sy=1-0.24*Math.min(1,q/0.2);
        if(tat.fehl)kipp=Math.sin(q*Math.PI*5)*0.2, kippMass=1;
      } else if(tat.art==="choreo"){
        hoch=Math.abs(Math.sin(q*Math.PI*3))*9;
        if(tat.fehl)kipp=Math.sin(Math.PI*Math.min(1,q/0.8))*0.24, kippMass=1;
      } else if(tat.art==="schritte"){
        rutsch=Math.sin(q*Math.PI*4)*10;
        if(tat.fehl)kipp=Math.sin(Math.PI*Math.min(1,q/0.8))*0.24, kippMass=1;
      } else if(tat.art==="sturz"){
        // kippen (bis 0,1), liegen (bis 0,86), aufstehen
        kipp=q<0.1?(q/0.1)*(q/0.1):q<0.86?1:1-(q-0.86)/0.14;
        richtung=e.seite||(u.id%2?-1:1);                             // weg vom Partner
        rutsch=(1-Math.pow(1-Math.min(1,q/0.3),2))*30*richtung;
      }
    }
    // Reaktion in der Kiss-and-Cry-Ecke: Sieger huepfen, nach Stuerzen haengen die Koepfe
    if(reaktion==="jubel")hoch=Math.abs(Math.sin(buehneT*7+u.id*1.7))*20;
    else if(reaktion==="freude")hoch=Math.abs(Math.sin(buehneT*5+u.id*1.7))*7;
    else if(reaktion==="geknickt"){ kipp=0.17; kippMass=1; richtung=e.seite<0?1:-1; sy=0.92; }
    const alpha=e.alpha!=null?e.alpha:e.rolle==="weg"?(u.vizAus==null?1:u.vizAus):1;
    const liegt=tat&&!tat.aus&&tat.art==="sturz", X=px+rutsch*f;
    ctx.save(); ctx.globalAlpha=alpha;
    // Schatten und Teamring bleiben am Boden, auch im Sprung
    const hf=Math.max(0.35,1-hoch/110), br=liegt?1+kipp*0.9:1;
    ctx.fillStyle="rgba(12,30,50,"+(hoch>8?0.5:0.32)+")"; ctx.beginPath(); ctx.ellipse(X,py,19*fig*hf*br,8.5*fig*hf,0,0,6.2832); ctx.fill();
    ctx.strokeStyle=farbe; ctx.lineWidth=2.4; ctx.beginPath(); ctx.ellipse(X,py,20*fig*br,9.5*fig,0,0,6.2832); ctx.stroke();
    if(wirbel)eisWirbel(X,py,fig,farbe,true);
    const zeichne=(richt,dx,durch)=>{
      const sicht=eisSichtFigur(u,richt,null);
      ctx.save(); ctx.globalAlpha=alpha*durch; ctx.translate(X+dx,py-hoch*f);
      if(kipp){
        const w=liegt?kipp:0, mitte=(EIS_FIGUR.mitte+(EIS_FIGUR.liege-EIS_FIGUR.mitte)*w)*fig;
        ctx.translate(0,liegt?-mitte:-6*fig); ctx.rotate(richtung*kipp*kippMass); ctx.translate(0,liegt?EIS_FIGUR.mitte*fig:6*fig);
      }
      ctx.scale(fig*sx,fig*sy);
      const zurueck=e.ds&&e.ds.pose&&typeof scDsPoseSetzen==="function"?scDsPoseSetzen(sicht,e.ds):null;   // Stoss, Treffer, Fallen
      if(e.ds&&e.ds.kipp)ctx.rotate(e.ds.kipp);
      zeichneSprite(ctx,sicht,0,-19,true); if(zurueck)zurueck(); ctx.restore();
    };
    // Absprungstreifen unter der Figur
    if(hoch>20&&!reaktion){ ctx.strokeStyle="rgba(255,255,255,.75)"; ctx.lineWidth=2*f; for(const dx of [-10,0,10]){ ctx.beginPath(); ctx.moveTo(X+dx*fig,py-hoch*f+4*fig); ctx.lineTo(X+dx*fig,py-hoch*f*0.35+(dx?4:0)); ctx.stroke(); } }
    if(geist!=null)zeichne(geist,-7*fig,0.3);
    zeichne(blick,0,1);
    ctx.globalAlpha=alpha;
    if(wirbel){ eisWirbel(X,py,fig,farbe,false); zeichneEisstaub(px,py,u.id+7); }
    if(liegt&&tat.q<0.45)eisStaubWolke(k,s.gx+rutsch/EIS.T0*0.9,s.gy-rutsch/EIS.T0*0.9,tat.q/0.45,u.id);
    if(reaktion==="jubel")for(let i=0;i<3;i++){ const q=(buehneT*1.3+i*0.37+u.id*0.1)%1; eisStern(X+(i-1)*22*fig,py-(62+q*22)*fig-hoch*f,(1-q)*8*f+2,"rgba(255,226,120,.95)"); }
    ctx.restore();
    // Landung: Staub an der Stelle, an der die Figur aufkommt, klingt auch nach dem Element aus
    if(tat&&tat.art==="sprung"&&!tat.aus&&tat.q>=0.8&&s.staubEl!==s.el){ s.staubEl=s.el; s.staub={t:buehneT,gx:s.gx,gy:s.gy}; }
    return {px:X,py,hoch:hoch*f,fig,tat,alpha,liegt:!!liegt};
  }
  function eisStern(x,y,r,farbe){
    if(r<=0.5)return;
    ctx.save(); ctx.fillStyle=farbe; ctx.beginPath();
    for(let i=0;i<10;i++){ const a=i*Math.PI/5, rr=i%2?r*0.4:r; ctx.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr*0.7); }
    ctx.closePath(); ctx.fill(); ctx.restore();
  }

  // ---------------- Publikum, Kampfgericht, Kiss-and-Cry ----------------
  // Eine Gruppe (Bild mit mehreren Leuten) an einem Weltpunkt; gespiegelt je nach Platz, damit die Reihe nicht kachelt.
  function eisGruppe(k,gx,gy,z,i,r,jubel){
    const zz=kernHash(i,r,41), im=eisBild(jubel?"jubel":zz<0.5?"pub_a":"pub_b"); if(!im)return;
    const p=eisP(k,gx,gy,z), s=0.82*k.T/EIS.T0, w=im.naturalWidth*s, h=im.naturalHeight*s;
    if(p[0]<-w||p[0]>W+w||p[1]<-4||p[1]>H+h)return;
    const sitz=Math.sin(buehneT*(3+zz*3)+i*2+r)>(jubel?0.2:0.95)?3*k.T/EIS.T0:0;
    ctx.save(); ctx.translate(p[0],p[1]-sitz); if(kernHash(i,r,46)<0.5)ctx.scale(-1,1); ctx.drawImage(im,-w/2,-h+5*s,w,h); ctx.restore();
  }
  function eisFahne(k,gx,gy,z,farbe,takt){
    const f=k.T/EIS.T0, p=eisP(k,gx,gy,z), w=Math.sin(jetztMs()/260+takt), sx=p[0]+3*w*f, sy=p[1]-42*f;
    if(p[0]<-40||p[0]>W+40||p[1]<0||p[1]>H+50)return;
    ctx.strokeStyle="#c9ced8"; ctx.lineWidth=2*f; ctx.beginPath(); ctx.moveTo(p[0],p[1]); ctx.lineTo(sx,sy); ctx.stroke();
    ctx.fillStyle=farbe; ctx.beginPath(); ctx.moveTo(sx,sy); ctx.quadraticCurveTo(sx+13*f,sy+(3+4*w)*f,sx+28*f,sy+2*f); ctx.lineTo(sx+27*f,sy+17*f); ctx.quadraticCurveTo(sx+13*f,sy+(19+4*w)*f,sx+1*f,sy+16*f); ctx.closePath(); ctx.fill();
    ctx.strokeStyle="rgba(8,11,17,.8)"; ctx.lineWidth=1.2; ctx.stroke();
  }
  function eisTribuenen(k,jubel,farben){
    const bis=EIS.X+8.5, unten=EIS.Y+8.5;
    for(let r=EIS.REIHEN-1;r>=0;r--){
      const h=4+(r+1)*EIS.STUFE, y=EIS_TRI.y-r*EIS.TIEF-EIS.TIEF*0.4, x=EIS_TRI.x-r*EIS.TIEF-EIS.TIEF*0.4;
      for(let i=0,u=EIS_TRI.x-r*EIS.TIEF+0.7+(r%2)*0.55;u<bis;i++,u+=1.12){ if(kernHash(i,r,37)<0.08)continue; eisGruppe(k,u,y,h,i,r,jubel); }
      for(let i=0,u=EIS_TRI.y-r*EIS.TIEF+0.7+(r%2)*0.55;u<unten;i++,u+=1.12){ if(kernHash(i,r,53)<0.08)continue; eisGruppe(k,x,u,h,i+31,r,jubel); }
      if(r===1||r===3){
        for(let i=0,u=EIS_TRI.x+2+(r===3?1.9:0);u<bis;i++,u+=3.9)eisFahne(k,u,y,h,farben[u<0?0:1],i*1.7+r);
        for(let i=0,u=EIS_TRI.y+1.5+(r===3?1.9:0);u<unten;i++,u+=3.9)eisFahne(k,x,u,h,farben[0],i*1.3+r);
      }
    }
  }
  // Drei dichte Reihen vor den nahen Banden (unten links und unten rechts)
  function eisVorne(k,jubel){
    for(let r=0;r<3;r++){
      const ab=1.9+r*0.95;
      for(let i=0,u=-EIS.X-0.6+(r%2)*0.45;u<EIS.X+ab;i++,u+=0.9)eisGruppe(k,u,EIS.Y+ab,0,i,7+r,jubel);
      for(let i=0,u=-EIS.Y+0.9+(r%2)*0.45;u<EIS.Y+ab-0.4;i++,u+=0.9)eisGruppe(k,EIS.X+ab,u,0,i+17,9+r,jubel);
    }
  }
  function eisKissBank(k){
    const im=eisBild("kiss"), p=eisP(k,EIS_KISS.gx,EIS_KISS.gy,0), s=1.45*k.T/EIS.T0;
    if(im)ctx.drawImage(im,p[0]-im.naturalWidth*s/2,p[1]-im.naturalHeight*s*0.66,im.naturalWidth*s,im.naturalHeight*s);
  }
  // Drei Preisrichter (die vorhandene Schiedsrichter-Figur) hinter dem Jurypult.
  function eisKampfgericht(k){
    const p=eisP(k,EIS_JURY.gx,EIS_JURY.gy,0), f=k.T/EIS.T0, z=typeof pixelFigurBereit==="function"?pixelFigurBereit(SCHIRI_FIGUR):null;
    if(z){
      if(!eisIsoSt.richter){ const r=Object.create(schiriStellvertreter); r.vx=0; r.vy=0; r.vizArt=null; r.vizArtProg=0; eisIsoSt.richter=r; }
      for(const dx of [-40,0,40]){
        ctx.save(); ctx.translate(p[0]+dx*f,p[1]-18*f); ctx.scale(1.25*f,1.25*f);
        zeichnePixelFigur(ctx,eisIsoSt.richter,0,-PIXEL_FUSS*SCHIRI_PIXEL_G,SCHIRI_PIXEL_G,z,2); ctx.restore();
      }
    }
    const im=eisBild("jury"), s=0.92*f;
    if(im)ctx.drawImage(im,p[0]-im.naturalWidth*s/2,p[1]-im.naturalHeight*s*0.72,im.naturalWidth*s,im.naturalHeight*s);
  }

  // ---------------- Schilder und Tafeln (Schirm) ----------------
  function eisText(txt,x,y,px,farbe,ausrichtung,fett){
    ctx.font=(fett?"700 ":"600 ")+px+"px 'Barlow Condensed',sans-serif"; ctx.textAlign=ausrichtung||"center"; ctx.textBaseline="middle";
    ctx.lineJoin="round"; ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,16,.9)"; ctx.strokeText(txt,x,y); ctx.fillStyle=farbe; ctx.fillText(txt,x,y);
  }
  function eisKasten(x,y,b,h,rand){
    ctx.fillStyle="rgba(12,16,24,.9)"; ctx.fillRect(x,y,b,h); ctx.strokeStyle=rand||"rgba(214,172,54,.6)"; ctx.lineWidth=1; ctx.strokeRect(x+0.5,y+0.5,b-1,h-1);
  }
  const eisTreffer=(x,y,b,h,text)=>eisIsoSt.treffer.push({x,y,b,h,text});
  // Maus ueber Tafeln und Figuren zeigt die Einzelheiten (natives Titelschild der Leinwand).
  function eisHoeren(){
    if(eisIsoSt.hoert||typeof cv==="undefined"||!cv||!cv.addEventListener)return; eisIsoSt.hoert=true;
    let gesetzt="";
    cv.addEventListener("pointermove",(ev)=>{
      if(!eisIsoAktiv()){ if(gesetzt&&cv.title===gesetzt)cv.title=""; gesetzt=""; return; }
      const r=cv.getBoundingClientRect(); if(!r.width||!r.height)return;
      const mx=(ev.clientX-r.left)*W/r.width, my=(ev.clientY-r.top)*H/r.height;
      let t=""; for(const h of eisIsoSt.treffer)if(mx>=h.x&&mx<=h.x+h.b&&my>=h.y&&my<=h.y+h.h)t=h.text;
      if(cv.title!==t){ cv.title=t; gesetzt=t; }
    });
  }
  const eisVorname=(u)=>String(u.n).split(" ")[0];
  // Ausgang eines gerechneten Durchgangs in Worten
  function eisAusgang(i,zug){
    const fehl=zug.ereignis===BB().failWort, e=eisElement(i);
    const wort=fehl?(e.typ==="sprung"?(zug.knapp?"unterdreht":"STURZ"):e.typ==="pirouette"?"wackelt":"stolpert"):(e.typ==="sprung"?"gelandet":"sauber");
    return {fehl,wort,el:e};
  }
  // Ausruf ueber der Figur: deutsches Wort statt Wertungskuerzel
  function eisRuf(u){
    const zug=u.aktuell>=0&&u.runden[u.aktuell]; if(!zug)return null;
    const a=eisAusgang(u.aktuell,zug), art={sprung:"Sprung",pirouette:"Pirouette",schritte:"Schritte",choreo:"Choreografie"}[a.el.typ];
    if(eisWartet(u))return {txt:art,sturz:false,fehl:false};
    const txt=a.wort==="STURZ"?"STURZ  +"+zug.punkte:a.fehl?art+" "+a.wort+"  +"+zug.punkte:art+"  +"+zug.punkte;
    return {txt,sturz:a.wort==="STURZ",fehl:a.fehl};
  }
  // Freie Flaeche zwischen den Spielerleisten der App (und der Zwischenstand-Tafel links).
  // Zwischenstand-Tafel: unter einem linken Kartenstapel darf sie ganz an den Rand
  const eisTafelX=()=>SEITEN_RAND_L>W*0.085?10:W*0.085, eisTafelB=()=>W*0.215;
  function eisFrei(){
    const l=Math.max(SEITEN_RAND_L+6,eisTafelX()+eisTafelB()+10), r=W-Math.max(SEITEN_RAND_R+14,10);
    return r-l>300?{l,r}:{l:Math.max(SEITEN_RAND_L,8),r:W-Math.max(SEITEN_RAND_R,8)};
  }
  // Kamera: Paar, Kampfgericht und (wenn besetzt) Kiss-and-Cry passen zusammen in die freie Flaeche.
  const EIS_OBEN=54, EIS_UNTEN=82;                                      // oben die Einblendung der App, unten Fuehrung und Element
  function eisKamera(L,orte){
    const frei=eisFrei(), mitte=(frei.l+frei.r)/2, hoeheFrei=H-EIS_OBEN-EIS_UNTEN;
    const lauf=orte.filter(o=>o.e.rolle==="kuer");
    const sturz=lauf.find(o=>o.tat&&o.tat.art==="sturz"&&!o.tat.aus)||null;
    const wertung=!done&&eisWertungPhase()>=EIS_WERTUNG.ab;
    const sprung=lauf.some(o=>o.tat&&o.tat.art==="sprung"&&!o.tat.aus);
    const total=!wertung&&(done||!lauf.length||(buehneZeiger<=0));
    const box={u0:1e9,u1:-1e9,v0:1e9,v1:-1e9};
    // Weltpunkt mit Platzbedarf (in Welteinheiten am Schirm): halbe Breite, Hoehe nach oben und unten
    const nimm=(gx,gy,b,oben,unten)=>{ const u=(gx-gy)*0.5, v=(gx+gy)*0.25; box.u0=Math.min(box.u0,u-b); box.u1=Math.max(box.u1,u+b); box.v0=Math.min(box.v0,v-oben); box.v1=Math.max(box.v1,v+unten); };
    if(total){ nimm(-EIS.X,EIS.Y,0.2,0.3,0.3); nimm(EIS.X,-EIS.Y,0.2,0.3,0.3); nimm(-EIS.X,-EIS.Y,0.2,1.1,0); nimm(EIS.X,EIS.Y,0.2,0,0.5); nimm(EIS_JURY.gx,EIS_JURY.gy,1.1,1.2,0.3); }
    else if(wertung){ nimm(EIS_JURY.gx,EIS_JURY.gy,1.3,2.6,0.3); nimm(EIS_KISS.gx,EIS_KISS.gy,1.6,1.9,0.7); }
    else if(sturz){                                                      // Sturz: nah heran, der Partner bleibt mit im Bild
      nimm(sturz.s.gx,sturz.s.gy,1.3,2.0,0.55);
      for(const o of lauf)if(o!==sturz&&Math.hypot(o.s.gx-sturz.s.gx,o.s.gy-sturz.s.gy)<5)nimm(o.s.gx,o.s.gy,0.9,1.7,0.5);
    }
    else {
      for(const o of lauf)nimm(o.s.gx,o.s.gy,1.05,sprung?2.65:1.65,0.4);
      nimm(EIS_JURY.gx,EIS_JURY.gy,1.15,1.25,0.25);
      if(orte.some(o=>o.e.rolle==="kiss"))nimm(EIS_KISS.gx,EIS_KISS.gy,1.2,1.2,0.35);
    }
    let T=Math.min((frei.r-frei.l)/(box.u1-box.u0+0.4),hoeheFrei/(box.v1-box.v0));
    T=eisKlemm(T,total?40:50,sturz?108:wertung?96:80);
    let cu=(box.u0+box.u1)/2, cy=(box.v0+box.v1)/2;
    if(sturz||(wertung&&eisWertungPhase()>=EIS_WERTUNG.jubel))eisIsoSt.stoss={t:buehneT};
    let c=eisIsoSt.kam;
    if(!c||buehneT<c.t||buehneT-c.t>1.2)c=eisIsoSt.kam={u:cu,v:cy,T,t:buehneT};
    else{ const dt=buehneT-c.t, a=1-Math.exp(-3.2*dt), az=1-Math.exp(-(T<c.T?3.8:sturz?5.5:wertung?3.2:2.2)*dt); c.u+=(cu-c.u)*a; c.v+=(cy-c.v)*a; c.T+=(T-c.T)*az; c.t=buehneT; }
    // Reicht der Platz nicht fuer alles, geht das laufende Paar samt Schildern vor (nie unter die Tafel unten)
    let u=c.u, v=c.v;
    if(!total&&!wertung&&!sturz&&lauf.length){
      const us=lauf.map(o=>(o.s.gx-o.s.gy)*0.5), vs=lauf.map(o=>(o.s.gx+o.s.gy)*0.25), du=(frei.r-frei.l)/2/c.T, dv=hoeheFrei/2/c.T;
      const halte=(w,lo,hi)=>lo>hi?(lo+hi)/2:eisKlemm(w,lo,hi);
      u=halte(u,Math.max(...us)+1.05-du,Math.min(...us)-1.05+du);
      v=halte(v,Math.max(...vs)+0.65-dv,Math.min(...vs)-(sprung?2.6:1.65)+dv);
    }
    return {T:c.T,ex:mitte-c.T*u,ey:EIS_OBEN+hoeheFrei/2-c.T*v,frei,mitte};
  }
  function eisSpuren(k,orte){
    ctx.save(); ctx.lineCap="round"; ctx.lineJoin="round";
    ctx.save(); eisPfad(ctx,k,eisUmriss(0.05),0); ctx.clip();
    for(const o of orte){
      const sp=o.s.spur; if(sp.length<2)continue;
      for(const [farbe,breite,dy] of [["rgba(96,132,176,.85)",1.5,0],[o.farbe,1.1,3.5]]){
        ctx.strokeStyle=farbe; ctx.lineWidth=breite*k.T/EIS.T0;
        for(let i=1;i<sp.length;i++){
          const alter=(buehneT-sp[i][2])/5; if(alter>=1)continue;
          const a=eisP(k,sp[i-1][0],sp[i-1][1],0), b=eisP(k,sp[i][0],sp[i][1],0);
          ctx.globalAlpha=(1-alter)*0.8; ctx.beginPath(); ctx.moveTo(a[0],a[1]+dy); ctx.lineTo(b[0],b[1]+dy); ctx.stroke();
        }
      }
    }
    ctx.restore(); ctx.restore();
  }
  // Sturzstellen bleiben als gekreuzte Kratzer liegen, solange das Paar laeuft (wie die alte Ansicht).
  function eisKratzer(k,orte){
    const B=kuerBahn();
    ctx.save(); ctx.strokeStyle="rgba(80,110,140,.55)"; ctx.lineWidth=1.6;
    for(const o of orte){
      if(o.e.rolle!=="kuer"||!o.e.u.vizEisMarken)continue;
      for(const m of o.e.u.vizEisMarken){
        const p=eisP(k,eisKlemm((m.x-B.cx)/B.ax*5.6,-8.6,9),eisKlemm((m.y-16-B.cy)/B.ay*3.1,-4.2,4.2),0);
        ctx.beginPath(); ctx.moveTo(p[0]-6,p[1]-3); ctx.lineTo(p[0]+6,p[1]+3); ctx.moveTo(p[0]+6,p[1]-3); ctx.lineTo(p[0]-6,p[1]+3); ctx.stroke();
      }
    }
    ctx.restore();
  }
  // Fuehrung: Teamsumme der bisher enthuellten Punkte (dieselbe Summe wie im HUD-Stand).
  function eisStand(){
    let h=0,g=0; for(const u of TEILNEHMER){ if(u.side===0)h+=u.summe||0; else g+=u.summe||0; }
    return {h,g,d:h-g};
  }
  function eisTeamKurz(){ return [0,1].map(i=>(typeof VEREIN!=="undefined"&&VEREIN[i]&&VEREIN[i].name)||(i?"Gast":"Heim")); }
  // Ein Kasten unten: wer fuehrt, welches Element, je Partner Ausgang und Punkte.
  function eisUntenTafel(k,orte,farben){
    const st=eisStand(); if(!st.h&&!st.g)return;
    const namen=eisTeamKurz(), art=BB();
    const fuehrt=st.d===0?"Gleichstand":namen[st.d>0?0:1]+(done?" gewinnt":" führt")+" mit "+Math.abs(st.d)+" Punkten Vorsprung";
    const lauf=done?[]:orte.filter(o=>o.e.rolle==="kuer"&&o.e.u.vizRolle==="kuer"&&o.e.u.aktuell>=0);
    const idx=lauf.length?Math.max(...lauf.map(o=>o.e.u.aktuell)):-1;
    const teile=lauf.map(o=>{
      const u=o.e.u, z=u.runden[u.aktuell]; if(!z||u.aktuell!==idx)return null;
      if(eisWartet(u))return {txt:eisVorname(u)+" springt",wort:"",fehl:false,farbe:farben[u.side]};
      const a=eisAusgang(u.aktuell,z); return {txt:eisVorname(u)+" "+a.wort+" +"+z.punkte,wort:a.wort,fehl:a.fehl,farbe:farben[u.side]};
    }).filter(Boolean);
    const kopf=teile.length?eisElement(idx).name+", Element "+(idx+1)+" von "+art.rundenN:"";
    ctx.font="600 13px 'Barlow Condensed',sans-serif";
    const bk=kopf?ctx.measureText(kopf).width:0, bz=teile.reduce((a,t)=>a+ctx.measureText(t.txt).width+26,0);
    ctx.font="700 15px 'RaniraSeason',Georgia,serif";
    const bf=ctx.measureText(fuehrt).width;
    const h=teile.length?58:30, b=Math.max(bf,bk+bz+18,240)+28, x=k.mitte-b/2, y=H-h-8;
    eisKasten(x,y,b,h,teile.some(t=>t.wort==="STURZ")?"#e0605a":undefined);
    ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillStyle="#f4e6c4"; ctx.fillText(fuehrt,k.mitte,y+15);
    const gesamt=st.h+st.g; ctx.fillStyle=farben[0]; ctx.fillRect(x+10,y+26,(b-20)*(st.h/gesamt),4); ctx.fillStyle=farben[1]; ctx.fillRect(x+10+(b-20)*(st.h/gesamt),y+26,(b-20)*(st.g/gesamt),4);
    eisTreffer(x,y,b,32,namen[0]+": "+st.h+" Punkte, "+namen[1]+": "+st.g+" Punkte");
    if(!teile.length)return;
    let cx=k.mitte-(bk+18+bz)/2;
    ctx.font="600 13px 'Barlow Condensed',sans-serif"; ctx.textAlign="left"; ctx.fillStyle="#b9c3d3"; ctx.fillText(kopf,cx,y+44); cx+=bk+18;
    for(const t of teile){
      const w=ctx.measureText(t.txt).width;
      ctx.fillStyle=t.farbe; ctx.fillRect(cx,y+38,4,12);
      ctx.fillStyle=t.wort==="STURZ"?"#ff7a70":t.fehl?"#f0c35a":"#dfe9f4"; ctx.fillText(t.txt,cx+9,y+44);
      cx+=w+26;
    }
  }
  // Vergleich des gezeigten Paares mit dem besten anderen, aus denselben Zahlen wie die Tabelle darunter: nach der letzten Kuer die
  // Gesamtpunkte, mitten im Lauf der Stand nach gleich vielen (gelandeten) Elementen.
  function eisVergleich(gruppen,zeilen,gi,n){
    const ich=zeilen.find(z=>z.i===gi), best=zeilen.find(z=>z.gelaufen&&z.i!==gi); if(!ich||!ich.gelaufen||!best)return null;
    const zahl=ich.grp.map(u=>u.aktuell+1-(eisWartet(u)?1:0));
    if(zahl.every(m=>m>=n))return {d:ich.pkt-best.pkt,nach:0,c:ich.pkt,l:best.pkt};
    const nach=Math.max(...zahl); if(nach<1)return null;
    const bis=(grp)=>grp.reduce((a,u,j)=>a+u.runden.slice(0,zahl[j]!=null?zahl[j]:nach).reduce((x,r)=>x+(r?r.punkte:0),0),0);
    const c=bis(ich.grp), l=bis(best.grp); return {d:c-l,nach,c,l};
  }
  // Zwischenstand links, in ganzen Woertern (die alte Tafel kuerzt den Vergleich als L und C ab).
  function eisStandTafel(art,L,farben){
    const gruppen=L.gruppen, zeilen=kuerZwischenstandZeilen(gruppen,L.aktiv), n=art.rundenN;
    const gewertet=eisWertungPhase()>=EIS_WERTUNG.ab?gruppen.findIndex(g=>g.includes(eisIsoSt.regie.paar[0])):-1;
    const gi=gewertet>=0?gewertet:L.aktiv, grp=gruppen[gi]||[], lc=eisVergleich(gruppen,zeilen,gi,n);
    const pad=8, zeilH=19, br=eisTafelB(), x0=eisTafelX(), kopfH=19+(lc?14:0);
    const hoeh=kopfH+gruppen.length*zeilH+grp.length*9+22;
    const y0=(SEITEN_RAND_L>x0)?Math.min(H-hoeh-10,Math.max(H*0.50-hoeh/2,SEITEN_UNTEN_L+4)):H*0.50-hoeh/2;
    eisKasten(x0,y0,br,hoeh);
    ctx.textBaseline="middle"; ctx.textAlign="left"; ctx.font="700 10px 'RaniraSeason',Georgia,serif"; ctx.fillStyle="#d6ac36"; ctx.fillText("ZWISCHENSTAND",x0+pad,y0+10);
    ctx.textAlign="right"; ctx.font="600 10px 'Barlow Condensed',sans-serif"; ctx.fillStyle="#8a93a3"; ctx.fillText((done?"Endstand":gewertet>=0?"Wertung: ":"Auf dem Eis: ")+(done?"":grp.map(eisVorname).join(" & ")),x0+br-pad,y0+10,br*0.6);
    if(lc){
      ctx.textAlign="left"; ctx.font="600 11px 'Barlow Condensed',sans-serif"; ctx.fillStyle=lc.d>=0?"#5fd38a":"#f0a06a";
      const wer=lc.d>=0?"Vorsprung":"Rückstand";
      const satz=lc.d===0?(lc.nach?"Nach "+lc.nach+" Elementen gleichauf mit dem besten Paar":"Gleichauf mit dem bisher besten Paar")
        :(lc.nach?"Nach "+lc.nach+" Elementen "+wer+" zum besten Paar: ":wer+" zum bisher besten Paar: ")+Math.abs(lc.d);
      ctx.fillText(satz,x0+pad,y0+24,br-pad*2);
      eisTreffer(x0,y0+17,br,15,(lc.nach?"Nach gleich vielen Elementen":"Gesamtpunkte")+": "+grp.map(eisVorname).join(" & ")+" "+lc.c+", bestes anderes Paar "+lc.l);
    }
    let rang=0;
    zeilen.forEach((z,i)=>{
      const y=y0+kopfH+i*zeilH+zeilH*0.5, laeuft=z.i===gi&&!done;
      if(laeuft){ ctx.fillStyle="rgba(214,172,54,.22)"; ctx.fillRect(x0+3,y-zeilH*0.5+1,br-6,zeilH-2); }
      ctx.fillStyle=farben[z.side]; ctx.fillRect(x0+pad,y-5,2.5,10);
      ctx.textAlign="left"; ctx.font="600 11px 'Barlow Condensed',sans-serif";
      if(z.gelaufen){ rang++; ctx.fillStyle=rang===1?"#f2d75a":"#c7cedb"; ctx.fillText(rang+".",x0+pad+7,y); }
      ctx.fillStyle=z.gelaufen?"#e7edf6":"#7f8899"; ctx.fillText(z.grp.map(eisVorname).join(" & "),x0+pad+22,y,br-pad*2-60);
      ctx.textAlign="right";
      if(z.gelaufen){ ctx.fillStyle=laeuft?"#f2d75a":"#dfe6ef"; ctx.fillText(String(z.pkt),x0+br-pad,y); }
      else { ctx.fillStyle="#6d7686"; ctx.fillText("Start "+(z.i+1),x0+br-pad,y); }
      eisTreffer(x0,y-zeilH*0.5,br,zeilH,z.grp.map(u=>u.n+(z.gelaufen?" "+(u.summe||0)+" Punkte":"")).join(", ")+(z.gelaufen?"":" (noch nicht gelaufen)"));
    });
    // Ein Kaestchen je Element des laufenden Paares: gruen sauber, gelb gewackelt, rot Sturz (nur Enthuelltes)
    const bx=x0+pad+52, bw=(br-52-pad*2-(n-1)*1.6)/n, by=y0+kopfH+gruppen.length*zeilH+4;
    grp.slice(0,2).forEach((u,j)=>{
      const zy=by+j*9;
      ctx.textAlign="left"; ctx.font="600 9px 'Barlow Condensed',sans-serif"; ctx.fillStyle="#8a93a3"; ctx.fillText(eisVorname(u),x0+pad,zy+3,48);
      for(let r=0;r<n;r++){
        const z=r<=u.aktuell&&!(r===u.aktuell&&eisWartet(u))?u.runden[r]:null, x=bx+r*(bw+1.6);
        let farbe="rgba(255,255,255,.10)";
        if(z){ const a=eisAusgang(r,z); farbe=!a.fehl?"rgba(70,200,120,.92)":a.wort==="STURZ"?"rgba(216,84,84,.92)":"rgba(214,172,54,.92)"; eisTreffer(x,zy-1,bw+1.6,9,u.n+": "+a.el.name+" "+a.wort+", "+z.punkte+" Punkte"); }
        ctx.fillStyle=farbe; ctx.fillRect(x,zy,bw,6);
      }
    });
    ctx.textAlign="left"; ctx.font="600 9px 'Barlow Condensed',sans-serif"; ctx.fillStyle="#6d7686";
    ctx.fillText("grün sauber, gelb gewackelt, rot Sturz",x0+pad,by+grp.length*9+9);
  }
  // Kiss-and-Cry-Tafel: dieselben drei Stufen wie in der alten Ansicht (Wertung folgt, Gesamt und Stuerze, Platz).
  function eisKissTafel(k,L,farben,figuren){
    const wp=eisWertungPhase(), jetzt=wp>=EIS_WERTUNG.ab;
    const grp=jetzt?L.gruppen.find(g=>g.includes(eisIsoSt.regie.paar[0])):L.gruppen.find(g=>g[0]&&g[0].vizRolle==="kiss"); if(!grp||done)return;
    // Im Wertungsmoment fuehrt die Regie die Uhr, danach bleibt das Ergebnis stehen
    const t=jetzt?(wp<EIS_WERTUNG.note?0:wp<EIS_WERTUNG.jubel?2:9):eisIsoSt.gewertet.get(grp[0])===grp[0].vizGrp?9:grp[0].vizKissT||0, pkt=grp.reduce((a,u)=>a+(u.summe||0),0), art=BB();
    const namen=grp.map(u=>String(u.n).split(" ")[0]).join(" & ");
    const b=176, h=50;
    // Freien Platz nehmen: neben oder unter der Bank, sonst eine Ecke; nie ueber eine Figur, das Pult oder eine Spielerleiste.
    const bank=eisP(k,EIS_KISS.gx,EIS_KISS.gy,0), pult=eisP(k,EIS_JURY.gx,EIS_JURY.gy,0), f=k.T/EIS.T0;
    const belegt=figuren.map(m=>[m.px-28*m.fig,m.py-m.hoch-70*m.fig,m.px+28*m.fig,m.py+28*m.fig]).concat([[pult[0]-80*f,pult[1]-95*f,pult[0]+80*f,pult[1]+12*f]]);
    const links=k.frei.l, rechts=k.frei.r-b;
    const orte=[[bank[0]+75*f,bank[1]-70*f],[bank[0]-b/2,bank[1]+34*f],[rechts,bank[1]+34*f],[rechts,EIS_OBEN],[rechts,H*0.45],[rechts,H-h-90],[links,H-h-70],[links,EIS_OBEN]];
    const frei=([x,y])=>x>=links&&x<=rechts&&y>=EIS_OBEN-4&&y+h<=H-68&&!belegt.some(r=>x<r[2]&&x+b>r[0]&&y<r[3]&&y+h>r[1]);
    const ort=orte.find(frei)||[rechts,EIS_OBEN], x=ort[0], y=ort[1];
    eisKasten(x,y,b,h,farben[grp[0].side]);
    eisTreffer(x,y,b,h,grp.map(u=>u.n+" "+(u.summe||0)+" Punkte").join(", "));
    ctx.textBaseline="middle"; ctx.textAlign="left";
    ctx.font="700 11px 'RaniraSeason',Georgia,serif"; ctx.fillStyle="#d6ac36"; ctx.fillText("KISS & CRY",x+9,y+11);
    ctx.font="600 13px 'Barlow Condensed',sans-serif"; ctx.fillStyle="#e7edf6"; ctx.fillText(namen,x+9,y+25);
    if(t<1.2){ ctx.fillStyle="#d6ac36"; ctx.fillText("Wertung folgt …",x+9,y+40); }
    else if(t<3){
      const st=eisStuerze(grp);
      ctx.fillStyle="#f2d75a"; ctx.fillText("Gesamt "+pkt,x+9,y+40); ctx.textAlign="right"; ctx.fillStyle="#d08a8a"; ctx.fillText("Stürze "+st,x+b-9,y+40);
    } else {
      const platz=eisPaarPlatz(L,grp);
      ctx.fillStyle="#f2d75a"; ctx.fillText("Gesamt "+pkt,x+9,y+40); ctx.textAlign="right"; ctx.fillStyle=farben[grp[0].side]; ctx.font="700 16px 'RaniraSeason',Georgia,serif"; ctx.fillText(platz>0?"PLATZ "+platz:"–",x+b-9,y+38);
    }
  }
  // Laeuft gerade die grosse Einblendung der App ("Fuehrungswechsel" u. a.)?
  function eisGrossAn(){ for(const id of ["hudEinblender","bbugcallout"]){ const e=document.getElementById(id); if(e&&!e.hidden)return true; } return false; }
  // Kampfgericht: die Punkte des zuletzt enthuellten Elements steigen als Tafel ueber dem Pult auf, am Ende die Gesamtnote des Paares.
  function eisJuryTafel(k,L){
    if(done||eisGrossAn())return;
    const p=eisP(k,EIS_JURY.gx,EIS_JURY.gy,0), f=k.T/EIS.T0, wp=eisWertungPhase();
    // Ohne Halt (Kurzprogramm): Zwischennote, sobald das Paar in der Ecke sitzt
    const ecke=L.gruppen.find(g=>g[0]&&g[0].vizRolle==="kiss"), t=ecke?ecke[0].vizKissT||0:-1;
    const zwischen=wp<0&&ecke&&t>=0.6&&t<2.8&&eisIsoSt.gewertet.get(ecke[0])!==ecke[0].vizGrp;
    if(wp>=EIS_WERTUNG.ab||zwischen){
      if(p[1]-95*f<EIS_OBEN-10)return;                                  // Jury ausserhalb des Bilds: die Note steht in Kiss & Cry
      const paar=zwischen?ecke:eisIsoSt.regie.paar, namen=paar.map(eisVorname).join(" & "), da=zwischen?t>=1.2:wp>=EIS_WERTUNG.note;
      ctx.font="700 14px 'Barlow Condensed',sans-serif";
      // Ueber den Koepfen der Preisrichter; reicht der Platz nach oben nicht, rechts neben dem Pult
      const b=Math.max(116,ctx.measureText(namen).width+22), h=52;
      let y=p[1]-112*f-h, x=p[0]-b/2;
      if(y<EIS_OBEN){ y=Math.max(EIS_OBEN,p[1]-90*f); x=p[0]+92*f+b<k.frei.r?p[0]+92*f:p[0]-92*f-b; }
      eisKasten(x,y,b,h,"#d6ac36");
      eisText(namen,x+b/2,y+11,13,"#e7edf6");
      if(da)eisText("Gesamt "+paar.reduce((a,u)=>a+(u.summe||0),0),x+b/2,y+34,23,"#f2d75a","center",true);
      else eisText("Jury berät …",x+b/2,y+34,15,"#d6ac36");
      return;
    }
    let u=null, alter=9;
    for(const x of TEILNEHMER){
      const w=eisIsoSt.weg.get(x); if(!w||x.aktuell<0||(w.rolle||x.vizRolle)!=="kuer"||eisWartet(x))continue;
      const a=buehneT-w.el-eisLande(x); if(a>=0&&a<alter){ u=x; alter=a; }
    }
    const z=u&&u.runden[u.aktuell]; if(!z||alter>1.4)return;
    const y=p[1]-(108+Math.min(1,alter/0.2)*10)*f;
    if(y<EIS_OBEN||p[0]<0||p[0]>W)return;
    ctx.globalAlpha=Math.max(0,Math.min(1,(1.4-alter)*3));
    eisKasten(p[0]-34,y-21,68,36);
    eisText("+"+z.punkte,p[0],y-8,18,z.ereignis===BB().failWort?"#ff9c92":"#f2d75a","center",true);
    eisText(eisVorname(u),p[0],y+8,11,"#c7cedb");
    ctx.globalAlpha=1;
  }

  function eisIsoBoden(){
    if(!eiskunstlaufPublikumAn){ tonLoopStart("eiskunstlauf"); eiskunstlaufPublikumAn=true; }
    ctx.fillStyle="#090b12"; ctx.fillRect(0,0,W,H);
  }
  function eisIsoZeichnen(art){
    eisIsoBilderStart(); eisHoeren();
    eisIsoSt.bildT=buehneT; eisIsoSt.bildQueue=buehneQueue;
    eisMitStand(()=>eisIsoMalen(art));
  }
  function eisIsoMalen(art){
    const L=eisLage(); if(!L)return;
    eisIsoSt.treffer.length=0;
    const farben=[css("--home"),css("--away")];
    const schluessel=farben.join("|")+"|"+eisTeamKurz().join("|")+"|"+Object.keys(eisIsoSt.bilder).filter(n=>eisBild(n)).length;
    if(!eisIsoSt.bake||eisIsoSt.schluessel!==schluessel){ eisIsoSt.bake=eisBacken(farben); eisIsoSt.schluessel=schluessel; }
    // Positionen nachfuehren (erst alle, dann die Kamera)
    const orte=L.liste.filter(e=>!(e.rolle==="weg"&&(done||(e.u.vizAus==null?1:e.u.vizAus)<=0.02))).map(e=>{ const s=eisWeg(e); return {e,s,farbe:farben[e.u.side],tat:eisTat(e,s)}; });
    const j=L.szene;
    const k=typeof eisDsKamera==="function"?eisDsKamera(eisKamera(L,orte),j):eisKamera(L,orte);
    ctx.save(); ctx.imageSmoothingEnabled=false;
    const f=k.T/EIS.T0;
    ctx.drawImage(eisIsoSt.bake,k.ex+EIS_BAKE.minX*f,k.ey+EIS_BAKE.minY*f,EIS_BAKE.b*f,EIS_BAKE.h*f);
    // Bandenlicht in der Farbe des fuehrenden Teams
    const st=eisStand();
    if(st.d!==0){ const seite=st.d>0?0:1; if(eisBandeSide!==seite){ eisBandeSide=seite; eisBandeSeit=buehneT; }
      const voll=eisKlemm(1-(buehneT-eisBandeSeit)/1.4,0,1); ctx.globalAlpha=0.3+0.6*voll; ctx.strokeStyle=farben[seite]; ctx.lineWidth=4*f; eisPfad(ctx,k,eisUmriss(0.12),0); ctx.stroke(); ctx.globalAlpha=1; }
    const jubel=done||(!!eisIsoSt.stoss&&buehneT-eisIsoSt.stoss.t<1.6&&buehneT>=eisIsoSt.stoss.t);
    eisTribuenen(k,jubel,farben);
    eisKampfgericht(k); eisKissBank(k);
    eisSpuren(k,orte); eisKratzer(k,orte);
    // Figuren von hinten nach vorn; an der Bande wartet sichtbar nur das naechste Paar, und nur, wenn es ganz ins Bild passt
    const ganz=(o)=>{ const p=eisP(k,o.s.gx,o.s.gy,0), g=k.T*0.0205*0.82; return p[0]-32*g>k.frei.l&&p[0]+32*g<k.frei.r&&p[1]-72*g>EIS_OBEN&&p[1]+22*g<H-70; };
    const sortiert=orte.filter(o=>o.e.rolle!=="warte"||(o.e.slot===0&&ganz(o))||(!!j&&o.e.slot<2)).sort((a,b)=>(a.s.gx+a.s.gy)-(b.s.gx+b.s.gy));
    // Reaktion des Paares auf seine Note
    const wp=eisWertungPhase(); let paarArt=null;
    const ecke=wp>=EIS_WERTUNG.jubel?L.gruppen.find(g=>g.includes(eisIsoSt.regie.paar[0]))
      :L.gruppen.find(g=>g[0]&&g[0].vizRolle==="kiss"&&(g[0].vizKissT||0)>=1.2&&(g[0].vizKissT||0)<5);
    if(ecke&&!done)paarArt=eisPaarPlatz(L,ecke)===1?"jubel":eisStuerze(ecke)>0?"geknickt":"freude";
    // Unbeteiligte, die vor einer Streitszene stehen, werden blass.
    const imStreit=j&&j.rg&&j.rg.gruppen[0]?j.rg.gruppen[0].teil:null;
    const gemalt=sortiert.map(o=>{
      if(imStreit&&!imStreit.includes(o.e.u)){ const p=eisP(k,o.s.gx,o.s.gy,0); if(imStreit.some(u=>{ const w=eisIsoSt.weg.get(u); if(!w)return false; const q=eisP(k,w.gx,w.gy,0); return Math.abs(p[0]-q[0])<k.T*0.9&&Math.abs(p[1]-q[1])<k.T*1.1; }))o.e.alpha=0.35; }
      return {o,m:eisFigur(k,o.e,o.s,o.farbe,!j&&paarArt&&ecke.includes(o.e.u)?paarArt:null)};
    });
    for(const o of orte){ const st2=o.s.staub; if(st2)eisStaubWolke(k,st2.gx,st2.gy,(buehneT-st2.t)/0.7,o.e.u.id); }
    eisBande(ctx,k,true); eisAbsperrung(ctx,k);
    eisVorne(k,jubel);
    // Namensschilder unter den Fuessen, beim laufenden Paar und auf der Bank mit Punkten
    for(const {o,m} of gemalt){
      const u=o.e.u, klein=o.e.rolle==="warte";
      if(o.e.rolle==="weg"&&m.alpha<0.5)continue;
      if(j&&(o.e.rolle!=="szene"||(imStreit&&!imStreit.includes(u))))continue;   // waehrend der Szene nur die Namen der Streitenden
      const txt=eisVorname(u)+(klein||j?"":"  "+(u.summe||0));
      ctx.globalAlpha=m.alpha; ctx.font="700 "+(klein?11:13)+"px 'Barlow Condensed',sans-serif";
      const w=ctx.measureText(txt).width+10, y=m.py+(klein?13:17)*m.fig+(o.e.u.vizGrp!=null&&o.e.rolle!=="kuer"&&o.e.u===L.gruppen[o.e.gi][1]?13:0);
      ctx.fillStyle=o.farbe; ctx.fillRect(m.px-w/2,y-8,w,16); ctx.strokeStyle="rgba(8,11,17,.92)"; ctx.lineWidth=1.4; ctx.strokeRect(m.px-w/2,y-8,w,16);
      ctx.fillStyle="#0b0f17"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText(txt,m.px,y+0.5); ctx.globalAlpha=1;
      eisTreffer(m.px-26*m.fig,m.py-70*m.fig,52*m.fig,90*m.fig,u.n+": "+(u.summe||0)+" Punkte");
    }
    // Ausrufe ueber den laufenden Figuren: Name und Aktion, ab der Landung mit Punkten (der Sturz hat seine eigene Einblendung)
    for(const g of gemalt){
      if(g.o.e.rolle!=="kuer"||g.m.liegt)continue;
      const u=g.o.e.u, rest=buehneT-g.o.s.el-eisLande(u); if(rest>0.9||u.aktuell<0)continue;
      const ruf=eisRuf(u); if(!ruf)continue;
      ctx.globalAlpha=Math.max(0,Math.min(1,(0.9-rest)*3));
      const fy=Math.max(EIS_OBEN+20,g.m.py-g.m.hoch-70*g.m.fig-eisKlemm(rest,0,0.9)*14), fx=eisKlemm(g.m.px+g.o.e.seite*30,k.frei.l+64,k.frei.r-64);
      eisText(eisVorname(g.o.e.u),fx,fy-15,12,"#c7d3e6");
      eisText(ruf.txt,fx,fy,16,ruf.fehl?"#f0c35a":"#f4f8ff","center",true);
      ctx.globalAlpha=1;
    }
    // Sturz: wer, und was es kostet (ein misslungener Sprung zaehlt nur den Anteil failAbzug)
    for(const g of gemalt){
      if(!g.m.liegt||eisWartet(g.o.e.u))continue;
      const u=g.o.e.u, z=u.runden[u.aktuell], abzug=Math.round((1-BB().failAbzug)*100);
      const y=Math.max(EIS_OBEN+4,g.m.py-92*g.m.fig), x=g.m.px;
      ctx.font="700 14px 'Barlow Condensed',sans-serif";
      const zeile="Abzug "+abzug+" %, nur +"+z.punkte, b=Math.max(128,ctx.measureText(zeile).width+24);
      eisKasten(x-b/2,y,b,46,"#e0605a");
      eisText("STURZ "+eisVorname(u),x,y+14,19,"#ff7a70","center",true);
      eisText(zeile,x,y+34,14,"#ffd9d5");
    }
    if(!j)eisJuryTafel(k,L);
    ctx.restore();
    if(j){ eisDsZeichnen(k,j,gemalt,farben); return; }   // Streitszene: nur sie, keine weiteren Tafeln
    // Tafeln im Schirm: Zwischenstand, Fuehrung mit Element, Kiss-and-Cry
    eisStandTafel(art,L,farben);
    eisUntenTafel(k,orte,farben);
    eisKissTafel(k,L,farben,gemalt.map(g=>g.m));
  }
  // </hash-aus>
