  // <hash-aus> SPURT ISO (22.12.): Huerdenlauf auf der isometrischen Bahn, reine Anzeige. Vorlage: public/mockups/spurt-varianten-15-12.html (Reiter A).
  // ===================================================================================
  // NUR DARSTELLUNG. Gelesen werden u.pos, u.bahnZ, u.v, u.reserve, u.fertig, u.seite, rennT, rennFertig, BA().hindernisse; geschrieben wird
  // nichts an Laeufern oder Spiel (eigener Speicher in modulweiten Variablen), kein rr(), kein Math.random(). Im Node-Motor wird nie gezeichnet.
  //
  // SCHALTER: Standard ist die Iso-Bahn. Zur alten Ansicht ueber ?spurtAnsicht=alt in der Adresse, localStorage
  // "olyArenaSpurtAnsicht"="alt" oder window.__arena.spurtAnsicht("alt"); zurueck mit "iso". Gilt fuer den Huerdenlauf, die Hatz (Steinbruch, sph*-Funktionen unten,
  // 23.12.) und die HYROX-Halle (hx*-Funktionen ganz unten).
  //
  // MASSSTAB: die Bahn ist SPI.L = 200 m lang, die Kamera faehrt mit der Spitze mit. Unter der Regel spurtTackleNaehe (64-07) ist ein Rempler nur bis 1,4 m
  // gerechnet; im Bild macht der Taeter dann nur einen Ausfallschritt zur Seite. NUR im alten Rueckweg (bis 7 m und 1,6 Spuren) schiebt die Anzeige die
  // beiden noch zusammen (der Hintere macht 70 % des Wegs), damit man den Stoss ueberhaupt sieht. Das Paar kommt aus dem Versuchs-Protokoll (64-07).
  //
  // HINDERNISSE: jede Spur hat ihr eigenes. Was die Figur dort tut, folgt der gebuchten Rechnung: sauber = darueber bzw. darunter durch,
  // u.durchbruch = Hindernis umgerissen und hindurch, u.gestolpert = Hindernis gekippt und gestuerzt.
  // ===================================================================================
  const SPI=Object.freeze({ L:200, spur:1.35, minBreite:4, zMin:30, zMax:80, figJeT:0.027, figHoehe:1.82, gMin:3, gMax:5, hinter:0.6, unten:34 });
  // tat: was die Figur dort tut; hub: wie hoch sie dabei kommt (in Figurhoehen), weite: halbes Fenster um das Hindernis in Metern
  const SPI_BILDER=Object.freeze({
    huerde:{d:"../sprites/arena/hind_huerde.png", s:[3,5,26,21], h:0.42, tat:"sprung",   hub:0.55, weite:0.75},
    balken:{d:"../sprites/arena/hind_balken.png", s:[15,0,34,10], h:0.28, tat:"ducken",  hub:0,    weite:0.9,  hebe:0.58},
    wand:  {d:"../sprites/arena/hind_wand.png",   s:[0,15,32,49], h:0.72, tat:"klettern", hub:0.74, weite:0.8},
    seil:  {d:"../sprites/arena/hind_seil.png",   s:[12,5,52,27], h:0.46, tat:"sprung",   hub:0.56, weite:0.75},
    wasser:{tat:"sprung", hub:0.5, weite:1.0},
    mauer: {d:"../sprites/arena/hind_mauer.png",  s:[0,7,40,20],  h:0.46, tat:"klettern", hub:0.55, weite:0.8},
    heu:   {d:"../sprites/arena/hind_heu.png",    s:[9,5,42,25],  h:0.40, tat:"sprung",   hub:0.52, weite:0.75}
  });
  const SPI_DEKO=Object.freeze({
    rasen:"../sprites/arena/rasen.png", bahn:"../sprites/arena/bahn_ocker.png", wasser:"../sprites/arena/boden_see.png",
    zaun:"../sprites/arena/zaun_holz.png",
    pub0:"../sprites/arena/publikum/wald/bank_sitz.png", pub1:"../sprites/arena/publikum/wald/bank_sitz.png",
    pub2:"../sprites/arena/publikum/wald/bank_jubel.png", baum0:"../sprites/arena/baum_1.png", baum1:"../sprites/arena/baum_2.png"
  });
  let spiQa=null;                     // "iso" | "alt" | null (= Adresse/Speicher, sonst iso)
  let spiWunschGelesen=null;
  let spiBilder=null;
  const spiKam={x:0,y:0,T:0,zeit:0,rennT:-1};
  const spiStoesse=new Map();         // id des Remplenden -> {ziel, ab (Wanduhr ms), ein (Sekunden Anlauf)}
  let spiGelesen=0;                   // schon ausgewertete Eintraege des Versuchs-Protokolls
  let spiDrgRennen=null, spiDrgGelesen=0;
  const spiZaehler=new Map();         // id -> {d: durchbruch, g: gestolpert} beim letzten Bild
  const spiAusgang=new Map();         // "id|station" -> "durch" | "sturz"
  const spiKaputt=new Map();          // "spur|station" -> "durch" | "sturz" (Hindernis liegt bzw. haengt schief)
  const spiFuehrung={id:null,ab:0,neu:null};
  const spiZielfoto={ab:0,text:""};
  // FOKUS (29.12.): Rempler und Sturz nah zeigen. Die Kamera haelt SPI_FOKUS Sekunden auf den Beteiligten; das Rennen laeuft in normaler Geschwindigkeit weiter.
  const SPI_FOKUS=2.6;
  const spiFokus={ids:null,ab:0,text:"",art:"",ende:null};
  // Belegte Flaechen dieses Bildes (Saetze, Tafeln, Randmarken): Schilder weichen ihnen aus.
  const spiBelegt=[];
  const spiFokusAn=()=>spiFokus.ids&&(jetztMs()-spiFokus.ab)/1000<SPI_FOKUS;
  function spiFokusSetzen(ids,text,art){
    if(spiFokusAn()&&(jetztMs()-spiFokus.ab)/1000<1.4&&!(art==="rempler"&&spiFokus.art!=="rempler"))return;
    spiFokus.ids=ids; spiFokus.text=text; spiFokus.art=art; spiFokus.ab=jetztMs(); spiFokus.ende=null; spiFokus.drg=null;
  }

  function spiWunsch(){
    if(spiQa)return spiQa;
    if(spiWunschGelesen===null){
      spiWunschGelesen="iso";
      try{
        const q=new URLSearchParams(window.location.search).get("spurtAnsicht");
        const s=q||window.localStorage.getItem("olyArenaSpurtAnsicht");
        if(s==="alt")spiWunschGelesen="alt";
      }catch(err){}
    }
    return spiWunschGelesen;
  }
  function spiIsoAn(){
    return !!BA().spurt&&!istRoute()&&(!bahnHyroxAktiv||istHyroxHalle())&&spiWunsch()==="iso";
  }
  function spiBild(pfad){
    if(!spiBilder)spiBilder=Object.create(null);
    let im=spiBilder[pfad];
    if(!im)im=spiBilder[pfad]=engineBild(pfad);
    return im&&im.complete&&im.naturalWidth>0?im:null;
  }
  // Spuren im Bild: nur so viele, wie das Feld belegt (2 gegen 2 = vier Spuren), damit kein leeres Viertel der Bahn mitgezeichnet wird.
  const spiBahnN=()=>LAEUFER.reduce((m,u)=>Math.max(m,(u.bahn|0)+1),1);
  // NAEHE (29.12.): die Spuren liegen im Bild enger als in der Rechnung (1,35 m), damit die Kamera naeher heran kann; in der Hatz (keine Spur-Ereignisse) noch enger.
  const spiSpur=()=>bahnHatzAktiv?0.8:(bahnHyroxAktiv?SPI.spur:0.95);
  const spiBreite=()=>Math.max(SPI.minBreite,spiBahnN()*spiSpur());
  const spiSpurY=(bz)=>(spiBreite()-spiBahnN()*spiSpur())/2+(bz+0.5)*spiSpur();
  // Zoomgrenzen nach der Leinwandhoehe (Pixel je Meter): die Figur (1,82 m) soll rund ein Fuenftel bis ein Viertel der Hoehe messen.
  const spiZmin=()=>Math.max(SPI.zMin,H*0.108), spiZmax=()=>Math.max(SPI.zMax,H*0.15);
  // ---- PULK UND FREIE LAUFLINIE (30.12., Chris: „man muss nicht auf seiner startlane bleiben sondern kann auch draengeln und rangeln“), reine Anzeige.
  // Gerechnet wird weiter auf den Spuren (u.bahnZ, u.pos). Im Bild: (1) nach dem Start ein Pulk um die Bahnmitte, hoechstens `breit` nebeneinander, wer
  // nicht mehr daneben passt, rueckt eine Reihe nach hinten (hoechstens `versatz` m hinter seiner gerechneten Stelle, die Reihenfolge bleibt, vor Ziel und
  // Gitter geht der Versatz auf 0); (2) Ueberholen: ausscheren, vorbeiziehen, vor dem anderen einscheren; (3) Schulterduell, nur wenn beide gerechnet
  // hoechstens SPURT_NAEHE.maxM auseinander sind: zueinander neigen, wegdruecken, der Hintere weicht einen Schritt aus (ohne Wirkung auf die Zeit);
  // (4) vor Huerden und Gitter verengt es sich. Niemand laeuft durch einen anderen: laengs naeher als `lang` heisst quer mindestens `sep`, die
  // Reihenfolge quer bleibt dabei. Quer geht es je Meter Vortrieb, nicht je Sekunde. Feste Spuren: ?spurtlinie=0 bzw. localStorage "olyArenaSpurtLinie"="0".
  const SPF=Object.freeze({ab:4, voll:14, sep:0.74, lang:1.15, breit:3, eng:2, hPulk:1.3, hRaus:2.3, hEng:0.95, rampe:6, versatz:3.2, schieb:0.45,
    weben:0.2, raus:0.45, vor:5, paar:0.6, duell:1.2, ruhe:14});
  const spiFrei_={lauf:new Map(), t:-1, duelle:0};
  let spiFreiWunsch=null;
  const spiFreiAn=()=>{
    if(spurtDrgAn()||sphDrgAn())return true;   // Draengeln mit Wirkung: die Querlage ist gerechnet, das Bild muss sie zeigen
    if(spiFreiWunsch===null){
      spiFreiWunsch=true;
      try{ const q=new URLSearchParams(window.location.search).get("spurtlinie"); if((q||window.localStorage.getItem("olyArenaSpurtLinie"))==="0")spiFreiWunsch=false; }catch(err){}
    }
    return spiFreiWunsch;
  };
  const spiFreiLeer=()=>{ spiFrei_.lauf.clear(); spiFrei_.t=-1; spiFrei_.duelle=0; };
  const spiAnteil=(v)=>Math.max(0,Math.min(1,v));
  // liste: {id, x (gerechnet), v, q0 (Spur), fest}; o: {B, engen:[x], ende:(x)=>0..1 (Versatz abbauen), pulk:bool}
  function spiLoese(liste,o){
    const L=spiFrei_.lauf, je=new Map(), mitte=o.B/2, jetzt=jetztMs();
    for(const a of liste){
      let m=L.get(a.id); if(!m){ m={x:a.x,q:a.q0,off:0,ueber:null,duell:null,ruhe:0,neig:0}; L.set(a.id,m); }
      a.m=m; a.dx=Math.max(0,Math.min(3,a.x-m.x)); m.x=a.x; je.set(a.id,a);
      a.los=spiAnteil((a.x-SPF.ab)/(SPF.voll-SPF.ab));
      let nah=9e9; for(const e of o.engen){ const d=Math.abs(a.x-e); if(d<nah)nah=d; }
      a.eng=o.pulk?spiAnteil((SPF.rampe-nah)/(SPF.rampe*0.6)):0;
      const h=SPF.hRaus+(SPF.hEng-SPF.hRaus)*a.eng, voll=mitte-0.35, hh=voll+(h-voll)*a.los;
      a.lo=mitte-(o.pulk?hh:voll); a.hi=mitte+(o.pulk?hh:voll);
    }
    // Reihen: von vorn nach hinten; wo schon `breit` nebeneinander sind, geht der Naechste eine Reihe zurueck
    const gesetzt=[];
    for(const a of [...liste].sort((p,q)=>q.x-p.x||p.id-q.id)){
      let xs=a.x; const breit=a.eng>0.5?SPF.eng:SPF.breit;
      if(o.pulk&&!a.fest)for(let n=0;n<8;n++){
        const nb=gesetzt.filter(v=>Math.abs(v-xs)<SPF.lang); if(nb.length<breit)break; xs=Math.min(...nb)-SPF.lang-0.02;
      }
      gesetzt.push(xs);
      const ende=o.ende(a.x), soll=Math.min(SPF.versatz,a.x-xs)*a.los*ende, s=SPF.schieb*a.dx;
      // hart gedeckelt: an Ziel und Gitter (ende 0) gibt es keinen Versatz, auch nicht waehrend des langsamen Abbaus
      a.m.off=a.fest?0:Math.max(0,Math.min(a.x,SPF.versatz*ende,a.m.off+Math.max(-s,Math.min(s,soll-a.m.off))));
      a.xd=a.x-a.m.off;
    }
    // REIHENFOLGE: niemand erscheint vor jemandem, der gerechnet vor ihm liegt. Von hinten nach vorn wird der Vordere notfalls vorgezogen (nie ueber
    // seine gerechnete Stelle hinaus, denn wer hinter ihm liegt, steht auch gerechnet dahinter); zurueck springt dabei keiner.
    let hinten=-9e9;
    for(const a of [...liste].sort((p,q)=>p.x-q.x||p.id-q.id)){ if(a.xd<hinten){ a.xd=Math.min(a.x,hinten); a.m.off=a.x-a.xd; } hinten=a.xd; }
    const reihe=[...liste].sort((a,b)=>b.xd-a.xd||a.id-b.id);
    // Schulterduelle
    let laufend=0;
    for(const a of liste){
      const d=a.m.duell; if(!d)continue;
      const b=je.get(d.id);
      if(!b||a.fest||b.fest||jetzt-d.ab>SPF.duell*1000||Math.abs(a.xd-b.xd)>SPF.lang){ a.m.duell=null; a.m.ruhe=a.x+SPF.ruhe; }
      else laufend+=0.5;
    }
    if(o.pulk)for(let i=0;i<reihe.length&&laufend<3;i++)for(let j=i+1;j<reihe.length&&laufend<3;j++){
      const a=reihe[i], b=reihe[j];
      if(a.fest||b.fest||a.m.duell||b.m.duell||a.los<1||b.los<1||a.x<a.m.ruhe||b.x<b.m.ruhe)continue;
      if(Math.abs(a.xd-b.xd)>0.75||Math.abs(a.m.q-b.m.q)>1.05||Math.abs(a.x-b.x)>SPURT_NAEHE.maxM)continue;
      a.m.duell={id:b.id,ab:jetzt,weicht:false}; b.m.duell={id:a.id,ab:jetzt,weicht:true}; a.m.ueber=b.m.ueber=null; laufend++; spiFrei_.duelle++;
    }
    for(const a of reihe){
      if(a.fest){ a.m.neig=0; continue; }
      let ziel, rate=SPF.weben;
      const d=a.m.duell, partner=d&&je.get(d.id);
      // Ueberholen: Zustand merken, damit ausscheren, vorbeiziehen und einscheren zusammenhaengen
      if(a.los>0.5&&!a.m.ueber)for(const b of reihe){
        const w=b.xd-a.xd; if(b===a||w<=0.2||w>SPF.vor||Math.abs(b.m.q-a.m.q)>1||(a.v||0)<=(b.v||0)*1.01)continue;
        const seite=a.m.q-b.m.q>0.05?1:(a.m.q-b.m.q<-0.05?-1:(a.hi-b.m.q>b.m.q-a.lo?1:-1));
        a.m.ueber={id:b.id,seite:(b.m.q+seite*1.3>a.hi||b.m.q+seite*1.3<a.lo)?-seite:seite}; break;
      }
      const u=a.m.ueber&&je.get(a.m.ueber.id);
      if(a.m.ueber&&!u)a.m.ueber=null;
      if(partner){
        const sg=a.m.q>=partner.m.q?1:-1, t=(jetzt-d.ab)/1000/SPF.duell;
        if(t<0.45){ ziel=partner.m.q+sg*SPF.paar; rate=0.6; a.m.neig=sg*0.2*spiAnteil(t/0.2); }     // +q liegt im Bild links unten: nach innen neigen
        else if(d.weicht){ ziel=a.m.q+sg*0.6; rate=0.5; a.m.neig=sg*-0.16*(1-spiAnteil((t-0.7)/0.3)); }  // wird weggedrueckt, macht einen Schritt
        else { ziel=a.m.q; a.m.neig=sg*0.14*(1-spiAnteil((t-0.6)/0.3)); }
      } else if(u){
        a.m.neig=0;
        const w=a.xd-u.xd; rate=SPF.raus;
        ziel=w<SPF.lang+0.1?u.m.q+a.m.ueber.seite*1.3:u.m.q;
        if(w>4.5||w<-SPF.vor-2||(w>SPF.lang&&Math.abs(a.m.q-u.m.q)<0.2))a.m.ueber=null;
      } else {
        a.m.neig=0;
        // Weben: alle paar Meter ein neuer Platz im Pulk (fester Streuwert, kein Zufall)
        const seg=Math.floor((a.x+a.id*7)/17);
        ziel=mitte+(kernHash(a.id,seg,97)-0.5)*2*SPF.hPulk;
        if(!o.pulk)ziel=a.q0;
      }
      ziel=a.q0+(ziel-a.q0)*a.los;
      const s=rate*a.dx; a.m.q+=Math.max(-s,Math.min(s,ziel-a.m.q));
    }
    const klemm=(a,q)=>Math.max(a.lo,Math.min(a.hi,q));
    for(let n=0;n<14;n++){
      for(let i=0;i<reihe.length;i++)for(let j=i+1;j<reihe.length;j++){
        const a=reihe[i], b=reihe[j], d=Math.abs(a.xd-b.xd); if(d>=SPF.lang)continue;
        const paar=a.m.duell&&a.m.duell.id===b.id, soll=(paar?SPF.paar:SPF.sep)*Math.min(1,(SPF.lang-d)/(SPF.lang*0.4));
        const dq=b.m.q-a.m.q, fehlt=soll-Math.abs(dq); if(fehlt<=0)continue;
        const sg=dq>0.001?1:(dq<-0.001?-1:(b.q0>=a.q0?1:-1));
        // wer am Rand steht, kann nicht ausweichen: dann geht der andere den ganzen Weg
        const aq=klemm(a,a.m.q-sg*fehlt/2), rest=fehlt-Math.abs(aq-a.m.q);
        a.m.q=aq; b.m.q=klemm(b,b.m.q+sg*rest);
        const offen=soll-Math.abs(b.m.q-a.m.q); if(offen>0.001)a.m.q=klemm(a,a.m.q-sg*offen);
      }
    }
  }
  // Wie viel Versatz an der Stelle x erlaubt ist (0..1): vor der Ziellinie bzw. um jedes Fallgitter herum gar keiner.
  const spiEndeZiel=(L)=>(x)=>spiAnteil((L-8-x)/18);
  const spiEndeGitter=(gitter)=>(x)=>{ const g=gitter.find(v=>v>x-6); return g==null?0:spiAnteil((g-x-4)/16); };
  // Ein Takt je Bild (Huerden und Hatz): Lage aller Laeufer fortschreiben.
  function spiFreiTakt(){
    if(rennT<=0||rennT<spiFrei_.t-0.5)spiFreiLeer();
    spiFrei_.t=rennT;
    if(!spiFreiAn())return;
    if(spurtDrgAn()||sphDrgAn()){ spiFreiAusRechnung(); return; }
    const hatz=bahnHatzAktiv, gitter=hatz&&HATZ_WELLEN?HATZ_WELLEN.map((w,k)=>sphGitterX(k)):[];
    spiLoese(LAEUFER.map(u=>({id:u.id, x:hatz?sphLauf(u).x:spiGrundX(u), v:u.v||0, q0:spiSpurY(u.bahnZ), fest:!!u.raus||u.fertig!=null||(hatz&&!sphLauf(u).laeuft&&rennT>1)})),
      {B:spiBreite(), pulk:true, engen:hatz?gitter:spiEngen(), ende:hatz?spiEndeGitter(gitter):spiEndeZiel(SPI.L)});
  }
  // DRAENGELN MIT WIRKUNG (64-07): keine eigene Anzeige-Lage, sondern die gerechnete (ohne Versatz nach hinten). Duelle gibt es nur aus der Rechnung.
  function spiFreiAusRechnung(){
    const L=spiFrei_.lauf;
    for(const u of LAEUFER){
      const g=spurtDrgVon(u); if(!g)continue;
      let m=L.get(u.id); if(!m){ m={x:0,q:g.q,off:0,ueber:null,duell:null,ruhe:0,neig:0}; L.set(u.id,m); }
      m.q=g.q+(bahnHatzAktiv?spiBreite()/2:0); m.neig=g.neig; m.off=0; m.x=g.x;   // Hatz (63-08): quer relativ zur Bahnmitte
      if(!g.duell)m.duell=null;
      else if(!m.duell||m.duell.bis!==g.duell.bis){ m.duell={id:g.duell.id,bis:g.duell.bis,ab:jetztMs(),weicht:g.duell.weicht}; if(!g.duell.weicht)spiFrei_.duelle++; }
    }
  }
  // Neue Zweikaempfe aus dem Protokoll der Rechnung: mit Folge nah heran und beschriften, ohne Folge bleibt es beim Schulterduell im Feld.
  const SPI_DRG_WORT=Object.freeze({abgedraengt:"ABGEDRÄNGT", strauchelt:"STRAUCHELT", foul:"FOUL"});
  const spiSek=(v)=>"−"+v.toFixed(1).replace(".",",")+" s";
  const spiDrgZeit=(v)=>Number.isFinite(v)?"  "+spiSek(v*zeitFaktor()):"";   // die Hatz kennt keine Zeiten, nur Plaetze
  function spiDraengeln(){
    const R=spurtDrgStand(); if(!R)return;
    if(R!==spiDrgRennen){ spiDrgRennen=R; spiDrgGelesen=0; }
    for(;spiDrgGelesen<R.log.length;spiDrgGelesen++){
      const e=R.log[spiDrgGelesen];
      if(!SPI_DRG_WORT[e.art]||rennT-e.t>0.5)continue;
      const a=LAEUFER.find(x=>x.id===e.id), z=LAEUFER.find(x=>x.id===e.ziel); if(!a||!z)continue;
      const foul=e.art==="foul";
      spiFokusSetzen([a.id,z.id],spiLang(a)+" gegen "+spiLang(z),"rempler");
      if(spiFokus.ids&&spiFokus.ids[0]===a.id&&spiFokus.ids[1]===z.id){ spiFokus.drg={
        wort:SPI_DRG_WORT[e.art], a:foul?"foult"+spiDrgZeit(e.selbst):"drängt", z:foul?"gefoult":(e.art==="strauchelt"?"strauchelt":"abgedrängt")+spiDrgZeit(e.verlust)};
        // Band oben genau dann und nur fuer das Paar, auf das die Kamera schaut.
        callout(foul?a.n+" foult "+z.n+(e.hatz?" — das kostet Plätze.":" — Zeit verloren."):e.art==="strauchelt"?a.n+" bringt "+z.n+" zum Straucheln.":a.n+" drängt "+z.n+" ab.",undefined,highlightTitel("rempler"),a.seite===1?1:0,"rempler"); }
    }
  }
  const spiEngen=()=>(BA().hindernisse||[]).map(h=>h*SPI.L+SPI.hinter);
  const spiM=(u)=>spiFreiAn()?spiFrei_.lauf.get(u.id):null;
  const spiLinieY=(u)=>{ const m=spiM(u); return m?m.q:spiSpurY(u.bahnZ); };
  const spiVersatz=(u)=>{ const m=spiM(u); return m?m.off:0; };
  const spiNeig=(u)=>{ const m=spiM(u); return m?m.neig:0; };
  // Stoss im Schulterduell: kurzer Funken zwischen den beiden, im Moment des Wegdrueckens.
  function spiDuellZeichnen(ort){
    if(!spiFreiAn())return;
    for(const u of LAEUFER){
      const d=spiM(u)&&spiM(u).duell; if(!d||d.weicht)continue;
      const t=(jetztMs()-d.ab)/1000/SPF.duell; if(t<0.3||t>0.7)continue;
      const b=LAEUFER.find(v=>v.id===d.id); if(!b)continue;
      const oa=ort(u), ob=ort(b), p=spiP((oa.x+ob.x)/2,(oa.y+ob.y)/2), r=spiKam.T*(0.16+(t-0.3)*0.5), yy=p[1]-spiKam.T*0.95;
      ctx.save(); ctx.globalAlpha=Math.max(0,1-(t-0.3)/0.4); ctx.lineWidth=3; ctx.strokeStyle="#ffe27a";
      for(let k=0;k<7;k++){ const w=k*0.9+0.3; ctx.beginPath(); ctx.moveTo(p[0]+Math.cos(w)*r*0.45,yy+Math.sin(w)*r*0.45); ctx.lineTo(p[0]+Math.cos(w)*r,yy+Math.sin(w)*r); ctx.stroke(); }
      ctx.restore();
    }
  }
  // Welche Seite gehoert dem Betrachter? Das HUD meldet sie (ArenaHudErlebnis, aktives Team); ohne Meldung (Sonden, Zuschauer) ist nichts hervorgehoben.
  const spiEigen=(u)=>{ const s=window.__olyArenaEigeneSeite; return (s===0||s===1)&&u.seite===s; };
  const spiLang=(u)=>String(u.n||"").slice(0,16);
  const spiPx=()=>Math.max(13,Math.round(H*0.028));
  const spiInnen=(x,w)=>Math.max(SEITEN_RAND_L+w/2+4,Math.min(W-SEITEN_RAND_R-w/2-4,x));
  // Ein Satz mitten oben (unter der HUD-Leiste): wird schmaler gesetzt, wenn er nicht zwischen die Spielerkarten passt.
  function spiSatz(text,y,o){
    const frei=W-SEITEN_RAND_L-SEITEN_RAND_R-24; let px=o.px||spiPx()+3;
    for(;px>11;px--){ setzeFont(ctx,"700 "+px+"px 'Barlow Condensed','Arial Narrow',sans-serif"); if(ctx.measureText(text).width+9<=frei)break; }
    const mx=(SEITEN_RAND_L+W-SEITEN_RAND_R)/2, [bw,bh]=spiPille(text,mx,y,Object.assign({},o,{px}));
    spiBelegt.push({id:null,x:mx,y,w:bw+4,h:bh+4});
    return px+5;
  }
  // Lange Namenslisten auf zwei Zeilen verteilen, damit nichts abgeschnitten wird.
  function spiListe(kopf,namen,y,o){
    const px=o.px||spiPx()+1;
    setzeFont(ctx,"700 "+px+"px 'Barlow Condensed','Arial Narrow',sans-serif");
    const frei=W-SEITEN_RAND_L-SEITEN_RAND_R-40, zeilen=[]; let z=kopf;
    for(const n of namen){ const neu=z+(z===kopf?"":", ")+n; if(ctx.measureText(neu).width>frei&&z!==kopf){ zeilen.push(z+","); z=n; } else z=neu; }
    zeilen.push(z);
    let h=0; for(const t of zeilen){ h+=spiSatz(t,y+h,Object.assign({},o,{px}))+2; }
    return h;
  }
  // Namensschild: Platz plus Name. Ausgeschrieben fuer die Fuehrenden und das eigene Team, sonst Kuerzel. Eigenes Team: hellerer, dickerer Rand.
  function spiSchildText(u,platz,voll){ return (platz!=null?platz+" ":"")+(voll?spiLang(u):kernKuerzel(u)); }
  // Weltstelle eines Laeufers. Eingelaufene rollen in ihrer Spur hinter die Linie aus (je Platz etwas weiter vorn, der Erste am weitesten).
  function spiGrundX(u){
    const platz=rennFertig.indexOf(u);
    return platz>=0?SPI.L+1.4+Math.max(0,LAEUFER.length-1-platz)*0.4:Math.max(0,Math.min(1,u.pos))*SPI.L;
  }
  function spiGrundOrt(u){ return {x:spiGrundX(u)-spiVersatz(u),y:spiLinieY(u)}; }
  // Querfach (frueher: Spur), in dem ein Laeufer gerade ist: daran haengt, welches Huerdenstueck er umreisst.
  const spiFach=(y)=>Math.max(0,Math.min(spiBahnN()-1,Math.round((y-spiSpurY(0))/spiSpur())));
  // Rempler nach Wanduhr: Anlauf s.ein Sekunden (laenger bei groesserem Abstand), 1 s direkt nebeneinander, 0,8 s zurueck. Anteil 0..1.
  function spiStossAnteil(s){
    const t=(jetztMs()-s.ab)/1000;
    return t<s.ein?t/s.ein:(t<s.ein+1?1:Math.max(0,1-(t-s.ein-1)/0.8));
  }
  // SCHULTER AN SCHULTER (29.12.): beim Rempler mit echter Naehe (hoechstens SPURT_NAEHE.maxM, gerechnet) zeigt das Bild die beiden fuer den Moment
  // direkt nebeneinander (Mitte der beiden, SPI_PAAR m Spurabstand). Schild und Ringe gibt es nur, solange sie so dastehen. Reine Anzeige.
  const SPI_PAAR=1.3, SPI_PAAR_HALTEN=1.8, SPI_PAAR_ZURUECK=0.45;
  // gerechneter Abstand der beiden: unter dem Draengeln aus der gerechneten Querlage, sonst aus den Spuren.
  function spiAbstandM(a,z){
    const g=spurtDrgVon(a), h=spurtDrgVon(z);
    if(sphDrgAn()&&g&&h)return Math.hypot(h.x-g.x,h.q-g.q);
    return spurtDrgAn()&&g&&h?Math.hypot((z.pos-a.pos)*SPURT_NAEHE.weltM,h.q-g.q):spurtAbstandM(a,z);
  }
  function spiPaarAnteil(){
    if(spiFokus.art!=="rempler"||!spiFokusAn())return 0;
    const [a,z]=spiFokus.ids.map(id=>LAEUFER.find(u=>u.id===id)); if(!a||!z)return 0;
    const t=(jetztMs()-spiFokus.ab)/1000;
    // laeuft die Rechnung die beiden auseinander, wird frueher geloest (nicht zusammenhalten, was nicht mehr zusammen ist)
    if(spiFokus.ende==null&&spiAbstandM(a,z)>SPURT_NAEHE.maxM*2)spiFokus.ende=Math.min(SPI_PAAR_HALTEN,Math.max(0.7,t));
    const bis=spiFokus.ende??SPI_PAAR_HALTEN;
    return t<0.15?t/0.15:(t<bis?1:Math.max(0,1-(t-bis)/SPI_PAAR_ZURUECK));
  }
  const spiRemplerNah=()=>spiPaarAnteil()>0.9;
  function spiOrt(u){
    if(bahnHatzAktiv)return sphOrt(u);
    if(bahnHyroxAktiv)return hxOrt(u);
    const o=spiGrundOrt(u), nah=spurtNaeheAktiv();
    const k0=spiPaarAnteil();
    if(k0>0&&spiFokus.ids.includes(u.id)){
      const [a,z]=spiFokus.ids.map(id=>LAEUFER.find(x=>x.id===id)), ao=spiGrundOrt(a), zo=spiGrundOrt(z);
      const oben=(ao.y<=zo.y?a:z)===u, mx=(ao.x+zo.x)/2, my=(ao.y+zo.y)/2;
      const halb=spiFreiAn()?SPF.paar/2:SPI_PAAR/2;
      let px=mx;
      if(spiFreiAn()){   // zusammenruecken nur so weit, dass keiner an einem Dritten vorbei rutscht
        for(const v of LAEUFER){ if(spiFokus.ids.includes(v.id)||v.fertig!=null||v.raus)continue;
          const d=spiGrundX(v)-spiGrundX(u); if(d>0)px=Math.min(px,spiGrundOrt(v).x); else if(d<0)px=Math.max(px,spiGrundOrt(v).x); }
      }
      return {x:o.x+(px-o.x)*k0, y:o.y+(my+(oben?-halb:halb)-o.y)*k0};
    }
    for(const [id,s] of spiStoesse){
      if(u.id!==id&&u.id!==s.ziel)continue;
      const a=LAEUFER.find(x=>x.id===id), z=LAEUFER.find(x=>x.id===s.ziel); if(!a||!z)continue;
      const ao=spiGrundOrt(a), zo=spiGrundOrt(z), k=spiStossAnteil(s);
      if(nah||spiFreiAn())return u===z?o:{x:o.x, y:o.y+(zo.y-ao.y)*0.45*k};     // echte Naehe: nur der Ausfallschritt des Taeters, sonst bleibt alles, wo gerechnet
      const treff=ao.x<=zo.x?ao.x+(zo.x-ao.x)*0.7:ao.x-(ao.x-zo.x)*0.7;   // alter Rueckweg: beide auf dieselbe Hoehe, der Taeter macht 70 % des Wegs
      if(u===z)return {x:o.x+(treff+0.15-o.x)*k, y:o.y};
      const dy=ao.y<=zo.y?-0.95:0.95;
      return {x:o.x+(treff-0.15-o.x)*k, y:o.y+(zo.y+dy-o.y)*k};
    }
    return o;
  }
  // Neue Rempler aus dem Versuchs-Protokoll der Rechnung (nur gelesen): wer (id) wen (ziel).
  function spiRempler(){
    if(spurtTackleLog.length<spiGelesen)spiGelesen=0;
    for(;spiGelesen<spurtTackleLog.length;spiGelesen++){
      const e=spurtTackleLog[spiGelesen];
      const a=LAEUFER.find(x=>x.id===e.id), z=LAEUFER.find(x=>x.id===e.ziel); if(!a||!z)continue;
      spiStoesse.set(a.id,{ziel:z.id,ab:jetztMs(),ein:spurtNaeheAktiv()?0.15:0.3+Math.abs(spiGrundOrt(a).x-spiGrundOrt(z).x)/10});
      // Hinweis nur, wenn die Rechnung wirklich nah war (Versuchs-Protokoll 64-07); sonst bleibt es beim Schubser ohne Schild.
      if(spurtNaeheAktiv()&&Number.isFinite(e.abstandM)&&e.abstandM<=SPURT_NAEHE.maxM)spiFokusSetzen([a.id,z.id],spiLang(a)+" rempelt "+spiLang(z)+" an","rempler");
    }
    for(const [id,s] of spiStoesse)if((jetztMs()-s.ab)/1000>s.ein+1.9)spiStoesse.delete(id);
  }
  // Ausgang je Station aus den Zaehlern der Rechnung (nur gelesen): durchbruch bzw. gestolpert stieg -> an der zuletzt passierten Station.
  function spiAusgaenge(){
    for(const u of LAEUFER){
      const alt=spiZaehler.get(u.id)||{d:0,g:0}, d=u.durchbruch||0, g=u.gestolpert||0;
      if(d>alt.d||g>alt.g){
        let st=-1; (BA().hindernisse||[]).forEach((h,i)=>{ if(h<=u.pos+1e-6)st=i; });
        if(st>=0&&spiGrundOrt(u).x<BA().hindernisse[st]*SPI.L+SPI.hinter-0.8)continue;
        if(st>=0){ const art=g>alt.g?"sturz":"durch"; spiAusgang.set(u.id+"|"+st,art); spiKaputt.set(spiFach(spiLinieY(u))+"|"+st,art);
          const wo=(BA().hindernisNamen||[])[st];
          spiFokusSetzen([u.id],spiLang(u)+(art==="sturz"?" st\u00fcrzt":" bricht durch")+(wo?" \u2013 "+wo:""),art); }
      }
      spiZaehler.set(u.id,{d,g});
    }
  }
  // Fuehrungswechsel und Zielfoto: nur Anzeige, aus Reihenfolge und gebuchten Zielzeiten.
  function spiEreignisse(){
    const spitze=spiRang()[0];
    if(spitze&&rennT>1.5&&!rennFertig.length){
      if(spiFuehrung.id!=null&&spiFuehrung.id!==spitze.id){ spiFuehrung.neu=spitze.id; spiFuehrung.ab=jetztMs(); }
      spiFuehrung.id=spitze.id;
    }
    const ziel=rennFertig.filter(u=>!u.raus);
    if(ziel.length>=2&&!spiZielfoto.text){
      const d=bahnRealSek(bahnZeit(ziel[1])-bahnZeit(ziel[0])), t=d.toFixed(2).replace(".",",")+" s";
      spiZielfoto.text=d<0.5?"FOTOFINISH: "+ziel[0].n+" vor "+ziel[1].n+" um "+t:ziel[0].n+" gewinnt mit "+t+" Vorsprung";
      spiZielfoto.ab=jetztMs();
    }
  }
  // Alles Gemerkte verwerfen, sobald ein neues Rennen bereitsteht.
  function spiNeu(){
    spiGelesen=0; spiStoesse.clear(); spiZaehler.clear(); spiAusgang.clear(); spiKaputt.clear();
    spiFuehrung.id=null; spiFuehrung.neu=null; spiZielfoto.text=""; spiFokus.ids=null;
    sphAufgedeckt.clear(); spiFreiLeer();
  }
  // Welt (Meter) -> Bild
  function spiP(x,y){ const T=spiKam.T; return [W*0.5+T*0.5*((x-y)-(spiKam.x-spiKam.y)), H*0.55+T*0.25*((x+y)-(spiKam.x+spiKam.y))]; }
  // laeuferXY-Zweig (62-09): y so, dass die Fuesse bei y+16 stehen; Effekte und Klicks landen damit auf der Iso-Figur.
  function spiXY(u){ const o=spiOrt(u), p=spiP(o.x,o.y); return {x:p[0],y:p[1]-16}; }

  // ---- Kamera: faehrt mit der Spitze mit und zieht auf, wenn das Feld auseinandergeht; wer dann noch zu weit zurueck ist, bekommt eine Randmarke ----
  function spiKameraTakt(){
    const laufend=LAEUFER.filter(u=>u.fertig==null);
    const B=spiBreite(), fh=SPI.figHoehe, start=rennT<0.05;
    const oben=hudBandUnten()+spiPx()*2+22;
    if(spiFokusAn()){   // Rempler/Sturz: nur die Beteiligten, nah
      const pk=[], p=(x,y,hoch)=>{ pk.push([0.5*(x-y),0.25*(x+y)]); if(hoch)pk.push([0.5*(x-y),0.25*(x+y)-hoch]); };
      for(const id of spiFokus.ids){ const u=LAEUFER.find(v=>v.id===id); if(u){ const o=spiOrt(u); p(o.x-2.2,o.y,fh+0.9); p(o.x+2.2,o.y); } }
      if(pk.length){ spiKamEinstellen(pk,oben,spiZmin(),H*0.17,0.35); return; }
    }
    const orte=(laufend.length?laufend:LAEUFER).map(u=>spiOrt(u));
    // die Spielerkarten der App liegen links und rechts ueber der Leinwand (seitenRand): das Feld bleibt dazwischen
    const frei=Math.max(W*0.5,W-60-SEITEN_RAND_L-SEITEN_RAND_R), freiH=H-oben-SPI.unten;
    // Passt das Feld nicht ins Bild, folgt die Kamera der groessten Gruppe (bei Gleichstand der vorderen); wer draussen ist, steht mit Abstand in der Randmarke.
    const spanne=Math.max(6,(frei/spiZmin()-1.3)*2-B-5);   // 5 m: Vorausblick und Figurenbreite
    const xs=orte.map(o=>o.x).sort((a,b)=>b-a);
    let vorn=xs[0], bestN=0;
    for(const x of xs){ const n=xs.filter(v=>v<=x&&v>=x-spanne).length; if(n>bestN){ bestN=n; vorn=x; } }
    const grenze=vorn-spanne;
    const pkt=[];
    const punkt=(x,y,hoch)=>{ pkt.push([0.5*(x-y),0.25*(x+y)]); if(hoch)pkt.push([0.5*(x-y),0.25*(x+y)-hoch]); };
    for(const o of orte)if(o.x>=grenze&&o.x<=vorn)punkt(o.x,o.y,fh+0.45);
    const spitze=orte.find(o=>o.x===vorn);
    if(start){ punkt(-1.5,B+0.7,fh*1.55); punkt(-1.5,-0.7,fh*1.6); punkt(1.6,B/2); }
    else { punkt(Math.min(SPI.L+6,vorn+2.5),spitze.y); punkt(Math.min(SPI.L+6,vorn+2.5),B/2); }
    if(vorn>SPI.L-14){ punkt(SPI.L+0.5,0,fh*2.0); punkt(SPI.L+0.5,B,fh*0.5); }
    spiKamEinstellen(pkt,oben,spiZmin(),spiZmax());
  }
  // Rahmen um die gemerkten Bildpunkte (in Meter-Einheiten) legen und weich dorthin fahren.
  function spiKamEinstellen(pkt,oben,zMin,zMax,zeit,unten){
    const boden=unten||SPI.unten, frei=Math.max(W*0.5,W-60-SEITEN_RAND_L-SEITEN_RAND_R), freiH=H-oben-boden;
    const ix=pkt.map(p=>p[0]), iy=pkt.map(p=>p[1]);
    const bx=Math.max(...ix)-Math.min(...ix)+1.3, by=Math.max(...iy)-Math.min(...iy)+0.5;
    const T=Math.max(zMin||SPI.zMin,Math.min(zMax||SPI.zMax,frei/bx,freiH/by));
    const cx=(Math.max(...ix)+Math.min(...ix))/2, cy=(Math.max(...iy)+Math.min(...iy))/2;
    const sx=(SEITEN_RAND_L+W-SEITEN_RAND_R)/2, sy=(oben+H-boden)/2;
    const mx=cx-(sx-W*0.5)/T, my=cy-(sy-H*0.55)/T;
    const zx=mx+2*my, zy=2*my-mx;
    const jetzt=jetztMs(), dt=Math.min(0.1,Math.max(0,(jetzt-spiKam.zeit)/1000));
    if(!spiKam.T||rennT<spiKam.rennT-0.5){ spiKam.x=zx; spiKam.y=zy; spiKam.T=T; }
    else { const k=1-Math.exp(-dt/(zeit||0.7)); spiKam.x+=(zx-spiKam.x)*k; spiKam.y+=(zy-spiKam.y)*k; spiKam.T+=(T-spiKam.T)*k; }
    spiKam.zeit=jetzt; spiKam.rennT=rennT;
  }
  // ---- Boden: je Bild gemalt (Rasen bis zum Rand, Bahn, Linien, Metermarken, Schatten der Hindernisse) ----
  function spiSicht(){
    const ecken=[[0,0],[W,0],[0,H],[W,H]].map(([sx,sy])=>{
      const a=spiKam.x-spiKam.y+(sx-W*0.5)/(0.5*spiKam.T), b=spiKam.x+spiKam.y+(sy-H*0.55)/(0.25*spiKam.T);
      return [(a+b)/2,(b-a)/2]; });
    return { xa:Math.min(...ecken.map(e=>e[0]))-4, xb:Math.max(...ecken.map(e=>e[0]))+4,
      ya:Math.min(...ecken.map(e=>e[1]))-4, yb:Math.max(...ecken.map(e=>e[1]))+4 };
  }
  const spiMuster=Object.create(null);
  function spiFuell(name,meter,ersatz){
    const im=spiBild(SPI_DEKO[name]); if(!im)return ersatz;
    let p=spiMuster[name];
    if(!p){ p=spiMuster[name]=ctx.createPattern(im,"repeat"); p.setTransform(new DOMMatrix().scale(meter/im.naturalWidth,meter/im.naturalHeight)); }
    return p;
  }
  function spiBodenZeichnen(v){
    const T=spiKam.T, B=spiBreite(), o=spiP(0,0);
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    ctx.fillStyle="#2a5f27"; ctx.fillRect(0,0,W,H);
    ctx.transform(T*0.5,T*0.25,-T*0.5,T*0.25,o[0],o[1]);
    const flaeche=(x0,y0,x1,y1,f)=>{ if(x1<v.xa||x0>v.xb||x1<=x0)return; ctx.fillStyle=f; ctx.fillRect(x0,y0,x1-x0,y1-y0); };
    flaeche(v.xa,v.ya,v.xb,v.yb,spiFuell("rasen",1.6,"#2f6b2c"));
    flaeche(v.xa,v.ya,v.xb,v.yb,"rgba(6,20,10,.3)");
    const x0=Math.max(-4,v.xa), x1=Math.min(SPI.L+8,v.xb);
    flaeche(x0,-0.45,x1,B+0.45,spiFuell("bahn",2,"#b8874a"));
    flaeche(x0,-0.45,x1,B+0.45,"rgba(70,34,10,.16)");
    // freie Lauflinie: Spuren gibt es nur am Start, dahinter die gestrichelte Freigabelinie
    for(let i=1;i<spiBahnN();i++){ const y=spiSpurY(i-0.5); flaeche(x0,y-0.025,spiFreiAn()?Math.min(x1,SPF.voll):x1,y+0.025,"rgba(255,246,222,.3)"); }
    if(spiFreiAn())for(let y=-0.3;y<B+0.3;y+=0.7)flaeche(SPF.voll-0.06,y,SPF.voll+0.06,Math.min(B+0.3,y+0.4),"#f0c35a");
    for(const y of [-0.45,B+0.31])flaeche(x0,y,x1,y+0.14,"#efe6d2");
    // Zehnermarken quer ueber die Bahn
    for(let m=10;m<SPI.L;m+=10)flaeche(m-0.04,-0.3,m+0.04,B+0.3,"rgba(255,246,222,.45)");
    // Start: weisse Linie. Ziel: Schachbrett.
    flaeche(0.45,-0.35,0.66,B+0.35,"#f4f1e6");
    for(let i=0,y=-0.35;y<B+0.35;i++,y+=0.45)for(let j=0;j<3;j++)
      flaeche(SPI.L+0.3+j*0.4,y,SPI.L+0.7+j*0.4,Math.min(B+0.35,y+0.45),(i+j)%2?"#f4f1e6":"#17171c");
    // Stationen: Wassergraben im Boden, unter jedem Hindernis ein Schatten und zwei Standfuesse
    (BA().hindernisse||[]).forEach((h,i)=>{
      const x=h*SPI.L+SPI.hinter, art=(BA().hindernisBilder||[])[i];
      if(x+2<v.xa||x-2>v.xb)return;
      if(art==="wasser"){ flaeche(x-0.9,-0.1,x+0.9,B+0.1,"#3a2c1e"); flaeche(x-0.7,0.05,x+0.7,B-0.05,spiFuell("wasser",1.4,"#2b6fa8")); return; }
      for(let b=0;b<spiBahnN();b++){
        const ym=spiSpurY(b), r=spiSpur()*(spiFreiAn()?0.5:0.36);
        if(spiFreiAn()&&!spiImKorridor(ym))continue;
        flaeche(x-0.12,ym-r-0.04,x+0.55,ym+r+0.04,"rgba(30,16,4,.36)");
        for(const y of [ym-r,ym+r])flaeche(x-0.22,y-0.07,x+0.22,y+0.07,"#2a1c10");
      }
    });
    ctx.restore();
  }
  // ---- Kulisse auf der abgewandten Seite: niedrige Bande, dahinter lockere Zuschauer direkt an der Bahn, dahinter Baeume; vorn ein niedriger Zaun ----
  function spiStell(name,x,y,breiteM,hoch,saat){
    const im=publikumBank(spiBild(SPI_DEKO[name]),saat||0); if(!im)return;
    const p=spiP(x,y), bw=spiKam.T*breiteM, bh=bw*im.naturalHeight/im.naturalWidth;
    if(p[0]<-bw||p[0]>W+bw||p[1]<-20||p[1]>H+bh+40)return;
    ctx.drawImage(im,Math.round(p[0]-bw/2),Math.round(p[1]-bh*(hoch||0.92)),Math.round(bw),Math.round(bh));
  }
  function spiKulisse(v){
    const B=spiBreite();
    ctx.save(); ctx.imageSmoothingEnabled=false;
    const xa=Math.floor(Math.max(-8,v.xa-4)), xb=Math.min(SPI.L+12,v.xb+4);
    for(let k=Math.floor(xa/2.6);k*2.6<xb;k++)for(const [y,hoehe] of [[-6.6,0],[-8.8,1]]){
      const z=kernHash(k,hoehe,31); if(z<0.3)continue;
      spiStell("baum"+(z<0.65?0:1),k*2.6+z+hoehe,y-z,0.95+z*0.35);
    }
    // Stehplatz-Streifen unter den Zuschauern, damit sie nicht im Rasen schweben
    const s0=Math.max(-6,xa), s1=Math.min(SPI.L+10,xb);
    if(s1>s0)for(const [ya,yb,f] of [[-3.9,-2.45,"#565c6a"],[-2.45,-0.75,"#6b7280"]]){
      const q=[spiP(s0,ya),spiP(s1,ya),spiP(s1,yb),spiP(s0,yb)];
      ctx.fillStyle=f; ctx.beginPath(); q.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1])); ctx.closePath(); ctx.fill();
      ctx.strokeStyle="#2c313c"; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(q[3][0],q[3][1]); ctx.lineTo(q[2][0],q[2][1]); ctx.stroke(); }
    for(const [y,reihe] of [[-3.1,1],[-1.8,0]])for(let k=Math.floor(xa/1.9);k*1.9<xb;k++){
      const z=kernHash(k,reihe,23); if(z<0.45||Math.floor(k/6)%3===2)continue;
      spiStell("pub"+(z<0.65?0:(z<0.85?1:2)),k*1.9+reihe*0.9,y,1.15,0.86,k*3+reihe*5);
    }
    // Bande zwischen Bahn und Zuschauern
    const b0=Math.max(-4,xa), b1=Math.min(SPI.L+8,xb), hb=spiKam.T*0.2;
    if(b1>b0){ const a=spiP(b0,-0.75), e=spiP(b1,-0.75);
      ctx.fillStyle="#232a38"; ctx.beginPath(); ctx.moveTo(a[0],a[1]); ctx.lineTo(e[0],e[1]); ctx.lineTo(e[0],e[1]-hb); ctx.lineTo(a[0],a[1]-hb); ctx.closePath(); ctx.fill();
      ctx.strokeStyle="#f0c35a"; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(a[0],a[1]-hb); ctx.lineTo(e[0],e[1]-hb); ctx.stroke(); }
    for(let k=Math.floor(xa);k<xb;k++)spiStell("zaun",k,B+1.7,0.6,0.85);
    for(let k=Math.floor(xa/3);k*3<xb;k++){ const z=kernHash(k,7,31); if(z>0.5)spiStell("baum"+(z<0.75?0:1),k*3+z,B+6+z*2,0.95+z*0.35); }
    ctx.restore();
  }
  // ---- Ein flaches Ding (Huerde, Wand, Seil, Bogen) als senkrechte Flaeche QUER zur Bahn: unten von (x,y1) nach (x,y0), Hoehe in Bildpunkten ----
  function spiQuer(im,s,x,y0,y1,hoehePx,hebePx){
    const l=spiP(x,y1), r=spiP(x,y0), sx=s?s[0]:0, sy=s?s[1]:0, sw=s?s[2]:im.naturalWidth, sh=s?s[3]:im.naturalHeight;
    ctx.save(); ctx.imageSmoothingEnabled=false;
    ctx.transform((r[0]-l[0])/sw,(r[1]-l[1])/sw,0,hoehePx/sh,l[0],l[1]-hoehePx-(hebePx||0));
    ctx.drawImage(im,sx,sy,sw,sh,0,0,sw,sh);
    ctx.restore();
  }
  // liegendes (umgerissen) bzw. schief haengendes (gestuerzt) Hindernis
  function spiHindernisKaputt(im,e,x,ym,art,fh){
    const r=spiSpur()*0.36, sx=e.s[0], sy=e.s[1], sw=e.s[2], sh=e.s[3];
    ctx.save(); ctx.imageSmoothingEnabled=false;
    let o,ru,un;
    if(art==="durch"){ o=spiP(x+0.9,ym+r); ru=spiP(x+0.9,ym-r); un=spiP(x+0.15,ym+r); }
    else { const t=spiP(x+0.55,ym+r), t2=spiP(x+0.55,ym-r); o=[t[0],t[1]-e.h*fh*0.55]; ru=[t2[0],t2[1]-e.h*fh*0.55]; un=spiP(x,ym+r); }
    ctx.transform((ru[0]-o[0])/sw,(ru[1]-o[1])/sw,(un[0]-o[0])/sh,(un[1]-o[1])/sh,o[0],o[1]);
    ctx.drawImage(im,sx,sy,sw,sh,0,0,sw,sh);
    ctx.restore();
    if(art==="durch")for(let k=0;k<5;k++){ const z=kernHash(k,Math.round(x*3),Math.round(ym*7)), p=spiP(x+0.3+z*1.1,ym+(k/4-0.5)*r*2.2);
      ctx.fillStyle=k%2?"#7a5230":"#c9a06a"; ctx.fillRect(Math.round(p[0]),Math.round(p[1]-z*6),4,3); }
  }
  // Unter dem Draengeln (64-07) faechert das Feld an jeder Station auf: dort steht die volle Breite, ohne Trichter.
  const spiImKorridor=(y)=>spurtDrgAn()||Math.abs(y-spiBreite()/2)<SPF.hEng+0.8;
  function spiStationen(v){
    const liste=[], arten=BA().hindernisBilder||[], fh=SPI.figHoehe*spiKam.T;
    (BA().hindernisse||[]).forEach((h,i)=>{
      const e=SPI_BILDER[arten[i]]; if(!e||!e.d)return;
      const x=h*SPI.L+SPI.hinter;   // knapp hinter der Pruefstelle: der Laeufer steht am Hindernis, nicht darin
      if(x+3<v.xa||x-3>v.xb)return;
      const im=spiBild(e.d); if(!im)return;
      // Verengung: links und rechts laeuft ein Zaun schraeg auf das Hindernis zu
      if(spiFreiAn()&&!spurtDrgAn())for(const sg of [-1,1])for(let k=0;k<=9;k++){
        const f=k/9, zx=x-SPF.rampe+f*SPF.rampe, zy=spiBreite()/2+sg*(spiBreite()/2+0.3-f*(spiBreite()/2+0.3-SPF.hEng-0.75));
        liste.push({t:zx+zy,zeichne:()=>spiStell("zaun",zx,zy,0.6,0.85)});
      }
      for(let b=0;b<spiBahnN();b++){
        if(spiFreiAn()&&!spiImKorridor(spiSpurY(b)))continue;
        const ym=spiSpurY(b), kaputt=spiKaputt.get(b+"|"+i), r=spiSpur()*(spiFreiAn()?0.5:0.36);
        liste.push({t:x+ym+(kaputt==="durch"?0.4:0), zeichne:()=>{
          // bei freier Lauflinie steht die Stange quer ueber die ganze Bahn: Pfosten nur aussen und in der Mitte
          if(e.hebe)for(const y of spiFreiAn()?[...(!spiImKorridor(spiSpurY(b-1))||b===0?[ym-r]:[]),...(!spiImKorridor(spiSpurY(b+1))||b===spiBahnN()-1?[ym+r]:[])]:[ym+r,ym-r]){ const p=spiP(x,y), hp=(e.hebe+e.h*0.7)*fh*(kaputt?0.55:1);
            ctx.fillStyle="#2a1c10"; ctx.fillRect(Math.round(p[0]-3),Math.round(p[1]-hp),5,Math.round(hp));
            ctx.fillStyle="#8a6238"; ctx.fillRect(Math.round(p[0]-1),Math.round(p[1]-hp),2,Math.round(hp)); }
          if(kaputt)spiHindernisKaputt(im,e,x,ym,kaputt,fh);
          else spiQuer(im,e.s,x,ym-r,ym+r,e.h*fh,(e.hebe||0)*fh);
        }});
      }
    });
    return liste;
  }
  // ---- Start- und Zieltor wie beim Zeitfahren: zwei Pfosten, Banner mit lesbarer Schrift entlang der Torachse ----
  function spiTor(x,text,kariert){
    const B=spiBreite(), fh=SPI.figHoehe*spiKam.T, l=spiP(x,B+0.7), r=spiP(x,-0.7), hh=fh*(kariert?1.7:1.5), band=fh*0.5;
    const pfosten=(p)=>{ ctx.fillStyle="#171a21"; ctx.fillRect(Math.round(p[0]-5),Math.round(p[1]-hh-3),10,Math.round(hh+3));
      ctx.fillStyle="#cfd6e2"; ctx.fillRect(Math.round(p[0]-3),Math.round(p[1]-hh),5,Math.round(hh));
      ctx.fillStyle="#f0c35a"; ctx.fillRect(Math.round(p[0]-6),Math.round(p[1]-hh-9),12,7); };
    const banner=()=>{
      const poly=(a,b,f)=>{ ctx.fillStyle=f; ctx.beginPath(); ctx.moveTo(a[0],a[1]-hh); ctx.lineTo(b[0],b[1]-hh); ctx.lineTo(b[0],b[1]-hh+band); ctx.lineTo(a[0],a[1]-hh+band); ctx.closePath(); ctx.fill(); };
      const zw=(k)=>[l[0]+(r[0]-l[0])*k,l[1]+(r[1]-l[1])*k];
      poly(l,r,kariert?"#f4f1e6":"#d9534f");
      if(kariert){ const n=18; for(let q=0;q<n;q++){ const a=zw(q/n), b=zw((q+1)/n), h2=band/2, o=q%2?0:h2;
        ctx.fillStyle="#17171c"; ctx.beginPath(); ctx.moveTo(a[0],a[1]-hh+o); ctx.lineTo(b[0],b[1]-hh+o); ctx.lineTo(b[0],b[1]-hh+o+h2); ctx.lineTo(a[0],a[1]-hh+o+h2); ctx.closePath(); ctx.fill(); } }
      const m=zw(0.5), w=Math.atan2(r[1]-l[1],r[0]-l[0]), px=Math.max(13,Math.round(band*0.72));
      ctx.save(); ctx.translate(m[0],m[1]-hh+band/2); ctx.rotate(w);
      setzeFont(ctx,"800 "+px+"px 'Barlow Condensed','Arial Narrow',sans-serif"); ctx.textAlign="center"; ctx.textBaseline="middle";
      const tw=ctx.measureText(text).width+18;
      ctx.fillStyle=kariert?"#14161c":"#8f2723"; ctx.fillRect(-tw/2,-px*0.62,tw,px*1.24);
      ctx.fillStyle="#fff"; ctx.fillText(text,0,1);
      ctx.restore();
    };
    return {pfostenFern:()=>pfosten(r), vorn:()=>{ pfosten(l); banner(); }};
  }
  // ---- Was die Figur an ihrem Hindernis tut: {hub (Figurhoehen), duck 0..1} aus dem Abstand zum Hindernis, nur bei sauberem Durchgang ----
  function spiPose(u,o){
    let pose={hub:0,duck:0,art:null};
    (BA().hindernisse||[]).forEach((h,i)=>{
      const e=SPI_BILDER[(BA().hindernisBilder||[])[i]]; if(!e)return;
      const d=o.x-(h*SPI.L+SPI.hinter);
      if(Math.abs(d)>=e.weite||spiAusgang.has(u.id+"|"+i)||u.stolper>0)return;
      const t=(d+e.weite)/(2*e.weite), b=Math.sin(Math.PI*t);
      if(e.tat==="ducken")pose={hub:0,duck:Math.min(1,b*1.7),art:e.tat};
      else pose={hub:e.hub*(e.tat==="klettern"?Math.min(1,b*1.35):b),duck:0,art:e.tat};
    });
    return pose;
  }
  // ---- Ersatzfigur (Laeufer ohne eigene Pixelfigur) und ihr Portraetkreis (29.12.): beim Sturz liegt sie geneigt da (Standbild, Kopf sichtbar) statt
  // im letzten Bild des LPC-Sturzblatts; der Kreis wird nicht mitgedreht, sondern je Bild gesammelt und mittig ueber der Figur gesetzt (spiKreise).
  const SPI_LIEGT=1.3;            // Neigung in Laufrichtung (Bogenmass)
  const spiKoerper=[];            // je Figur dieses Bildes: {id,u,x,halb,top,unten,y0,r,z,alpha}
  const spiKreisOrt=new Map();    // id -> {y,r} des gezeichneten Kreises (Namensschilder beginnen darueber)
  function spiSprite(u,s,x,fuss,sx,sy,liegt,winkel){
    const ersatz=ohneEigeneFigur(u.n), Z=groesseFaktor(s.groesse), fy=18*Z-16;
    ctx.translate(x,fuss);
    if(winkel)ctx.rotate(winkel);
    const k={id:u.id,u,x,halb:10*Z*sx,top:fuss+(-16-31*Z)*sy,unten:fuss+fy*sy,y0:0,r:0,z:Z*sx,alpha:ctx.globalAlpha};
    if(ersatz){
      s.vizOhneMarke=true;
      if(liegt){
        s.down=false; s.vizSturz=false; s.lunge=0; s.vx=0; s.vy=0; s.vizAniPhase=0;
        ctx.translate(0,(fy-9*Z)*sy); ctx.rotate(SPI_LIEGT); ctx.translate(0,-fy*sy);
        k.x=x+22*Z*sx; k.halb=26*Z*sx; k.top=fuss+(fy-22*Z)*sy;
      }
      k.r=Math.max(7,11*k.z);
      k.y0=liegt?k.top-k.r-1:fuss+(-16-31*Z)*sy-k.r-3;   // direkt ueber dem Scheitel des Standardkoerpers
    }
    spiKoerper.push(k);
    ctx.scale(sx,sy);
    zeichneSprite(ctx,s,0,-16);
  }
  // Kreise von vorn nach hinten setzen: mittig ueber der eigenen Figur; liegt dort schon ein Kreis (oder beim Rempler einer der beiden Beteiligten), hoeher mit kurzem Strich.
  function spiKreise(){
    const gesetzt=[]; spiKreisOrt.clear();
    const vorrang=(k)=>spiRemplerNah()&&spiFokus.ids.includes(k.id)?1:0;   // beim Rempler bekommen die beiden ihren Platz zuerst
    for(const k of spiKoerper.filter(v=>v.r).sort((a,b)=>vorrang(b)-vorrang(a)||b.unten-a.unten)){
      const r=k.r, x=k.x, oben=Math.min(k.y0,hudBandUnten()+r+2); let y=k.y0;
      for(let i=0;i<16;i++){
        const g=gesetzt.find(v=>Math.hypot(v.x-x,v.y-y)<v.r+r+2);
        const f=g||!spiRemplerNah()?null:spiKoerper.find(v=>v.id!==k.id&&spiFokus.ids.includes(v.id)&&Math.abs(v.x-x)<v.halb+r*0.6&&y+r*0.8>v.top&&y-r*0.8<v.unten);
        if(!g&&!f)break;
        y=Math.min(y-2,g?g.y-g.r-r-3:f.top-r*0.8-1);
        if(y<=oben){ y=oben; break; }
      }
      gesetzt.push({x,y,r}); spiKreisOrt.set(k.id,{x,y,r});
      ctx.save(); ctx.globalAlpha=k.alpha;
      if(y<k.y0-4){ ctx.strokeStyle=bahnSeitenFarbe(k.u.seite); ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(x,y+r); ctx.lineTo(x,k.y0+r*0.6); ctx.stroke(); }
      zeichneGesichtsMarke(ctx,{n:k.u.n,side:k.u.seite},x,y,k.z);
      ctx.restore();
      spiBelegt.push({id:null,x,y,w:r*2+2,h:r*2+2});
    }
    spiKoerper.length=0;
  }
  // ---- Ein Laeufer auf der Bahn: Fuesse auf seiner Weltstelle, Blick in Laufrichtung (im Bild Suedost) ----
  function spiLaeufer(u){
    const o=spiOrt(u), p=spiP(o.x,o.y), sk=spiKam.T*SPI.figJeT, farbe=bahnSeitenFarbe(u.seite), pose=spiPose(u,o);
    const laeuft=rennT>0&&(u.v||0)>1&&u.stolper<=0&&u.fertig==null;
    const hub=pose.hub*SPI.figHoehe*spiKam.T;
    ctx.save();
    // Staubfahne hinter dem Laeufer (Tempo sichtbar), aus der Schrittzahl, ohne Zufall
    if(laeuft&&!hub)for(let i=0;i<3;i++){
      const f=(((u.vizSchritt||0)*2+i/3)%1+1)%1, q=spiP(o.x-0.35-f*1.3,o.y+(i-1)*0.14);
      ctx.fillStyle="rgba(236,214,170,"+(0.5*(1-f)).toFixed(3)+")"; ctx.beginPath(); ctx.arc(q[0],q[1]-spiKam.T*(0.04+f*0.12),spiKam.T*(0.05+f*0.1),0,6.283); ctx.fill();
    }
    const schrumpf=1-0.35*Math.min(1,pose.hub);
    ctx.fillStyle="rgba(0,0,0,.38)"; ctx.beginPath(); ctx.ellipse(p[0],p[1],spiKam.T*0.3*schrumpf,spiKam.T*0.15*schrumpf,0,0,6.283); ctx.fill();
    ctx.strokeStyle=farbe; ctx.lineWidth=2; ctx.beginPath(); ctx.ellipse(p[0],p[1],spiKam.T*0.31,spiKam.T*0.155,0,0,6.283); ctx.stroke();
    if(spiRemplerNah()&&!spiFokus.ids.includes(u.id))ctx.globalAlpha=0.4;   // beim Rempler treten die Unbeteiligten zurueck
    // Die beiden des Remplers bleiben fuer den Moment auf den Beinen (geneigt), damit sie Schulter an Schulter stehen; danach liegt, wer gestuerzt ist.
    const paar=spiRemplerNah()&&spiFokus.ids.includes(u.id), liegt=u.stolper>0&&!paar;
    spiSprite(u,{n:u.n,id:u.id,side:u.seite,vx:laeuft?3.6:0,vy:laeuft?1.8:0,vizBlick:3,vizBlick8:1,
      vizAniPhase:laeuft?u.vizSchritt:undefined, lunge:u.lungeVis>0?0.15:0, down:liegt, vizSturz:liegt,
      hp:1,max:1,groesse:Math.max(SPI.gMin,Math.min(SPI.gMax,u.groesse||SPI.gMax))},p[0],p[1]-hub,
      sk*(1+0.12*pose.duck),sk*(1-0.42*pose.duck),liegt,paar&&u.stolper>0?0.3:(pose.art==="sprung"?0.14*Math.min(1,pose.hub*2):(liegt?0:spiNeig(u))));
    ctx.restore();
    // Spritzer beim Sturz in den Wassergraben
    if(u.stolper>0&&(BA().hindernisse||[]).some((h,i)=>(BA().hindernisBilder||[])[i]==="wasser"&&Math.abs(o.x-(h*SPI.L+SPI.hinter))<1.4))
      for(let k=0;k<12;k++){ const f=(jetztMs()/520+k/12)%1, a=k*0.53; ctx.fillStyle="rgba(190,230,255,"+(1-f).toFixed(2)+")";
        ctx.fillRect(Math.round(p[0]+Math.cos(a)*f*spiKam.T*0.8),Math.round(p[1]-Math.sin(Math.PI*f)*spiKam.T*(0.4+0.4*kernHash(k,3,5))),4,4); }
  }
  // ---- Schilder: Rang und Kuerzel in Teamfarbe, darunter die Puste; gestapelt, damit sich nichts deckt ----
  function spiPille(text,x,y,o){
    setzeFont(ctx,"700 "+(o.px||12)+"px 'Barlow Condensed','Arial Narrow',sans-serif");
    const w=ctx.measureText(text).width+9, h=(o.px||12)+5;
    ctx.fillStyle=o.bg||"rgba(8,11,17,.9)"; ctx.fillRect(Math.round(x-w/2),Math.round(y-h/2),Math.ceil(w),h);
    ctx.strokeStyle=o.rand||"rgba(244,230,196,.35)"; ctx.lineWidth=1.5; ctx.strokeRect(Math.round(x-w/2)+0.5,Math.round(y-h/2)+0.5,Math.ceil(w),h);
    ctx.fillStyle=o.col||"#eef2f8"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText(text,x,y+1);
    return [w,h];
  }
  // Ein Schild (w x h um x,y) so weit nach oben schieben, bis es weder eine fremde Figur noch ein anderes Schild deckt (HYROX-Halle).
  function spiFrei(gelegt,id,x,y,w,h){
    const oben=y-spiKam.T*SPI.figHoehe*4;
    for(let v=0;v<16&&y>oben;v++){ const hit=gelegt.find(g=>g.id!==id&&Math.abs(g.x-x)<(g.w+w)/2&&Math.abs(g.y-y)<(g.h+h)/2); if(!hit)break; y=hit.y-(hit.h+h)/2-1; }
    return y;
  }
  // PLATZ FUER EIN SCHILD (Huerdenlauf und Hatz): erst ueber der Figur, dann seitlich und hoeher; frei heisst: kein anderes Schild, keine fremde
  // Figur, keine Tafel, kein Fallgitter. Gibt es keinen freien Platz, entfaellt das Schild (lieber keins als uebereinander). null = kein Platz.
  function spiPlatz(gelegt,id,x,y,w,h){
    const T=spiKam.T, dx=w/2+T*0.45, oben=hudBandUnten()+h/2+2, kand=[];
    for(let st=0;st<4;st++){
      const yy=y-st*(h+3);
      kand.push([x,yy]);
      if(st<3)kand.push([x+dx,yy+T*0.5],[x-dx,yy+T*0.5]);
      if(st<2)kand.push([x+dx*1.8,yy+T*0.9],[x-dx*1.8,yy+T*0.9]);
    }
    for(const [kx,ky] of kand){
      const cx=spiInnen(kx,w);
      if(ky<oben||ky>H-h/2-2)continue;
      if(gelegt.some(g=>g.id!==id&&Math.abs(g.x-cx)<(g.w+w)/2+2&&Math.abs(g.y-ky)<(g.h+h)/2+1))continue;
      return [cx,ky];
    }
    return null;
  }
  // Verbindungsstrich vom versetzten Schild zur Figur, damit man sieht, wem es gehoert.
  function spiStrich(x,y,h,kx,ky,farbe){
    if(Math.abs(x-kx)<spiKam.T*0.35&&ky-y<h*1.6)return;
    ctx.strokeStyle=farbe; ctx.lineWidth=1.5; ctx.beginPath(); ctx.moveTo(x,y+h/2); ctx.lineTo(kx,ky); ctx.stroke();
  }
  function spiRang(){
    return [...LAEUFER].sort((a,b)=>{ const pa=rennFertig.indexOf(a), pb=rennFertig.indexOf(b);
      if(pa>=0||pb>=0)return pa<0?1:(pb<0?-1:pa-pb); return b.pos-a.pos||a.id-b.id; });
  }
  function spiSchilder(){
    const rang=spiRang(), los=rennT>0.3, gelegt=[...spiBelegt], px=spiPx();
    const fok=spiFokusAn()&&(spiFokus.art!=="rempler"||spiRemplerNah())?spiFokus.ids:null;
    const hoch=SPI.figHoehe*spiKam.T*0.98;
    const alle=LAEUFER.map(u=>{ const o=spiOrt(u), p=spiP(o.x,o.y); return {u,x:p[0],fuss:p[1],y:p[1]-hoch-spiPose(u,o).hub*SPI.figHoehe*spiKam.T}; });
    for(const s of alle)gelegt.push({id:s.u.id,x:s.x,y:s.fuss-spiKam.T*0.85,w:spiKam.T*0.55,h:spiKam.T*1.5});
    // In Gruppen nur die Fuehrenden, das eigene Team und Gestuerzte; wer allein laeuft, bekommt sein Kuerzel.
    const reihe=alle.filter(s=>s.x>=SEITEN_RAND_L+8&&s.x<=W-SEITEN_RAND_R-8&&s.fuss>=hudBandUnten()+spiKam.T*0.7&&s.fuss<=H-4).map(s=>{
      const u=s.u, platz=rang.indexOf(u), fokus=!!fok&&fok.includes(u.id), eigen=spiEigen(u);
      const allein=!alle.some(o=>o.u!==u&&Math.hypot(o.x-s.x,o.fuss-s.fuss)<spiKam.T*1.1);
      const prio=fokus?0:(los&&platz===0?1:(eigen?2:(los&&platz<3?3:(u.stolper>0?4:(allein?5:-1)))));
      return Object.assign(s,{platz,fokus,eigen,allein,prio});
    }).filter(s=>s.prio>=0&&(!fok||s.fokus)).sort((a,b)=>a.prio-b.prio||a.platz-b.platz);
    for(const s of reihe){
      const u=s.u, fuehrt=los&&s.platz===0, voll=s.eigen||s.fokus||(los&&s.platz<3);
      let text=spiSchildText(u,los?s.platz+1:null,voll);
      // Haben sich beide gegenseitig gerempelt (Versuchs-Protokoll), bleibt es bei den Namen: keine Richtung behaupten.
      if(s.fokus&&spiFokus.art==="rempler"&&spiFokus.drg)text+="  "+(u.id===spiFokus.ids[0]?spiFokus.drg.a:spiFokus.drg.z);
      const beide=!!fok&&spurtTackleLog.some(e=>e.id===spiFokus.ids[1]&&e.ziel===spiFokus.ids[0]);
      if(s.fokus&&spiFokus.art==="rempler"&&!spiFokus.drg&&fok&&!beide){
        const aus=u.id===spiFokus.ids[1]&&floats.find(f=>f._laeufer===u.id&&/^(getackelt|gerammt|h\u00e4lt stand|weicht aus)/i.test(f.txt||""));   // Ausgang aus der Rechnung
        text+=u.id===spiFokus.ids[0]?"  rempelt":"  "+(aus?aus.txt:"wird gerempelt");
      }
      const gr=s.fokus?px+3:(voll?px:px-2);
      setzeFont(ctx,"700 "+gr+"px 'Barlow Condensed','Arial Narrow',sans-serif");
      const w=ctx.measureText(text).width+11, h=gr+11;
      const kreis=spiKreisOrt.get(u.id), sx=kreis?kreis.x:s.x, sy=kreis?Math.min(s.y,kreis.y-kreis.r-h/2-2):s.y;   // ueber dem Kreis
      const ort=spiPlatz(gelegt,u.id,sx,sy,w,h); if(!ort)continue;
      const [x,y]=ort; gelegt.push({x,y,w,h});
      spiStrich(x,y,h,sx,kreis?kreis.y-kreis.r:sy+spiKam.T*0.2,bahnSeitenFarbe(u.seite));
      spiPille(text,x,y,{px:gr,rand:s.eigen?"#ffffff":bahnSeitenFarbe(u.seite),bg:s.fokus?"#c0392b":(fuehrt?"#f0c35a":undefined),col:s.fokus?"#fff":(fuehrt?"#1a1206":undefined)});
      if(fuehrt&&!fok&&spiFuehrung.neu===u.id&&jetztMs()-spiFuehrung.ab<2600){ const n=spiPlatz(gelegt,u.id,x,y-h-2,100,gr+7); if(n){ gelegt.push({x:n[0],y:n[1],w:100,h:gr+7}); spiPille("NEUE F\u00dcHRUNG",n[0],n[1],{px:gr,bg:"#d9534f",col:"#fff"}); } }
      const a=u.reserveMax>0?Math.max(0,Math.min(1,u.reserve/u.reserveMax)):1;
      const yb=Math.round(y+gr/2+4);
      ctx.fillStyle="rgba(8,10,14,.7)"; ctx.fillRect(Math.round(x-w/2),yb,Math.ceil(w),4);
      ctx.fillStyle=u.leer?"#ff6058":(a<0.3?"#f3b54a":"#62d394"); ctx.fillRect(Math.round(x-w/2),yb,Math.ceil(w*a),4);
    }
  }
  // REMPLER: beide Beteiligten hervorheben (Bodenringe, Verbindung) und das Schild mit dem Abstand aus der Rechnung direkt an die Figuren setzen.
  function spiRemplerMarke(){
    if(!spiRemplerNah())return;
    const [a,z]=spiFokus.ids.map(id=>LAEUFER.find(u=>u.id===id)); if(!a||!z)return;
    const pa=spiP(spiOrt(a).x,spiOrt(a).y), pz=spiP(spiOrt(z).x,spiOrt(z).y), puls=1+0.12*Math.sin(jetztMs()/90);
    ctx.strokeStyle="#ffd75a"; ctx.lineWidth=4;
    for(const p of [pa,pz]){ ctx.beginPath(); ctx.ellipse(p[0],p[1],spiKam.T*0.46*puls,spiKam.T*0.23*puls,0,0,6.283); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(pa[0],pa[1]); ctx.lineTo(pz[0],pz[1]); ctx.stroke();
  }
  function spiRemplerSchild(){
    if(!spiRemplerNah())return;
    const [a,z]=spiFokus.ids.map(id=>LAEUFER.find(u=>u.id===id)); if(!a||!z)return;
    const pa=spiP(spiOrt(a).x,spiOrt(a).y), pz=spiP(spiOrt(z).x,spiOrt(z).y);
    // unter den Fuessen: oben stehen die Namensschilder
    const t=spiFokus.drg?spiFokus.drg.wort:"REMPLER", px=spiPx()+4, y=Math.min(H-20,Math.max(pa[1],pz[1])+spiKam.T*0.55);
    const x=spiInnen((pa[0]+pz[0])/2,spiPx()*8), [w,h]=spiPille(t,x,y,{px,bg:"#c0392b",col:"#fff",rand:"#ffd75a"});
    spiBelegt.push({id:null,x,y,w,h});
  }
  // Oben mitten: entweder der laufende Vorfall (Rempler, Sturz) oder der Stand der ersten drei.
  function spiLageSatz(){
    if(rennT<0.3&&!spiFokusAn())return;
    const y=hudBandUnten()+spiPx()/2+8;
    // Der Vorfall steht unten: oben liegen die Einblender des Hauses (Fuehrungswechsel, On Fire) und wuerden ihn verdecken.
    if(spiFokusAn()){ if(spiFokus.art!=="rempler")spiSatz(spiFokus.text+"!",H-spiPx()-22,{bg:"#c0392b",col:"#fff",rand:"#f0c35a",px:spiPx()+5}); return; }   // Rempler: Schild an den Figuren (spiRemplerSchild)
    if(rennFertig.length)return;
    const rang=spiRang(), ab=(u)=>"+"+Math.max(0,spiGrundX(rang[0])-spiGrundX(u)).toFixed(1).replace(".",",")+" m";
    spiSatz("1. "+spiLang(rang[0])+(rang[1]?"   \u00b7   2. "+spiLang(rang[1])+" "+ab(rang[1]):"")+(rang[2]?"   \u00b7   3. "+spiLang(rang[2])+" "+ab(rang[2]):""),y,{rand:"#f0c35a",col:"#f4e6c4"});
  }
  function spiStationsSchilder(){
    const namen=BA().hindernisNamen||[];
    (BA().hindernisse||[]).forEach((h,i)=>{
      if(!namen[i])return;
      const p=spiP(h*SPI.L+SPI.hinter,spiBreite()+1.0);
      if(p[0]<-40||p[0]>W+40||p[1]<-10||p[1]>H+10)return;
      spiPille(namen[i],p[0],p[1],{px:spiPx()-2,col:"#f4e6c4"});
    });
  }
  // Zehnerschilder am vorderen Rand, Randmarken fuer Abgehaengte, Schwebetexte der Rempler ueber der Figur
  function spiMarken(){
    for(let m=20;m<SPI.L;m+=20){
      const p=spiP(m,spiBreite()+0.9);
      if(p[0]<SEITEN_RAND_L+20||p[0]>W-SEITEN_RAND_R-20||p[1]<hudBandUnten()+12||p[1]>H-8||(BA().hindernisse||[]).some(h=>Math.abs(h*SPI.L+SPI.hinter-m)<3))continue;
      spiPille(m+" m",p[0],p[1],{px:11,col:"#d9e2ee"});
    }
    const rang=spiRang(), spitze=rang.length?spiOrt(rang[0]).x:0;
    let n=0;
    for(const u of rang){
      const o=spiOrt(u), p=spiP(o.x,o.y);
      if(p[0]>=SEITEN_RAND_L+8&&p[1]>=hudBandUnten()+20&&p[0]<=W-SEITEN_RAND_R-8)continue;   // unter den Spielerkarten = nicht zu sehen
      const t=(rang.indexOf(u)+1)+" "+(spiEigen(u)||u===rang[0]?spiLang(u):kernKuerzel(u))+(u===rang[0]?"  l\u00e4uft vorn weg":"  "+Math.max(1,Math.round(spitze-o.x))+" m zur\u00fcck");
      setzeFont(ctx,"700 "+(spiPx()-2)+"px 'Barlow Condensed','Arial Narrow',sans-serif");
      spiPille(t,SEITEN_RAND_L+ctx.measureText(t).width/2+12,H-18-(n++)*(spiPx()+5),{px:spiPx()-2,rand:spiEigen(u)?"#ffffff":bahnSeitenFarbe(u.seite)});
    }
  }
  function spiSchwebe(){
    const fok=spiRemplerNah();   // beim Rempler nur das Schild an den Beteiligten
    for(const f of floats){
      if(fok)continue;
      if(f._laeufer==null||!/^(getackelt|gerammt|h\u00e4lt stand|weicht aus|foul|eingebrochen|stolpert)/i.test(f.txt||"")||f.life<0.45)continue;
      const u=LAEUFER.find(x=>x.id===f._laeufer); if(!u)continue;
      const o=spiOrt(u), p=spiP(o.x,o.y);
      ctx.globalAlpha=Math.max(0,Math.min(1,f.life));
      spiPille(f.txt,p[0]+spiKam.T*1.1,p[1]-spiKam.T*(0.6+(1-f.life)*0.25),{px:f.crit?15:13,col:f.crit?"#ff8a7a":"#f4e6c4"});
      ctx.globalAlpha=1;
    }
  }
  // ---- Zieleinlauf: Reihenfolge mit Abstand in Sekunden (gebuchte Zeiten) und kurzer Zielfoto-Satz ----
  function spiZielTafel(){
    const ziel=rennFertig.filter(u=>!u.raus); if(!ziel.length)return;
    const erster=bahnZeit(ziel[0]), bw=196, zh=19, x=W-SEITEN_RAND_R-bw-12, y=hudBandUnten()+10;
    ctx.fillStyle="rgba(10,13,20,.93)"; ctx.fillRect(x,y,bw,26+ziel.length*zh);
    spiBelegt.push({id:null,x:x+bw/2,y:y+(26+ziel.length*zh)/2,w:bw,h:26+ziel.length*zh});
    ctx.fillStyle="#f0c35a"; ctx.fillRect(x,y,bw,3);
    setzeFont(ctx,"800 14px 'Barlow Condensed','Arial Narrow',sans-serif"); ctx.textBaseline="middle";
    ctx.textAlign="left"; ctx.fillText("REIHENFOLGE IM ZIEL",x+10,y+15);
    ziel.forEach((u,i)=>{
      const yz=y+33+i*zh;
      ctx.fillStyle=bahnSeitenFarbe(u.seite); ctx.fillRect(x+8,yz-7,4,14);
      ctx.textAlign="left"; ctx.fillStyle="#eef2f8"; ctx.fillText((i+1)+".  "+u.n.slice(0,16),x+18,yz);
      ctx.textAlign="right"; ctx.fillStyle=i?"#9aa7ba":"#f0c35a";
      ctx.fillText(i?"+"+bahnRealSek(bahnZeit(u)-erster).toFixed(2).replace(".",",")+" s":fmtZielzeit(erster),x+bw-8,yz);
    });
    if(spiZielfoto.text&&jetztMs()-spiZielfoto.ab<4500)
      spiPille(spiZielfoto.text,(SEITEN_RAND_L+W-SEITEN_RAND_R)/2,H-34,{px:19,bg:"#f0c35a",col:"#1a1206"});
  }
  // Was die Ansicht gerade zeigt (nur lesen): Aktionen je Laeufer, laufende Rempler mit Abstand im Bild, Fuehrung, Ziel.
  function spiStand(){
    const rp=spiFokusAn()&&spiFokus.drg?spiFokus.ids.map(id=>(LAEUFER.find(u=>u.id===id)||{}).n):null;
    return { rennT, fertig:rennFertig.length, duelle:spiFrei_.duelle, rempelPaar:rp, bande:remplerBandeZuletzt,
      lage:LAEUFER.map(u=>({n:u.n,seite:u.seite,x:+spiOrt(u).x.toFixed(3),y:+spiOrt(u).y.toFixed(3),xr:+(bahnHyroxAktiv?spiOrt(u).x:spiOrt(u).x+spiVersatz(u)).toFixed(3),raus:!!u.raus,fertig:u.fertig??null})),
      aktionen:LAEUFER.map(u=>{ const o=spiOrt(u), p=spiPose(u,o); const q=spiP(o.x,o.y); return {n:u.n,x:+o.x.toFixed(2),y:+o.y.toFixed(2),bild:[Math.round(q[0]),Math.round(q[1])],tat:p.art,sturz:u.stolper>0}; }).filter(a=>a.tat||a.sturz),
      rempler:[...spiStoesse].map(([id,s])=>{ const a=LAEUFER.find(u=>u.id===id), z=LAEUFER.find(u=>u.id===s.ziel); if(!a||!z)return null;
        const ao=spiOrt(a), zo=spiOrt(z); return {taeter:a.n,ziel:z.n,abstandM:+Math.hypot(ao.x-zo.x,ao.y-zo.y).toFixed(2),anteil:+spiStossAnteil(s).toFixed(2)}; }).filter(Boolean),
      fuehrung:spiFuehrung.neu!=null&&jetztMs()-spiFuehrung.ab<2600, zielfoto:spiZielfoto.text,
      schnitt:sprRg&&sprRg.wellen===HATZ_WELLEN?{tafel:sprRg.tafel>0?sprRg.text:null, plan:sprRg.plan.map(f=>f.map(v=>+v.toFixed(2))), schnitte:sprRg.schnitte.map(c=>c.sek)}:null };
  }
  function spiZeichnen(){
    if(rennT<=0)spiNeu();
    if(bahnHatzAktiv){ sphZeichnen(); return; }
    if(bahnHyroxAktiv){ hxZeichnen(); return; }
    spiRempler();
    spiDraengeln();
    spiAusgaenge();
    spiEreignisse();
    spiFreiTakt();
    spiKameraTakt();
    spiBelegt.length=0;
    const v=spiSicht();
    spiBodenZeichnen(v);
    spiKulisse(v);
    const B=spiBreite();
    const dinge=spiStationen(v);
    for(const u of LAEUFER){ const o=spiOrt(u); dinge.push({t:o.x+o.y,zeichne:()=>spiLaeufer(u)}); }
    // Start- und Zieltor quer ueber die Bahn (Start hinter dem Feld)
    const start=spiTor(-1.5,"START",false), ziel=spiTor(SPI.L+0.3,"ZIEL",true);
    dinge.push({t:-1e3,zeichne:()=>{ start.pfostenFern(); start.vorn(); }});
    dinge.push({t:SPI.L-0.4,zeichne:ziel.pfostenFern});
    dinge.push({t:SPI.L+0.3+B+0.7,zeichne:ziel.vorn});
    dinge.sort((a,b)=>a.t-b.t);
    spiRemplerMarke();
    spiKoerper.length=0;
    for(const d of dinge)d.zeichne();
    spiDuellZeichnen(spiOrt);
    spiStationsSchilder();
    spiMarken();
    spiLageSatz();
    spiZielTafel();
    zeichneEffekte(1/60);
    spiKreise();
    spiRemplerSchild();
    spiSchilder();
    spiSchwebe();
    ctx.globalAlpha=1;
  }
  // ===================================================================================
  // DIE HATZ IM STEINBRUCH (23.12.), reine Anzeige. Gerechnet (63-08) sind nur die Wellen: wer am Wellenende raus ist, mit welchem Rang. Die Wege im Bild sind eine
  // reine Funktion aus rennT und diesen Vorgaben: wer durchkommt, ist vor dem Fallgitter durch; wer rausfliegt, steht davor, wenn es faellt, und wird dort vom
  // Jaeger gepackt (Abstand unter 1 m). Die Huerden und Rempler der Wellenrechnung sind keine einzelnen Ereignisse und werden deshalb nicht gezeigt.
  // Fallgitter und Steinbruchwaende sind als Iso-Koerper gezeichnet (keine neuen Bilder), Jaeger ist der vorhandene Waechter aus Takeshi.
  // ===================================================================================
  const SPH=Object.freeze({ torH:3.2, sturz:0.35, jagd:0.9, torK:0.4, tempo:2.4, fest:8 });
  const sphAufgedeckt=new Map();   // Wellenindex -> Wanduhr-Zeit (ms), ab der das Bild die Aufdeckung zeigt
  // Je Welle eine echte Laufstrecke: Tempo mal Wellendauer in Zuschauersekunden (vorher 90 m in zwei Minuten, die Figuren standen scheinbar). Rein kosmetisch.
  const sphStrecke=()=>Math.max(40,HATZ_WELLEN_DAUER*zeitFaktor()*SPH.tempo);
  const sphGitterX=(k)=>(k+1)*sphStrecke();
  const sphEnde=()=>sphGitterX((HATZ_WELLEN?HATZ_WELLEN.length:1)-1);
  // Reihenfolge in einer Welle: nach der gerechneten Wellen-Note (63-08, hatzNoten), sonst nach Endrang.
  const sphNote=(k)=>(a,b)=>{ const n=hatzNoten.get(k); return (n?(n.get(b.id)||0)-(n.get(a.id)||0):0)||(a.hatzRang||99)-(b.hatzRang||99)||a.id-b.id; };
  // Wer steht wie in der Welle k: {feld, durch (beste zuerst), gepackt (knappste zuerst)}
  function sphWelle(k){
    let feld=[...LAEUFER];
    for(let i=0;i<=k;i++){
      const weg=new Set(HATZ_WELLEN[i].rausIds), n=sphNote(i);
      const durch=feld.filter(v=>!weg.has(v.id)).sort(n), gepackt=feld.filter(v=>weg.has(v.id)).sort(n);
      if(i===k)return {feld,durch,gepackt};
      feld=durch;
    }
    return {feld,durch:feld,gepackt:[]};
  }
  const sphDrgAn=()=>bahnHatzAktiv&&!!HATZ_WELLEN&&!!HATZ_WELLEN[0].hdr;
  const sphDauerSeit=(k)=>sphAufgedeckt.has(k)?(jetztMs()-sphAufgedeckt.get(k))/1000:-1;
  // Der Weg eines Laeufers zum Zeitpunkt rennT: {x, laeuft, raus (Wellenindex oder -1)}. Alle laufen bis zum Gitter, die Schwaecheren fallen dabei
  // nach und nach zurueck: wer durchkommt, ist vor dem Fall durch (1,6 bis 4,8 m dahinter), wer rausfliegt, steht davor (1,3 bis 6 m).
  function sphLauf(u,zeit){
    const T=zeit==null?rennT:zeit;
    let x=0, laeuft=false, raus=-1;
    if(!HATZ_WELLEN)return {x,laeuft,raus};
    let feld=[...LAEUFER];
    for(let k=0;k<HATZ_WELLEN.length;k++){
      const w=HATZ_WELLEN[k], t0=w.ende-HATZ_WELLEN_DAUER;
      if(T<=t0)break;
      const weg=new Set(w.rausIds), n=sphNote(k);
      const durch=feld.filter(v=>!weg.has(v.id)).sort(n), gepackt=feld.filter(v=>weg.has(v.id)).sort(n);
      const gx=sphGitterX(k), i=durch.indexOf(u), j=gepackt.indexOf(u);
      if(i<0&&j<0)break;
      const off=i>=0?4.8-i*(3.2/Math.max(1,durch.length-1)):-1.3-j*(4.7/Math.max(1,gepackt.length-1));
      const p=Math.min(1,(T-t0)/HATZ_WELLEN_DAUER);
      const spaet=p*p*(3-2*p), start=-(feld.indexOf(u)%2)*1.5*Math.max(0,1-p*12)*(k?0:1);
      // Unter spurtDraengeln rechnet die Aufstellung (63-08, hdrLage) Versatz und Rueckfall; sonst die reine Anzeige-Regel.
      if(w.hdr)x=(k?sphGitterX(k-1):0)*(1-hdrAnteil(p))+gx*hdrAnteil(p)+hdrLage(w.hdr,u.id,p).x+start;
      else x+=(gx-x)*(0.85*p+0.15*spaet)+off*p+start;   // die Luecken gehen gleichmaessig auf: man sieht, wer nicht mithaelt
      laeuft=p<1&&T>t0;
      if(j>=0){ if(T>=w.ende){ raus=k; laeuft=false; } break; }
      feld=durch;
      if(p<1)break;
    }
    return {x,laeuft,raus};
  }
  // ZWISCHENSTAND (Sichtung 23.12.): wer gepackt ist, steht hinter allen, die noch laufen (vorher zaehlte sein `fertig` als Zieleinlauf und stellte ihn
  // nach vorn). Unter den Laufenden entscheidet in der Iso-Ansicht die gezeigte Lage; `u.pos` streut dort nur nach der Kennnummer. 0 = Regel darunter.
  function sphStandVergleich(a,b){
    if(!!a.raus!==!!b.raus)return a.raus?1:-1;
    if(a.raus||a.fertig!=null||b.fertig!=null||!spiIsoAn())return 0;
    return sphLauf(b).x-sphLauf(a).x;
  }
  function sphOrt(u){
    const l=sphLauf(u), y=spiLinieY(u);
    return {x:l.x-spiVersatz(u), y:y+(l.laeuft&&!spiFreiAn()?Math.sin(l.x*0.35+u.id*1.7)*0.12:0)};
  }
  // Die Jaeger: waehrend der Welle zwei hinter dem Feld; nach dem Fallgitter je Gepacktem einer, der von der Wandseite herankommt.
  function sphJaeger(){
    const liste=[]; if(!HATZ_WELLEN)return liste;
    const B=spiBreite();
    HATZ_WELLEN.forEach((w,k)=>{
      const t0=w.ende-HATZ_WELLEN_DAUER; if(rennT<=t0)return;
      const s=sphDauerSeit(k);
      if(s>=0){
        for(const id of w.rausIds){ const u=LAEUFER.find(v=>v.id===id); if(!u)continue;
          const o=sphOrt(u), a=Math.min(1,s/SPH.jagd);
          liste.push({x:o.x-0.7-(1-a)*4, y:o.y-0.55-(1-a)*Math.max(1,o.y+2.2), laeuft:a<1, opfer:u, da:a>=1});
        }
        return;
      }
      const offen=LAEUFER.filter(u=>{ const l=sphLauf(u); return l.raus<0; }); if(!offen.length)return;
      const hinten=Math.min(...offen.map(u=>sphOrt(u).x)), p=Math.min(1,(rennT-t0)/HATZ_WELLEN_DAUER);
      [0.1,B-0.1].forEach((y,i)=>liste.push({x:hinten-3.2-(1-p)*4-i*0.9, y, laeuft:p<1, opfer:null, da:false}));
    });
    return liste;
  }
  function sphP(x,y,z){ const p=spiP(x,y); return [p[0],p[1]-(z||0)*spiKam.T]; }
  function sphPoly(pkt,farbe){ ctx.fillStyle=farbe; ctx.beginPath(); pkt.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1])); ctx.closePath(); ctx.fill(); }
  // Iso-Steinblock: Deckflaeche und die zwei sichtbaren Seiten (+x rechts, +y links), mit Lagerfugen und versetzten Stossfugen.
  function sphBlock(x0,x1,y0,y1,z0,z1,ton){
    sphPoly([sphP(x1,y0,z0),sphP(x1,y1,z0),sphP(x1,y1,z1),sphP(x1,y0,z1)],ton[1]);
    sphPoly([sphP(x0,y1,z0),sphP(x1,y1,z0),sphP(x1,y1,z1),sphP(x0,y1,z1)],ton[2]);
    sphPoly([sphP(x0,y0,z1),sphP(x1,y0,z1),sphP(x1,y1,z1),sphP(x0,y1,z1)],ton[0]);
    ctx.strokeStyle="rgba(20,14,10,.55)"; ctx.lineWidth=1;
    const linie=(a,b)=>{ ctx.beginPath(); ctx.moveTo(a[0],a[1]); ctx.lineTo(b[0],b[1]); ctx.stroke(); };
    for(let z=z0,r=0;z<z1-0.05;z+=0.55,r++){
      const zo=Math.min(z1,z+0.55);
      linie(sphP(x1,y0,zo),sphP(x1,y1,zo)); linie(sphP(x0,y1,zo),sphP(x1,y1,zo));
      for(let y=y0+(r%2?0.45:0.9);y<y1-0.1;y+=0.9)linie(sphP(x1,y,z),sphP(x1,y,zo));
      for(let x=x0+(r%2?0.9:0.45);x<x1-0.1;x+=0.9)linie(sphP(x,y1,z),sphP(x,y1,zo));
    }
    linie(sphP(x1,y1,z0),sphP(x1,y1,z1)); linie(sphP(x0,y0,z1),sphP(x1,y0,z1)); linie(sphP(x0,y0,z1),sphP(x0,y1,z1));
  }
  const SPH_TON=Object.freeze([["#8d867a","#6a645b","#514c45"],["#7f776a","#5d574e","#46423b"],["#968a76","#716756","#574f42"]]);
  // Steinbruch: drei Terrassen hinter der Strecke (die hinterste am hoechsten), Blockmasse aus festem Streuwert, damit nichts flimmert.
  function sphWaende(v){
    for(const [t,y0,y1,h0,h1,L] of [[0,-13,-9.4,3.6,5.6,3.2],[1,-9.4,-6.2,2.2,3.6,2.6],[2,-6.2,-4.2,0.7,1.6,2.1]]){
      const xa=Math.floor((v.xa-6)/L), xb=Math.ceil(Math.min(sphEnde()+16,v.xb+4)/L);
      for(let k=xa;k<xb;k++){
        const z=kernHash(k,t,41), z2=kernHash(k,t,57);
        sphBlock(k*L,k*L+L*1.02,y0,y1-z2*0.9,0,h0+(h1-h0)*z,SPH_TON[(k*7+t*3)%3<0?0:(k*7+t*3)%3]);
      }
    }
    const xa=Math.floor(v.xa), xb=Math.min(sphEnde()+14,v.xb);
    const fackel=spiBild("../sprites/arena/vielfalt/viel-fackel.png");
    for(let k=Math.floor(xa/11);k*11<xb;k++){
      if(fackel){ const p=spiP(k*11+3,-3.4), h=spiKam.T*2.1, w=h*fackel.naturalWidth/fackel.naturalHeight; ctx.drawImage(fackel,Math.round(p[0]-w/2),Math.round(p[1]-h*0.95),Math.round(w),Math.round(h)); }
    }
    const fels=spiBild("../sprites/arena/showcase/showcase-felsbrocken.png"), gruppe=spiBild("../sprites/arena/vielfalt/viel-felsgruppe.png");
    for(let k=Math.floor(xa/4);k*4<xb;k++){
      const z=kernHash(k,3,61); if(z<0.35)continue;
      const im=z<0.7?fels:gruppe; if(!im)continue;
      const p=spiP(k*4+z*2,-2.7-z*0.8), w=spiKam.T*(1+z*0.8), h=w*im.naturalHeight/im.naturalWidth;
      ctx.drawImage(im,Math.round(p[0]-w/2),Math.round(p[1]-h*0.82),Math.round(w),Math.round(h));
    }
  }
  function sphBoden(v){
    const T=spiKam.T, B=spiBreite(), o=spiP(0,0);
    ctx.save(); ctx.imageSmoothingEnabled=false;
    ctx.fillStyle="#3b3128"; ctx.fillRect(0,0,W,H);
    ctx.transform(T*0.5,T*0.25,-T*0.5,T*0.25,o[0],o[1]);
    const flaeche=(x0,y0,x1,y1,f)=>{ if(x1<v.xa||x0>v.xb||x1<=x0||y1<=y0)return; ctx.fillStyle=f; ctx.fillRect(x0,y0,x1-x0,y1-y0); };
    const erde=sphMuster("boden_erde",1.6,"#5a4634"), kies=sphMuster("boden_kies",1.3,"#8a8378");
    flaeche(v.xa,v.ya,v.xb,v.yb,erde); flaeche(v.xa,v.ya,v.xb,v.yb,"rgba(20,12,6,.28)");
    const x0=Math.max(-5,v.xa), x1=Math.min(sphEnde()+12,v.xb);
    flaeche(x0,-0.6,x1,B+0.6,kies); flaeche(x0,-0.6,x1,B+0.6,"rgba(120,88,50,.42)");
    // ausgefahrene Spur je Bahn, ohne Kaestchen: lange, schmale Schleifspuren an festen Stellen
    for(let i=0;i<spiBahnN();i++)for(let k=Math.floor(x0/7);k*7<x1;k++){ const z=kernHash(k,i,67); flaeche(k*7+z*3,spiSpurY(i)-0.12+z*0.2,k*7+z*3+2+z*2,spiSpurY(i)+0.02+z*0.2,"rgba(52,36,22,.28)"); }
    for(const y of [-0.6,B+0.46])flaeche(x0,y,x1,y+0.14,"rgba(30,22,16,.7)");
    flaeche(0.45,-0.45,0.66,B+0.45,"#e8e0cc");
    for(let m=Math.max(20,Math.ceil(x0/20)*20);m<sphEnde()&&m<x1;m+=20)flaeche(m-0.04,-0.45,m+0.04,B+0.45,"rgba(240,228,200,.35)");
    HATZ_WELLEN&&HATZ_WELLEN.forEach((w,k)=>{ const gx=sphGitterX(k); flaeche(gx-0.08,-0.45,gx+0.08,B+0.45,"#d9534f"); flaeche(gx-1.2,-0.45,gx-0.3,B+0.45,"rgba(0,0,0,.18)"); });
    ctx.restore();
  }
  function sphMuster(name,meter,ersatz){
    const im=spiBild("../sprites/arena/"+name+".png"); if(!im)return ersatz;
    let p=spiMuster[name];
    if(!p){ p=spiMuster[name]=ctx.createPattern(im,"repeat"); p.setTransform(new DOMMatrix().scale(meter/im.naturalWidth,meter/im.naturalHeight)); }
    return p;
  }
  // Fallgitter: zwei Steinpfeiler, Sturz darueber, rostige Eisenstaebe quer zur Laufrichtung. hob = Unterkante in Metern (0 = geschlossen).
  function sphTor(k,dinge){
    const gx=sphGitterX(k), B=spiBreite(), s=sphDauerSeit(k), finale=HATZ_WELLEN[k].finale;
    const hob=s<0?2.25:Math.max(0,2.25*(1-s/SPH.sturz));
    for(const yc of [-1.0,B+1.0])dinge.push({t:gx+yc,zeichne:()=>{ sphBlock(gx-0.45,gx+0.45,yc-0.4,yc+0.4,0,SPH.torH,SPH_TON[0]); sphBlock(gx-0.55,gx+0.55,yc-0.5,yc+0.5,SPH.torH,SPH.torH+0.35,SPH_TON[2]); }});
    const balken=(x,y,z0,z1,farbe,dick)=>{ const a=sphP(x,y,z0), b=sphP(x,y,z1); ctx.strokeStyle=farbe; ctx.lineWidth=dick; ctx.beginPath(); ctx.moveTo(a[0],a[1]); ctx.lineTo(b[0],b[1]); ctx.stroke(); };
    // Verengung vor dem Gitter: zwei Reihen Steinbrocken laufen schraeg aufs Tor zu
    if(spiFreiAn())for(const sg of [-1,1])for(let i=0;i<=7;i++){
      const f=i/7, bx=gx-SPF.rampe-0.5+f*SPF.rampe, by=B/2+sg*(B/2+0.4-f*(B/2+0.4-SPF.hEng-0.85)), h=0.35+0.3*kernHash(k*9+i,sg+2,61);
      dinge.push({t:bx+by,zeichne:()=>sphBlock(bx-0.3,bx+0.3,by-0.3,by+0.3,0,h,SPH_TON[(i+k)%3])});
    }
    const dick=Math.max(2,spiKam.T*0.07), schritt=0.42, n=Math.ceil((B+1.2)/schritt);
    for(let i=0;i<n;i++){
      const y=-0.6+(i+0.5)*(B+1.2)/n, yb=-0.6+(i+1)*(B+1.2)/n, ya=-0.6+i*(B+1.2)/n;
      dinge.push({t:gx+y,zeichne:()=>{
        const alpha=ctx.globalAlpha; if(s>1.2)ctx.globalAlpha=0.45;
        const oben=Math.min(SPH.torH,hob+2.9);
        balken(gx,y,hob+0.18,oben,"#2a1a12",dick+2); balken(gx,y,hob+0.18,oben,"#8a4b2a",dick);
        for(const z of [hob+0.55,hob+1.5,hob+2.45]){ if(z>SPH.torH)continue; const a=sphP(gx,ya,z), b=sphP(gx,yb,z); ctx.strokeStyle="#2a1a12"; ctx.lineWidth=dick+2; ctx.beginPath(); ctx.moveTo(a[0],a[1]); ctx.lineTo(b[0],b[1]); ctx.stroke(); ctx.strokeStyle="#6f3b22"; ctx.lineWidth=dick; ctx.stroke(); }
        const sp=sphP(gx,y,hob), l=sphP(gx,y-0.07,hob+0.2), r=sphP(gx,y+0.07,hob+0.2); sphPoly([l,r,sp],"#b9bfc9");
        ctx.globalAlpha=alpha;
      }});
    }
    dinge.push({t:gx+B/2,zeichne:()=>{
      sphBlock(gx-0.35,gx+0.35,-1.4,B+1.4,SPH.torH,SPH.torH+0.8,SPH_TON[1]);
      const text=finale?"ZIEL":"FALLGITTER "+(k+1), a=sphP(gx+0.36,B+1.4,SPH.torH+0.4), b=sphP(gx+0.36,-1.4,SPH.torH+0.4);
      const m=[(a[0]+b[0])/2,(a[1]+b[1])/2], px=Math.max(12,Math.round(spiKam.T*0.42));
      ctx.save(); ctx.translate(m[0],m[1]); ctx.rotate(Math.atan2(b[1]-a[1],b[0]-a[0]));
      setzeFont(ctx,"800 "+px+"px 'Barlow Condensed','Arial Narrow',sans-serif"); ctx.textAlign="center"; ctx.textBaseline="middle";
      const tw=ctx.measureText(text).width+16; ctx.fillStyle=finale?"#14161c":"#7c2420"; ctx.fillRect(-tw/2,-px*0.62,tw,px*1.24);
      ctx.fillStyle="#fff"; ctx.fillText(text,0,1); ctx.restore();
    }});
    if(s>=0&&s<0.8)dinge.push({t:gx+B+2,zeichne:()=>{ for(let i=0;i<14;i++){ const z=kernHash(i,k,71), p=sphP(gx+(z-0.5)*1.4,-0.5+i*(B+1)/14,z*0.6*(s/0.8));
      ctx.fillStyle="rgba(214,196,160,"+(0.7*(1-s/0.8)).toFixed(2)+")"; ctx.beginPath(); ctx.arc(p[0],p[1],spiKam.T*(0.04+z*0.1),0,6.283); ctx.fill(); } }});
  }
  function sphJaegerZeichnen(j){
    const im=spiBild("../sprites/arena/takeshi-iso/waechter.png"); if(!im)return;
    const p=spiP(j.x,j.y), h=spiKam.T*2.35, w=h*im.naturalWidth/im.naturalHeight;
    const tritt=j.laeuft?Math.abs(Math.sin(j.x*2.4))*spiKam.T*0.09:0;
    ctx.save(); ctx.imageSmoothingEnabled=false;
    ctx.fillStyle="rgba(0,0,0,.42)"; ctx.beginPath(); ctx.ellipse(p[0],p[1],spiKam.T*0.42,spiKam.T*0.2,0,0,6.283); ctx.fill();
    ctx.strokeStyle="#c0392b"; ctx.lineWidth=2; ctx.beginPath(); ctx.ellipse(p[0],p[1],spiKam.T*0.44,spiKam.T*0.21,0,0,6.283); ctx.stroke();
    ctx.translate(Math.round(p[0]),Math.round(p[1]-tritt)); ctx.scale(-1,1);   // das Bild schaut nach Suedwest, gejagt wird nach Suedost
    ctx.drawImage(im,Math.round(-w/2),Math.round(-h*0.97),Math.round(w),Math.round(h));
    ctx.restore();
  }
  // Fangkette des Jaegers: Glieder von seiner Faust um den Gepackten, damit der Zugriff zu sehen ist.
  function sphKette(j,o){
    const a=sphP(j.x+0.25,j.y+0.2,1.15), m=sphP(o.x,o.y,0.7);
    const zug=(x,y)=>{ const n=Math.max(4,Math.round(Math.hypot(x-a[0],y-a[1])/5)); for(let i=0;i<=n;i++){ const f=i/n;
      ctx.beginPath(); ctx.ellipse(a[0]+(x-a[0])*f,a[1]+(y-a[1])*f+Math.sin(Math.PI*f)*4,3,2,i%2?0.9:-0.3,0,6.283); ctx.stroke(); } };
    ctx.lineWidth=2.5; ctx.strokeStyle="#1b1d22"; zug(m[0],m[1]); ctx.lineWidth=1.2; ctx.strokeStyle="#c9ced8"; zug(m[0],m[1]);
    ctx.lineWidth=3.5; ctx.strokeStyle="#1b1d22"; ctx.beginPath(); ctx.ellipse(m[0],m[1],spiKam.T*0.3,spiKam.T*0.12,0,0,6.283); ctx.stroke();
    ctx.lineWidth=1.8; ctx.strokeStyle="#c9ced8"; ctx.stroke();
  }
  function sphLaeufer(u){
    const l=sphLauf(u), o=sphOrt(u), p=spiP(o.x,o.y), sk=spiKam.T*SPI.figJeT, farbe=bahnSeitenFarbe(u.seite);
    const liegt=l.raus>=0&&sphDauerSeit(l.raus)>=SPH.jagd;
    ctx.save();
    // Rangelei im Bild: die Unbeteiligten treten zurueck, damit man die zwei im Pulk erkennt.
    if(sphDrgAn()&&spiFokus.art==="rempler"&&spiFokus.drg&&spiRemplerNah()&&!spiFokus.ids.includes(u.id))ctx.globalAlpha=0.42;
    if(l.laeuft)for(let i=0;i<3;i++){ const f=((l.x*0.4+i/3)%1+1)%1,   // am Start ist x kurz negativ (zweite Reihe): nie ein negativer Radius
        q=spiP(o.x-0.35-f*1.3,o.y+(i-1)*0.14);
      ctx.fillStyle="rgba(214,196,160,"+(0.45*(1-f)).toFixed(3)+")"; ctx.beginPath(); ctx.arc(q[0],q[1]-spiKam.T*(0.04+f*0.12),spiKam.T*(0.05+f*0.1),0,6.283); ctx.fill(); }
    ctx.fillStyle="rgba(0,0,0,.38)"; ctx.beginPath(); ctx.ellipse(p[0],p[1],spiKam.T*0.3,spiKam.T*0.15,0,0,6.283); ctx.fill();
    ctx.strokeStyle=farbe; ctx.lineWidth=2; ctx.beginPath(); ctx.ellipse(p[0],p[1],spiKam.T*0.31,spiKam.T*0.155,0,0,6.283); ctx.stroke();
    spiSprite(u,{n:u.n,id:u.id,side:u.seite,vx:l.laeuft?3.6:0,vy:l.laeuft?1.8:0,vizBlick:3,vizBlick8:1,
      vizAniPhase:l.laeuft?Math.max(0,l.x/1.1)+u.id*0.37:undefined, down:liegt, vizSturz:liegt, hp:1,max:1,groesse:Math.max(SPI.gMin,Math.min(SPI.gMax,u.groesse||SPI.gMax))},
      p[0],p[1],sk,sk*(liegt&&!ohneEigeneFigur(u.n)?0.82:1),liegt,liegt?0:spiNeig(u));   // gepackt: geduckt bzw. (Ersatzfigur) liegend
    ctx.restore();
  }
  // Schilder: Platz im Feld (Lage im Bild = gerechnete Wellen-Note). In der Gruppe nur der Fuehrende, das eigene Team und wer am Abgrund steht
  // (letzter Durchkommender, erster Draussen); "GEPACKT" kurz nach dem Zugriff. Schilder decken sich nie, sie weichen seitlich aus (spiPlatz).
  function sphSchilder(){
    const gelegt=[...spiBelegt], hoch=SPI.figHoehe*spiKam.T*0.98, K=HATZ_WELLEN.length, ende=sphAufgedeckt.has(K-1), px=spiPx();
    const daten=LAEUFER.map(u=>({u,l:sphLauf(u),o:sphOrt(u)}));
    const offen=daten.filter(d=>d.l.raus<0).sort((a,b)=>b.l.x-a.l.x||a.u.id-b.u.id);
    const akt=sphAktiveWelle(), laeuftSchon=akt.p>0.35, kommenDurch=sphWelle(akt.k).durch.length;
    // Figuren, Jaeger und Fallgitter vormerken, damit kein Schild darauf liegt
    for(const d of daten){ const p=spiP(d.o.x,d.o.y); gelegt.push({id:d.u.id,x:p[0],y:p[1]-spiKam.T*0.85,w:spiKam.T*0.55,h:spiKam.T*1.5}); }
    for(const j of sphJaeger()){ const p=spiP(j.x,j.y); gelegt.push({id:null,x:p[0],y:p[1]-spiKam.T*1.1,w:spiKam.T*1.1,h:spiKam.T*2.1}); }
    const B=spiBreite();
    for(let k=0;k<K;k++){ const gx=sphGitterX(k);
      for(let i=0;i<=8;i++){ const y=-1.4+(B+2.8)*i/8, p=sphP(gx,y,SPH.torH+0.4); gelegt.push({id:null,x:p[0],y:p[1],w:spiKam.T*0.9,h:spiKam.T*1.1}); }
      for(const y of [-1.0,B+1.0]){ const p=sphP(gx,y,SPH.torH/2); gelegt.push({id:null,x:p[0],y:p[1],w:spiKam.T*0.9,h:spiKam.T*SPH.torH}); }
    }
    // Rangelei mit Folge: wie im Huerdenlauf nur die zwei Beteiligten beschriften.
    const fok=spiFokusAn()&&spiFokus.art==="rempler"&&spiFokus.drg&&spiRemplerNah()?spiFokus.ids:null;
    const reihe=daten.map(d=>{
      const u=d.u, p=spiP(d.o.x,d.o.y), liegt=d.l.raus>=0&&sphDauerSeit(d.l.raus)>=SPH.jagd, seit=d.l.raus>=0?sphDauerSeit(d.l.raus)-SPH.jagd:-1;
      const fertig=d.l.raus>=0||ende, eigen=spiEigen(u), rang=offen.findIndex(o=>o.u===u);
      const platz=fertig?(u.hatzRang||null):(laeuftSchon&&rang>=0?rang+1:null);
      const vorn=!fertig&&laeuftSchon&&rang===0, abgrund=!fertig&&laeuftSchon&&(offen.length<=4||rang===kommenDurch-1||rang===kommenDurch);
      const durch=ende&&d.l.raus<0, frisch=seit>=0&&seit<2.2;
      const fokus=!!fok&&fok.includes(u.id), prio=fok?(fokus?0:-1):(durch||vorn?0:(frisch?1:(eigen?2:(abgrund?3:-1))));
      return {u,l:d.l,liegt,eigen,platz,durch,frisch,abgrund,fokus,prio,x:p[0],y:p[1]-(liegt?spiKam.T*0.9:hoch)};
    }).filter(s=>s.prio>=0&&s.x>=SEITEN_RAND_L+8&&s.x<=W-SEITEN_RAND_R-8).sort((a,b)=>a.prio-b.prio||(a.platz||99)-(b.platz||99)||a.u.id-b.u.id);
    for(const s of reihe){
      const u=s.u, voll=s.eigen||s.durch||s.abgrund||s.prio===0;
      let text=spiSchildText(u,s.platz,voll||s.fokus); if(s.frisch)text="GEPACKT  "+text;
      if(s.fokus)text+="  "+(u.id===spiFokus.ids[0]?spiFokus.drg.a:spiFokus.drg.z);
      const gr=s.fokus?px+3:(voll?px:px-2);
      setzeFont(ctx,"700 "+gr+"px 'Barlow Condensed','Arial Narrow',sans-serif");
      const w=ctx.measureText(text).width+11, h=gr+7;
      const ort=spiPlatz(gelegt,u.id,s.x,s.y,w,h); if(!ort)continue;
      const [x,y]=ort; gelegt.push({x,y,w,h});
      const erster=!s.durch&&s.platz===1&&s.l.raus<0;
      spiStrich(x,y,h,s.x,s.y+spiKam.T*(s.fokus?0.7:0.2),bahnSeitenFarbe(u.seite));   // im Fokus bis auf die Brust, nicht auf den Hintermann
      spiPille(text,x,y,{px:gr,rand:s.eigen?"#ffffff":bahnSeitenFarbe(u.seite),bg:s.fokus?"#c0392b":(s.durch||erster?"#f0c35a":(s.frisch?"#c0392b":(s.liegt?"rgba(40,40,46,.92)":undefined))),col:s.fokus?"#fff":(s.durch||erster?"#1a1206":(s.frisch?"#fff":(s.liegt?"#b9c0cc":undefined)))});
    }
  }
  // Die Welle, die gerade zu sehen ist: nach dem Fall bleibt sie SPH.fest Sekunden im Bild (Zugriff), dann die naechste (mit Atempause davor).
  function sphAktiveWelle(){
    let k=HATZ_WELLEN.findIndex((v,i)=>!sphAufgedeckt.has(i)||sphDauerSeit(i)<SPH.fest); if(k<0)k=HATZ_WELLEN.length-1;
    const w=HATZ_WELLEN[k], t0=w.ende-HATZ_WELLEN_DAUER;
    return {k,w,s:sphDauerSeit(k),t0,p:Math.max(0,Math.min(1,(rennT-t0)/HATZ_WELLEN_DAUER))};
  }
  function sphTafeln(){
    const K=HATZ_WELLEN.length, {k,w,s,t0,p}=sphAktiveWelle(), {feld,durch,gepackt}=sphWelle(k), px=spiPx();
    let y=hudBandUnten()+px/2+10;
    const rest=Math.max(0,Math.ceil(bahnRealSek(w.ende-rennT)));
    if(s>=0){
      if(s<SPH.fest){
        y+=spiSatz(w.finale?"ZIELTOR ZU  \u00b7  "+spiLang(durch[0])+" gewinnt die Hatz":"GITTER ZU!",y,{px:px+9,bg:"#c0392b",col:"#fff",rand:"#f0c35a"})+6;
        // Die Listen stehen unten, damit Gitter und Zugriff in der Bildmitte frei bleiben.
        y=H-(px+8)*3-4;
        if(gepackt.length)y+=spiListe("Gepackt: ",gepackt.map(spiLang),y,{bg:"rgba(40,12,10,.94)",col:"#ffd0c8",rand:"#c0392b"});
        y+=spiListe(w.finale?"Im Ziel: ":"Durchgekommen: ",durch.map(spiLang),y+2,{bg:"rgba(10,13,20,.94)",col:"#f0c35a",rand:"#f0c35a"})+4;
        const n=hatzNoten.get(k);
        if(n&&durch.length&&gepackt.length){ const a=durch[durch.length-1], b=gepackt[0], na=n.get(a.id), nb=n.get(b.id);
          if(na>0&&(na-nb)/na<0.04)spiSatz("Um Haaresbreite: "+spiLang(a)+" schafft es, "+spiLang(b)+" nicht",y+2,{px:px+2,col:"#f4e6c4",rand:"#f0c35a"}); }
      }
    } else if(sphDrgAn()&&spiFokus.art==="rempler"&&spiFokus.drg&&spiFokusAn()){
      // waehrend einer Rangelei gehoert die obere Mitte dem Band ("REMPLER ..."), die Wellen-Zeile wuerde darunter liegen
    } else if(rennT<t0){
      spiSatz("ATEMPAUSE  \u00b7  noch "+feld.length+" im Rennen  \u00b7  Endspurt in "+Math.ceil(bahnRealSek(t0-rennT))+" s",y,{px:px+5,rand:"#f0c35a",col:"#f4e6c4"});
      spiListe("Dabei: ",feld.map(spiLang),H-px-12,{col:"#f0c35a",rand:"#f0c35a"});
    } else {
      y+=spiSatz((w.finale?"ENDSPURT  \u00b7  nur "+durch.length+" kommen durch":"WELLE "+(k+1)+" von "+K+"  \u00b7  "+durch.length+" von "+feld.length+" kommen durch")+"  \u00b7  Gitter f\u00e4llt in "+rest+" s",y,{px:px+5,rand:"#f0c35a",col:"#f4e6c4"})+4;
      if(rest<=8&&rest>0)spiSatz("DAS FALLGITTER F\u00c4LLT  \u00b7  "+rest,y,{px:px+12,bg:"#c0392b",col:"#fff",rand:"#f0c35a"});
      else if(p>0.5){
        const lage=feld.map(u=>({u,x:sphLauf(u).x})).sort((a,b)=>b.x-a.x||a.u.id-b.u.id), hinten=lage.slice(durch.length).map(d=>spiLang(d.u));
        if(hinten.length)spiListe(rest<=25?"Am Abgrund: ":"Gerade draussen: ",hinten,y,{bg:"rgba(40,12,10,.9)",col:"#ffd0c8",rand:"#c0392b"});
      }
    }
    const raus=LAEUFER.filter(u=>{ const l=sphLauf(u); return l.raus>=0&&sphDauerSeit(l.raus)>=SPH.fest; }), ende=sphAufgedeckt.has(K-1)&&sphDauerSeit(K-1)>=SPH.fest;
    const liste=(ende?[...LAEUFER]:(s>=0||rennT<t0?[]:raus)).sort((a,b)=>(a.hatzRang||99)-(b.hatzRang||99));
    if(!liste.length||!ende)return;
    const gr=px-1, bw=Math.round(gr*13), zh=gr+4, x=W-SEITEN_RAND_R-bw-12, yl=hudBandUnten()+px*2+24;
    ctx.fillStyle="rgba(10,13,20,.93)"; ctx.fillRect(x,yl,bw,gr+14+liste.length*zh);
    ctx.fillStyle="#c0392b"; ctx.fillRect(x,yl,bw,3);
    setzeFont(ctx,"800 "+gr+"px 'Barlow Condensed','Arial Narrow',sans-serif"); ctx.textBaseline="middle";
    ctx.textAlign="left"; ctx.fillStyle="#f0c35a"; ctx.fillText("REIHENFOLGE",x+10,yl+gr/2+7);
    spiBelegt.push({id:null,x:x+bw/2,y:yl+(gr+14+liste.length*zh)/2,w:bw,h:gr+14+liste.length*zh});
    liste.forEach((u,i)=>{ const yz=yl+gr+14+i*zh+zh/2, weg=sphLauf(u).raus>=0;
      ctx.fillStyle=bahnSeitenFarbe(u.seite); ctx.fillRect(x+8,yz-gr/2,4,gr);
      ctx.textAlign="left"; ctx.fillStyle=weg?"#c3cad6":"#f0c35a"; ctx.fillText((u.hatzRang||"")+".  "+spiLang(u),x+18,yz,bw-gr*4.6);
      ctx.textAlign="right"; ctx.fillStyle="#9aa7ba"; ctx.fillText(weg?"gepackt":"durch",x+bw-8,yz);
    });
  }
  // Kamera: solange gelaufen wird das Feld rund um die Schnittlinie (nah, wer nicht passt bekommt eine Randmarke), beim Fall Gitter und Zugriff, dann die Uebrigen.
  function sphKameraTakt(){
    const B=spiBreite(), fh=SPI.figHoehe, {k,w,s,t0}=sphAktiveWelle(), gx=sphGitterX(k), {durch,feld}=sphWelle(k);
    // Platz oben fuer die Ueberschrift, unten (Fall, Atempause) fuer die Namenslisten.
    // Rangelei mit Folge: nah an die beiden (wie im Huerdenlauf), ausser das Gitter faellt gerade.
    if(s<0&&spiFokusAn()&&spiFokus.art==="rempler"){
      const pk=[];
      for(const id of spiFokus.ids){ const u=LAEUFER.find(v=>v.id===id); if(!u)continue; const o=sphOrt(u);
        for(const [x,y,hoch] of [[o.x-2.2,o.y,fh+0.9],[o.x+2.2,o.y,0]]){ pk.push([0.5*(x-y),0.25*(x+y)]); if(hoch)pk.push([0.5*(x-y),0.25*(x+y)-hoch]); } }
      if(pk.length){ spiKamEinstellen(pk,hudBandUnten()+spiPx()*2+22,spiZmin(),H*0.17,0.35); return; }
    }
    const oben=hudBandUnten()+spiPx()*2+26, unten=s>=0?(spiPx()+8)*3+6:(rennT<t0?spiPx()+22:SPI.unten);
    const frei=Math.max(W*0.5,W-60-SEITEN_RAND_L-SEITEN_RAND_R), freiH=H-oben-unten;
    const kiste=(liste,extra)=>{ const pkt=[], punkt=(x,y,hoch)=>{ pkt.push([0.5*(x-y),0.25*(x+y)]); if(hoch)pkt.push([0.5*(x-y),0.25*(x+y)-hoch]); };
      for(const o of liste)punkt(o.x,o.y,fh+0.6); for(const e of extra||[])punkt(e[0],e[1],e[2]); return pkt; };
    const passt=(pkt)=>{ const ix=pkt.map(p=>p[0]), iy=pkt.map(p=>p[1]); return Math.min(frei/(Math.max(...ix)-Math.min(...ix)+1.3), freiH/(Math.max(...iy)-Math.min(...iy)+0.5))>=zMin; };
    let alle, extra=[], zMin=spiZmin(), zMax=spiZmax();
    if(s>=0){
      alle=feld; extra=[[gx,-0.6,2.6],[gx,B+0.6,1.5]]; zMin=spiZmin()*0.8;
    } else if(rennT<t0){
      alle=feld;
    } else {
      alle=feld;
      const vorn=Math.max(...alle.map(u=>sphOrt(u).x));
      if(gx-vorn<10)extra=[[gx,-0.6,2.2],[gx,B+0.6,1.2]];
      if(rennT<0.3){ extra=[[-1.6,B+0.5,fh*1.4],[-1.6,-0.5,fh*1.5]]; zMin=spiZmin()*0.72; }
    }
    // Die Laeufer nach Naehe zur Schnittlinie (letzter Durchkommender) dazunehmen, solange es in der Mindestnaehe passt.
    const lage=alle.map(u=>({u,o:sphOrt(u)})), ordnung=[...lage].sort((a,b)=>b.o.x-a.o.x);
    const mitte=ordnung[Math.max(0,Math.min(ordnung.length-1,durch.length-1))].o.x;
    const nah=[...lage].sort((a,b)=>Math.abs(a.o.x-mitte)-Math.abs(b.o.x-mitte)||a.u.id-b.u.id), drin=[];
    for(const d of nah){ if(!drin.length||passt(kiste([...drin,d.o],extra)))drin.push(d.o); }
    spiKamEinstellen(kiste(drin,extra),oben,zMin,zMax,0,unten);
  }
  // Wer nicht im Bild ist: Name mit Richtung unten links.
  function sphRandmarken(){
    let n=0; const offen=LAEUFER.map(u=>({u,o:sphOrt(u),l:sphLauf(u)})).filter(d=>d.l.raus<0);
    const vorn=offen.length?Math.max(...offen.map(d=>d.o.x)):0;
    for(const d of offen.sort((a,b)=>b.o.x-a.o.x)){
      const p=spiP(d.o.x,d.o.y);
      if(p[0]>=SEITEN_RAND_L+8&&p[0]<=W-SEITEN_RAND_R-8&&p[1]<=H-8&&p[1]>=hudBandUnten()+20)continue;
      const t=spiLang(d.u)+"  "+Math.max(1,Math.round(vorn-d.o.x))+" m zur\u00fcck";
      setzeFont(ctx,"700 "+(spiPx()-2)+"px 'Barlow Condensed','Arial Narrow',sans-serif");
      const mx=SEITEN_RAND_L+ctx.measureText(t).width/2+12, my=H-18-(n++)*(spiPx()+5);
      const [bw,bh]=spiPille(t,mx,my,{px:spiPx()-2,rand:spiEigen(d.u)?"#ffffff":bahnSeitenFarbe(d.u.seite)});
      spiBelegt.push({id:null,x:mx,y:my,w:bw,h:bh});
    }
  }
  function sphZeichnen(){
    if(!HATZ_WELLEN)return;
    HATZ_WELLEN.forEach((w,k)=>{ if(rennT<w.ende)sphAufgedeckt.delete(k); else if(!sphAufgedeckt.has(k))sphAufgedeckt.set(k,jetztMs()); });
    spiDraengeln();
    spiFreiTakt();
    sphKameraTakt();
    ctx.save();
    // Wucht beim Zuschlagen des Gitters: kurzes Beben (reine Wanduhr-Anzeige)
    const sa=sphAktiveWelle().s;
    if(sa>=SPH.sturz&&sa<SPH.sturz+0.5){ const a=(1-(sa-SPH.sturz)/0.5)*spiKam.T*0.09; ctx.translate(Math.sin(sa*70)*a,Math.cos(sa*90)*a); }
    const v=spiSicht();
    sphBoden(v);
    ctx.save(); ctx.imageSmoothingEnabled=false; sphWaende(v); ctx.restore();
    const B=spiBreite(), dinge=[];
    HATZ_WELLEN.forEach((w,k)=>sphTor(k,dinge));
    for(const u of LAEUFER){ const o=sphOrt(u), liegt=sphLauf(u).raus>=0; dinge.push({t:o.x+o.y-(liegt?0.3:0),zeichne:()=>sphLaeufer(u)}); }
    for(const j of sphJaeger()){
      dinge.push({t:j.x+j.y,zeichne:()=>sphJaegerZeichnen(j)});
      if(j.da&&j.opfer){ const o=sphOrt(j.opfer); dinge.push({t:o.x+o.y+0.05,zeichne:()=>sphKette(j,o)}); }
    }
    const start=spiTor(-1.5,"START",false);
    dinge.push({t:-1e3,zeichne:()=>{ start.pfostenFern(); start.vorn(); }});
    const fels=spiBild("../sprites/arena/showcase/showcase-felsbrocken.png");
    if(fels)for(let k=Math.floor(Math.max(-4,v.xa)/6);k*6<Math.min(sphEnde()+12,v.xb);k++){ const z=kernHash(k,9,73); if(z<0.45)continue;
      const x=k*6+z*3, y=B+2.2+z*2;
      dinge.push({t:x+y,zeichne:()=>{ const p=spiP(x,y), bw=spiKam.T*(0.6+z*0.7), bh=bw*fels.naturalHeight/fels.naturalWidth; ctx.drawImage(fels,Math.round(p[0]-bw/2),Math.round(p[1]-bh*0.8),Math.round(bw),Math.round(bh)); }}); }
    dinge.sort((a,b)=>a.t-b.t);
    spiKoerper.length=0;
    for(const d of dinge)d.zeichne();
    ctx.restore();
    spiBelegt.length=0;
    sphRandmarken();
    sphTafeln();
    zeichneEffekte(1/60);
    spiKreise();
    spiDuellZeichnen(sphOrt);
    if(sphDrgAn())spiRemplerMarke();
    sphSchilder();
    if(sphDrgAn())spiRemplerSchild();
    spiSchwebe();
    sprRgTafel();
    ctx.globalAlpha=1;
  }
  // ===================================================================================
  // HATZ-ZUSAMMENSCHNITT (29.12., Chris: hoechstens 3 Minuten, aber nichts schneller oder langsamer abspielen), Muster 33-05 (Football).
  // REINE ANZEIGE: gezeigtes Tempo unveraendert; ruhige Strecken werden mit denselben Schritten (anzeigeSechzigstel) stumm vorgerechnet und mit
  // einer Tafel "... s spaeter" uebersprungen. Ungekuerzt: Start, jeder Fuehrungs-/Positionswechsel, die letzten Sekunden vor jedem Gitter, der
  // Fall samt Zugriff und der Neustart der Welle. Der Plan folgt aus der fertig gerechneten Choreografie (sphLauf), kein rr().
  // Rueckweg: ?spurtregie=0, localStorage olySpurtRegie="0"; Knopf "Ganzes Spiel" zeigt alles. Werte in Zuschauer-Sekunden.
  // ===================================================================================
  const SPR_RG=Object.freeze({start:14, vorGitter:22, nachGitter:10, vorWelle:3, nachWelle:7, vorWechsel:4, nachWechsel:3, vorDuell:3, nachDuell:5, minSchnitt:8, tafel:1.6});
  let sprRg=null, sprRgKnopf=null, sprRgModus=null;
  const sprRgAn=()=>{
    try{
      const q=typeof location!=="undefined"&&/[?&]spurtregie=([01])\b/.exec(location.search||"");
      if(q)return q[1]==="1";
      return !(typeof localStorage!=="undefined"&&localStorage.getItem("olySpurtRegie")==="0");
    }catch(e){ return true; }
  };
  const sprRgGanz=()=>{ if(sprRgModus==null){ try{ sprRgModus=localStorage.getItem("olySpurtGanz")==="1"; }catch(e){ sprRgModus=false; } } return sprRgModus; };
  const sprRgPasst=()=>bahnHatzAktiv&&!!HATZ_WELLEN&&spiIsoAn()&&sprRgAn()&&!sprRgGanz()&&!schnelldurchAktiv;
  function sprRgKnopfPflegen(){
    if(typeof document==="undefined")return;
    const sichtbar=bahnHatzAktiv&&!!HATZ_WELLEN&&spiIsoAn()&&sprRgAn();
    if(!sprRgKnopf){
      const vor=document.getElementById("spd"); if(!sichtbar||!vor||!vor.parentNode)return;
      sprRgKnopf=document.createElement("button"); sprRgKnopf.type="button"; sprRgKnopf.className="btn g"; sprRgKnopf.id="spurtregie";
      sprRgKnopf.title="Zusammenschnitt (ruhige Strecken werden uebersprungen) oder die ganze Hatz";
      sprRgKnopf.onclick=()=>{ sprRgModus=!sprRgGanz(); try{ localStorage.setItem("olySpurtGanz",sprRgModus?"1":"0"); }catch(e){} sprRgKnopfPflegen(); };
      vor.parentNode.insertBefore(sprRgKnopf,vor.nextSibling);
    }
    const text=sprRgGanz()?"Ganzes Spiel":"Zusammenschnitt";
    if(sprRgKnopf.textContent!==text)sprRgKnopf.textContent=text;
    sprRgKnopf.hidden=!sichtbar;
  }
  // Fenster (in rennT), die ungekuerzt laufen; dazwischen wird geschnitten. Fenster mit kleiner Luecke werden verbunden.
  function sprRgPlan(){
    const zf=zeitFaktor(), s=(v)=>v/zf, roh=[[0,s(SPR_RG.start)]];
    let feld=[...LAEUFER];
    HATZ_WELLEN.forEach((w,k)=>{
      const t0=w.ende-HATZ_WELLEN_DAUER;
      if(k>0)roh.push([t0-s(SPR_RG.vorWelle),t0+s(SPR_RG.nachWelle)]);
      roh.push([w.ende-s(SPR_RG.vorGitter),w.ende+s(SPR_RG.nachGitter)]);
      if(w.hdr)for(const d of w.hdr.duelle)if(SPI_DRG_WORT[d.art]){ const td=t0+d.p*HATZ_WELLEN_DAUER; roh.push([td-s(SPR_RG.vorDuell),td+s(SPR_RG.nachDuell)]); }
      // Positionswechsel in der Welle (nach dem Auffaechern am Start): jeder Tausch zweier Nachbarn
      let vorher=null;
      for(let t=t0+0.1*HATZ_WELLEN_DAUER;t<w.ende;t+=0.02){
        const x=new Map(feld.map(u=>[u.id,sphLauf(u,t).x]));
        if(vorher&&vorher.some((id,i)=>i&&x.get(vorher[i-1])<x.get(id)-0.05))roh.push([t-s(SPR_RG.vorWechsel),t+s(SPR_RG.nachWechsel)]);
        else if(vorher)continue;
        vorher=feld.map(u=>u.id).sort((a,b)=>x.get(b)-x.get(a)||a-b);
      }
      const weg=new Set(w.rausIds); feld=feld.filter(u=>!weg.has(u.id));
    });
    roh.sort((a,b)=>a[0]-b[0]);
    const zu=[];
    for(const [a,b] of roh){ const l=zu[zu.length-1]; if(l&&a-l[1]<s(SPR_RG.minSchnitt))l[1]=Math.max(l[1],b); else zu.push([a,b]); }
    return zu;
  }
  function sprRgMerk(){
    if(!sprRg||sprRg.wellen!==HATZ_WELLEN||rennT<sprRg.letzt-0.05)sprRg={wellen:HATZ_WELLEN, plan:sprRgPlan(), tafel:0, text:"", sub:"", letzt:rennT, schnitte:[]};
    sprRg.letzt=rennT;
    return sprRg;
  }
  // Takt (aus loop(), 71-01): gibt die neue Anzeige-Zeit `acc` zurueck. `zugabe` = in diesem Bild dazugekommene Zuschauzeit (null = steht).
  function spurtRegieTakt(acc,zugabe){
    sprRgKnopfPflegen();
    if(zugabe==null||!sprRgPasst())return acc;
    const R=sprRgMerk();
    if(R.tafel>0){ R.tafel-=zugabe; return acc-zugabe; }   // waehrend der Tafel steht das Rennen
    if(done||R.plan.some(([a,b])=>rennT>=a&&rennT<b))return acc;
    const naechstes=R.plan.find(([a])=>a>rennT); if(!naechstes)return acc;
    const von=rennT, alt=schnelldurchAktiv; schnelldurchAktiv=true;
    try{ for(let i=0;i<20000&&!done&&rennT<naechstes[0];i++){ anzeigeSechzigstel(zeitFaktor()); if(i%6===0)stepFloats(); } }
    finally{ schnelldurchAktiv=alt; }
    floats.length=0;
    const sek=Math.round(bahnRealSek(rennT-von)); R.schnitte.push({von,bis:rennT,sek}); R.letzt=rennT; R.bis=rennT;
    R.tafel=SPR_RG.tafel; R.text=sek+" s sp\u00e4ter";
    const k=HATZ_WELLEN.findIndex(w=>w.ende>rennT), w=HATZ_WELLEN[Math.max(0,k)], t0=w.ende-HATZ_WELLEN_DAUER;
    R.sub=rennT<t0?"gleich startet der Endspurt":"noch "+sphWelle(Math.max(0,k)).feld.length+" im Rennen  \u00b7  Gitter f\u00e4llt in "+Math.ceil(bahnRealSek(w.ende-rennT))+" s";
    spiKam.T=0;
    return acc-zugabe;
  }
  function sprRgTafel(){
    if(!sprRg||sprRg.wellen!==HATZ_WELLEN||!(sprRg.tafel>0)||Math.abs(rennT-sprRg.bis)>0.3)return;
    const mx=(SEITEN_RAND_L+W-SEITEN_RAND_R)/2, px=spiPx();
    ctx.fillStyle="rgba(6,8,12,.55)"; ctx.fillRect(0,0,W,H);
    spiPille(sprRg.text,mx,H*0.46,{px:px*3,bg:"rgba(8,11,17,.96)",col:"#f0c35a",rand:"#f0c35a"});
    spiPille(sprRg.sub,mx,H*0.46+px*3,{px:px+5,bg:"rgba(8,11,17,.96)",col:"#f4e6c4",rand:"#f0c35a"});
  }
  // ===================================================================================
  // HYROX-HALLE ISO (23.12.), reine Anzeige. Dieselbe Geometrie (HYROX_RING, Inseln, Geraete) und dieselben Lagen (hyroxAnzeigeXY) wie die bisherige Totale, nur
  // als Iso-Raute: Hallenpixel -> Meter (hxM). Gerechnet wird nichts, gelesen werden hyroxZustand(u), u.fertig und rennT.
  // ===================================================================================
  const HXI=Object.freeze({ sx:24, sy:19, figPx:22, wand:2.4 });
  const hxM=(px,py)=>({x:(px-HYROX_RING.l)/HXI.sx, y:(py-HYROX_RING.o)/HXI.sy});
  const hxP=(px,py,z)=>{ const m=hxM(px,py), p=spiP(m.x,m.y); return [p[0],p[1]-(z||0)*spiKam.T]; };
  // Lage eines Laeufers in Hallenpixeln: Fertige im Zielpferch, sonst auf dem Weg.
  function hxPx(u){
    const i=rennFertig.indexOf(u);
    if(i>=0){ const P=HYROX_PFERCH; return {x:P.spX[i%2], y:P.y+Math.floor(i/2)*P.dy, z:null}; }
    const z=hyroxZustand(u), roh=hxLinie(u,z)||hyroxAnzeigeXY(z.s,u.bahnZ,z.gruppe), o=spiFreiAn()&&hxSchieb.get(u.id);
    const p=o?{x:roh.x+o[0]*HXI.sx, y:roh.y+o[1]*HXI.sy}:roh;
    // Start: alle stehen rechnerisch auf derselben Stelle. Das Bild faechert sie hinter der Linie in zwei Reihen auf und zieht sie auf den ersten Metern zusammen.
    const eng=z.art==="lauf"&&z.lauf===1?Math.max(0,1-z.s/0.07):0;
    if(eng>0){ const i=LAEUFER.indexOf(u); return {x:p.x-eng*(Math.floor(i/2)*44+8), y:p.y+eng*((i%2)*34-17), z}; }
    return {x:p.x, y:p.y, z};
  }
  // HYROX, freie Lauflinie nur auf den Laufstuecken (an den Geraeten bleibt jeder auf seinem Platz): innen laufen, zum Ueberholen nach aussen.
  const HX_QUER=23/HXI.sx;   // halbe nutzbare Ringbreite in Metern (Ring 56 px)
  function hxLinie(u,z){
    const m=spiFreiAn()&&z.art==="lauf"&&spiFrei_.lauf.get(u.id); if(!m)return null;
    const r=hallenXY(z.s), q=m.q*HXI.sx;
    return {x:r.x+r.nx*q, y:r.y+r.ny*q};
  }
  function hxFreiTakt(){
    if(rennT<=0||rennT<spiFrei_.t-0.5){ spiFreiLeer(); hxSchieb.clear(); }
    spiFrei_.t=rennT;
    if(!spiFreiAn()||!HYROX_WEG)return;
    const R=HYROX_RING, liste=[];
    for(const u of LAEUFER){
      const z=hyroxZustand(u), spur=((u.bahnZ+0.5)/BAHNEN_N()-0.5)*2*HX_QUER;
      if(z.art!=="lauf"||rennFertig.includes(u)){ spiFrei_.lauf.delete(u.id); continue; }
      const r=hallenXY(z.s), innen=((R.l+R.r)/2-r.x)*r.nx+((R.o+R.u)/2-r.y)*r.ny>0?1:-1;
      // beim Wiedereintritt auf ein Laufstueck beginnt die Linie auf der eigenen Spur
      liste.push({id:u.id, x:z.s*HYROX_WEG.len/HXI.sx, v:u.hyroxZeit?100-u.hyroxZeit:0, q0:spur, innen:innen*HX_QUER*0.8, fest:false});
    }
    hxLinien(liste);
    hxEntzerren();
  }
  // Ringbreite: innen laufen, zum Ueberholen nach aussen, nebeneinander mit Abstand.
  function hxLinien(liste){
    const L=spiFrei_.lauf;
    for(const a of liste){ let m=L.get(a.id); if(!m){ m={x:a.x,q:a.q0,off:0,duell:null,neig:0}; L.set(a.id,m); } a.m=m; a.dx=Math.max(0,Math.min(3,a.x-m.x)); m.x=a.x; }
    for(const a of liste){
      let ziel=a.innen;
      for(const b of liste){ const d=b.x-a.x; if(b!==a&&d>0.2&&d<4&&a.v>b.v&&Math.abs(b.m.q-a.m.q)<0.7){ ziel=-a.innen; break; } }
      const s=0.3*a.dx; a.m.q+=Math.max(-s,Math.min(s,ziel-a.m.q));
    }
  }
  // Nichts liegt uebereinander (Geraete mit mehreren Leuten, Ueberrundete): wer naeher als HX_ABSTAND steht, wird weich auseinandergeschoben.
  const HX_ABSTAND=1.05, hxSchieb=new Map();
  function hxEntzerren(){
    const l=LAEUFER.filter(u=>!rennFertig.includes(u)).map(u=>{
      const alt=hxSchieb.get(u.id)||[0,0]; hxSchieb.delete(u.id);
      const p=hxPx(u), x=p.x/HXI.sx, y=p.y/HXI.sy, o=[alt[0]*0.93,alt[1]*0.93];
      const z=hyroxZustand(u), lauf=z.art==="lauf";
      let t=null;
      if(lauf){ const a=hallenXY(z.s), b=hallenXY(Math.min(1,z.s+0.004)), dx=(b.x-a.x)/HXI.sx, dy=(b.y-a.y)/HXI.sy, d=Math.hypot(dx,dy); if(d>1e-6)t=[dx/d,dy/d]; }
      return {u,x,y,o,t,s:z.s*HYROX_WEG.len/HXI.sx};
    });
    for(let n=0;n<24;n++)for(let i=0;i<l.length;i++)for(let j=i+1;j<l.length;j++){
      const a=l[i], b=l[j]; let dx=b.x+b.o[0]-a.x-a.o[0], dy=b.y+b.o[1]-a.y-a.o[1], d=Math.hypot(dx,dy);
      if(d>=HX_ABSTAND)continue;
      // gleiche Stelle: feste Richtung aus den Kennnummern
      if(d<0.02){ const w=kernHash(a.u.id,b.u.id,13)*6.283; dx=Math.cos(w); dy=Math.sin(w); d=1; }
      const s=(HX_ABSTAND-Math.hypot(b.x+b.o[0]-a.x-a.o[0],b.y+b.o[1]-a.y-a.o[1]))/2/d;
      a.o[0]-=dx*s; a.o[1]-=dy*s; b.o[0]+=dx*s; b.o[1]+=dy*s;
    }
    // Reihenfolge auf der Laufstrecke: laengs nur zurueck, und der Vordere nie hinter den Hinteren
    let hinten=-9e9;
    for(const a of l.filter(v=>v.t).sort((p,q)=>p.s-q.s||p.u.id-q.u.id)){
      const laengs=a.o[0]*a.t[0]+a.o[1]*a.t[1], neu=Math.min(a.s,Math.max(hinten,a.s+Math.min(0,laengs)));
      a.o[0]+=a.t[0]*(neu-a.s-laengs); a.o[1]+=a.t[1]*(neu-a.s-laengs); hinten=neu;
    }
    for(const a of l)hxSchieb.set(a.u.id,a.o);
  }
  const hxOrt=(u)=>{ const p=hxPx(u); return hxM(p.x,p.y); };
  function hxRang(){
    return [...LAEUFER].sort((a,b)=>{
      if((a.fertig!=null)!==(b.fertig!=null))return a.fertig!=null?-1:1;
      if(a.fertig!=null)return a.fertig-b.fertig;
      return hyroxZustand(b).s-hyroxZustand(a).s||a.id-b.id;
    });
  }
  // Kamera (Sichtung 23.12.): die Halle soll das Bild fuellen. Passt das ganze Feld in diese Naehe, zeigt sie alle; ist es weiter verteilt, folgt sie
  // der Spitze: der Fuehrende und, der Reihe nach, wer noch ganz mit ins Bild passt.
  const HX_NAH=1.9, HX_NAEHER=2.6;
  function hxKameraTakt(){
    const R=HYROX_RING, oben=hudBandUnten()+22, fh=SPI.figHoehe;
    const punkte=(liste)=>{ const pkt=[]; for(const [px,py,h] of liste){ const m=hxM(px,py); pkt.push([0.5*(m.x-m.y),0.25*(m.x+m.y)]); if(h)pkt.push([0.5*(m.x-m.y),0.25*(m.x+m.y)-h]); } return pkt; };
    const halle=punkte([[R.l-60,R.o-40,1.4],[R.r+55,R.o-40,1.4],[R.l-40,R.u+40,0],[R.r+40,R.u+44,0]]);
    const frei=Math.max(W*0.5,W-60-SEITEN_RAND_L-SEITEN_RAND_R), freiH=H-oben-SPI.unten;
    const spanne=(pkt)=>{ const ix=pkt.map(p=>p[0]), iy=pkt.map(p=>p[1]); return [Math.max(...ix)-Math.min(...ix), Math.max(...iy)-Math.min(...iy)]; };
    const [hb,hh]=spanne(halle), zHalle=Math.min(frei/(hb+1.3), freiH/(hh+0.5));
    const kasten=(l)=>punkte(l.flatMap(u=>{ const p=hxPx(u); return [[p.x-40,p.y-26,fh+0.9],[p.x+40,p.y+32,0]]; }));
    const offen=hxRang().filter(u=>u.fertig==null);
    let ziel=offen.length?offen:LAEUFER;
    const passt=(l)=>{ const [bx,by]=spanne(kasten(l)); return Math.min(frei/(bx+1.3), freiH/(by+0.5))>=zHalle*HX_NAH; };
    if(offen.length&&!passt(offen)){
      ziel=[offen[0]];
      for(const u of offen.slice(1))if(passt([...ziel,u]))ziel.push(u);
    }
    spiKamEinstellen(kasten(ziel),oben,zHalle*HX_NAH,zHalle*HX_NAEHER);
  }
  // Boden und Markierungen: in Hallenpixeln gezeichnet, per Matrix in die Raute gelegt.
  function hxBoden(){
    const T=spiKam.T, R=HYROX_RING, bw=R.brt, yI=HYROX_INSEL_Y, hh=HYROX_INSEL_H/2;
    ctx.fillStyle="#141418"; ctx.fillRect(0,0,W,H);
    const o=hxP(0,0);
    ctx.save(); ctx.imageSmoothingEnabled=false;
    ctx.transform(T*0.5/HXI.sx,T*0.25/HXI.sx,-T*0.5/HXI.sy,T*0.25/HXI.sy,o[0],o[1]);
    const x0=R.l-3000, x1=R.r+3000, y0=R.o-2600, y1=R.u+2600;   // der Boden reicht in jeder Kameralage ueber den Bildrand
    const boden=spiBild("../sprites/arena/boden_pflaster.png");
    ctx.fillStyle="#4a4038"; ctx.fillRect(x0,y0,x1-x0,y1-y0);
    if(boden){ let p=spiMuster.hxBoden; if(!p){ p=spiMuster.hxBoden=ctx.createPattern(boden,"repeat"); p.setTransform(new DOMMatrix().scale(40/boden.naturalWidth,40/boden.naturalHeight)); }
      ctx.fillStyle=p; ctx.fillRect(x0,y0,x1-x0,y1-y0); }
    ctx.fillStyle="rgba(18,14,12,.62)"; ctx.fillRect(x0,y0,x1-x0,y1-y0);
    ctx.beginPath(); hyroxRundPfad(R.l-bw/2,R.o-bw/2,R.r+bw/2,R.u+bw/2,R.rad+bw/2); hyroxRundPfad(R.l+bw/2,R.o+bw/2,R.r-bw/2,R.u-bw/2,Math.max(2,R.rad-bw/2));
    ctx.fillStyle="rgba(176,104,62,.62)"; ctx.fill("evenodd");
    ctx.strokeStyle="rgba(244,232,206,.75)"; ctx.lineWidth=2; ctx.stroke();
    ctx.beginPath(); hyroxRundPfad(R.l,R.o,R.r,R.u,R.rad); ctx.strokeStyle="rgba(244,232,206,.3)"; ctx.lineWidth=1.5; ctx.setLineDash([10,12]); ctx.stroke();
    ctx.beginPath(); hyroxRundPfad(R.l+bw/2+3,R.o+bw/2+3,R.r-bw/2-3,R.u-bw/2-3,Math.max(2,R.rad-bw/2-3)); ctx.strokeStyle="rgba(235,196,70,.85)"; ctx.lineWidth=2.5; ctx.setLineDash([9,7]); ctx.stroke(); ctx.setLineDash([]);
    const gFarbe={technik:"rgba(69,176,201,.95)", kletter:"rgba(242,160,61,.95)", kraft:"rgba(214,82,82,.95)"};
    for(const g of ["technik","kletter","kraft"]){
      const I=HYROX_INSELN[g], a=yI-hh, b=yI+hh;
      ctx.fillStyle="rgba(12,12,16,.72)"; ctx.fillRect(I.x0,a,I.x1-I.x0,b-a);
      ctx.strokeStyle="rgba(235,222,190,.22)"; ctx.lineWidth=1; ctx.setLineDash([6,7]);
      for(let k=1;k<I.bahnen;k++){ const y=a+(b-a)*k/I.bahnen; ctx.beginPath(); ctx.moveTo(I.x0,y); ctx.lineTo(I.x1,y); ctx.stroke(); }
      ctx.setLineDash([]); ctx.strokeStyle=gFarbe[g]; ctx.lineWidth=3; ctx.strokeRect(I.x0+1,a+1,I.x1-I.x0-2,b-a-2);
    }
    ctx.strokeStyle="#fff"; ctx.lineWidth=4; ctx.beginPath(); ctx.moveTo(HYROX_X_AUS,R.u-bw/2); ctx.lineTo(HYROX_X_AUS,R.u+bw/2); ctx.stroke();
    for(let i=0;i<8;i++)for(let j=0;j<2;j++){ ctx.fillStyle=(i+j)%2?"#f4f1e6":"#17171c"; ctx.fillRect(R.r-bw/2+i*bw/8,yI-7+j*7,bw/8,7); }
    // Stationsnamen flach auf den Boden der Station (vordere Kante, ein bis zwei Zeilen): Figuren liegen immer darueber.
    setzeFont(ctx,"800 15px 'Barlow Condensed','Arial Narrow',sans-serif"); ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillStyle="rgba(244,230,196,.85)";
    for(const g of HYROX_GERAETE){ const z=hyroxNameZeilen(g.name); z.forEach((t,i)=>ctx.fillText(t,g.x,yI+hh-9-(z.length-1-i)*14)); }
    const P=HYROX_PFERCH; ctx.fillStyle="rgba(235,196,70,.16)"; ctx.fillRect(P.x0,P.y0,P.x1-P.x0,P.y1-P.y0);
    ctx.strokeStyle="rgba(235,196,70,.85)"; ctx.lineWidth=1.5; ctx.setLineDash([5,4]); ctx.strokeRect(P.x0,P.y0,P.x1-P.x0,P.y1-P.y0); ctx.setLineDash([]);
    ctx.restore();
  }
  function hxFan(x,y,z,w){
    const im=publikumBank(spiBild(SPI_DEKO["pub"+(w<0.6?0:(w<0.85?1:2))]),Math.round(x/40)*3+Math.round(y/40)*5); if(!im)return;
    const p=sphP(x,y,z), bw=spiKam.T*1.25, bh=bw*im.naturalHeight/im.naturalWidth;
    if(p[0]<-bw||p[0]>W+bw||p[1]<-10||p[1]>H+bh)return;
    ctx.drawImage(im,Math.round(p[0]-bw/2),Math.round(p[1]-bh*0.82),Math.round(bw),Math.round(bh));
  }
  // Rueckwaende (Norden und Westen) mit Werbebahnen und Zeittafel.
  function hxWaende(){
    const R=HYROX_RING, TON=["#6d6a72","#3f3d46","#2e2c34"];
    const a=hxM(R.l-90,R.o-70), b=hxM(R.r+80,R.u+40);
    // Tribuenen hinter den Rueckwaenden (dieselben Zuschauerbilder wie am Huerdenlauf): zwei Stufen, mit Luecken, damit es nicht wie eine Tapete wirkt
    for(const [tiefe,hoch] of [[2.9,HXI.wand+0.9],[1.5,HXI.wand+0.3]]){
      const st=a.y-0.6-tiefe;
      sphBlock(a.x-0.6,b.x,st,st+1.4,0,hoch-0.9,["#3a3d49","#2a2c35","#23252d"]);
      sphBlock(a.x-0.6-tiefe,a.x-0.6-tiefe+1.4,a.y-0.6,b.y,0,hoch-0.9,["#3a3d49","#2a2c35","#23252d"]);
      for(let k=0;k<b.x-a.x;k+=1.7){ const z=kernHash(Math.round(k*10),Math.round(tiefe),83); if(z<0.25)continue; hxFan(a.x+k+z*0.4,st+0.7,hoch-0.9,z); }
      for(let k=0;k<b.y-a.y;k+=1.7){ const z=kernHash(Math.round(k*10),Math.round(tiefe),89); if(z<0.25)continue; hxFan(a.x-0.6-tiefe+0.7,a.y+k+z*0.4,hoch-0.9,z); }
    }
    sphBlock(a.x,b.x,a.y-0.6,a.y,0,HXI.wand,TON);
    sphBlock(a.x-0.6,a.x,a.y-0.6,b.y,0,HXI.wand,TON);
    const tafel=(m0,m1,text,bg,col)=>{   // Schild auf der Nordwand (y = a.y), von x=m0 bis x=m1
      const l=sphP(m0,a.y,HXI.wand*0.82), r=sphP(m1,a.y,HXI.wand*0.82);
      ctx.save(); ctx.translate((l[0]+r[0])/2,(l[1]+r[1])/2); ctx.rotate(Math.atan2(r[1]-l[1],r[0]-l[0]));
      const w=Math.hypot(r[0]-l[0],r[1]-l[1]), px=Math.max(11,Math.round(spiKam.T*0.62)), h=px*1.35;
      ctx.fillStyle=bg; ctx.fillRect(-w/2,-h/2,w,h);
      setzeFont(ctx,"800 "+px+"px 'Barlow Condensed','Arial Narrow',sans-serif"); ctx.textAlign="center"; ctx.textBaseline="middle";
      ctx.fillStyle=col; ctx.fillText(text,0,1,w-8); ctx.restore();
    };
    tafel(4,13,"HYROX-HALLE","#8f2723","#fff");
    tafel(17,22,"TECHNIK","rgba(20,40,48,.96)","#6fd0e6");
    tafel(28,33,"KLETTERN","rgba(48,32,14,.96)","#f5b25a");
    tafel(36,41,"KRAFT","rgba(48,18,18,.96)","#ee7b7b");
    tafel(b.x-4.6,b.x-0.6,bahnZeitText(bahnRealSek(rennT)),"rgba(10,8,6,.96)","#f2d75a");
  }
  function hxBild(name,px,py,breitePx,zielFuss){
    const im=spiBild("../sprites/arena/"+name+".png"); if(!im)return;
    const p=hxP(px,py), w=spiKam.T*(breitePx||im.naturalWidth)/HXI.figPx, h=w*im.naturalHeight/im.naturalWidth;
    ctx.drawImage(im,Math.round(p[0]-w/2),Math.round(p[1]-h*(zielFuss||0.85)),Math.round(w),Math.round(h));
  }
  // Anteil der laufenden Arbeit an der Station (0..1) aus dem Fahrplan, nur gelesen.
  function hxAnteil(u,z){
    const P=u.hyroxPlan; if(!P||z.art!=="arbeit"||z.j<0)return 0;
    return Math.max(0,Math.min(1,(Math.min(rennT,u.hyroxZeit)-P.t0[z.j])/Math.max(1e-9,P.t0[z.j+1]-P.t0[z.j])));
  }
  function hxLaeufer(u){
    const q=hxPx(u), p=hxP(q.x,q.y), sk=spiKam.T*SPI.figJeT, farbe=bahnSeitenFarbe(u.seite), z=q.z;
    let dx=1,dy=0;
    if(z){ const a=hallenXY(z.s), b=hallenXY(Math.min(1,z.s+0.004)); if(Math.hypot(b.x-a.x,b.y-a.y)>1e-3){ dx=b.x-a.x; dy=b.y-a.y; } else { dx=a.tx; dy=a.ty; } }
    const sx=(dx/HXI.sx-dy/HXI.sy)*0.5, sy=(dx/HXI.sx+dy/HXI.sy)*0.25;
    const blick=blickAusWinkel8(u,sx,sy);
    const arbeit=!!z&&z.art==="arbeit", laeuft=!!z&&!arbeit&&rennT>0&&u.fertig==null;
    ctx.save();
    ctx.fillStyle="rgba(0,0,0,.4)"; ctx.beginPath(); ctx.ellipse(p[0],p[1],spiKam.T*0.3,spiKam.T*0.15,0,0,6.283); ctx.fill();
    ctx.strokeStyle=farbe; ctx.lineWidth=2; ctx.beginPath(); ctx.ellipse(p[0],p[1],spiKam.T*0.31,spiKam.T*0.155,0,0,6.283); ctx.stroke();
    const pumpen=arbeit?Math.abs(Math.sin(Math.PI*z.prog))*0.14:0;
    spiSprite(u,{n:u.n,id:u.id,side:u.seite,vx:laeuft?sx*40:0,vy:laeuft?sy*40:0,vizBlick:blick.r4,vizBlick8:blick.k,
      vizAniPhase:laeuft?(q.x+q.y)/34:undefined, lunge:arbeit?Math.max(0.001,(1-z.prog)*0.2):0, hyroxPose:arbeit?z.gruppe:null, hyroxProg:arbeit?z.prog:0,
      down:false, vizSturz:false, hp:1,max:1,groesse:Math.max(SPI.gMin,Math.min(SPI.gMax,u.groesse||SPI.gMax))},
      p[0],p[1],sk*(1+pumpen*0.4),sk*(1-pumpen),false,0);
    ctx.restore();
  }
  // Schilder: Platz und Kuerzel, unter der Arbeit ein Balken (wie weit die Station ist), ohne Figuren zu decken.
  function hxSchilder(){
    const rang=hxRang(), gelegt=[...spiBelegt], los=rennT>0.3;
    for(const u of LAEUFER){ const o=hxOrt(u), p=spiP(o.x,o.y); gelegt.push({id:u.id,x:p[0],y:p[1]-spiKam.T*0.85,w:spiKam.T*0.55,h:spiKam.T*1.5}); }
    const reihe=LAEUFER.map(u=>{ const o=hxOrt(u), p=spiP(o.x,o.y); return {u,x:p[0],y:p[1]-spiKam.T*SPI.figHoehe*0.98}; }).sort((a,b)=>b.y-a.y||a.u.id-b.u.id);
    for(const s of reihe){
      const u=s.u, platz=rang.indexOf(u), z=u.fertig!=null?null:hyroxZustand(u);
      if(s.x<SEITEN_RAND_L+8||s.x>W-SEITEN_RAND_R-8)continue;
      const eigen=spiEigen(u), voll=eigen||(los&&platz<3), gr=voll?spiPx():spiPx()-2;
      const text=spiSchildText(u,los?platz+1:null,voll);
      setzeFont(ctx,"700 "+gr+"px 'Barlow Condensed','Arial Narrow',sans-serif");
      const w=ctx.measureText(text).width+11, h=gr+11;
      let y=spiFrei(gelegt,u.id,s.x,s.y,w,h); y=Math.max(y,hudBandUnten()+22); const x=spiInnen(s.x,w); gelegt.push({x,y,w,h});
      const fuehrt=los&&platz===0;
      spiPille(text,x,y,{px:gr,rand:eigen?"#ffffff":bahnSeitenFarbe(u.seite),bg:fuehrt?"#f0c35a":undefined,col:fuehrt?"#1a1206":undefined});
      if(z&&z.art==="arbeit"){ const a=hxAnteil(u,z), yb=Math.round(y+gr/2+4);
        ctx.fillStyle="rgba(8,10,14,.75)"; ctx.fillRect(Math.round(x-w/2),yb,Math.ceil(w),4);
        ctx.fillStyle="#f0c35a"; ctx.fillRect(Math.round(x-w/2),yb,Math.ceil(w*a),4); }
    }
  }
  function hxZeichnen(){
    hxFreiTakt();
    hxKameraTakt();
    spiBelegt.length=0; spiKoerper.length=0;
    hxBoden();
    ctx.save(); ctx.imageSmoothingEnabled=false; hxWaende(); ctx.restore();
    const R=HYROX_RING, yI=HYROX_INSEL_Y, dinge=[];
    HYROX_GERAETE.forEach((g)=>{ const n=HYROX_INSELN[g.gruppe].bahnen;
      for(let k=0;k<n;k++){ const py=hyroxBahnY(k,n)-6, m=hxM(g.x,py); dinge.push({t:m.x+m.y-0.5,zeichne:()=>hxBild(g.bild,g.x,py,0,0.7)}); } });
    for(const [name,px,py] of [["spurt_bogen_in",R.l,318],["spurt_bogen_finish",R.r,yI+34]]){ const m=hxM(px,py), im=spiBild("../sprites/arena/"+name+".png");
      // Boegen halb durchsichtig, damit sie Start, Ziel und Pferch nicht verdecken
      if(im)dinge.push({t:m.x+m.y,zeichne:()=>{ ctx.globalAlpha=0.6; hxBild(name,px,py,im.naturalWidth/2,0.97); ctx.globalAlpha=1; }}); }
    for(const u of LAEUFER){ const o=hxOrt(u); dinge.push({t:o.x+o.y,zeichne:()=>hxLaeufer(u)}); }
    dinge.sort((a,b)=>a.t-b.t);
    ctx.save(); ctx.imageSmoothingEnabled=false;
    for(const d of dinge)d.zeichne();
    ctx.restore();
    spiKreise();
    hxSchilder();
    zeichneEffekte(1/60);
    spiSchwebe();
    // Kein Rangband auf der Leinwand: die Schilder tragen den Platz, die Karten des HUD die Reihenfolge (das Band lag in der App ueber den Teamkarten).
    if(rennFertig.length)spiZielTafel();
    ctx.globalAlpha=1;
  }
  // </hash-aus>
