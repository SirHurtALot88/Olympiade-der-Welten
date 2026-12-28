  // ==================== DIRTY-SPORT-SZENE (27.12.): DAS DUELL ALS WIEDERVERWENDBARES BILD ====================
  // Zeichnet, was 20-07 rechnet (Gezeigt = gerechnet): Kamera hin, Rest abgedunkelt, Namen, Kraft-Anzeige, Rufe, Karten. Die FIGUREN zeichnet die Disziplin selbst (Pose: dsPose).
  // Reihenfolge je Bild: Welt und Figuren zeichnen, danach dsZeichne(ctx,d,o) in Bildschirm-Koordinaten. o={w,h, schirm(u)->{x,y,h} (Fuesse, Figurenhoehe in Pixeln), farbe(u)->css}.
  const DS_BILD=Object.freeze({zoom:1.35, ein:0.45, aus:0.6, dunkel:0.72, gold:"#ffd34d", grund:"rgba(9,11,18,.94)",
    haus:"'RaniraSeason',Georgia,serif", zahl:"'Barlow Condensed','Arial Narrow',sans-serif"});
  const dsWeich=(x)=>{ const k=Math.max(0,Math.min(1,x)); return k*k*(3-2*k); };
  // Wie stark gerade das Duell im Bild steht (0..1), und um wen.
  function dsBuehnenbild(d){
    const s=dsGross(d);
    if(s)return {mix:dsWeich(s.t/DS_BILD.ein), a:s.a, b:s.b, kraft:s.kraft, schuetzt:s.schuetzt, s, text:null, sieger:null};
    const n=d.nachbild;
    if(n&&d.t<n.bis)return {mix:dsWeich((n.bis-d.t)/DS_BILD.aus), a:n.a, b:n.b, kraft:n.kraft, schuetzt:n.schuetzt, s:null, text:n.text, sieger:n.sieger, gelb:n.gelb};
    return null;
  }
  // Streit im eigenen Team (20-09): dieselbe Buehne, aber ohne Kraft-Anzeige; wer schreit, bekommt den Spruch in einem dunklen Kasten.
  function dsZoffBild(d){
    const s=d.frustAn&&d.szenen.find(x=>x.art==="zoff"||x.art==="eigenrempler");
    if(!s)return null;
    return {mix:dsWeich(s.t/DS_BILD.ein)*dsWeich((s.dauer-s.t)/DS_BILD.ein), a:s.a, b:s.b, s};
  }
  // Schallboegen vom Mund des Schreienden zum anderen, und zwei Schwungstriche am Arm beim Abwinken: die Handlung ohne Schrift.
  function dsRufBoegen(g,a,b,t,farbe){
    const richtung=b.x>=a.x?0:Math.PI, x=a.x+(richtung?-1:1)*a.h*0.16, y=a.y-a.h*0.74;
    g.save(); g.strokeStyle=farbe; g.lineCap="round";
    for(let i=0;i<3;i++){ const k=(t*1.7+i/3)%1; g.globalAlpha=1-k; g.lineWidth=Math.max(2,a.h*0.045*(1-k*0.4)); g.beginPath(); g.arc(x,y,a.h*(0.12+k*0.42),richtung-0.62,richtung+0.62); g.stroke(); }
    g.restore();
  }
  function dsWinkStriche(g,a,dir,k){
    g.save(); g.strokeStyle="#f2efe6"; g.lineCap="round"; g.globalAlpha=Math.sin(Math.PI*Math.max(0,Math.min(1,k)));
    for(let i=0;i<2;i++){ g.lineWidth=Math.max(2,a.h*(0.035-i*0.01)); g.beginPath(); g.arc(a.x+dir*a.h*0.1,a.y-a.h*0.62,a.h*(0.3+i*0.11),dir>0?-1.1+k*0.9:Math.PI+0.2-k*0.9,dir>0?-0.2+k*0.9:Math.PI+1.1-k*0.9); g.stroke(); }
    g.restore();
  }
  // Die Tafel zum Streit im eigenen Team (fuer Disziplinen ohne eigene): wer mit wem was macht.
  const DS_FRUST_SATZ=Object.freeze({zoff:(a,b)=>a+" schreit "+b+" aus dem eigenen Team an", eigenrempler:(a,b)=>a+" rempelt "+b+" aus dem eigenen Team um", ruhig:(a,b)=>a+" beruhigt "+b, aufbau:(a,b)=>a+" baut "+b+" wieder auf"});
  function dsFrustTafel(g,d,s,o,m){
    const satz=DS_FRUST_SATZ[s.art](dsVon(d,s.a).name,dsVon(d,s.b).name), gut=s.art==="ruhig"||s.art==="aufbau", px=34*m;
    g.font=px+"px "+DS_BILD.haus;
    const w=Math.min(o.w-20,g.measureText(satz).width+px*1.6), h=px*1.9, y=(o.oben??34)*m;
    dsKasten(g,(o.w-w)/2,y,w,h,px*0.3,DS_BILD.grund,gut?"#7be08a":"#ff9a3d",3*m);
    dsSchrift(g,satz,o.w/2,y+h/2+1,px,gut?"#7be08a":"#ff9a3d","center",true,w-px);
    return y+h;
  }
  // Wer gerade im Mittelpunkt steht (Duell oder Streit): die Disziplin laesst beide deckend und die anderen blass.
  function dsImMittelpunkt(d){ const z=dsBuehnenbild(d)||dsZoffBild(d); return z?[z.a,z.b]:null; }
  // KAMERA: null oder {x,y,zoom,mix} in Metern der Disziplin. Sie mischt selbst: kam = eigene + (diese - eigene) * mix.
  function dsKamera(d){
    const z=dsBuehnenbild(d)||dsZoffBild(d); if(!z||z.mix<=0)return null;
    const o=d.c.bild||d.c.ort, a=o(z.a), b=o(z.b);
    return {x:(a.x+b.x)/2, y:(a.y+b.y)/2, zoom:DS_BILD.zoom, mix:z.mix};
  }
  function dsKasten(g,x,y,w,h,r,fuell,rand,lw){
    g.beginPath(); g.roundRect(x,y,w,h,r); g.fillStyle=fuell; g.fill();
    if(rand){ g.strokeStyle=rand; g.lineWidth=lw||1.5; g.stroke(); }
  }
  function dsSchrift(g,text,x,y,px,farbe,ausrichtung,haus,breite){
    g.font=(haus?"":"700 ")+px+"px "+(haus?DS_BILD.haus:DS_BILD.zahl); g.textAlign=ausrichtung||"center"; g.textBaseline="middle"; g.fillStyle=farbe;
    if(breite)g.fillText(text,x,y,breite); else g.fillText(text,x,y);
  }
  function dsSchildchen(g,text,x,y,rand,px){
    g.font="700 "+px+"px "+DS_BILD.zahl; const w=g.measureText(text).width+px;
    dsKasten(g,x-w/2,y-px*0.75,w,px*1.5,px*0.35,DS_BILD.grund,rand);
    dsSchrift(g,text,x,y+1,px,"#fff");
  }
  function dsSterne(g,x,y,r,t){ for(let i=0;i<3;i++){ const w=t*3+i*2.09; dsSchrift(g,"✦",x+Math.cos(w)*r,y+Math.sin(w)*r*0.3,r*0.75,"#ffe27a"); } }
  function dsStrahlen(g,x,y,r,k){
    g.save(); g.globalAlpha*=1-k; g.strokeStyle="#ffecaa"; g.lineWidth=Math.max(2,r*0.09);
    for(let i=0;i<7;i++){ const w=i*0.9+0.3; g.beginPath(); g.moveTo(x+Math.cos(w)*r*(0.25+k*0.5),y+Math.sin(w)*r*(0.25+k*0.5)); g.lineTo(x+Math.cos(w)*r*(0.6+k*0.7),y+Math.sin(w)*r*(0.6+k*0.7)); g.stroke(); }
    g.restore();
  }
  // Der Name ueber der Kraft-Anzeige, samt dem Balken (links laeuft er nach rechts, rechts nach links).
  function dsKraft(g,x,y,w,name,anteil,farbe,rechts,m){
    dsSchrift(g,name,rechts?x+w:x,y,27*m,farbe,rechts?"right":"left",false,w);
    dsKasten(g,x,y+19*m,w,14*m,4*m,"#1b1e28");
    const b=w*Math.max(0,Math.min(1,anteil));
    if(b>1)dsKasten(g,rechts?x+w-b:x,y+19*m,b,14*m,4*m,farbe);
  }
  // Ein Spruch in einem dunklen Kasten, ganz im Bild gehalten.
  function dsSpruch(g,text,x,y,rand,px,o){
    g.font="700 "+px+"px "+DS_BILD.zahl;
    const w=g.measureText(text).width+px*1.2, mx=Math.max(w/2+8,Math.min(o.w-w/2-8,x)), my=Math.max(px,o.spruchOben||0,y);
    dsKasten(g,mx-w/2,my-px*0.8,w,px*1.6,px*0.35,DS_BILD.grund,rand,2);
    dsSchrift(g,text,mx,my+1,px,"#fff");
  }
  // DIE DUELL-TAFEL, fuer jede Disziplin dieselbe: mitte/oben in Pixeln, m = Massstab, t={links,rechts:{name,kraft,farbe,gelb}, unter, karte, bild}.
  const dsTafelHoehe=(karte,flach)=>karte?(flach?146:176):132;   // flach: die Kartenzeile rueckt hoch, damit darunter der Kopf des Schiris frei bleibt
  function dsTafel(g,mitte,oben,m,t){
    const hoch=t.karte?(t.flach?30:0):0, bw=880*m, bh=(dsTafelHoehe(t.karte,t.flach))*m, x=mitte-bw/2, y=oben, K=t.bild;
    dsKasten(g,x,y,bw,bh,14*m,DS_BILD.grund,DS_BILD.gold,3*m);
    dsSchrift(g,"DUELL",mitte,y+40*m,50*m,DS_BILD.gold,"center",true);
    dsSchrift(g,t.unter,mitte,y+86*m,23*m,"#e9dfc8","center",false,330*m);
    dsKraft(g,x+26*m,y+34*m,230*m,t.links.name,t.links.kraft,t.links.farbe,false,m);
    dsKraft(g,x+bw-256*m,y+34*m,230*m,t.rechts.name,t.rechts.kraft,t.rechts.farbe,true,m);
    if(!t.karte)return;
    // Die kleine Karte haengt nur auf der Seite dessen, der sie bekommen hat.
    for(const [wer,kx] of [[t.links,x+30*m],[t.rechts,x+bw-52*m]]){
      if(!wer.gelb)continue;
      if(K)g.drawImage(K,kx,y+(128-hoch)*m,22*m,31*m); else { g.fillStyle="#ffd21f"; g.fillRect(kx,y+(128-hoch)*m,22*m,31*m); }
    }
    dsSchrift(g,t.karte,mitte,y+(144-hoch)*m,30*m,"#fff","center",false,bw-130*m);
  }
  // EINE MELDUNG ZUR ZEIT (28.12.): solange die Duell-Tafel steht, warten Banner und Einblender (70-01 callout), und was aus dem Duell FOLGT
  // (Sieger, Karte: `e.nachDuell` aus 20-07) kommt erst nach dem Fall. Reine Anzeige.
  let dsTafelBis=0;
  const dsTafelSteht=()=>jetztMs()<dsTafelBis;
  // `aufDuell`: erst wenn die Tafel da war und wieder weg ist (hoechstens 30 s Warten, falls keine kommt); sonst nur, falls danach noch aktuell (20 s).
  function dsNachDuell(fn,aufDuell){
    const seit=jetztMs(); let gesehen=seit<dsTafelBis+3000;
    const pruefe=()=>{
      const alt=jetztMs()-seit;
      if(dsTafelSteht()){ gesehen=true; ptSet(pruefe,250); }
      else if(aufDuell&&!gesehen&&alt<30000)ptSet(pruefe,250);
      else if(aufDuell||alt<20000)fn();
    };
    ptSet(pruefe,250);
  }
  function dsZeichne(g,d,o){
    const m=o.h/1080, farbe=o.farbe||(()=>"#f0a030"), z=dsBuehnenbild(d), y=z?null:dsZoffBild(d), licht=z||y;
    g.save();
    // Tafel zuerst vermessen: der Spruch ueber dem Kopf darf nicht darunter verschwinden.
    let spruchOben=o.spruchOben||0;
    const tafel=o.tafel&&y&&y.s.t>0.45&&y.mix>0.6?y.s:null;   // erst die Kamera, dann die Tafel
    if(tafel)spruchOben=Math.max(spruchOben,(o.oben??34)*m+34*m*1.9+30*m);
    const O={...o, spruchOben};
    // 1) Rest abdunkeln: ein Lichtkegel um die beiden.
    if(licht&&licht.mix>0){
      const a=o.schirm(licht.a), b=o.schirm(licht.b), x=(a.x+b.x)/2, y=(a.y-a.h/2+b.y-b.h/2)/2;
      const innen=Math.hypot(a.x-b.x,a.y-b.y)/2+Math.max(a.h,b.h)*1.25;
      const v=g.createRadialGradient(x,y,innen*0.8,x,y,innen*1.9);
      v.addColorStop(0,"rgba(0,0,0,0)"); v.addColorStop(1,"rgba(0,0,0,"+(DS_BILD.dunkel*licht.mix).toFixed(3)+")");
      g.fillStyle=v; g.fillRect(0,0,o.w,o.h);
    }
    // 2) Zeichen an den Figuren.
    for(const s of d.szenen){
      const a=o.schirm(s.a), b=o.schirm(s.b), mx=(a.x+b.x)/2, my=(a.y-a.h*0.55+b.y-b.h*0.55)/2;
      if(s.art==="tackling"){
        const k=s.t/s.dauer;
        if(k<0.45)dsStrahlen(g,mx,my,a.h*0.55,k/0.45);
        g.save(); g.globalAlpha=1-dsWeich((k-0.6)/0.4);
        dsSchrift(g,s.sitzt?(s.dreckig?"VON HINTEN!":"SCHUBS!"):s.weicht==="flucht"?"ENTWISCHT!":s.weicht?"AUSGEWICHEN!":"HÄLT STAND",b.x,b.y-b.h*1.18-k*24*m,(s.sitzt?36:28)*m,DS_BILD.gold,"center",true); g.restore();
      } else if(s.art==="rangelei"){
        const k=(s.t%0.55)/0.55; dsStrahlen(g,mx,my,a.h*0.45,k);
        dsSchrift(g,"GERANGEL",mx,Math.min(a.y-a.h,b.y-b.h)-18*m,30*m,DS_BILD.gold,"center",true);
      } else if(s.art==="abschirmen"){
        dsSchildchen(g,"BIS HIERHER",a.x,a.y-a.h-14*m,farbe(s.a),22*m);
      } else if(s.art==="hilfe"){
        dsSchildchen(g,"HOCH MIT DIR",a.x,a.y-a.h-14*m,farbe(s.a),20*m);
      } else if(s.art==="zoff"||s.art==="eigenrempler"){
        if(s.art==="eigenrempler"&&s.t<0.6)dsStrahlen(g,mx,my,a.h*0.55,s.t/0.6);
        dsSpruch(g,s.spruch,a.x,a.y-a.h-30*m,farbe(s.a),32*m,O);
        if(s.antwort&&s.t>1.4){
          // Oben angestossen, wuerden beide auf dieselbe Hoehe geklemmt und sich verdecken: dann kommt die Antwort darunter.
          const oben=O.spruchOben||0, nah=Math.abs(a.x-b.x)<320*m, frage=Math.max(oben,a.y-a.h-30*m);
          let y=b.y-b.h-(nah?92:30)*m;
          if(nah&&Math.abs(Math.max(oben,y)-frage)<48*m)y=frage+52*m;
          dsSpruch(g,s.antwort,b.x,y,farbe(s.b),26*m,O);
        }
        if(s.art==="zoff"&&dsFrustLaut(s.t))dsRufBoegen(g,a,b,s.t,"#ffb14d");
      } else if(s.art==="ruhig"||s.art==="aufbau"){
        dsSpruch(g,s.spruch,a.x,a.y-a.h-30*m,"#7be08a",24*m,O);
      } else if(s.art==="duell"){
        const l=s.schlaege[s.schlaege.length-1];
        if(l&&s.t-l.t<0.5){
          const an=o.schirm(l.an), von=o.schirm(l.von), x=an.x+(von.x-an.x)*0.3;
          if(l.trifft)dsStrahlen(g,x,an.y-an.h*0.62,an.h*0.55,(s.t-l.t)/0.5);
          else dsSchrift(g,"DANEBEN",x,an.y-an.h*1.08,22*m,"#e9dfc8","center",true);
        }
      }
    }
    // Abwinken (Geste ohne eigene Szene): Schwungstriche am Arm.
    for(const x of d.gesten||[])if(d.t>=x.von&&d.t<x.bis){
      const a=o.schirm(x.u), zu=x.zu&&o.schirm(x.zu), dir=zu&&zu.x<a.x?-1:1, q=d.t-x.von;
      if(q>0.55)dsWinkStriche(g,a,-dir,(q-0.55)/0.8);
    }
    if(tafel)dsFrustTafel(g,d,tafel,o,m);
    // Unterwegs: Weg-Linie (Streit suchen gestrichelt in Teamfarbe, Beschuetzer mit Ausrufezeichen), Ausweichen als kleiner Hinweis.
    for(const f of d.figuren.values()){
      const w=dsWunsch(d,f.u); if(!w)continue;
      const a=o.schirm(f.u), eigen=d.wuensche.get(f.u);
      // Auf dem Weg zum eigenen Mann: kein Kampf-Zeichen, sondern woran man erkennt, wie er gestimmt ist.
      if(w.art==="hin"&&eigen&&eigen.frust){
        const laut=eigen.frust.typ==="zoff"||eigen.frust.typ==="eigenrempler";
        dsSchrift(g,laut?"#!":"…",a.x,a.y-a.h-22*m,34*m,laut?"#ff9a3d":"#7be08a","center",true);
        continue;
      }
      if(w.art==="hin"||w.art==="schutz"){
        const b=o.schirm(w.gegner);
        g.save(); g.setLineDash([9*m,7*m]); g.lineWidth=2.5*m; g.strokeStyle=farbe(f.u); g.globalAlpha=z?0.25:0.75;
        g.beginPath(); g.moveTo(a.x,a.y); g.lineTo(b.x,b.y); g.stroke(); g.restore();
        dsSchrift(g,"!",a.x,a.y-a.h-22*m,42*m,w.art==="schutz"?DS_BILD.gold:farbe(f.u),"center",true);
      } else if(w.art!=="abstand"&&!w.still&&!(w.art==="weg"&&w.t>1))dsSchildchen(g,w.art==="weg"?"weicht aus":"in Deckung",a.x,a.y-a.h-14*m,"rgba(255,255,255,.45)",18*m);
    }
    // Was der Schiri zeigt, und der Griff des Schlitzohrs.
    for(const f of d.figuren.values()){
      const c=d.zeichen.find(x=>x.u===f.u&&d.t<x.bis), trick=d.t<f.trickBis;
      if(!c&&!trick)continue;
      const a=o.schirm(f.u);
      // Wer gerade angeschrien wird, traegt sein Schild unter den Fuessen: oben steht der Spruch.
      if(c){ const sz=dsSzeneVon(d,f.u); dsSchildchen(g,c.text,a.x,sz&&DS_FRUST_SZENEN.includes(sz.art)?a.y+58*m:a.y-a.h-44*m,c.farbe,22*m); }
      else dsSchrift(g,"psst …",a.x,a.y-a.h-26*m,26*m,"#d9c7ff","center",true);
    }
    for(const f of d.figuren.values())if(f.liegt&&dsBenommen(d,f.u)>0&&!dsSzeneVon(d,f.u)){ const a=o.schirm(f.u); dsSterne(g,a.x,a.y-a.h*0.55,18*m,d.t); }
    // Der Schiri: die hochgehaltene Karte sitzt in der erhobenen Hand der Figur `__schiri` (Bewegung "pfiff"); `o.karten` = {gelb,rot} als Bilder.
    const R=dsSchiri(d);
    if(R){
      const a=o.schirm(R);
      if(R.karte&&o.karten&&o.karten[R.karte]){
        const im=o.karten[R.karte], hoch=a.h*0.3, breit=hoch*im.width/im.height, links=!!R.blick&&o.schirm(R.blick).x<a.x;
        const glatt=g.imageSmoothingEnabled; g.imageSmoothingEnabled=false;
        g.drawImage(im,a.x+(links?-1:1)*a.h*0.27-breit/2,a.y-a.h*0.95-hoch*0.75,breit,hoch);
        g.imageSmoothingEnabled=glatt;
      }
      if(R.pose==="wegschauen")dsSchildchen(g,"schaut weg",a.x,a.y-a.h-14*m,"rgba(255,255,255,.45)",18*m);
    }
    // 3) Die Tafel des Duells.
    if(z&&z.mix>0){
      // Die Tafel kommt: was gerade noch als Einblender steht (z. B. "Duell! ..."), weicht ihr.
      if(!dsTafelSteht()){ hudEinblenderWeg(); calloutAus(); }
      dsTafelBis=jetztMs()+300;
      const mt=m*(o.tafelMass||1);
      const A=dsVon(d,z.a), B=dsVon(d,z.b), tausch=o.schirm(z.a).x>o.schirm(z.b).x, seite=(u,n)=>({name:n.name,kraft:z.kraft.get(u),farbe:farbe(u),gelb:(z.gelb||[]).includes(u)});
      g.globalAlpha=z.mix;
      const a=seite(z.a,A), b=seite(z.b,B), oben=(o.oben??34)*m;   // wer im Bild links steht, steht auch links auf der Tafel
      dsTafel(g,o.w/2,oben,mt,{links:tausch?b:a,rechts:tausch?a:b,karte:z.text,flach:!!o.tafelMass,bild:o.karten&&o.karten.gelb,
        unter:!z.s?dsVon(d,z.sieger).name+" gewinnt":z.schuetzt!=null?A.name+" beschützt "+dsVon(d,z.schuetzt).name:"beide wollen es wissen"});   // nach dem letzten Schlag steht immer der Sieger da
      // Die Szene-Fortsetzung der App spiegelt den oberen Bildrand nach oben: die Tafel nicht verschwommen mitnehmen.
      if(cv.dataset)cv.dataset.fortsetzungOhneKopf=String((oben+dsTafelHoehe(z.text,!!o.tafelMass)*mt+12)/H);
    }
    g.restore();
  }
