  // ==================== ZEITFAHREN: SCHWAECHE, RUFE, JUBEL (29.12., nur Anzeige) ====================
  // "Kein Zahlen-gehen-hoch: ein echter Wettkampf mit Entscheidungen, Fehlern, Schwaeche." Alles hier liest nur vorhandene Rechenwerte (reserve/reserveMax, leer, Verletzung,
  // Beziehung zfBz*, Persoenlichkeit, Anweisung, R7-Gruppen, Zieleinlauf) und zeichnet. Zustaende nur in WeakMaps je Rennen, kein rr(), nichts am Laeuferobjekt; im
  // Messlauf (stumm) passiert gar nichts. Der Wurf/Kontakt/Tempo der Rechnung bleibt unberuehrt.
  const ZF_SW=Object.freeze({muede:0.45, ende:0.15, zurueck:0.05, rufS:1.8, rufPause:0.6, rufMerken:6, einbruchS:3.0, einbruchMax:4, einbruchBis:0.92, jubelMs:3600, ueberholM:3, teamM:2.5, satzS:4.0});
  // Stufe aus Kraftrest (0 frisch, 1 muede: Atem und Schweiss, 2 am Ende: vorgebeugt und wankend, 3 eingebrochen). `alt` = letzte Stufe (Hysterese: kein Flackern an der Schwelle).
  function zfSwStufeVon(rf,leer,alt){
    if(leer)return 3;
    const h=ZF_SW.zurueck, a=alt||0;
    if(rf<ZF_SW.ende||(a>=2&&rf<ZF_SW.ende+h))return 2;
    if(rf<ZF_SW.muede||(a>=1&&rf<ZF_SW.muede+h))return 1;
    return 0;
  }
  // ---- Rufe: je Lage mehrere kurze Varianten; "hart" (Draufgaenger, Duellant, Opportunist), "treu" (Beschuetzer, Bollwerk), "still" (Schleicher)
  const ZF_SW_TON=Object.freeze({draufgaenger:"hart",duellant:"hart",opportunist:"hart",beschuetzer:"treu",bollwerk:"treu",schleicher:"still"});
  const ZF_SW_SPRUCH=Object.freeze({
    freund:Object.freeze({hart:["Bleib dran, verdammt!","Komm schon, {n}!","Nicht nachlassen!","Beiß dich fest!","Los, beweg dich!"], treu:["Bleib bei mir!","Ich hab dich, {n}.","Wir schaffen das!","Häng dich rein, {n}!","Du bist nicht allein!"], still:["Komm mit.","Dranbleiben.","Noch ein Stück.","Ruhig, {n}. Weiter."]}),
    hilfe:Object.freeze({hart:["Hoch mit dir!","Steh auf, {n}!","Bleib nicht liegen!","Komm hoch!"], treu:["Ich zieh dich, {n}!","Gib mir die Hand!","Keiner bleibt zurück!","Komm hoch, {n}!"], still:["Hand her.","Weiter, {n}.","Ich hab dich.","Komm."]}),
    schub:Object.freeze({hart:["Komm, ich schieb dich!","Los, ich schieb!","Beine hoch, {n}!","Weiter, ich helf dir!"], treu:["Komm, ich schieb dich!","Ich hab dich, {n}!","Zusammen, {n}!","Lass mich schieben!"], still:["Ich schieb.","Komm, {n}.","Weiter so.","Ich helf."]}),
    schubRivale:Object.freeze({hart:["Nur dieses eine Mal!","Heute helf ich dir, {n}!","Gewöhn dich nicht dran!","Los, bevor ich es bereue!"], treu:["Nur dieses eine Mal!","Komm, ich schieb dich!","Fürs Team, {n}!","Heute helf ich dir."], still:["Nur dieses eine Mal.","Fürs Team.","Los, {n}.","Ausnahmsweise."]}),
    hilfeRivale:Object.freeze({hart:["Nur dieses eine Mal!","Hoch mit dir, {n}!","Gewöhn dich nicht dran!","Los, bevor ich es bereue!"], treu:["Nur dieses eine Mal!","Gib mir die Hand!","Fürs Team, {n}!","Komm hoch, {n}!"], still:["Nur dieses eine Mal.","Hand her.","Fürs Team.","Ausnahmsweise."]}),
    rivale:Object.freeze({hart:["Zu langsam!","Heute nicht!","Aus dem Weg!","Schau mir nach!","Bleib du hinten, {n}!"], treu:["Nicht mit mir, {n}!","Du kommst nicht vorbei!","Heute nicht.","Dich häng ich ab, {n}!"], still:["Zu spät.","Adieu, {n}.","Schon vorbei.","Mach’s gut, {n}."]}),
    eigen:Object.freeze({hart:["Ich mach mein Ding!","Spar dir die Ansage!","Ich mach, was ich will!","Nicht mit mir!"], treu:["Ich mach mein Ding!","Vertraut mir!","Ich weiß es besser!","Lasst mich!"], still:["Ich mach mein Ding.","Mein Weg.","Nein.","Heute anders."]}),
    team:Object.freeze({hart:["In meinen Windschatten!","Hinter mich, {n}!","Ich nehm den Wind!","Klemm dich dran!"], treu:["In meinen Windschatten!","Ich zieh dich, {n}.","Spar deine Kraft!","Komm hinter mich!"], still:["Häng dich rein.","Komm mit, {n}.","Ich führ.","Bleib hinter mir."]}),
  });
  // Deterministisch aus Saat, Fahrer und Zeit; dieselbe Zeile nicht zweimal kurz hintereinander (`zuletzt`, neueste hinten).
  function zfSwSpruch(art,persKey,zahl,zuletzt){
    const liste=ZF_SW_SPRUCH[art][ZF_SW_TON[persKey]||"hart"];
    let i=Math.floor(zahl*liste.length)%liste.length;
    for(let k=0;k<liste.length&&zuletzt.includes(liste[i]);k++)i=(i+1)%liste.length;
    return liste[i];
  }
  const zfSwRn=new WeakMap(), zfSwZ=new WeakMap();   // Rennen (Schluessel LAEUFER) und Laeufer
  function zfSwRennen(){ let R=zfSwRn.get(LAEUFER); if(!R){ R={ruf:null,sperre:0,zuletzt:[],satz:null,einbruch:null,gemeldet:new Set(),jubel:null,jubelFertig:false,vorn:new Map(),gesagt:new Set()}; zfSwRn.set(LAEUFER,R); } return R; }
  function zfSwVon(u){ let z=zfSwZ.get(u); if(!z){ z={stufe:0,leer:false,ziel:null,hopp:0}; zfSwZ.set(u,z); } return z; }
  const zfSwStufe=(u)=>zfSwVon(u).stufe;
  const zfSwSek=()=>rennT/Math.max(1e-6,zfSimVon(1));   // Anzeige-Sekunden
  // EINBRUCH-SZENE: selten und wichtig. Je Laeufer einmal je Etappe, hoechstens ZF_SW.einbruchMax je Etappe, nie ab 92 % der Strecke; die ersten zwei Plaetze im Kontingent
  // gehen an die vorderen sechs, die uebrigen nur noch an die Spitze (Rang ab 0, -1 = nicht in der Wertung).
  function zfSwEinbruchErlaubt(rang,pos,anzahl){
    return rang>=0&&pos<ZF_SW.einbruchBis&&anzahl<ZF_SW.einbruchMax&&rang<(anzahl<2?6:3);
  }
  const ZF_SW_EINBRUCH=Object.freeze([" bricht ein: die Kraft ist weg"," ist leer: die Beine machen nicht mehr mit"," geht die Puste aus: jetzt wird es zäh"]);
  // Die Szene laeuft nur, solange gerannt wird: nach dem Ziel (dann steht rennT) und ab 92 % ist sie vorbei.
  function zfSwEinbruchLaeuft(e,u,jetzt,aus){
    return !!(e&&u&&!aus&&e.id===u.id&&jetzt<e.bis&&u.fertig==null&&!u.raus&&(u.pos||0)<ZF_SW.einbruchBis);
  }
  // Merkt den Einbruch vor (true = Szene gestartet): nie zweimal je Laeufer, nie ueber eine noch laufende Szene.
  function zfSwEinbruchMerken(R,u,rang,jetzt,dauer,wahl){
    if((R.einbruch&&jetzt<R.einbruch.bis)||R.gemeldet.has(u.id)||!zfSwEinbruchErlaubt(rang,u.pos||0,R.gemeldet.size))return false;
    const t=u.n+ZF_SW_EINBRUCH[Math.abs(wahl+R.gemeldet.size)%ZF_SW_EINBRUCH.length];   // chaNamenZahl kann negativ sein (sonst "undefined" in der Zeile)
    R.gemeldet.add(u.id); R.einbruch={id:u.id,n:u.n,t,bis:jetzt+dauer};
    return true;
  }
  // Ein Ruf: nur einer gleichzeitig (1,8 s) und kurze Pause danach; `grund` ist der Klartextsatz unten, wenn der Rufer gefilmt wird.
  function zfSwRuf(u,o,art){
    if(stumm||!u||u.fertig!=null||u.raus)return false;
    const R=zfSwRennen();
    // Wer hilft, ruft helfend: ein noch laufender Spott desselben Paars weicht dem Zuruf zur Handlung
    const helfend=art==="schub"||art==="schubRivale"||art==="hilfe"||art==="hilfeRivale";
    const spott=helfend&&R.ruf&&R.ruf.art==="rivale"&&(R.ruf.u===u||R.ruf.u===o||R.ruf.o===u||R.ruf.o===o);
    if(!spott&&((R.ruf&&rennT<R.ruf.bis)||rennT<R.sperre))return false;
    const zahl=kernHash(zfRfSaat0,chaNamenZahl(u.n),Math.floor(rennT*10)+art.length*97);
    const roh=zfSwSpruch(art,zfBzPers(u).key,zahl,R.zuletzt), t=roh.replace("{n}",o?o.n:"");
    R.zuletzt.push(roh); if(R.zuletzt.length>ZF_SW.rufMerken)R.zuletzt.shift();
    R.ruf={u,o:o||null,art,t,t0:rennT,bis:rennT+zfSimVon(ZF_SW.rufS),gesehen:false}; R.sperre=R.ruf.bis+zfSimVon(ZF_SW.rufPause);
    const n=o?o.n:"";
    R.satz={id:u.id,bis:rennT+zfSimVon(ZF_SW.satzS),t:art==="eigen"?"Eigensinnig: "+u.n+" fährt gegen die Anweisung los":art==="rivale"?"Rivalen: "+u.n+" geht an "+n+" vorbei":art==="team"?"Teamarbeit: "+u.n+" führt für "+n:art==="hilfe"?"Freunde: "+u.n+" hilft "+n+" auf":art==="hilfeRivale"?"Rivalen: "+u.n+" hilft "+n+" auf":art==="schub"?"Freunde: "+u.n+" schiebt "+n+" an":art==="schubRivale"?"Rivalen: "+u.n+" schiebt "+n+" an":"Freunde: "+u.n+" hält "+n+" bei der Stange"};
    return true;
  }
  // Der Ruf passt zur Handlung: wer anschiebt oder aufhilft, ruft helfend (auch unter Rivalen); Spott nur, wenn niemand hilft.
  function zfSwRufArt(art,w){
    if(art==="anschieben")return w<0?"schubRivale":"schub";
    if(art==="hilfe")return w<0?"hilfeRivale":"hilfe";
    return w<0?"rivale":"freund";
  }
  // Aus zfBzMelde (61-12): eine Beziehungs-Lage wurde gerade gerechnet (Kontakt, Mitgehen, Abloesung ...). Freunde rufen, Rivalen spotten.
  function zfSwBeziehung(a,b,art,w){
    if(art==="sturz"||art==="raus"||art==="abprall")return;   // Stoss und Sturz haben ihre eigene Meldung
    zfSwRuf(a,b,zfSwRufArt(art,w));
  }
  // Schritt (64-06, stepZeitfahren): Stufen, Einbruch-Moment, Zieleinlauf, Ueberholen unter Rivalen, Fuehren fuer den Mitspieler.
  function zfSwSchritt(){
    if(stumm||!zfIso()||!LAEUFER.length)return;
    const R=zfSwRennen(), M=zfKoMeter(), faehrt=[];
    for(const u of LAEUFER){
      const z=zfSwVon(u), rf=u.reserveMax>0?Math.max(0,u.reserve/u.reserveMax):1;
      if(u.fertig!=null){ if(!z.ziel)z.ziel={rf,leer:!!u.leer,stufe:z.stufe,t:rennT}; continue; }
      if((u.startT||0)>rennT||u.raus)continue;
      z.stufe=zfSwStufeVon(rf,!!u.leer,z.stufe); faehrt.push(u);
      if(u.leer&&!z.leer&&bahnFokusAuto){
        zfSwEinbruchMerken(R,u,bahnRangliste().reihe.findIndex((x)=>x.id===u.id),rennT,zfSimVon(ZF_SW.einbruchS),chaNamenZahl(u.n));
      }
      // Wer nach einem gezeigten Einbruch wieder Luft hat (64-02), bekommt den Satz dazu
      else if(!u.leer&&z.leer&&R.gemeldet.has(u.id))R.satz={id:u.id,bis:rennT+zfSimVon(ZF_SW.satzS),t:u.n+" fängt sich wieder"};
      z.leer=!!u.leer;
    }
    // Rivalen: wer gerade an einem Rivalen in unmittelbarer Naehe vorbeizieht
    for(let i=0;i<faehrt.length;i++)for(let j=i+1;j<faehrt.length;j++){
      const a=faehrt[i], b=faehrt[j], key=a.id*64+b.id, s=a.pos>b.pos?1:-1, alt=R.vorn.get(key); R.vorn.set(key,s);
      if(alt!=null&&alt!==s&&Math.abs(a.pos-b.pos)*M<=ZF_SW.ueberholM&&!zfEtikVerdraengt(a)&&!zfEtikVerdraengt(b)&&zfBzPaarWert(a,b)<0)zfSwRuf(s>0?a:b,s>0?b:a,"rivale");
    }
    // Teamspieler fuehrt fuer den Kapitaen (R7-Gruppen): einmal je Fahrer und Etappe
    const gruppen=zfRfR7Feld();
    if(gruppen)for(const g of gruppen){
      const f=g.mitglieder[0]; if(!f||!f.fuehrt)continue;
      const u=LAEUFER.find((x)=>x.id===f.id); if(!u||R.gesagt.has(u.id)||ZF_SW_TON[zfBzPers(u).key]!=="treu")continue;
      const hinten=g.mitglieder.slice(1).map((m)=>LAEUFER.find((x)=>x.id===m.id)).filter((o)=>o&&o.seite===u.seite&&(u.pos-o.pos)*M<=ZF_SW.teamM);
      const ziel=hinten.find((o)=>{ const r=zfRolleVon(o); return r&&r.kap; })||hinten[0];
      if(ziel&&zfSwRuf(u,ziel,"team"))R.gesagt.add(u.id);
    }
    // Etappensieger: im Massenstart der Erste an der Linie, im Einzelstart der Schnellste, sobald alle im Ziel sind
    if(!R.jubelFertig){
      let s=null;
      if(zfRfGridAn())s=rennFertig[0]||null;
      else if(LAEUFER.every((u)=>u.fertig!=null||u.raus))s=bahnRangliste().reihe[0]||null;
      if(s&&!s.raus){ R.jubelFertig=true; R.jubel={id:s.id,n:s.n,ms:jetztMs()}; if(bahnFokusAuto)bahnFokus=s.id; }
    }
  }
  // Regie (64-06): der Einbrechende bekommt eine eigene Einstellung von gut drei Sekunden. Regel 2.5: schneidet gewoehnliche Lagen ab, nie einen Zieleinlauf.
  function zfSwRegie(fahrende){
    const R=zfSwRn.get(LAEUFER);
    if(R&&R.jubel&&zfSwJubelAktiv())return {id:R.jubel.id,duell:null,regel:2.5,art:"jubel",grund:R.jubel.n+" gewinnt die Etappe"};   // der Sieger bleibt im Bild, solange er jubelt
    const e=R&&R.einbruch; if(!e||!zfSwEinbruchLaeuft(e,fahrende.find((u)=>u.id===e.id),rennT,done))return null;
    return {id:e.id,duell:null,regel:2.5,art:"einbruch",grund:e.t};
  }
  const zfSwJubelAktiv=()=>{ const R=zfSwRn.get(LAEUFER); return !!(R&&R.jubel&&jetztMs()-R.jubel.ms<ZF_SW.jubelMs); };
  const zfSwJubelAuf=(id)=>{ const R=zfSwRn.get(LAEUFER); return !!(R&&R.jubel&&R.jubel.id===id&&zfSwJubelAktiv()); };
  const zfSwEinbruchAuf=(id)=>{ const R=zfSwRn.get(LAEUFER); return !!R&&zfSwEinbruchLaeuft(R.einbruch,LAEUFER.find((u)=>u.id===id),rennT,done); };
  // Klartextsatz (61-09) fuer den Gefilmten: Grund statt nur Stand. Leer = der bisherige Satz.
  function zfSwSatz(u){
    const R=zfSwRn.get(LAEUFER); if(!R||!u)return "";
    if(R.jubel&&R.jubel.id===u.id&&zfSwJubelAktiv())return R.jubel.n+" gewinnt die Etappe";
    if(zfSwEinbruchLaeuft(R.einbruch,u,rennT,done))return R.einbruch.t;
    if(!done&&R.satz&&R.satz.id===u.id&&rennT<R.satz.bis)return R.satz.t;
    if(zfSwHumpelt(u))return "Verletzt: "+u.n+" humpelt weiter";
    return "";
  }
  const zfSwHumpelt=(u)=>u.fertig==null&&!u.raus&&(u.startT||0)<=rennT&&momentVerletzt.has(u.n)&&!zfVmStuerzt(u);
  // ---- KOERPERHALTUNG (65-02): Zusatz-Winkel und Stauchung um den Fusspunkt. `bl` = Blickrichtung im Bild (zfIsoBlick), damit "vorgebeugt" immer in Laufrichtung ist.
  // Wanken ist eine Drehung um die Fuesse (kein Rutschen); der humpelnde Schritt sackt auf einem Bein ab und haengt im Schrittzyklus.
  function zfSwHaltung(u,blTx,sk){
    const z=zfSwVon(u), dir=blTx>0.25?1:(blTx<-0.25?-1:0), T=zfSwSek();
    const aus={w:0,h:1,dy:0,phase:0};
    if(u.fertig!=null){
      const e=z.ziel, R=zfSwRn.get(LAEUFER);
      if(R&&R.jubel&&R.jubel.id===u.id){ const a=(jetztMs()-R.jubel.ms)/ZF_SW.jubelMs; if(a<1)aus.dy=-Math.abs(Math.sin(a*6*3.14159))*11*sk; return aus; }
      if(e&&(e.leer||e.rf<ZF_SW.ende)){ const atem=Math.sin(T*3.6+u.id); aus.w=(dir||1)*0.24; aus.h=0.84+atem*0.015; }
      return aus;
    }
    if((u.startT||0)>rennT||u.raus)return aus;
    const st=z.stufe;
    aus.w=dir*[0,0.04,0.2,0.3][st]; aus.h=[1,0.99,0.93,0.88][st];
    if(st>=2){ const wanken=Math.sin(T*3.1+u.id*1.7); aus.w+=wanken*(st===3?0.10:0.065); }
    if(zfSwHumpelt(u)){
      const p=((u.vizSchritt%1)+1)%1, absacken=p<0.5?Math.sin(p*6.28318):0;
      aus.dy+=absacken*4*sk; aus.w+=absacken*0.11*(dir||1); aus.phase=Math.sin(p*6.28318)*0.13;
    }
    return aus;
  }
  // ---- ATEM, SCHWEISS, RUF: je Figur vormerken (65-02), nach allen Figuren zeichnen
  const zfSwListe=[];
  function zfSwMarke(u,x,y,sk,arg,blTx){ zfSwListe.push({u,x,y,sk,arg,blTx}); }
  let zfSwHover=null, zfSwHoerer=false;
  function zfSwVerdrahten(){
    if(zfSwHoerer||!cv||!cv.addEventListener)return; zfSwHoerer=true;
    cv.addEventListener("mousemove",(ev)=>{
      const r=cv.getBoundingClientRect(); if(!r.width||!r.height){ zfSwHover=null; return; }
      const mx=(ev.clientX-r.left)*(W/r.width), my=(ev.clientY-r.top)*(H/r.height), fig=64*zfIsoFigur();
      const t=zfSwListe.length?zfSwListe:zfSwTreffer;
      const q=t.find((m)=>Math.abs(mx-m.x)<fig*0.3&&my<m.y+20&&my>m.y+16-fig);
      zfSwHover=q?q.u.id:null;
    });
    cv.addEventListener("mouseleave",()=>{ zfSwHover=null; });
  }
  let zfSwTreffer=[];
  // Gemessenes Mass der Figur in Sprite-Einheiten (dasselbe Zeichen-Argument wie 65-02 an eine kleine Messleinwand): h Hoehe ueber dem Anker, l/r Breite, hl/hr Kopfbreite.
  // Duenne Spitzen (Sense, Stab) zaehlen nicht als Kopf: die Kopfzeile beginnt erst bei mindestens 8 belegten Bildpunkten. Je Laeufer gemerkt und selten erneuert.
  const zfSwMassMerk=new WeakMap();
  let zfSwMessCv=null;
  function zfSwMass(q){
    let m=zfSwMassMerk.get(q.u); const jetzt=jetztMs();
    if(m&&jetzt-m.ms<300)return m;
    m={ms:jetzt,h:36.5,l:-12,r:12,hl:-9,hr:9};
    try{
      const B=192, anker=150;
      if(!zfSwMessCv){ zfSwMessCv=document.createElement("canvas"); zfSwMessCv.width=B; zfSwMessCv.height=B; }
      const cx=zfSwMessCv.getContext("2d",{willReadFrequently:true}); cx.setTransform(1,0,0,1,0,0); cx.clearRect(0,0,B,B); cx.imageSmoothingEnabled=false;
      zeichneSprite(cx,{...(q.arg||q.u),x:B/2,y:anker},B/2,anker,false);
      const px=cx.getImageData(0,0,B,B).data; let oben=-1, kopf=-1, l=B, r=0, hl=B, hr=0;
      for(let y=0;y<B;y++){
        let n=0, a=B, b=0;
        for(let x=0;x<B;x++)if(px[(y*B+x)*4+3]>60){ n++; if(x<a)a=x; b=x; }
        if(!n)continue;
        if(oben<0)oben=y; if(kopf<0&&n>=8)kopf=y;
        l=Math.min(l,a); r=Math.max(r,b);
        if(kopf>=0&&y<kopf+12){ hl=Math.min(hl,a); hr=Math.max(hr,b); }
      }
      if(oben>=0){ m.h=anker-(kopf<0?oben:kopf); m.l=l-B/2; m.r=r+1-B/2; if(hr>hl){ m.hl=hl-B/2; m.hr=hr+1-B/2; } }
    }catch(err){}
    zfSwMassMerk.set(q.u,m); return m;
  }
  // VERDECKUNG: steht eine groessere oder nahe Figur VOR einem gemeinten Laeufer (Namensschild sichtbar), wird sie weich durchsichtig (0,45; sind beide gemeint 0,7).
  // Ziel je Bild aus der Zeichenreihenfolge (spaeter = vorne), 65-02 zieht die Deckkraft im naechsten Bild in etwa 0,25 s dorthin.
  const zfSwDeckMerk=new WeakMap();
  function zfSwVerdeckt(h,v){   // h = hinten, v = vorne; Rechtecke {x0,x1,y0,y1}
    const bx=Math.min(h.x1,v.x1)-Math.max(h.x0,v.x0), by=Math.min(h.y1,v.y1)-Math.max(h.y0,v.y0);
    return bx>0.3*(h.x1-h.x0)&&by>0.25*(h.y1-h.y0);
  }
  function zfSwVerdeckungZiele(liste){
    const kasten=liste.map((q)=>{ const m=zfSwMass(q), s=q.sk; return {x0:q.x+m.l*s,x1:q.x+m.r*s,y0:q.y+16-(16+m.h)*s,y1:q.y+16}; });
    const gemeint=liste.map((q)=>q.u.fertig==null||zfSwJubelAuf(q.u.id)?zfIsoImBlick(q.u):false);
    for(let j=0;j<liste.length;j++){
      let ziel=1;
      for(let i=0;i<j;i++)if(gemeint[i]&&zfSwVerdeckt(kasten[i],kasten[j])){ ziel=gemeint[j]?0.7:0.45; break; }
      let d=zfSwDeckMerk.get(liste[j].u); if(!d){ d={a:1,ziel:1,ms:jetztMs()}; zfSwDeckMerk.set(liste[j].u,d); }
      d.ziel=ziel;
    }
  }
  function zfSwDeckkraft(u){
    const d=zfSwDeckMerk.get(u); if(!d)return 1;
    const jetzt=jetztMs(), schritt=Math.max(0,Math.min(250,jetzt-d.ms))/250*0.55; d.ms=jetzt;
    d.a=d.a>d.ziel?Math.max(d.ziel,d.a-schritt):Math.min(d.ziel,d.a+schritt);
    return d.a;
  }
  function zfSwPost(textF){
    zfSwVerdrahten();
    const R=zfSwRennen(), T=zfSwSek(), liste=zfSwListe.splice(0,zfSwListe.length);
    zfSwTreffer=liste;
    zfSwVerdeckungZiele(liste);
    ctx.save();
    for(const q of liste){
      const u=q.u, z=zfSwVon(u), s=q.sk, dir=q.blTx<-0.25?-1:1;
      const fertig=u.fertig!=null, erschoepftImZiel=fertig&&z.ziel&&(z.ziel.leer||z.ziel.rf<ZF_SW.ende)&&rennT-z.ziel.t<zfSimVon(12);
      const st=fertig?(erschoepftImZiel?2:0):((u.startT||0)>rennT||u.raus?0:z.stufe);
      if(st<1)continue;
      const kopf=(st>=2?24:28)*s;
      // ATEM: kleine Woelkchen VOR dem Mund (neben dem Kopf in Blickrichtung, nie auf dem Gesicht), stossweise mit Pausen; nur ganz Erschoepfte und der Gefilmte
      if(st>=3||u.id===bahnFokus){
        const m=zfSwMass(q), hal=zfSwHaltung(u,q.blTx,s), hy=(16+m.h-11)*s;
        const mx=q.x+(dir>0?m.hr:m.hl)*s+Math.sin(hal.w)*hy, my=q.y+16-hy*hal.h+hal.dy;
        const takt=(((T*(st>=2?1.0:0.75)+u.id*0.37)%1)+1)%1;
        for(let k=0;k<2;k++){
          const p=(takt-k*0.14)/0.42; if(p<0||p>1)continue;
          ctx.globalAlpha=(1-p)*(st>=2?0.9:0.7);
          ctx.fillStyle="#eef4fa"; ctx.strokeStyle="rgba(40,50,70,.5)"; ctx.lineWidth=Math.max(1,0.35*s);
          ctx.beginPath(); ctx.arc(mx+dir*(3+p*10)*s,my-p*3*s,(1.1+p*2.1)*s,0,6.283); ctx.fill(); ctx.stroke();
        }
      }
      const tropfen=st>=3?3:st;
      for(let k=0;k<tropfen;k++){
        const f=(((T*0.9+k*0.43+u.id*0.61)%1)+1)%1, sx=q.x-dir*(6+k*5)*s*(k%2?-1:1), sy=q.y+16-(kopf+14*s)+f*16*s;
        ctx.globalAlpha=1-f; ctx.fillStyle="#8fd0ff"; ctx.strokeStyle="#1c4670"; ctx.lineWidth=Math.max(0.8,0.3*s);
        ctx.beginPath(); ctx.moveTo(sx,sy-3.2*s); ctx.quadraticCurveTo(sx+1.9*s,sy,sx,sy+1.4*s); ctx.quadraticCurveTo(sx-1.9*s,sy,sx,sy-3.2*s); ctx.fill(); ctx.stroke();
      }
    }
    ctx.restore();
    zfSwJubelZeichnen(liste);
    zfSwRufZeichnen(liste,textF);
  }
  function zfSwJubelZeichnen(liste){
    const R=zfSwRn.get(LAEUFER); if(!R||!R.jubel||!zfSwJubelAktiv())return;
    const q=liste.find((m)=>m.u.id===R.jubel.id); if(!q)return;
    const a=(jetztMs()-R.jubel.ms)/ZF_SW.jubelMs, s=q.sk;
    ctx.save();
    zeichneFxBild("fx_konfetti",q.x,q.y+16-48*s,(a*2.2)%1,null,Math.max(1,s*1.3));
    const farben=["#ffd23a","#ff6a5a","#6ad0ff","#7fe07f","#f4f0e0"];
    for(let i=0;i<44;i++){
      const h=kernHash(i,q.u.id,11), h2=kernHash(i,q.u.id,23), f=((a*2.4+h2)%1);
      ctx.globalAlpha=1-f*0.6; ctx.fillStyle=farben[i%farben.length];
      ctx.fillRect(q.x+(h-0.5)*70*s+Math.sin(f*9+i)*4*s,q.y+16-(74-f*60)*s,4.2*s,2.6*s);
    }
    ctx.restore();
  }
  // Platz der Ruf-Blase (rein rechnend, testbar): `etik` = schon belegte Rechtecke, `k` = Kopf {x,kopfL,kopfR,top,fuss,mundY}. Das eigene Namensschild ist das Rechteck ueber
  // dem Laeufer; die Blase beginnt seitlich davon, der Stiel laeuft unter dessen Unterkante zum Kopf.
  function zfSwBlasenPlatz(etik,k,w,h,wunsch,breite,hoehe){
    const schild=etik.filter((o)=>o.x0<k.x&&o.x1>k.x&&o.y0<k.mundY&&o.y1>k.top-3*h);
    const stielY=Math.max(k.mundY,...schild.map((o)=>o.y1+11));
    const frei=(r)=>r.x0>=6&&r.x0+w<=breite-6&&r.y0>=ZF_ETIK_OBEN&&r.y0+h<=hoehe-60&&!etik.some((o)=>r.x0<o.x1&&r.x0+w>o.x0&&r.y0<o.y1&&r.y0+h>o.y0);
    const an=(seite,dy)=>({seite,stielY,y0:stielY-h/2+dy,x0:seite>0?Math.max(k.kopfR+22,...schild.map((o)=>o.x1+10)):Math.min(k.kopfL-22,...schild.map((o)=>o.x0-10))-w});
    for(const dy of [0,h*0.8,-h*0.8,h*1.6])for(const seite of [wunsch,-wunsch]){ const r=an(seite,dy); if(frei(r))return r; }
    const r=an(k.x>breite/2?-1:1,0); r.x0=Math.max(6,Math.min(breite-6-w,r.x0)); return r;
  }
  function zfSwRufZeichnen(liste,textF){
    const R=zfSwRennen(), r=R.ruf; if(!r||rennT>=r.bis||rennT<r.t0)return;
    if(r.art!=="eigen"&&zfZrNahFrisch(r.u)){ R.ruf=null; R.sperre=0; R.satz=null; return; }   // Zuruf hat Vorrang: keine widersprechende Blase daneben
    const q=liste.find((m)=>m.u.id===r.u.id);
    const drin=q&&q.x>20&&q.x<W-20&&q.y>60&&q.y<H-60;
    if(!drin){ if(!r.gesehen){ R.ruf=null; R.sperre=0; R.satz=null; } return; }   // Sprecher nicht im Bild: kein Ruf (der Platz wird frei)
    r.gesehen=true;
    const rest=(r.bis-rennT)/(r.bis-r.t0), m=zfSwMass(q), s=q.sk, top=q.y+16-(16+m.h)*s;
    ctx.save(); ctx.textAlign="center"; ctx.textBaseline="middle";
    const fs=Math.max(20,Math.round(H*0.033)); ctx.font="800 "+fs+"px "+ZF_SCHRIFT;
    const w=Math.ceil(ctx.measureText(r.t).width)+fs, h=Math.round(fs*1.5);
    // Die Blase steht SEITLICH neben dem Kopf (abgewandt von der Blickrichtung zuerst, dort ist kein Atem) und neben dem Namensschild: der Stiel kreuzt weder Schild noch Gesicht
    const pl=zfSwBlasenPlatz(zfEtik,{x:q.x,kopfL:q.x+m.hl*s,kopfR:q.x+m.hr*s,top,fuss:q.y+16,mundY:top+11*s},w,h,q.blTx<-0.25?1:-1,W,H);
    const x0=pl.x0, y0=pl.y0, cx=x0+w/2;
    zfEtik.push({x0,x1:x0+w,y0,y1:y0+h});
    const rand=r.art==="rivale"?"#ff6a58":r.art==="eigen"?"#e8b33c":"#8fe0a0";
    ctx.globalAlpha=rest<0.2?rest*5:1;
    ctx.fillStyle="rgba(12,14,22,.94)"; ctx.strokeStyle=rand; ctx.lineWidth=2.4;
    zfRundRechteck(x0,y0,w,h,h/2.4); ctx.fill(); ctx.stroke();
    const kante=pl.seite>0?x0+1:x0+w-1, zx=(pl.seite>0?q.x+m.hr*s:q.x+m.hl*s)+pl.seite*3, sy=Math.max(y0+h*0.3,Math.min(y0+h*0.7,pl.stielY));
    ctx.beginPath(); ctx.moveTo(kante,sy-8); ctx.lineTo(zx,pl.stielY); ctx.lineTo(kante,sy+8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle="#f8f2e2"; textF.call(ctx,r.t,cx,y0+h/2+1);
    ctx.restore();
  }
  // Sonde (nur Messung/Aufnahme)
  function zfSwStand(qa){
    if(qa&&qa.humpeln)momentVerletzt.add(qa.humpeln);   // Messhebel nur fuer die Aufnahme: Humpeln-Bild ohne Verletzungswurf
    const R=zfSwRn.get(LAEUFER);
    return {ruf:R&&R.ruf&&rennT<R.ruf.bis?{id:R.ruf.u.id,n:R.ruf.u.n,art:R.ruf.art,t:R.ruf.t,gesehen:R.ruf.gesehen}:null, einbruch:R&&R.einbruch&&rennT<R.einbruch.bis?R.einbruch.id:null, jubel:R&&R.jubel?R.jubel.id:null, jubelAktiv:zfSwJubelAktiv(), jubelAlter:R&&R.jubel?Math.round(jetztMs()-R.jubel.ms):null, verdeckt:LAEUFER.filter((u)=>{ const d=zfSwDeckMerk.get(u); return d&&d.a<0.6; }).map((u)=>u.id), einbrueche:R?R.gemeldet.size:0,
      laeufer:LAEUFER.map((u)=>({id:u.id,n:u.n,stufe:zfSwVon(u).stufe,humpelt:zfSwHumpelt(u)}))};
  }
