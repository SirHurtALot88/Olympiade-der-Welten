  // ===================================================================================
  // MINI-DM-FFA AUF DER LEINWAND (Kulissen-Integration, Chris 08.11.: "umbauen"). Bis hierher zeigte
  // Mini-DM im Vierer-Pod nur DOM-Karten und Tabellen; die Leinwand samt Kulisse war ausgeblendet.
  // Jetzt laeuft der Kampf als Vier-Ecken-Szene auf einer eigenen Leinwand (#mdffaCv, 1240x470) vor
  // der Mini-DM-Kulisse (PixelLab, s. kulisseWaehlen): vier Kaempfer, eine Ecke je Team, Schlaege,
  // Treffer, Zweckbuendnisse, Ring und K.o. Takt fuer Takt so, wie `spieleMiniDmFfaEvent()` sie
  // GERECHNET hat. Die DOM-Karten darunter bleiben als Punktestand/Boxscore.
  //
  // REINE ANZEIGE: Die Buehne liest nur das fertige Ereignis (`runde.takte[].ereignisse/stand/pakt`)
  // und wird von genau den Stellen in renderMiniDmFfa() angestossen, die auch die DOM-Karten
  // fortschreiben. Kein rr(), kein Zugriff auf Saat, Formkarten oder Mutatoren; Uhr ist
  // performance.now(), nicht die Spielzeit `t`. Das Zwei-Seiten-Chassis (build/draw/MOTOREN) bleibt
  // unberuehrt -- die Begruendung im Kopfkommentar von renderMiniDmFfa() gilt weiter, die Buehne
  // ist ein eigener, N=4-Zeichner neben ihm statt eines Umbaus darin.
  // Deklariert HIER, vor reset() (das sie beim Verlassen von Mini-DM abbaut), aus demselben Grund
  // wie mdffaOffenbarungsTimer oben: reset() laeuft schon beim Start.
  const mdffaBuehne=(()=>{
    const BW=1240, BH=470, BMID=BW/2;
    // Ecke 1 oben, 2 rechts, 3 unten, 4 links (dieselbe Reihenfolge wie ECKEN in renderMiniDmFfa)
    const ECK=[{x:BMID,y:178,blick:"south"},{x:BW-250,y:292,blick:"west"},{x:BMID,y:402,blick:"north"},{x:250,y:292,blick:"east"}];
    const MITTE={x:BMID,y:290};
    const FARBE_HELL=["#F2A03D","#45B0C9","#8FCB5C","#C58CE0"];
    const FIG_H=86;
    const LANG_TEMPO=255, LANG_SCHLAG=1.2; // Dauer-Regel "neu2": Laufgeschwindigkeit (px/s, rund drei Figurenhoehen) und Schlagphase je Takt (s)
    let cv=null, cx=null, z=null, raf=0, scharf=null;
    const jetzt=()=>((mdffaPausiertSeit||mdffaWand())-mdffaPausenSumme)/1000; // eingefroren, solange die Schau pausiert (30.11.)
    const tempo=()=>Math.max(1,mdffaTempo||1);

    function leinwand(){
      if(!cv){ cv=document.getElementById("mdffaCv"); cx=cv?cv.getContext("2d"):null; scharf=cx?leinwandScharf(cv,cx):null; }
      return cx;
    }
    function laeuft(){
      return !!(z&&cv&&cv.isConnected&&!cv.closest("[hidden]"));
    }
    function anstossen(){
      if(raf||!laeuft())return;
      const schritt=()=>{ raf=0; if(!laeuft())return; try{ if(scharf)scharf.pruefe(); }catch(e){} zeichne(); raf=requestAnimationFrame(schritt); };
      raf=requestAnimationFrame(schritt);
    }

    function einlauf(eintraege,ereignis){
      if(!leinwand())return;
      const namen=new Set();
      for(const r of ereignis.runden)for(const t of r.teams)namen.add(t.n);
      for(const n of namen)pixelFigurLaden(n);
      // EIGNUNG AUF DER BUEHNE (28.11.): die Kachel-Eignung je Kaempfer (wie in der App) und ob er heute verletzt antritt
      // (Kader-Umschlag `verletzt`, lib/foundation/battle-arena/arena-kader-adapter.ts: dann mit 50 % von Eignung und
      // Attributen -- die Kachel zeigt den vollen Wert, die Buehne beides).
      const kachel=eintraege.map(e=>new Map((e.kader||[]).map(p=>[p.n,{eig:p.verletzt&&p.verletzt.faktor>0
        ?(p.d&&p.d["mini-dm"]||0)/p.verletzt.faktor:(p.d&&p.d["mini-dm"]||0), verletzt:!!p.verletzt}])));
      z={teams:eintraege.map(e=>e.name), runden:ereignis.runden.length, kaempfer:null, kachel,
        punkte:[0,0,0,0], nachRunde:0, titel:"Vier Ecken, vier Teams — bereit", unterzeile:"Mini-DM · Free-for-All",
        effekte:[], pakt:null, ringStufe:0, ende:null, sieger:null};
      anstossen(); zeichne();
    }
    function titel(text,unter){ if(!z)return; z.titel=text; z.unterzeile=unter||""; anstossen(); }
    function runde(r,nr,rolle){
      if(!z)return;
      z.kaempfer=[0,1,2,3].map(side=>{
        const t=r.teams.find(tt=>tt.side===side);
        // FINALE (01.12.): nur die zwei Finalisten stehen im Ring, die anderen beiden Teams sind nicht dabei (abwesend, nicht gezeichnet).
        if(!t)return {side, abwesend:true, n:"", max:1, hp:1, hpZiel:1, raus:false, rausT:null, rausArt:null, angeschlagen:false, lunge:null, treffer:-1e9, von:ECK[side], nach:ECK[side], lauf0:0, laufD:0, ziel:null};
        const k0=z.kachel&&z.kachel[side]?z.kachel[side].get(t.n):null;
        // Orte (neue Kampf-Regel): Start auf dem Kreis, sonst die feste Ecke wie bisher.
        const st=r.start&&r.start.find(x=>x.side===side);
        const ort=st?stageOrt(st):{x:ECK[side].x,y:ECK[side].y};
        return {side, n:t.n, max:t.max, hp:t.max, hpZiel:t.max, raus:false, rausT:null, rausArt:null,
          angeschlagen:false, lunge:null, treffer:-1e9, reihum:t.gesetzt===false,
          eigRunde:t.eig, kachel:k0?k0.eig:null, verletzt:!!(k0&&k0.verletzt),
          von:ort, nach:ort, lauf0:0, laufD:0, ziel:null};
      });
      z.mitOrt=!!r.start;
      // DAUER-REGEL "neu2" (01.12.): lange Runden und Finale laufen im natuerlichen Tempo (s. takt()).
      z.lang=!!r.lang;
      z.titel=r.finale?"Finale":"Runde "+nr+" von "+z.runden; z.unterzeile=rolle; z.pakt=null; z.ringStufe=0; z.effekte=[];
      anstossen();
    }
    function effekt(e){ z.effekte.push(e); }
    function takt(r,tk){
      if(!z||!z.kaempfer)return 0;
      let t0=jetzt();
      // NATUERLICHES TEMPO (Dauer-Regel "neu2", 01.12.): ein Takt dauert rund zwei Sekunden -- die Figuren laufen mit `LANG_TEMPO` Pixeln je Sekunde
      // (rund drei Figurenhoehen), der Schlag bekommt Zeit statt eines Zuckens. Keine Zeitlupe: die Zahl der Takte traegt die Dauer.
      const lang=!!z.lang;
      const dauer=(lang?LANG_SCHLAG:0.24)/tempo();
      // LAUFWEGE (neue Kampf-Regel): jeder laeuft vom gerade gezeigten Ort zum Ort dieses Taktes, die Schlaege fallen danach.
      // Die Laufzeit waechst mit dem weitesten Weg (gut 420 px/s bei Tempo 1), damit niemand springt.
      if(z.mitOrt){
        let weit=0;
        for(const s of tk.stand||[]){
          const k=z.kaempfer[s.side]; if(!k||k.abwesend||s.x==null)continue;
          const jetztOrt=position(k,t0,true), ziel=stageOrt(s);
          weit=Math.max(weit,Math.hypot(ziel.x-jetztOrt.x,ziel.y-jetztOrt.y));
          k.von=jetztOrt; k.nach=ziel; k.lauf0=t0; k.ziel=s.ziel;
        }
        const laufD=(lang?Math.max(0.35,Math.min(1.6,weit/LANG_TEMPO)):Math.max(0.12,Math.min(0.9,weit/420)))/tempo();
        for(const k of z.kaempfer)if(!k.abwesend)k.laufD=laufD;
        t0+=laufD;
      }
      const ev=(tk.ereignisse||[]).filter(e=>e.wer!=null||e.ziel!=null||e.typ==="ring");
      const n=Math.max(1,ev.filter(e=>["treffer","schwachstelle","zange","daneben","leer","finisher"].includes(e.typ)).length);
      let i=0;
      for(const e of tk.ereignisse||[]){
        const k=z.kaempfer;
        if(["treffer","schwachstelle","zange","daneben","leer","finisher"].includes(e.typ)){
          const ta=t0+dauer*(i++)/n;
          k[e.wer].lunge={ziel:e.ziel, t:ta, d:Math.min(lang?0.45:0.2,dauer*0.9)};
          if(e.typ==="daneben"||e.typ==="leer")effekt({art:"text", side:e.ziel, t:ta+0.08, text:e.typ==="leer"?"ins Leere":"daneben", farbe:"#d8dde6"});
          else if(e.typ==="finisher")effekt({art:"text", side:e.ziel, t:ta+0.08, text:"FINISHER", farbe:"#ffd36b", gross:true});
          else{
            effekt({art:"hieb", von:e.wer, side:e.ziel, t:ta+0.08, farbe:FARBE_HELL[e.wer], schwach:e.typ==="schwachstelle"});
            effekt({art:"text", side:e.ziel, t:ta+0.08, text:"−"+Math.round(e.wucht||0)+(e.typ==="schwachstelle"?" Schwachstelle":e.typ==="zange"?" Zange":""), farbe:e.typ==="schwachstelle"?"#ffd36b":"#ff8a80"});
            k[e.ziel].treffer=ta+0.08;
          }
        }else if(e.typ==="position")effekt({art:"text", side:e.wer, t:t0, text:"weicht aus", farbe:"#9fe0ff"});
        else if(e.typ==="uebersteht")effekt({art:"text", side:e.wer, t:t0+dauer*0.6, text:"hält stand!", farbe:"#b6f0a0"});
        else if(e.typ==="bruchpunkt")effekt({art:"text", side:e.wer, t:t0+dauer*0.7, text:"angeschlagen", farbe:"#ffb26b"});
        else if(e.typ==="buendnis")effekt({art:"banner", t:t0, text:"Zweckbündnis gegen "+z.teams[e.gegen]});
        else if(e.typ==="ring"){ z.ringStufe++; effekt({art:"ring", t:t0}); }
        else if(e.typ==="ko"||e.typ==="ring-aus")effekt({art:"text", side:e.ziel, t:t0+dauer, text:e.typ==="ko"?"K.O.":"bleibt liegen", farbe:"#ff5a52", gross:true});
      }
      z.pakt=tk.pakt||null;
      for(const s of tk.stand||[]){
        const k=z.kaempfer[s.side];
        k.hpZiel=s.stand; k.max=s.max; k.angeschlagen=!!s.angeschlagen;
        if(s.raus&&!k.raus){
          k.raus=true; k.rausT=t0+dauer;
          const tm=r.teams.find(tt=>tt.side===s.side); k.rausArt=tm?tm.rausArt:null;
        }
      }
      anstossen();
      return (t0-jetzt())+dauer;
    }
    function rundenEnde(r){
      if(!z||!z.kaempfer)return;
      const sieger=r.teams.find(t=>t.rundenPlatz===1);
      for(const t of r.teams){
        const k=z.kaempfer[t.side]; k.hpZiel=t.hp; k.max=t.max;
        if(t.down&&!k.raus){ k.raus=true; k.rausT=jetzt()-1; k.rausArt=t.rausArt; }
      }
      z.pakt=null;
      if(sieger)effekt({art:"banner", t:jetzt(), text:"Rundensieg: "+sieger.n+" ("+z.teams[sieger.side]+")", lang:true});
      anstossen();
    }
    function punkte(summe,nr){ if(!z)return; z.punkte=summe.slice(); z.nachRunde=nr; anstossen(); }
    function endstand(ereignis){
      if(!z)return;
      const erg=ereignis.teams.slice().sort((a,b)=>a.eventPlatz-b.eventPlatz);
      z.ende=erg; z.punkte=[0,1,2,3].map(s=>ereignis.teams.find(t=>t.side===s).rundenPunkteSumme);
      z.titel=z.teams[erg[0].side].toUpperCase()+" GEWINNT"; z.unterzeile="Endstand · Ligapunkte 2-1-0-0";
      z.pakt=null; z.effekte=[]; z.ringStufe=0;
      // Zum Endstand stehen alle vier wieder auf (die Platzierung gilt fuer das Team ueber alle Runden,
      // nicht fuer den Stand am Ende der letzten Runde).
      if(z.kaempfer)for(const k of z.kaempfer){ if(k.abwesend)continue; k.raus=false; k.rausT=null; k.hp=k.hpZiel=k.max; k.angeschlagen=false; k.lunge=null;
        if(z.mitOrt){ const o={x:ECK[k.side].x,y:ECK[k.side].y}; k.von=position(k,jetzt(),true); k.nach=o; k.lauf0=jetzt(); k.laufD=0.6/tempo(); k.ziel=null; } }
      anstossen();
    }
    function abbau(){
      z=null; if(raf){ cancelAnimationFrame(raf); raf=0; }
      if(leinwand())cx.clearRect(0,0,BW,BH);
    }

    // ---------------------------------------------------------------- Zeichnen
    function boden(){
      const ka=kulisseAktiv&&kulisseAktiv.disc==="mini-dm"?kulisseAktiv:null;
      const im=ka?kulisseBilder[ka.bild]:null;
      if(im&&im.complete&&im.naturalWidth){
        cx.drawImage(im,0,0,BW,BH);
        cx.fillStyle="rgba(10,10,16,"+Math.min(0.5,(ka.dunkel||0.2)+0.1)+")"; cx.fillRect(0,0,BW,BH);
      }else{
        const g=cx.createRadialGradient(BMID,BH/2,40,BMID,BH/2,BW*0.6);
        g.addColorStop(0,"#5a4a36"); g.addColorStop(1,"#241c14");
        cx.fillStyle=g; cx.fillRect(0,0,BW,BH);
      }
      const v=cx.createRadialGradient(MITTE.x,MITTE.y,80,MITTE.x,MITTE.y,BW*0.6);
      v.addColorStop(0,"rgba(0,0,0,0)"); v.addColorStop(1,"rgba(0,0,0,.5)");
      cx.fillStyle=v; cx.fillRect(0,0,BW,BH);
      // vier Eckplaetze: farbiger Kreis am Boden je Team
      ECK.forEach((e,side)=>{
        cx.save(); cx.translate(e.x,e.y); cx.scale(1,0.42);
        cx.beginPath(); cx.arc(0,0,58,0,Math.PI*2);
        cx.fillStyle=FARBE_HELL[side]+"33"; cx.fill();
        cx.lineWidth=4; cx.strokeStyle=FARBE_HELL[side]+"cc"; cx.stroke();
        cx.restore();
      });
      // Ring: zieht sich mit jeder Stufe zu
      if(z.ringStufe>0){
        const r=Math.max(150,420-z.ringStufe*55);
        cx.save(); cx.translate(MITTE.x,MITTE.y); cx.scale(1,0.55);
        cx.beginPath(); cx.arc(0,0,r,0,Math.PI*2); cx.setLineDash([14,10]);
        cx.lineWidth=5; cx.strokeStyle="rgba(255,90,82,.75)"; cx.stroke();
        cx.restore();
      }
    }
    // Protokoll-Ort (Kreis um 0/0, s. KZW_KONSTANTE["mini-dm"].ring) -> Buehnenpunkt: die Ellipse der Buehne.
    function stageOrt(o){ return {x:BMID+o.x*1.9, y:MITTE.y-5+o.y*0.75}; }
    function grundOrt(k,now){
      if(!z.mitOrt){ const e=ECK[k.side]; return {x:e.x,y:e.y}; }
      const p=k.laufD>0?Math.max(0,Math.min(1,(now-k.lauf0)/k.laufD)):1, q=p*p*(3-2*p);
      return {x:k.von.x+(k.nach.x-k.von.x)*q, y:k.von.y+(k.nach.y-k.von.y)*q, laeuft:p<1&&Math.hypot(k.nach.x-k.von.x,k.nach.y-k.von.y)>2};
    }
    function position(k,now,ohneGeste){
      const g=grundOrt(k,now); let x=g.x, y=g.y;
      if(ohneGeste)return {x,y};
      const l=k.lunge;
      if(l&&now>=l.t&&now<=l.t+l.d*2){
        const p=(now-l.t)/(l.d*2), hub=Math.sin(p*Math.PI);
        const zk=z.kaempfer[l.ziel], zi=zk?grundOrt(zk,now):ECK[l.ziel], dx=zi.x-x, dy=zi.y-y, d=Math.hypot(dx,dy)||1;
        // Mit Orten steht der Angreifer schon am Gegner: nur ein kurzer Ausfallschritt, kein Flug ueber die Buehne.
        const weg=(z.mitOrt?Math.min(d*0.3,26):Math.min(d*0.38,170))*hub;
        x+=dx/d*weg; y+=dy/d*weg;
      }else if(now<k.treffer+0.25&&now>=k.treffer)x+=Math.sin((now-k.treffer)*70)*3;
      else if(z.mitOrt&&!g.laeuft&&!(k.raus&&now>=k.rausT)){ const w=now*1.7+k.side*1.37; x+=Math.sin(w)*4; y+=Math.cos(w*0.8)*2; }
      return {x,y};
    }
    function figur(k,now,p){
      const zf=pixelFigurBereit(k.n);
      const e=ECK[k.side];
      const unten=k.raus&&now>=k.rausT;
      if(!zf){
        cx.save(); cx.translate(p.x,p.y);
        if(unten)cx.rotate(Math.PI/2*Math.min(1,(now-k.rausT)/0.4));
        cx.fillStyle=FARBE_HELL[k.side]; cx.beginPath(); cx.ellipse(0,-34,18,34,0,0,Math.PI*2); cx.fill();
        cx.fillStyle="#111"; cx.font="700 14px system-ui,sans-serif"; cx.textAlign="center";
        cx.fillText((k.n||"?").slice(0,2).toUpperCase(),0,-30); cx.restore();
        return;
      }
      const fig=zf.fig;
      const geladen=(b)=>!!(b&&b.im&&b.mass);
      const grund=pixelGrundBild(zf);
      const s=Math.max(0.3,Math.min(2.4,Math.min(FIG_H/grund.mass.hoehe,72/Math.max(1,grund.mass.breite))));
      const male=(b,f,spiegeln,winkel)=>{
        const m=b.mass;
        cx.save(); cx.imageSmoothingEnabled=false; cx.translate(p.x,p.y);
        if(winkel)cx.rotate(winkel);
        if(spiegeln)cx.scale(-1,1);
        try{ cx.drawImage(b.im,f*m.fw,0,m.fw,m.fh,-m.mitteX*s,-m.unten*s,m.fw*s,m.fh*s); }catch(err){}
        cx.restore();
      };
      const l=k.lunge, imAngriff=l&&now>=l.t&&now<=l.t+l.d*2&&!unten;
      const imTreffer=!unten&&!imAngriff&&now>=k.treffer&&now<k.treffer+0.3;
      const art=unten?"tod":imAngriff?"angriff":imTreffer?"treffer":null;
      // Blickrichtung: zur Mitte, beim Angriff zum Ziel; mit Orten in Laufrichtung bzw. zum eigenen Ziel.
      let blick=e.blick;
      const richtung=(dx,dy)=>Math.abs(dx)>Math.abs(dy)*1.2?(dx>0?"east":"west"):(dy>0?"south":"north");
      if(z.mitOrt){
        const g=grundOrt(k,now), zk=imAngriff?z.kaempfer[l.ziel]:(k.ziel!=null?z.kaempfer[k.ziel]:null);
        if(g.laeuft)blick=richtung(k.nach.x-k.von.x,k.nach.y-k.von.y);
        else if(zk){ const zo=grundOrt(zk,now); blick=richtung(zo.x-g.x,zo.y-g.y); }
        else blick=richtung(MITTE.x-g.x,MITTE.y-g.y);
      }else if(imAngriff){
        const zi=ECK[l.ziel], dx=zi.x-e.x, dy=zi.y-e.y;
        blick=richtung(dx,dy);
      }
      const laeuftJetzt=z.mitOrt&&grundOrt(k,now).laeuft&&!unten&&!imAngriff;
      const artW=art||(laeuftJetzt?"walk":null);
      if(artW&&fig.a[artW]){
        const def=fig.a[artW];
        const wunsch=blick==="west"?"east":blick;
        const d=def[wunsch]?wunsch:(def.east?"east":def.south?"south":Object.keys(def)[0]);
        const [stamm,n]=def[d];
        const b=zf.bilder.get(stamm+"-"+d+".png");
        if(geladen(b)){
          let f;
          if(artW==="tod")f=Math.min(n-1,Math.floor((now-k.rausT)/0.9*n));
          else if(artW==="angriff")f=Math.min(n-1,Math.floor((now-l.t)/(l.d*2)*n));
          else if(artW==="walk")f=Math.floor(now*12)%n;
          else f=Math.min(n-1,Math.floor((now-k.treffer)/0.3*n));
          male(b,Math.max(0,f),blick==="west"&&d==="east",0);
          return;
        }
      }
      let b=zf.bilder.get(blick+".png"), sp=false;
      if(!geladen(b)&&blick==="west"&&geladen(zf.bilder.get("east.png"))){ b=zf.bilder.get("east.png"); sp=true; }
      if(!geladen(b))b=grund;
      const winkel=unten?(k.side===1?-1:1)*Math.PI/2*Math.min(1,(now-k.rausT)/0.5):0;
      male(b,0,sp,winkel);
    }
    // EIGNUNG IM SCHILD (28.11.): „Eig 46“ (Kachel wie in der App), dahinter, was davon in dieser Runde ankommt (Rolle, Form,
    // Verletzung -- `eig` des Motors), und rot „verletzt · 50 %“, wenn er heute verletzt antritt. Mit Orten liegen die vier
    // Schilder fest am unteren Rand (die Figuren laufen, die Schilder nicht -- nichts verdeckt eine Figur).
    function eignungsZeile(k){
      if(k.kachel==null&&k.eigRunde==null)return "";
      const kach=k.kachel!=null?Math.round(k.kachel):null, run=k.eigRunde!=null?Math.round(k.eigRunde):null;
      return "Eig "+(kach!=null?kach:run)+(run!=null&&kach!=null&&run!==kach?" · im Kampf "+run:"");
    }
    function schild(k,p){
      if(z.mitOrt){
        // Oben zwischen Punkte-Tafel (links) und Titel (rechts) -- unten liegt die Bedienleiste ueber der Leinwand.
        const w=184, x0=250+k.side*(w+6), y=8;
        cx.save();
        cx.fillStyle="rgba(10,12,18,.82)"; cx.fillRect(x0,y,w,40);
        cx.fillStyle=FARBE_HELL[k.side]; cx.fillRect(x0,y,4,40);
        cx.font="700 12px system-ui,sans-serif"; cx.textAlign="left"; cx.fillStyle="#eef1f6";
        cx.fillText((k.n+(k.reihum?" (Reihum)":"")).slice(0,24),x0+10,y+13);
        // Zeile 2: Team links, Eignung rechts (rot mit Verletzung).
        cx.textAlign="right"; cx.font="800 10px system-ui,sans-serif";
        const eigText=k.verletzt?"Eig "+Math.round(k.kachel)+" · verletzt 50 %":eignungsZeile(k);
        cx.fillStyle=k.verletzt?"#ff6b62":"#ffd36b"; cx.fillText(eigText,x0+w-8,y+25);
        const platzTeam=w-28-cx.measureText(eigText).width;
        cx.textAlign="left"; cx.font="600 10px system-ui,sans-serif"; cx.fillStyle="#aab3c2";
        let team=String(z.teams[k.side]);
        while(team.length>3&&cx.measureText(team).width>platzTeam)team=team.slice(0,-2);
        if(team!==String(z.teams[k.side]))team=team.replace(/.$/,"…");
        cx.fillText(team,x0+10,y+25);
        const q=Math.max(0,Math.min(1,k.hp/Math.max(1,k.max)));
        cx.fillStyle="#2a2f3c"; cx.fillRect(x0+10,y+31,w-20,4);
        cx.fillStyle=k.raus?"#6b7280":k.angeschlagen?"#ffb26b":FARBE_HELL[k.side]; cx.fillRect(x0+10,y+31,(w-20)*q,4);
        cx.restore();
        return;
      }
      // Oben/unten steht das Schild NEBEN der Figur (sonst laege es unter der Kopfzeile bzw. am
      // unteren Rand), links/rechts darunter.
      const e=ECK[k.side], seitlich=k.side===0||k.side===2, w=170;
      const x0=seitlich?e.x+52:p.x-w/2, y=seitlich?e.y-40:e.y+22;
      cx.save();
      cx.fillStyle="rgba(10,12,18,.78)"; cx.fillRect(x0,y,w,34);
      cx.fillStyle=FARBE_HELL[k.side]; cx.fillRect(x0,y,4,34);
      cx.font="700 12px system-ui,sans-serif"; cx.textAlign="left"; cx.fillStyle="#eef1f6";
      const name=(k.n+(k.reihum?" (Reihum)":"")).slice(0,22);
      cx.fillText(name,x0+10,y+13);
      cx.font="600 10px system-ui,sans-serif"; cx.fillStyle="#aab3c2";
      cx.fillText(String(z.teams[k.side]).slice(0,26),x0+10,y+26);
      // Eignung (28.11.) auch in der alten Ansicht: Kachel rechts oben, rot markiert, wer verletzt antritt.
      const eigText=k.kachel!=null?"Eig "+Math.round(k.kachel)+(k.verletzt?" · verl. 50 %":""):"";
      if(eigText){ cx.textAlign="right"; cx.font="800 10px system-ui,sans-serif"; cx.fillStyle=k.verletzt?"#ff6b62":"#ffd36b"; cx.fillText(eigText,x0+w-6,y+13); }
      // Stand-Balken
      const q=Math.max(0,Math.min(1,k.hp/Math.max(1,k.max)));
      cx.fillStyle="#2a2f3c"; cx.fillRect(x0+10,y+29,w-20,3);
      cx.fillStyle=k.raus?"#6b7280":k.angeschlagen?"#ffb26b":FARBE_HELL[k.side]; cx.fillRect(x0+10,y+29,(w-20)*q,3);
      cx.restore();
    }
    function kopf(){
      // Titel rechts oben (die Mitte oben gehoert dem Kaempfer in Ecke 1 und seinen Einblendungen)
      cx.save();
      cx.textAlign="right";
      cx.font="800 18px system-ui,sans-serif";
      const tb=Math.max(220,cx.measureText(z.titel).width+28);
      cx.fillStyle="rgba(10,12,18,.72)"; cx.fillRect(BW-10-tb,10,tb,46);
      cx.fillStyle="#eef1f6"; cx.fillText(z.titel,BW-24,32);
      cx.font="600 12px system-ui,sans-serif"; cx.fillStyle="#aab3c2"; cx.fillText(z.unterzeile||"",BW-24,49);
      // Punkte-Tafel links oben
      const reihe=[0,1,2,3].slice().sort((a,b)=>z.punkte[b]-z.punkte[a]||a-b);
      cx.textAlign="left"; cx.fillStyle="rgba(10,12,18,.72)"; cx.fillRect(10,10,230,22+reihe.length*18);
      cx.font="700 10px system-ui,sans-serif"; cx.fillStyle="#97a1b3";
      cx.fillText(z.ende?"ENDSTAND":z.nachRunde?"PUNKTE NACH RUNDE "+z.nachRunde:"PUNKTE",18,25);
      reihe.forEach((side,i)=>{
        const y=43+i*18;
        cx.fillStyle=FARBE_HELL[side]; cx.fillRect(18,y-9,8,8);
        cx.font="700 12px system-ui,sans-serif"; cx.fillStyle="#eef1f6";
        cx.fillText(String(z.teams[side]).slice(0,22),32,y);
        cx.textAlign="right";
        const erg=z.ende&&z.ende.find(t=>t.side===side);
        cx.fillText(erg?erg.ligaPunkte+" Liga":String(z.punkte[side]),232,y);
        cx.textAlign="left";
      });
      cx.restore();
    }
    function effekteZeichnen(now){
      z.effekte=z.effekte.filter(e=>now<e.t+(e.lang?2.6:e.art==="banner"?1.6:0.9));
      const stapel=[0,0,0,0];   // gleichzeitige Texte derselben Ecke uebereinander statt aufeinander
      for(const e of z.effekte){
        if(now<e.t)continue;
        const a=now-e.t;
        if(e.art==="hieb"){
          const k=z.kaempfer?position(z.kaempfer[e.side],now,true):ECK[e.side], q=Math.min(1,a/0.25);
          cx.save(); cx.globalAlpha=1-q; cx.strokeStyle=e.schwach?"#ffd36b":"#ffffff"; cx.lineWidth=4;
          cx.beginPath(); cx.moveTo(k.x-26,k.y-FIG_H*0.75); cx.lineTo(k.x+26,k.y-FIG_H*0.25); cx.stroke();
          cx.beginPath(); cx.arc(k.x,k.y-FIG_H*0.5,10+q*26,0,Math.PI*2); cx.strokeStyle=e.farbe; cx.lineWidth=3; cx.stroke();
          cx.restore();
        }else if(e.art==="text"){
          const k=z.kaempfer?position(z.kaempfer[e.side],now,true):ECK[e.side], q=Math.min(1,a/0.9);
          cx.save(); cx.globalAlpha=1-q*q; cx.textAlign="center";
          cx.font=(e.gross?"900 26px":"800 15px")+" system-ui,sans-serif";
          cx.lineWidth=4; cx.strokeStyle="rgba(8,10,14,.85)";
          const y=k.y-FIG_H-6-q*26-(stapel[e.side]++)*19;
          cx.strokeText(e.text,k.x,y); cx.fillStyle=e.farbe; cx.fillText(e.text,k.x,y);
          cx.restore();
        }else if(e.art==="banner"){
          cx.save(); cx.globalAlpha=Math.min(1,a/0.15)*(1-Math.max(0,a-(e.lang?2.2:1.2))/0.4);
          cx.textAlign="center"; cx.fillStyle="rgba(10,12,18,.8)"; cx.fillRect(BMID-260,MITTE.y-20,520,34);
          cx.font="800 15px system-ui,sans-serif"; cx.fillStyle="#ffd36b"; cx.fillText(e.text,BMID,MITTE.y+2);
          cx.restore();
        }else if(e.art==="ring"){
          cx.save(); cx.globalAlpha=Math.max(0,0.35-a*0.5); cx.fillStyle="#ff5a52"; cx.fillRect(0,0,BW,BH); cx.restore();
        }
      }
    }
    function zeichne(){
      if(!z||!leinwand())return;
      const now=jetzt();
      boden();
      if(z.kaempfer){
        // Zweckbuendnis: gestrichelte Linie zwischen den Partnern, Zielmarke auf dem Gejagten
        if(z.pakt){
          const a=position(z.kaempfer[z.pakt.a],now,true), b=position(z.kaempfer[z.pakt.b],now,true), g=position(z.kaempfer[z.pakt.gegen],now,true);
          cx.save(); cx.setLineDash([8,8]); cx.lineWidth=3; cx.strokeStyle="rgba(255,211,107,.8)";
          cx.beginPath(); cx.moveTo(a.x,a.y-30); cx.lineTo(b.x,b.y-30); cx.stroke();
          cx.setLineDash([]); cx.strokeStyle="rgba(255,90,82,.9)";
          cx.beginPath(); cx.arc(g.x,g.y-FIG_H*0.5,FIG_H*0.62,0,Math.PI*2); cx.stroke();
          cx.restore();
        }
        // ZIELMARKE (neue Kampf-Regel): duenne Linie vom Kaempfer zu seinem Ziel -- die Zielwahl ist sichtbar.
        if(z.mitOrt)for(const k of z.kaempfer){
          if(k.abwesend||k.raus||k.ziel==null)continue;
          const zk=z.kaempfer[k.ziel]; if(!zk||zk.raus)continue;
          const a=position(k,now,true), b=position(zk,now,true);
          cx.save(); cx.globalAlpha=0.35; cx.strokeStyle=FARBE_HELL[k.side]; cx.lineWidth=2; cx.setLineDash([5,6]);
          cx.beginPath(); cx.moveTo(a.x,a.y-6); cx.lineTo(b.x,b.y-6); cx.stroke(); cx.restore();
        }
        for(const k of z.kaempfer)k.hp+=(k.hpZiel-k.hp)*0.18;
        const reihe=z.kaempfer.filter(k=>!k.abwesend).sort((a,b)=>position(a,now).y-position(b,now).y);
        for(const k of reihe){
          const p=position(k,now);
          cx.save(); cx.fillStyle="rgba(0,0,0,.35)"; cx.beginPath(); cx.ellipse(p.x,p.y,26,7,0,0,Math.PI*2); cx.fill(); cx.restore();
          figur(k,now,p);
        }
        for(const k of z.kaempfer)if(!k.abwesend)schild(k,ECK[k.side]);
      }else{
        // Einlauf: Teamnamen in den Ecken
        ECK.forEach((e,side)=>{
          cx.save(); cx.textAlign="center"; cx.font="800 16px system-ui,sans-serif";
          cx.lineWidth=4; cx.strokeStyle="rgba(8,10,14,.85)";
          cx.strokeText(z.teams[side],e.x,e.y-20); cx.fillStyle=FARBE_HELL[side]; cx.fillText(z.teams[side],e.x,e.y-20);
          cx.restore();
        });
      }
      if(z.ende){
        cx.save(); cx.textAlign="center";
        z.ende.forEach((t,i)=>{
          const e=ECK[t.side];
          cx.font="900 22px system-ui,sans-serif"; cx.lineWidth=5; cx.strokeStyle="rgba(8,10,14,.9)";
          const y=t.side===0?e.y+44:t.side===2?e.y-FIG_H-14:e.y-FIG_H-24;
          cx.strokeText("#"+t.eventPlatz,e.x,y); cx.fillStyle=i===0?"#ffd36b":"#eef1f6"; cx.fillText("#"+t.eventPlatz,e.x,y);
        });
        cx.restore();
      }
      effekteZeichnen(now);
      kopf();
    }
    return {einlauf, titel, runde, takt, rundenEnde, punkte, endstand, abbau};
  })();


  // TDM-ENTWICKLERPANELS: SICHTBAR NUR AUSSERHALB EINES LAUFENDEN SPIELS (Phase 5,
  // 28.09., kritischer Audit). "Nutzwert je Skill"/"Das Verhaltensmodell" (#tdmEntwurfNotes)
  // sind interne Balance-/Entwurfsdokumentation, keine Zuschauer-Grafik -- sie duerfen
  // deshalb nie UEBER/UNTER einem live laufenden Kampf stehen. Gate: Disziplin TDM UND
  // nicht `running` (derselbe Zustand, den play()/loop()/finish() unten fuehren) --
  // also sichtbar vor dem Anpfiff, waehrend einer Pause und nach Spielende, unsichtbar
  // genau waehrend der Kampf tatsaechlich laeuft. Aufgerufen von reset() (Disziplinwechsel/
  // Neustart), vom Play/Pause-Knopf und von finish() (ueber updateHud() am Ende jedes
  // finish()-Zweigs) -- reines Anzeige-Gating, keine Beruehrung von running/stepSim/rr().
  function aktualisiereTdmNotizen(){
    const tdmNotes=document.getElementById("tdmEntwurfNotes");
    if(tdmNotes)tdmNotes.hidden=disc!=="tdm"||running;
  }

  function reset(){
    running=false;done=false;last=0;acc=0;bahnSimAcc=0;pfeile=[];
    liveStandReset(); // LIVE-STAND: Reiter/Signaturen gehoeren zum abgelaufenen Spiel
    // A0.2: dieselbe Nullstellung wie fuer acc/last direkt davor, nur fuer die Sonden-Uhr
    // (s. sondenAktiv/jetztMs() oben). Ohne das wuerde ein zweiter window.__arena.sondenLauf()
    // in DERSELBEN Seite (nach einem erneuten setDisc(), das ja intern reset() aufruft) die
    // simulierte Uhr vom vorigen Kampf einfach weiterzaehlen -- der neue Kampf begaenne dann
    // nicht bei Sonden-Zeit 0, obwohl er inhaltlich frisch aufgebaut ist. `sondenAktiv` selbst
    // bleibt bewusst unangetastet (s. sondenLauf()-Kommentar bei window.__arena weiter unten).
    sondenSimMs=0;
    // SENDUNGSRAHMEN-TAKTUNG (D7/A4/A3/Nachlauf, s. Block vor loop()): alles gehoert zum
    // ABGELAUFENEN Spiel. Ein neues Spiel bekommt wieder einen Countdown (anpfiffErfolgt),
    // ein frisches Finale (Riegel + Opt-out je Spiel) und keinen haengenden Nachlauf/Wischer.
    // `speed` (der Wunschwert) bleibt wie bisher ueber reset() hinweg stehen.
    anpfiffLauf=null; anpfiffErfolgt=false; anpfiffOverlayAus(); stingerAus();
    finaleAktiv=false; finaleAbgewaehlt=false;
    endstandNachlauf=null; ticksSeitReset=0;
    // Broadcast-Bausteine fuer ein neues Spiel zuruecksetzen: HIGHLIGHTS gehoert zum
    // ABGELAUFENEN Spiel und darf im naechsten Endstand nicht mehr auftauchen; ein noch
    // sichtbarer Callout aus dem letzten Spiel darf nicht ueber den neuen Einlauf stehen.
    HIGHLIGHTS=[];
    // T-4/T-5 (Arena Paket 1 "Arena sichtbar", Klasse A): dieselbe Logik wie bei HIGHLIGHTS
    // darueber -- die Anzeige-Gedaechtnisse gehoeren zum ABGELAUFENEN Spiel (alte
    // Einheiten-Referenzen in letzteAusschaltungen wuerden sonst nie mehr zu einem `tg`
    // des naechsten Spiels passen, und die Frontlinie wuerde im ersten Frame des neuen
    // Spiels mit der letzten Farbe/Position des vorigen aufblitzen).
    letzteAusschaltungen=[];
    tdmFrontLetzteX=null;tdmFrontFarbe=null;
    // C2 (Score-Ziffer-Roll + Wappen-Cache): beide gehoeren zum ABGELAUFENEN Spiel -- ohne
    // diesen Reset wuerde der erste Tick des naechsten Spiels (z.B. "0:0") faelschlich als
    // "Aenderung" vom alten Endstand gelten und sofort rollen, und ein Teamwechsel wuerde
    // weiter das alte Wappen zeigen (bbugWappenHtml() gibt sonst seinen Cache zurueck).
    bbugLetzterScoreTxt=null;
    bbugLetztL=null; bbugLetztR=null; bbugLetztMitte=null;
    cssCache.clear();
    bbugWappenCache=[null,null];
    if(calloutTimer){ptClear(calloutTimer);calloutTimer=null;}
    const bc=document.getElementById("bbugcallout");
    if(bc){bc.hidden=true;bc.classList.remove("zu");}
    bkLoopStop();
    // TON-SCHICHT (Ziel 4, 7.4): jeder Reset (auch ein Disziplinwechsel mitten im Spiel)
    // beendet einen laufenden Ton-Loop -- genau wie bkLoopStop() daneben, nur fuer
    // TON_KATALOG-Loops (aktuell nur Breaking, s. tonLoopStart()-Aufrufe unten). Ein
    // No-Op, wenn gerade kein Loop laeuft (tonLoopStop() prueft das selbst).
    tonLoopStop();
    // N1-FIX (Opus-Review PR #879, Abschnitt 6): tonLoopStop() hier oben beendet auch einen
    // laufenden Gewichtheben-Publikums-Loop, aber die Flagge hebenPublikumAn blieb bislang
    // stehen -- ihr einziger anderer Loeschpfad ist bodenBuehne(), die nach einem Reset
    // aber gar nicht mehr zwingend laeuft (z.B. beim Neustart DERSELBEN Disziplin). Ohne
    // diese Zeile haelt bodenHeben() die Flagge fuer "schon gestartet" und startet den
    // Loop ab dem zweiten Gewichtheben-Kampf nie wieder -- das Publikum bliebe dauerhaft
    // stumm. Reiner Praesentationszustand, kein Einfluss auf rr() oder Rangtreue.
    hebenPublikumAn=false;
    // DASSELBE N1-MUSTER FUER TAKESHI'S CASTLE (Ziel 3, A4, 10.09.): ohne diese Zeile
    // haelt bodenTakeshiRoute() die Flagge fuer "schon gestartet" und der Publikums-Loop
    // kaeme ab dem zweiten Takeshi-Kampf nie wieder -- derselbe Fehler, den PR #879 fuer
    // Gewichtheben behoben hat. Reiner Praesentationszustand, kein Einfluss auf rr() oder
    // Rangtreue.
    takeshiPublikumAn=false;
    // DASSELBE N1-MUSTER FUER HOCKEY (E2, Assets 80->100, 10.09.): ohne diese Zeile haelt
    // eisflaeche() die Flagge fuer "schon gestartet" und der Publikums-Loop kaeme ab dem
    // zweiten Hockey-Spiel nie wieder -- derselbe Fehler, den PR #879 fuer Gewichtheben
    // behoben hat. Reiner Praesentationszustand, kein Einfluss auf rr() oder Rangtreue.
    hockeyPublikumAn=false;
    // DASSELBE N1-MUSTER FUER STAFFEL (Ziel 6, A4, Opus-Plan Abschnitt 5.2): ohne diese
    // Zeile haelt bodenSpurtOval() die Flagge fuer "schon gestartet" und der Publikums-Loop
    // kaeme ab dem zweiten Staffel-Rennen nie wieder -- derselbe Fehler, den PR #879 fuer
    // Gewichtheben behoben hat. Reiner Praesentationszustand, kein Einfluss auf rr() oder
    // Rangtreue. staffelStartschussAn braucht denselben Reset, aus demselben Grund: sonst
    // ertoent der Startschuss nur im allerersten Staffel-Rennen der Session.
    staffelPublikumAn=false;
    staffelStartschussAn=false;
    staffelHudDurchsichtSetzen(false);
    // DASSELBE N1-MUSTER FUER SPURT (Ziel 11, A4, Opus-Plan Top-Zehn-ueber-90 16.09.
    // Abschnitt 5.2): ohne diese Zeile bliebe der Startschuss ab dem zweiten Spurt-Rennen
    // der Session stumm, aus demselben Grund wie bei staffelStartschussAn zwei Zeilen
    // darueber. Reiner Praesentationszustand, kein Einfluss auf rr() oder Rangtreue.
    spurtStartschussAn=false;
    // DASSELBE N1-MUSTER FUER SPEED-SCHACH (Ziel 5, A4, 12.09.): ohne diese Zeile haelt
    // bodenBuehne() die Flagge fuer "schon gestartet" und der Publikums-Loop kaeme ab dem
    // zweiten Speed-Schach-Spiel nie wieder -- derselbe Fehler, den PR #879 fuer
    // Gewichtheben behoben hat. Reiner Praesentationszustand, kein Einfluss auf rr() oder
    // Rangtreue.
    schachPublikumAn=false;
    // DASSELBE N1-MUSTER FUER EISKUNSTLAUF (Welle 1, Opus-Plan 09-10 Abschnitt 4.4, A4
    // 0->20, 12.09.): ohne diese Zeile haelt bodenEis() die Flagge fuer "schon gestartet"
    // und der Publikums-Loop kaeme ab dem ZWEITEN Eiskunstlauf-Kampf nie wieder — genau die
    // Falle, die PR #883 bei Takeshi teuer bezahlt hat (s. Kommentar dort) und die dieser
    // PR eigens per Gegenprobe ueber vier aufeinanderfolgende Kaempfe nachweist
    // (scripts/probe-eiskunstlauf-ton.mjs). Reiner Praesentationszustand, kein Einfluss auf
    // rr() oder Rangtreue.
    eiskunstlaufPublikumAn=false;
    // DASSELBE N1-MUSTER FUER DAS BANDENLICHT (Broadcast Runde 2, 26.09.): ohne diesen Reset
    // koennte eisBandeSeit noch den buehneT-Wert des VORIGEN Eiskunstlauf-Spiels tragen; da
    // buehneT bei jedem Spiel wieder bei 0 beginnt, wuerde die Crossfade-Berechnung in
    // bodenEis() eine negative Differenz sehen und den Wechsel-Zustand faelschlich dauerhaft
    // auf "voll" halten. Reiner Praesentationszustand, kein Einfluss auf rr() oder Rangtreue.
    eisBandeSide=null; eisBandeSeit=-999;
    // DASSELBE N1-MUSTER FUER DEN EIS-HALO (E-B2, Broadcast-Optik 27.09.) UND DIE
    // KISS-&-CRY-ZEILENANIMATION (E-B3): kuerHaloSeit/kuerZeilenAnim koennten sonst noch
    // buehneT-Werte des VORIGEN Eiskunstlauf-Spiels tragen. Reiner Praesentationszustand,
    // kein Einfluss auf rr() oder Rangtreue.
    kuerHaloUeber=null; kuerHaloSeit=-999;
    kuerZeilenAnim.clear();
    // DASSELBE N1-MUSTER FUER SHOWCASE (PR S1, Konzept 17.09.): ohne diese Zeile haelt
    // bodenShowcase() die Flagge fuer "schon gestartet" und der Publikums-Loop kaeme ab dem
    // zweiten Showcase-Spiel nie wieder -- derselbe Fehler, den PR #879 fuer Gewichtheben
    // behoben hat. Reiner Praesentationszustand, kein Einfluss auf rr() oder Rangtreue.
    showcasePublikumAn=false;
    // DASSELBE N1-MUSTER FUER DEN SHOWCASE-VORHANGSAUM (S-B3, Broadcast-Optik 27.09.):
    // showcaseSaumSeit koennte sonst noch den buehneT-Wert des VORIGEN Showcase-Spiels
    // tragen. Reiner Praesentationszustand, kein Einfluss auf rr() oder Rangtreue.
    showcaseSaumSide=null; showcaseSaumSeit=-999;
    // DASSELBE N1-MUSTER FUER DEN GOLDENEN BUZZER (S-B5, Broadcast-Optik Buehne-Auftritt
    // 27.09.): ohne diese Zeile bliebe die "hoechstens einmal je Spiel"-Sperre vom VORIGEN
    // Showcase-Spiel dauerhaft gesetzt, und kein zweites Spiel derselben Session koennte je
    // wieder einen goldenen Buzzer vergeben. Reiner Praesentationszustand, kein Einfluss auf
    // rr() oder Rangtreue.
    showcaseGoldVergeben=false;
    // DASSELBE N1-MUSTER FUER DIE SHOWCASE-ETIKETTEN (S-F2, "Etiketten und Stimmen" Paket 2,
    // 01.10.): ohne diese Zeile bliebe die "hoechstens einmal je Spiel"-Sperre vom VORIGEN
    // Showcase-Spiel gesetzt, und kein zweites Spiel derselben Session bekaeme je wieder eine
    // Kategoriepreis-Ticker-Zeile. Reiner Praesentationszustand, kein Einfluss auf rr() oder
    // Rangtreue.
    showcaseEtikettenVergeben=false;
    // DASSELBE N1-MUSTER FUER DIE WETTESSEN-SCHLUSSHUPE (W-B3, Broadcast-Optik 27.09.):
    // wettessenEndeSeit koennte sonst noch den buehneT-Wert des VORIGEN Wettessen-Spiels
    // tragen und die Jubelpose faelschlich unterdruecken/dauerhaft zeigen.
    wettessenEndeSeit=null;
    // DASSELBE N1-MUSTER FUER I-SPY (PR 4, Ton und Politur): ohne diese Zeile haelt
    // bodenSchatzsuche() die Flagge fuer "schon gestartet" und der Publikums-/Raum-Loop
    // kaeme ab dem zweiten I-Spy-Spiel der Session nie wieder -- derselbe Fehler, den
    // PR #879 fuer Gewichtheben behoben hat. Reiner Praesentationszustand, kein Einfluss
    // auf rr() oder Rangtreue.
    ispyRaumAn=false;
    // DASSELBE N1-MUSTER FUER DEN ZUG-UHR-ALARM (I2, s. ispyLetzterZugAlarmiert-Deklaration
    // oben): ohne diesen Reset bliebe der letzte Zug ab dem zweiten I-Spy-Spiel stumm.
    ispyLetzterZugAlarmiert=false;
    // DASSELBE N1-MUSTER FUER DIE I-SPY-TRENNSTEG-FUEHRUNG (I5, Broadcast-Optik-Recherche
    // 27.09.): ispySaumSeit koennte sonst noch den buehneT-Wert des VORIGEN I-Spy-Spiels
    // tragen -- derselbe Fehler, den PR #883/showcaseSaumSeit/eisBandeSeit oben schon
    // gemessen behoben haben. Reiner Praesentationszustand, kein Einfluss auf rr() oder
    // Rangtreue.
    ispySaumSide=null; ispySaumSeit=-999;
    // Reiner Aufraeum-Reflex, kein Sicherheitsnetz: baueSchatzsuche() ueberschreibt
    // ISPY_VISUELLES_LAYOUT bei JEDEM I-Spy-Spiel unbedingt neu (s. Kommentar bei
    // ISPY_LAYOUT_VARIANTEN), bevor bodenSchatzsuche()/stepSchatzsuche() es lesen koennen.
    ISPY_VISUELLES_LAYOUT=null; ISPY_HALLEN=null; ispyAnzeigeBlock=0;
    // DASSELBE N1-MUSTER FUER DIE TEAM-FEIER (Konzept team-publikum-feiermomente 2.1): ohne
    // diese Zeile liefe eine Feier des VORIGEN Spiels im neuen weiter (bzw. stuende mit einem
    // seitMs aus der alten Sonden-Uhr in der Liste), und die cypherHash-Saat teamFeierNr waere
    // nicht je Spiel deterministisch. Reiner Praesentationszustand, kein Einfluss auf rr().
    teamFeiern=[]; teamFeierNr=0;
    // ANZEIGE-ZUSTAND JE SPIEL ZURUECK (Chris 28.11.: "in der 2. diszi steht noch was von kontroll punkten von
    // der diszi davor"): die Kamerawahl des Climbing-Canyon (Totale/Folgen auf einen Kletterer) und die kleine
    // Kontrollpunkt-Zeile gehoeren zu GENAU einem Spiel. Ohne diesen Reset begann das naechste Climbing in der
    // Totale bzw. folgte einem Kletterer des vorigen Spiels, und #kpzeile zeigte bis zum ersten updateHud() des
    // neuen Kampfes noch den Battlefield-Stand. Reine Anzeige, kein rr(), keine Wertung.
    canyonKam.modus="regie"; canyonKam.id=null;
    { const kpz=document.getElementById("kpzeile"); if(kpz)kpz.style.display="none"; }
    mutatorenFuerAktuelleDisziplin();
    // BATTLEFIELD-POD (02.11., s. bfPodAnzeigeKontext): hat das Heimteam an diesem Spieltag einen
    // echten Vierer-Pod, zeigt die Arena alle vier Teams gleichzeitig im selben Kampf. Sonst — und
    // fuer jede andere Disziplin — exakt der bisherige Aufbau; die Pod-Teamnamen werden dann
    // wieder gegen die Duell-Namen getauscht.
    // FIGUREN DES NAECHSTEN SPIELS (03.11.): Liste neu, beide Kader sofort anfordern — so laedt
    // es schon waehrend Einlauf und Countdown, nicht erst ab dem ersten Kampf-Frame.
    if(figurenWarten){ clearInterval(figurenWarten); figurenWarten=null; }
    pixelFigurenImSpiel=[];
    try{ pixelFigurVorladen([...SQUAD,...OPP].map(p=>p&&p.n)); }catch(e){}
    const bfPodAnz=disc==="battlefield"?bfPodAnzeigeKontext():null;
    // BAHN-POD (02.11., s. bahnPodAnzeigeKontext): dasselbe fuer Takeshi's Castle und Staffel — das
    // Vier-Team-Rennen der gebuchten Gruppe statt des Duells. Ein sichtbarer Pod vom vorigen Aufbau
    // wird IMMER zuerst abgebaut (Kader, Aufstellung, Formkarten, Vereinsnamen zurueck).
    bahnPodAnzeigeAbbauen();
    const bahnPodAnz=(disc==="takeshis-castle"||disc==="staffel")?bahnPodAnzeigeKontext():null;
    if(bfPodAnz)bfPodAnzeigeBauen(bfPodAnz);
    else if(bahnPodAnz){ bfPodAnzeigeVereineZurueck(); bahnPodAnzeigeBauen(bahnPodAnz); }
    else{ bfPodAnzeigeVereineZurueck(); build(gebuchteSaatFuerAktuelleDisziplin()); }
    // KULISSE (03.11.): reine Anzeige, nach dem Aufbau gewaehlt — dieselbe Saat, die das Spiel
    // traegt, plus die Paarung (s. kulisseWaehlen; kein rr(), kein Einfluss auf die Wertung).
    kulisseWaehlen(bfPodAnz?bfPodAnz.saat:bahnPodAnz?bahnPodAnz.saat:(disc==="mini-dm"&&gebuchteMiniDmFfaKontext().saat!=null)?gebuchteMiniDmFfaKontext().saat:gebuchteSaatFuerAktuelleDisziplin());
    // MINI-DM 4-TEAM-FFA (Bugfix 22.09., s. Kopfkommentar bei renderMiniDmFfa oben):
    // `build()` lief gerade eben UNVERAENDERT durch das klassische Zwei-Seiten-Chassis
    // (ARENA_ART["mini-dm"]) — das bleibt so, weil dieselbe Funktion auch die Pp-
    // Abweichungs-Pflichtpruefung (einflussVon()/MOTOREN) speist. Fuer die Anzeige wird
    // sein Ergebnis nur AUSGEBLENDET (nicht geloescht — renderKader()/draw() unten laufen
    // unveraendert mit, ihr Output bleibt bloss unsichtbar), und stattdessen das echte
    // FFA-Ereignis gezeigt. Der Toggle laeuft bei JEDEM reset() (auch beim Verlassen von
    // Mini-DM), damit kein Panel vom vorigen Zustand sichtbar stehen bleibt.
    const mdffaPanel=document.getElementById("minidmffa");
    const istMdffa=disc==="mini-dm";
    if(mdffaPanel)mdffaPanel.hidden=!istMdffa;
    [".planzeile",".scoreline",".hpbars",".arenaraum",".kaderleiste",".ctrl",".untenraum"].forEach(sel=>{
      const knoten=document.querySelector(sel);
      if(knoten)knoten.style.display=istMdffa?"none":"";
    });
    // VOLLE BREITE FUER MINI-DM (C4, Broadcast-Paket C, 06.10.): ohne diese Klasse bleibt die
    // 320px-Spalte, die battle-mode.css `#p2 .frame` fuer `.untenraum` reserviert, auch dann
    // leer stehen, wenn `.untenraum` gerade (s. Schleife direkt darueber) display:none ist --
    // s. Kommentar bei `.frame.mdffa-vollbreite` in battle-mode.css.
    const p2Frame=document.querySelector("#p2 .frame");
    if(p2Frame)p2Frame.classList.toggle("mdffa-vollbreite",istMdffa);
    if(istMdffa)renderMiniDmFfa();
    // Verlassen von Mini-DM waehrend eine laufende Rundenshow noch tickt (s. renderMiniDmFfa()
    // oben, Bugfix 27.09., erweitert Broadcast-Paket C 06.10.): sonst tickt der setTimeout auf
    // dem jetzt ausgeblendeten Panel unbeirrt weiter, statt mit dem Disziplinwechsel zu enden
    // -- und die Start-/Alles-zeigen-Knoepfe duerften keine laengst verlassene Schau mehr
    // ansteuern koennen.
    else{
      if(mdffaOffenbarungsTimer){clearTimeout(mdffaOffenbarungsTimer);mdffaOffenbarungsTimer=null;}
      mdffaPauseZuruecksetzen();
      mdffaNaechsteRunde=null; mdffaSpringeZumEnde=null;
      mdffaBuehne.abbau();
    }
    // TDM-ENTWICKLERPANELS NUR FUER TDM (Opus-Review 27.09.): "Nutzwert je Skill",
    // "Das Verhaltensmodell" und "Das Kit, das gerade alle tragen" (battle-mode.html,
    // #tdmEntwurfNotes) sind TDM-spezifische Entwicklerdokumentation und ergaben bisher
    // unter JEDER Disziplin (Basketball, Fechten, Bahn, ...) Sinn-freien Text, weil dieses
    // .notes-Element Teil des gemeinsamen Arena-Markups (#p2) ist und nie an `disc` gegated
    // war. Reines Anzeige-Gating, dieselbe Stelle/derselbe Vertrag wie mdffaPanel zwei
    // Zeilen oben (reset() laeuft garantiert bei jedem Disziplinwechsel) — Inhalt der
    // Panels selbst bleibt fuer TDM unangetastet, kein Einfluss auf wert()/stepSim/rr().
    //
    // ZWEITER FUND, KRITISCHER AUDIT (Phase 5, 28.09.): "nur fuer TDM" reichte nicht --
    // die Panels standen dauerhaft unter der Arena, AUCH WAEHREND ein TDM-Kampf lief.
    // Interne Entwickler-/Balance-Doku direkt unter dem Live-Bild bricht die Broadcast-
    // Illusion fuer eine Kern-Arena-Disziplin. aktualisiereTdmNotizen() gated deshalb
    // zusaetzlich auf `running` (dieselbe Variable, die play()/loop()/finish() schon
    // fuehren, s. dort): sichtbar VOR dem Anpfiff, WAEHREND Pause und NACH Spielende,
    // unsichtbar nur waehrend eines tatsaechlich laufenden Kampfes. Reines Anzeige-
    // Gating, keine Aenderung an running/stepSim/rr() selbst.
    aktualisiereTdmNotizen();
    document.getElementById("feed").textContent="";
    // Punkt 8: Protokoll, Zeilenbudget und Sendezeit gehoeren zum abgelaufenen Spiel.
    tickerZuruecksetzen();
    // STARTKNOPF JE CHASSIS (Broadcast-Audit Runde 2, Punkt 12, 30.09.): vorher ueberall
    // "Kampf starten", auch dort, wo niemand kaempft (Wettessen, Schach, Eiskunstlauf …).
    // Nur die drei echten Kampf-Disziplinen (tdm/mini-dm/battlefield) behalten den Namen,
    // der bei ihnen stimmt.
    document.getElementById("play").textContent=
      istFeldspiel(disc)?"Anpfiff"
      :istBahn(disc)?"Start"
      :istBuehne(disc)?"Auftakt"
      :"Kampf starten";
    tempoAnzeigeAktualisieren(); finaleSchalterAnzeige();
    document.getElementById("arenaDisc").textContent=istMdffa
      ?(DISCS[disc]?DISCS[disc].label:disc)+" · 4-Team-FFA"
      :(DISCS[disc]?DISCS[disc].label:disc)+" · "+
      (istBahn(disc)?(bahnPodAnzeigeAktiv()?bahnSeitenN()+"-Team-Rennen":(BA().jeSeite+" gegen "+BA().jeSeite))
                    :(istBuehne(disc)||istFeldspiel(disc))?(jeSeiteVon(disc)+" gegen "+jeSeiteVon(disc))
                    :(live(0).length+" gegen "+live(1).length));
    // OHNE "BEFEHLE" (Broadcast-Audit Runde 2, Punkt 12): die alte Zeile "Befehle sind
    // gesetzt" unterstellte allen zwanzig Disziplinen ein Kommandosystem, das nur die
    // drei Kampf-Disziplinen wirklich haben — bei Wettessen, Schach & Co. gibt es keine
    // Befehle, nur eine Aufstellung.
    feed(0,"Aufstellung steht.");
    istBahn(disc)?updateHudBahn():istBuehne(disc)?updateHudBuehne()
      :istFeldspiel(disc)?updateHudFeldspiel():updateHud();
    draw();renderKader();
    document.getElementById("endstand").hidden=true;
    // Viertelpause-Overlay wie Endstand zuruecksetzen — ein Reset waehrend einer laufenden
    // Pause (z.B. Disziplinwechsel mitten im Spiel) darf keine Karteileiche stehenlassen.
    const vp=document.getElementById("viertelpause"); if(vp)vp.hidden=true;
    // POD: die Einlauf-Karte kennt nur Heim/Gast — im Vier-Team-Rennen stellt die Tafel auf der
    // Leinwand die Teams vor (zeichneBahnPodTafel), der Einlauf bleibt aus.
    if(bahnPodAnzeigeAktiv())zeigeEinlauf(false); else { renderEinlauf();zeigeEinlauf(true); }
    // WELLE-2-FUND (time-trial-einzelzeitfahren-wertung-plan-05-09.md Abschnitt 1.5):
    // "Plan der KI" (#arenaplan) zeigte im Time-Trial den TDM-Text weiter an. Ursache war
    // nicht die istBahn-Fallunterscheidung in renderOpp() selbst (die baut fuer Bahn schon
    // die Rennplaene korrekt auf) — reset() rief renderOpp() bisher NIE auf. Der
    // Disziplin-Wechselknopf in der UI (Z. ~12342) ruft es zusaetzlich selbst noch einmal
    // auf und blieb deshalb unauffaellig; window.__arena.setDisc() (die Sonden/Skripte
    // benutzen) ruft NUR reset() — #arenaplan fror auf dem allerersten Stand (TDM) ein.
    // Hier statt an jeder Aufrufstelle einzeln: reset() ist der eine Ort, den jeder
    // Disziplinwechsel garantiert durchlaeuft.
    renderOpp();
  }

  // `running` an/aus samt allem, was am Uebergang haengt -- ausgelagert, weil A4 den Anpfiff
  // jetzt auch NACH dem Klick (am Ende des Countdowns, anpfiffAusfuehren()) ausloesen kann.
  // ANPFIFF ERST MIT FIGUREN (03.11.): Chris sah bei 0:06 fuenf Kaempfer noch als Baukasten-
  // Platzhalter — die PixelLab-Bilder laden asynchron, und zeichneSprite() zeichnet bis dahin den
  // Baukasten. Der erste Kampf-Frame wartet deshalb, bis alle Figuren des Spiels geladen sind,
  // hoechstens FIGUREN_WARTE_MS (langsames Netz, fehlende Datei: dann wie bisher). Reine
  // Wanduhr-Verzoegerung VOR dem ersten Tick: die Simulation tickt danach unveraendert, Quick-Sim
  // (schnellDurch) und Sonden laufen nicht durch spielLaeuft und warten nie.
  const FIGUREN_WARTE_MS=4000;
  // SONDEN-SCHALTER (Opus-Review-Fund, 03.11.): sendungsrahmenAus() in scripts/lib/
  // arena-anpfiff.mjs versprach bisher "das alte, sofortige Verhalten", kannte dieses vierte
  // Wandzeit-Element aber nicht -- ein Skript, das nach sendungsrahmenAus() fest statt per
  // warteAufAnpfiff() wartet, haette ab jetzt zufaellig bis zu FIGUREN_WARTE_MS zu frueh
  // zugegriffen. Derselbe Schalter-Stil wie anpfiffCountdown/finaleEchtzeit/endstandNachlauf
  // oben: window.__arena.figurenWarten(false) schaltet ihn fuer diese Seite ab, sendungs-
  // rahmenAus() tut das jetzt serienmaessig mit.
  let figurenWartenAn=true;
  function spielLaeuft(an,ohneFigurenWarten){
    // Seit Task #165 auch die ausgelagerten Engine-Bilder (SPRITES/B_SPRITES, s. engineBild()).
    const bereit=()=>pixelFigurenAlleGeladen()&&kulisseGeladen()&&engineBilderGeladen();
    if(an&&figurenWartenAn&&!ohneFigurenWarten&&!running&&!anpfiffErfolgt&&!bereit()){
      if(figurenWarten)return;
      const start=wandMs(), meinDisc=disc;
      const pb=document.getElementById("play"); if(pb)pb.textContent="Lade Figuren …";
      figurenWarten=setInterval(()=>{
        // Abbruch: Instanz abgeloest, Disziplin gewechselt, oder jemand anderes (Quick-Sim,
        // Sofort-Start) hat das Spiel inzwischen selbst angepfiffen.
        if(!document.getElementById("cv")||cv.isConnected===false||disc!==meinDisc||running||anpfiffErfolgt){ clearInterval(figurenWarten); figurenWarten=null; return; }
        if(bereit()||wandMs()-start>=FIGUREN_WARTE_MS){ clearInterval(figurenWarten); figurenWarten=null; spielLaeuft(true,true); }
      },60);
      return;
    }
    if(figurenWarten){ clearInterval(figurenWarten); figurenWarten=null; }
    running=an;
    if(an)anpfiffErfolgt=true;
    // KEIN FRUEHER return BEIM FEHLENDEN KNOPF (Opus-Review-Fund, 03.11.): running/
    // anpfiffErfolgt sind oben schon gesetzt -- ein return hier liesse aktualisiereTdmNotizen()
    // und den Basketball-/Breaking-Ton-Sync unten aus, obwohl der Zustand laengst umgeschaltet
    // ist. #play fehlt im normalen Markup nie; nur das Knopf-Textupdate selbst braucht ihn.
    const playKnopf=document.getElementById("play");
    if(playKnopf)playKnopf.textContent=running?"Pause":"Weiter";
    // s. aktualisiereTdmNotizen() oben: Play/Pause ist der zweite Ort (neben reset()),
    // an dem sich `running` aendert, ohne dass zwingend noch derselben Tick updateHud()
    // laeuft (die Kampfschleife ruft updateHud() nur, waehrend running gerade true ist) --
    // ohne diesen Aufruf bliebe die Sichtbarkeit der TDM-Entwicklerpanels bis zum
    // naechsten Kampf-Tick auf dem alten Stand haengen.
    aktualisiereTdmNotizen();
    // Dribbeln/Publikum nur bei Basketball und nur, solange wirklich gespielt wird — echte
    // Nutzergeste (dieser Klick) noetig, sonst blockt der Browser Audio. Kommt der Aufruf
    // erst am Ende des A4-Countdowns, reicht die "sticky activation" desselben Klicks
    // (Autoplay-Regel der Browser: einmal interagiert, darf die Seite abspielen).
    if(disc==="basketball"){ if(running)bkLoopStart(); else bkLoopPause(); }
    // TON-SCHICHT, BREAKING-BEAT (Ziel 4, 7.4): derselbe Play/Pause-Rahmen wie beim
    // Basketball-Dribbeln oben, nur ueber TON_KATALOG.breaking.beat statt einer Audio-
    // Datei. tonLoopStart()/-Stop() sind selbst try/catch-abgesichert (No-Op ohne
    // AudioContext bzw. vor der ersten Nutzergeste).
    if(disc==="breaking"){ if(running)tonLoopStart("breaking"); else tonLoopStop(); }
    // TON-SCHICHT, TDM/MINI-DM/BATTLEFIELD-PUBLIKUM (Fable-Brainstorm 14.11., Punkte 2/3):
    // derselbe Play/Pause-Rahmen wie Breaking/Basketball oben. Mini-DMs Loop waehlt die
    // Bandmitte selbst anhand der gezogenen Kulisse (s. TON_KATALOG["mini-dm"].publikum).
    if(disc==="tdm"){ if(running)tonLoopStart("tdm"); else tonLoopStop(); }
    if(disc==="mini-dm"){ if(running)tonLoopStart("mini-dm"); else tonLoopStop(); }
    if(disc==="battlefield"){ if(running)tonLoopStart("battlefield"); else tonLoopStop(); }
  }
  document.getElementById("play").addEventListener("click",()=>{
    // TON-SCHICHT (PR 0, 3.1): derselbe Autoplay-Grundsatz wie bei Basketball — der
    // AudioContext fuer sfx()/tonLoop* darf erst nach einer echten Nutzergeste starten.
    // Dieser Klick ist die erste; try/catch macht jeden frueheren sfx()-Aufruf zum No-Op.
    // (Vor die Verzweigung gezogen, damit auch die Countdown-Toene schon klingen.)
    try{ const c=tonKontext(); if(c&&c.state==="suspended")c.resume(); }catch(e){}
    if(done)reset();
    // A4: zweiter Klick waehrend des Countdowns = sofortiger Anpfiff.
    if(anpfiffLauf){ anpfiffAusfuehren(true); return; }
    // A4: Countdown nur beim ERSTEN Start dieses Spiels (nicht beim Fortsetzen nach Pause),
    // nur bei Tempo 1× (>=2× komplett uebersprungen) und nur, solange keine Sonde ihn
    // ausdruecklich abgeschaltet hat.
    const ritual=(!running&&!anpfiffErfolgt&&anpfiffCountdownAn&&speed<2)?anpfiffRitualVon(disc):null;
    if(ritual){ anpfiffCountdownStarten(ritual); return; }
    zeigeEinlauf(false);
    spielLaeuft(!running);
  });
  document.getElementById("reset").addEventListener("click",reset);
  verdrahteFokusAuswahl();
  verdrahteRennplanAnsage();
  verdrahteZeitfahrenFokus();
  verdrahteSchachPin();
  verdrahteZielansage();
  verdrahteKampfHover();
  document.getElementById("ezu").addEventListener("click",()=>{document.getElementById("endstand").hidden=true;});
  document.getElementById("spd").addEventListener("click",()=>{
    // D7, KLICK WIRD NICHT VERSCHLUCKT (Nebenbefund 2c): drosselt das Finale gerade, hebt der
    // Klick die Drosselung fuer DIESES Spiel auf -- das Wunschtempo `speed` gilt sofort wieder
    // (genau das, was die Taste ansagt: "Klick: zurück auf 4×"). Sonst die gewohnte Reihe
    // 1× -> 2× -> 4× -> 1×; faellt der Klick in ein bereits ausgeloestes, aber (bei 1×)
    // wirkungsloses Finale, zaehlt er ebenfalls als Abwahl, damit das neu gewaehlte Tempo
    // nicht sofort wieder auf 1× gedrueckt wird.
    if(finaleDrosseltJetzt())finaleAbgewaehlt=true;
    else{
      speed=speed===1?2:speed===2?4:1;
      if(finaleAktiv)finaleAbgewaehlt=true;
    }
    tempoAnzeigeAktualisieren();
  });
  // D7 -- DAUERHAFTER SCHALTER "Finale in Echtzeit" (neben Ton/Lautstaerke, localStorage wie
  // bkMuted, Standard AN). Nur im Feldspiel sichtbar (finaleSchalterAnzeige()).
  const finaleBtn=document.getElementById("finaleschalter");
  if(finaleBtn){
    finaleSchalterAnzeige();
    finaleBtn.addEventListener("click",()=>{
      finaleEchtzeitAn=!finaleEchtzeitAn; lsSchreiben("finaleEchtzeit",finaleEchtzeitAn?"1":"0");
      finaleSchalterAnzeige(); tempoAnzeigeAktualisieren();
    });
  }
  // Ton-Regler: wirkt sofort auf laufende Loops (bkLoopLautstaerkeAnwenden), nicht erst
  // beim naechsten bkSfx-Aufruf — sonst bliebe Dribbeln/Publikum beim Verstellen stumm,
  // bis zufaellig ein neuer Ein-Schuss-Effekt startet.
  const tonBtn=document.getElementById("ton"), volSlider=document.getElementById("vol");
  volSlider.value=String(Math.round(bkVolume*100));
  const tonAnzeigeAktualisieren=()=>{
    tonBtn.textContent=bkMuted?"🔇 Ton":"🔊 Ton";
    tonBtn.setAttribute("aria-pressed",bkMuted?"true":"false");
  };
  tonAnzeigeAktualisieren();
  tonBtn.addEventListener("click",()=>{
    bkMuted=!bkMuted; localStorage.setItem("bkMuted",bkMuted?"1":"0");
    tonAnzeigeAktualisieren(); bkLoopLautstaerkeAnwenden();
  });
  volSlider.addEventListener("input",()=>{
    bkVolume=Number(volSlider.value)/100; localStorage.setItem("bkVolume",String(bkVolume));
    bkLoopLautstaerkeAnwenden();
  });

  const tabs=[...document.querySelectorAll(".tab")];
  tabs.forEach(tb=>tb.addEventListener("click",()=>{
    tabs.forEach(o=>{const on=o===tb;o.setAttribute("aria-selected",on?"true":"false");
      // Spielbarkeit 23.11.: `.tab` ist eine allgemeine Klasse -- ein fremder Reiter ohne Panel (oder ein Panel, das die Huelle
      // nicht fuehrt) liess hier `null.hidden` werfen und brach die Schleife fuer die uebrigen Reiter ab.
      const panel=document.getElementById(o.getAttribute("aria-controls")||""); if(panel)panel.hidden=!on;});
    if(tb.id==="t2")reset();
  }));
  // TICKER/PROTOKOLL-REITER (Punkt 8, s. feed()): dasselbe Umschaltmuster wie die
  // Seiten-Reiter direkt darueber, nur fuer die zwei Listen im Ticker-Kasten -- und ohne
  // reset(), das Spiel laeuft beim Umschalten ungestoert weiter.
  const ftabs=[...document.querySelectorAll(".ftab")];
  ftabs.forEach(tb=>tb.addEventListener("click",()=>{
    ftabs.forEach(o=>{const on=o===tb;o.setAttribute("aria-selected",on?"true":"false");
      const panel=document.getElementById(o.getAttribute("aria-controls")); if(panel)panel.hidden=!on;});
    const ziel=document.getElementById(tb.getAttribute("aria-controls"));
    if(ziel)ziel.scrollTop=ziel.scrollHeight;
  }));

  function renderAll(){renderDbar();renderList();renderBoard();renderNutzwert();}
  mutatorenGrundzustand();
  zieheFormkarten(20260823);
  // BOOTSTRAP-AUFRUF VERSCHOBEN (Verdrahtung 11.11., s. Kommentar bei seiner neuen Stelle
  // ganz am Modulende): `reset()` baut hier synchron die Standarddisziplin ("tdm", s.
  // `let disc="tdm"` oben) -- seit TDM ueber `tdmGefecht()`/`tdmSchlagwechsel()` laeuft, braucht
  // dieser Bau Funktionen/Konstanten (mdffaZufall, mdffaMisch, bfPodPlatzierungAus, TDM_GEFECHT
  // u.a.), die TEXTLICH erst weiter unten im Modul stehen -- an DIESER Stelle waeren sie noch
  // in ihrer Temporal-Dead-Zone (`let`/`const`, kein `function`). Der Aufruf selbst steht
  // deshalb jetzt ganz am Ende der Datei, nach jeder Deklaration.
  // MESSFENSTER. Der Entwurf wird ueber das Verhalten beurteilt, nicht ueber Vermutungen —
  // und Verhalten sieht man nur, wenn man IN die Simulation schauen kann. Hier steht sie
  // schreibgeschuetzt zum Nachmessen bereit; das Spiel liest davon nichts.
  // SERIE. Ein einziger Kampf ist EIN Wuerfelwurf: der Seed steht fest, aber jede Aenderung
  // am Modell verschiebt die Zufallsfolge komplett, und dann vergleicht man Rauschen mit
  // Rauschen. Wer wissen will, ob jemand seinem Einsatzwert entspricht, muss ihn oefter
  // spielen lassen. Diese Schleife rechnet dieselbe Aufstellung mit n Saatkoernern durch,
  // ohne zu zeichnen, und liefert die Mittelwerte.
  function serieVon(d,n,zwang){
    planZwang=zwang||null;
    const summe={},alt={disc,U,pfeile,t,done,seed,freigabe};
    if(d)disc=d;
    let siege=0,dauer=0; const ergebnisse={}, messSumme={};
    for(let i=0;i<n;i++){
      // JE KAMPF EINE NEUE FORMKARTEN-ZIEHUNG.
      //
      // Vorher wurden die Karten EINMAL beim Laden der Seite gezogen und galten dann fuer
      // die ganze Serie. Damit mass eine Serie ueber 24 Kaempfe nicht 24 Ziehungen, sondern
      // eine Ziehung 24 Mal — und ein einziger unguenstiger Zug entschied alle 24 Ergebnisse
      // auf denselben Endstand. Genau das war zu sehen: "0:6 (24x)", nie etwas dazwischen.
      // Im Spiel gilt eine Karte fuer einen Spieltag, also gehoert sie hier an den Kampf.
      // JE KAMPF AUCH EINE NEUE MUTATOREN-ZIEHUNG.
      //
      // Fuer die Formkarten war das schon repariert, fuer die Mutatoren nicht: die wurden
      // EINMAL beim Laden gezogen und galten dann fuer alle 24 Kaempfe. Eine Serie mass
      // damit einen einzigen Zug vierundzwanzig Mal — und ob dieser eine Zug die eine oder
      // die andere Mannschaft traf, entschied die ganze Messung.
      //
      // Chris: "renegade ist n mutator wie jeder andere und bringt 6 score punkte und 0,3
      // PPs das bleibt auch weiter so". Die Mechanik stimmt also (`hits * 6` und
      // `hits * 0.3` in legacy-lineup-modifiers.ts; hier seit 29.09. als MUTATOR_ORGANISCH) — nur gilt
      // sie im Spiel JE SPIELTAG, genau wie die Formkarte. Also gehoert sie an den Kampf.
      zieheMutatoren(20260823+i*15485863);
      zieheFormkarten(20260823+i*104729);
      build(1337+i*7919);
      let g=0;
      while(!done&&g<120){ stepSimStumm(1/60); g+=1/60; }
      dauer+=t;
      // Skill-Kennzahlen ueber die ganze Serie sammeln — ein einzelner Kampf ist ein Wurf.
      for(const k in MESS){const a=messSumme[k]||(messSumme[k]={n:0,ziele:0,eng:0,bereit:0});
        a.n+=MESS[k].n;a.ziele+=MESS[k].ziele;a.eng+=MESS[k].eng;a.bereit+=MESS[k].bereit;}
      // TDM RESPAWNT (s. schalteAus/reviveUnit/TDM_RESPAWN_SEK oben): "live(seite).length"
      // ist am Spielende dort nur noch eine Momentaufnahme, wer GERADE respawnt — vorher war
      // das bitgleich mit "Ausschaltungen" (niemand kam zurueck), jetzt nicht mehr. Score ist
      // fuer TDM deshalb dieselbe Summe wie in finish() (u.st.ko je Seite), fuer Mini-DM/
      // Battlefield unveraendert die Zahl ausgeschalteter Gegner ueber die Ueberlebenden.
      const nJe=jeSeiteVon(disc);
      const punkteL=disc==="tdm"?U.filter(u=>u.side===0).reduce((s,u)=>s+u.st.ko,0):nJe-live(1).length;
      const punkteR=disc==="tdm"?U.filter(u=>u.side===1).reduce((s,u)=>s+u.st.ko,0):nJe-live(0).length;
      // TDM-HUD-FIX (27.09.): Sieg-Zaehlung ueber dieselbe kampfSieger()-Funktion wie
      // finish()/renderEndstand(), statt einem eigenen dritten `punkteL>punkteR`-Vergleich.
      // disc ist hier immer "tdm" (einziger Aufrufer: serie()/serieVon("tdm",...)), also
      // bitgleich zum bisherigen Vergleich — nur an einer statt drei Stellen gepflegt.
      if(kampfSieger()===0)siege++;
      const e=punkteL+":"+punkteR;
      ergebnisse[e]=(ergebnisse[e]||0)+1;
      const feld=[...U];
      for(const u of feld){
        const s=summe[u.n]||(summe[u.n]={n:u.n,seite:u.side,eig:u.eig,dmg:0,heal:0,verh:0,tank:0,ko:0,leist:0,tod:0});
        s.dmg+=u.st.dmg;s.heal+=u.st.heal;s.verh+=u.st.verh;s.tank+=u.st.tank;s.ko+=u.st.koAnteil;
        // `tod`/`totquote` bleibt "am Ende der Zeit gerade down" — fuer TDM unter Respawn ein
        // schwaecheres Signal als vorher (kein permanentes Ausscheiden mehr, s. oben), aber
        // nicht falsch: es zaehlt, wie oft der letzte Tod noch nicht respawnt war. Nicht
        // umgestellt auf u.st.tode (Todesanzahl je Spiel), um diese Runde auf die Format-
        // Korrektheit zu begrenzen, nicht auf eine neue Kennzahl.
        s.leist+=leistungVon(u,feld)||0; if(u.down)s.tod++;
      }
    }
    disc=alt.disc;U=alt.U;pfeile=alt.pfeile;t=alt.t;done=alt.done;seed=alt.seed;freigabe=alt.freigabe;
    mutatorenGrundzustand();
    zieheFormkarten(20260823);
    const gewaehlt=PLAN?PLAN.name:null; planZwang=null;
    return {disziplin:d||alt.disc,plan:gewaehlt,laeufe:n,skills:messSumme,ergebnisse:Object.entries(ergebnisse).sort((a,b)=>b[1]-a[1]),siegquote:Math.round(siege/n*100),dauer:Math.round(dauer/n),
      reihen:Object.values(summe).map(s=>({n:s.n,seite:s.seite,eig:s.eig,
        dmg:Math.round(s.dmg/n),heal:Math.round(s.heal/n),verh:Math.round(s.verh/n),
        tank:Math.round(s.tank/n),ko:+(s.ko/n).toFixed(2),leist:Math.round(s.leist/n),
        totquote:Math.round(s.tod/n*100)})).sort((a,b)=>b.leist-a.leist)};
  }

  const serie=(n,zwang)=>serieVon("tdm",n,zwang);

  // ZIELANSAGE, ABNAHME. Dasselbe Muster wie spieleBasketball(saat,fokusName) beim
  // Fokus-Doppeln: EIN Kampf headless durchgespielt, wahlweise mit einer vor dem ersten
  // Tick gesetzten Ansage — dieselbe eine Zustandsvariable, die auch der Klick setzt, nur
  // ohne Bedienung. Ohne `ansageName` bleibt KFOKUS null, und der Durchlauf ist Tick fuer
  // Tick der von vorher; genau das ist die Determinismus-Kontrolle.
  //
  // Gemessen wird in ZIELFRAMES: fuer jeden Tick und jeden lebenden eigenen Kaempfer, auf
  // wen er in diesem Moment zielt. Das ist die Groesse, die auch das Auge sieht (eine
  // Ziellinie je Kaempfer je Bild) — nicht Schaden, der noch von Wuerfen und Ruestung
  // abhaengt. Dazu je Gegner, wie viele Eigene GLEICHZEITIG auf ihm standen (Mittel und
  // Hoechstwert): das ist buchstaeblich die Zahl der zusammenlaufenden Linien und damit
  // das Abnahmekriterium fuer "man sieht das Fokusfeuer". Und eine Signatur des ganzen
  // Verlaufs, damit sich Bit-Gleichheit ohne Ansage nachweisen laesst statt behaupten.
  function zielansageLauf(saat,ansageName,d){
    const alt={disc,U,pfeile,t,done,seed,freigabe};
    if(d)disc=d;
    mutatorenGrundzustand(); zieheFormkarten(20260823);
    build(saat||1337);
    if(ansageName){
      const z=U.find(x=>x.side===1&&x.n===ansageName);
      if(z){ KFOKUS=z.id; KFOKUS_CD=KF_CD; }
    }
    const zielFrames=new Map();      // Name -> Summe der Zielframes
    const gleichzeitig=new Map();    // Name -> {summe, lebtFrames, max}
    let frames=0, g=0;
    // Eine billige, aber scharfe Signatur des Verlaufs: gerundete Positionen und Leben
    // aller Kaempfer, alle 30 Ticks. Zwei Laeufe mit derselben Signatur sind derselbe Kampf.
    const signatur=[];
    while(!done&&g<120){
      stepSimStumm(1/60); g+=1/60; frames++;
      const jetzt=new Map();
      for(const u of U){
        if(u.down||u.side!==0||!u.tgt)continue;
        zielFrames.set(u.tgt.n,(zielFrames.get(u.tgt.n)||0)+1);
        jetzt.set(u.tgt.n,(jetzt.get(u.tgt.n)||0)+1);
      }
      for(const f of U){
        if(f.side!==1||f.down)continue;
        const a=gleichzeitig.get(f.n)||(gleichzeitig.set(f.n,{summe:0,lebtFrames:0,max:0}),gleichzeitig.get(f.n));
        const n=jetzt.get(f.n)||0;
        a.summe+=n; a.lebtFrames++; if(n>a.max)a.max=n;
      }
      if(frames%30===0)signatur.push(U.map(u=>
        Math.round(u.x)+","+Math.round(u.y)+","+Math.round(u.hp)).join("|"));
    }
    const gezielt=[...zielFrames.entries()].sort((a,b)=>b[1]-a[1]);
    const gesamt=gezielt.reduce((a,[,v])=>a+v,0)||1;
    const erg={saat:saat||1337, disziplin:disc, ansage:ansageName||null,
      dauer:+t.toFixed(2), frames,
      lebendLinks:live(0).length, lebendRechts:live(1).length,
      zielAnteil:Object.fromEntries(gezielt.map(([n,v])=>[n,Math.round(v/gesamt*100)])),
      zielFrames:Object.fromEntries(gezielt),
      // Angreifer je Gegner, solange er lebte: Mittel und Hoechstwert.
      angreifer:Object.fromEntries([...gleichzeitig.entries()].map(([n,a])=>
        [n,{mittel:+(a.summe/Math.max(1,a.lebtFrames)).toFixed(2),max:a.max}])),
      signatur:signatur.join(";")};
    disc=alt.disc;U=alt.U;pfeile=alt.pfeile;t=alt.t;done=alt.done;seed=alt.seed;freigabe=alt.freigabe;
    mutatorenGrundzustand(); zieheFormkarten(20260823);
    return erg;
  }

  // MESSREIHE FUERS RENNEN. Dasselbe Prinzip wie serie() im Kampf: ein einzelnes Rennen
  // ist ein Wurf, keine Messung. Liefert je Laeufer die mittlere Platzierung und Zielzeit,
  // wie lange er im Windschatten hing, wie oft er einbrach, stolperte und tackelte.
  // WAS TREIBT DIE LEUTE AN? — die Messung zu Chris' Grundsatz.
  //
  // "Immer ueber die Diszi-Gewichtungen gehen, um zu schauen, was die Leute antreibt."
  // Die Matrix ist die Ansage, die Mechanik hat sie einzuloesen. Ob sie das tut, laesst
  // sich messen statt behaupten: einem Teilnehmer nacheinander EIN Attribut anheben und
  // sehen, wie viel besser er dadurch abschneidet.
  //
  // Das Ergebnis ist ein Einflussvektor ueber die zwoelf Attribute. Steht er quer zur
  // Disziplinmatrix, belohnt die Disziplin etwas anderes, als die Wertung bepreist —
  // genau der Fehler, der im TDM viermal aufgetreten ist.
  //
  // WARUM DAS HIER ALLGEMEIN STEHT. Es gibt zwanzig Disziplinen und bisher zwei Motoren.
  // Fuer die achtzehn uebrigen ist das die Abnahmebedingung: gebaut ist eine Disziplin
  // erst, wenn ihr Einflussvektor zur Matrix passt. Eine Messung, die nur Spurt kann,
  // waere fuer diesen Zweck wertlos gewesen — deshalb melden Motoren sich an, statt dass
  // die Messung sie kennt.
  //
  // Ein Motor muss vier Dinge koennen: einen Durchgang bauen, ihn zu Ende rechnen, sagen
  // wer mitmacht, und je Teilnehmer eine Zahl liefern, bei der GROESSER BESSER heisst.
  // Beim Rennen ist das die negative Platzierung, im Kampf die Leistung. Was "besser"
  // heisst, ist die einzige Entscheidung, die je Disziplin faellt.
  const MOTOREN={};
  // JEDE ARENA-DISZIPLIN MELDET SICH SELBST AN — wie die Bahnen weiter unten. Eine
  // Platzierung gibt es hier nicht; „besser" ist der ANTEIL AM GESAMTBEITRAG der Partie.
  //
  // ===================================================================================
  // WARUM HIER NICHT MEHR leistungVon() STEHT — der Grund, warum die Kampf-Disziplinen
  // ueber Monate zwischen 90 und 160 Pp festhingen, egal welches Rezept man schrieb.
  //
  // Bis hierher lieferte wert() die LEISTUNG: `beitrag / erwartet` mit
  // `erwartet = eigenerEinsatzwert / Summe aller Einsatzwerte * Gesamtbeitrag`. Der
  // Nenner ist also die EIGNUNG — und die Eignung ist nichts anderes als Attribut mal
  // Matrixgewicht, aufsummiert (calculateRawDisciplineScore). Gleichzeitig sorgt
  // aufEignung() dafuer, dass LP, ANG und VER GENAU PROPORTIONAL zur Eignung wachsen:
  // „die Rezepte geben die FORM, die Eignung gibt die MENGE".
  //
  // Beides zusammen ist ein Kurzschluss. Die Messung hebt ein Attribut, die Eignung
  // steigt um `plus x Gewicht / 100` (eigHebung), die Kampfkraft steigt proportional
  // mit — und der Nenner steigt im selben Zug. Der Quotient bleibt stehen. Was die
  // Messung dann noch sieht, ist nur der REST zweiter Ordnung: waechst der Beitrag ein
  // bisschen schneller oder langsamer als linear. Dieser Rest hat kein Vorzeichen, das
  // die Matrix kennt, und er ist klein gegen das Rauschen. Genau deshalb las jede
  // Kampfmessung dasselbe Muster: ein, zwei Attribute mit zufaellig positivem Rest
  // greifen ueber die Positiv-Normierung in einflussVon() den ganzen Anteil ab, alle
  // anderen klemmen auf 0 % — und zwar bevorzugt die mit HOHEM Matrixgewicht, weil bei
  // denen der Nenner am staerksten mitwaechst.
  //
  // Das erklaert rueckwirkend alle drei Ratlosigkeiten aus BATTLE_ARENA_UEBERGABE.md:
  // dass „welches Attribut dominiert, dreimal umgesprungen" ist (es war jedesmal
  // Rauschen), dass die TMP/AUS-Kappung die Zahl senkte, ohne den Kampf zu verbessern
  // (sie entfernte den letzten Rest Signal, uebrig blieb reines Rauschen), und dass
  // Mini-DM einmal 13,8 Pp las (ein Treffer der Streuung, kein Beweis).
  //
  // GEMESSEN, nicht argumentiert — Battlefield, n = 8, dieselbe Mechanik, dieselben
  // Rezepte, nur ein anderes wert():
  //
  //   leistungVon (Beitrag / Eignungserwartung)   158,9 Pp
  //   beitragVon  (absoluter Beitrag)              16,3 Pp
  //   Anteil am Gesamtbeitrag                      12,0 Pp
  //
  // Der Anteil gewinnt gegen den absoluten Beitrag, weil er die Laenge der Partie
  // herauskuerzt: wer staerker wird, beendet den Kampf frueher und teilt sich dann
  // WENIGER Gesamtschaden — beim absoluten Beitrag zieht dieser Nebeneffekt gegen das
  // Signal, beim Anteil nicht. Es ist dieselbe Wahl, die die Staffel schon einmal
  // getroffen hat (Teamzeit statt Platzierung, s. unten): Was „besser" heisst, ist die
  // einzige Entscheidung, die je Disziplin faellt — und im Kampf heisst es „wie viel
  // von dem, was auf dem Platz passiert ist, geht auf sein Konto".
  //
  // leistungVon() bleibt unveraendert und bleibt die ANZEIGE im Endstand („liefert er,
  // was sein Einsatzwert verspricht" — 100 % heisst wie erwartet). Als Anzeige ist die
  // Normierung richtig; als Massstab dafuer, ob die Matrix eingeloest wird, ist sie es
  // nicht, weil sie genau den Kanal herauskuerzt, den die Matrix beschreibt. Am Kampf
  // selbst aendert diese Zeile NICHTS: `MOTOREN[d].wert()` wird im ganzen Entwurf nur an
  // einer einzigen Stelle gelesen, naemlich in einflussVon(). Weder stepSim() noch
  // renderWertung() noch serieVon() haengen daran — die zeigen weiter leistungVon().
  //
  // ENDSTAND DIESER RUNDE, bei n=12 nachgemessen (Chris' Auftrag: TDM/Battlefield/Fechten
  // moeglichst unter 15 Pp):
  //
  //   Battlefield   12,0 Pp   — Rezept unangetastet, allein der Massstab hat es gebracht.
  //   Fechten       11,0 Pp   — Massstab + kleine Ausdauer-Korrektur (s. dort).
  //   TDM           54,2 Pp   — Massstab allein reicht nicht; Rezeptumbau half nicht (s.
  //                             ARENA_ART.tdm oben). Bleibt offen fuer eine naechste Runde.
  for(const ad of Object.keys(ARENA_ART)){
    MOTOREN[ad]={
      sichern:()=>({disc,U,pfeile,t,done,seed,freigabe,KP,kontaktSeed}),
      zurueck:(a)=>{disc=a.disc;U=a.U;pfeile=a.pfeile;t=a.t;done=a.done;seed=a.seed;freigabe=a.freigabe;KP=a.KP;if(a.kontaktSeed!=null)kontaktSeed=a.kontaktSeed;},
      vorher:()=>{disc=ad;},
      bau:(saat)=>{disc=ad; build(saat);},
      // BEST OF 3 (01.12.): die TDM-Serie dauert in Sim-Sekunden (drei Gefechte plus Tafeln) mehr als die 120 s, nach denen der Messlauf sonst abbricht; ohne den
      // hoeheren Deckel waere die Serie in disziplinProbe/einflussVon abgeschnitten. Ein einzelnes Gefecht (~45 s) erreicht den Deckel nie: bit-gleich zu vorher.
      lauf:()=>{let g=0; const deckel=ad==="tdm"?400:120; while(!done&&g<deckel){ stepSimStumm(1/60); g+=1/60; }},
      namen:()=>U.map(u=>u.n),
      wert:()=>{const g=U.reduce((a,x)=>a+beitragVon(x),0)||1,o={};
        for(const u of U)o[u.n]=beitragVon(u)/g*100; return o;}
    };
  }

