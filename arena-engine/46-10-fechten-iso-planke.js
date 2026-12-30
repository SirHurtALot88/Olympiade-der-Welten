  // <hash-aus> FECHTEN ISO-PLANKE (22.12.): reine Anzeige plus Enthuellungstakt, kein rr(), kein Feld an Teilnehmern (nur WeakMaps und modulweite Zustaende); die Wertung steht in bauBuehne() fest.
  // ==================== FECHTEN: DIE ISOMETRISCHE PLANKE MIT WORTGEFECHT ====================
  // Chris, 22.12.: Fechten soll im Spiel in der gewaehlten Version zu sehen sein (Mockup fechten-varianten-15-12.html, Reiter A Planke mit Reiter D Wortgefecht), nicht mehr als flache Bahn.
  // Gerechnet wird die Regel in 44-11 (Stempel fechtenPlanke): Front mit fuenf Arealen, drei Schritte = Durchgang, Wortgefecht vor jedem Gang-Paar, Gunst der Menge. Dieses Modul zeigt genau diese Eintraege
  // (PLANKE_RUNDE je Gang-Eintrag) und die Schlagabfolge der Regie (stepFechten, 44-06). Die alte flache Bahn (zeichneFechten) ist im Spiel nicht mehr zu sehen; ohne Planke-Stempel zeigt dieselbe Buehne die Treffer-Rechnung.
  //
  // WELT in Metern: Planke 4,5 bis 25,5 lang und 2,4 breit ueber dem Lavaschlund, dahinter die Galerie mit den wartenden Fechtern und dem Publikum. Die Front steht bei 15 + 3,4 je Schritt; bei
  // Schritt 3 steht der Verlierer am Ende der Planke und stuerzt (Durchgang, Hoehepunkt).
  //
  // TAKT: Die Warteschlange laeuft Gefecht fuer Gefecht (Staffel). Je Gang-Paar kommen erst Spott und Konter (nur wenn das Wort etwas bewegt: Gefechtsbeginn, Blockbeginn, umgeschlagener Treffer,
  // Durchgang; sonst nur eine kurze Wort-Marke), dann die beiden Stoesse. Alle Bildzustaende sind reine Funktionen aus (buehneZeiger, buehneAkt): nichts wird gesondert gemerkt ausser der Kamera.
  const FI=Object.freeze({X0:4.5,X1:25.5,Y0:7.8,Y1:10.2,YM:9.0,SCHRITT:3.4,GAL0:0.9,GAL1:5.0,TIEFE:3.2,WAND:2.3,TB:72,
    WX0:-16,WX1:46,WY0:-18,WY1:34,                         // gemalte Welt: groesser als jeder Kameraausschnitt, nirgends schwarze Leere
    GARDE:55,M:1.25/55,                                  // Einheiten der Regie (stepFechten) -> Meter: En-garde 2,5 m
    SETZEN:0.5,STURZ:4.0,
    WACKEL:0.3,PLATSCH:1.15,HALT:2.6,                      // Sturz: wackeln, fallen, Aufschlag, Kamera haelt, ab HALT zurueck
    EIN:2.2,SCHLAG:0.65,ENDE:3.0,SPIEL_MAX:290});   // SPIEL_MAX: bis dahin (Sim-s) werden Wortgefechte in voller Laenge ausgespielt
  let fiQa=null;                                          // "flach" = alte Bahn (nur Sichtpruefung)
  const fiSt={bake:null,bakeSchluessel:"",bilder:Object.create(null),gestartet:false,fertig:0,gesamt:0,kam:null,letzteT:null,marken:new WeakMap(),funken:[],hand:new WeakMap(),fuss:new WeakMap(),stoesse:new Map(),mess:[],gemessen:new WeakSet(),kontakt:[null,null]};
  const FI_BILDER=Object.freeze({
    lava:"../sprites/welten/hoellenschlund-iso/boden.png", klippe:"../sprites/welten/hoellenschlund-iso/w_klippe.png", stein:"../sprites/arena/tdm/stein_oben.png",
    pflaster:"../sprites/arena/boden_pflaster.png", holz:"../sprites/arena/bruecke_wackel_heil.png",
    pub_sa:"../sprites/arena/publikum/hoelle/bank_sitz.png", pub_sb:"../sprites/arena/publikum/hoelle/bank_sitz.png", pub_ja:"../sprites/arena/publikum/hoelle/bank_jubel.png", pub_jb:"../sprites/arena/publikum/hoelle/bank_jubel.png",
    fackel:"../sprites/arena/fackel.png", pfeiler:"../sprites/welten/hoelle/schaedelpfeiler.png", kessel:"../sprites/welten/hoelle/feuerkessel.png", statue:"../sprites/welten/hoelle/daemonenstatue.png",
    fall:"../sprites/welten/hoelle/lavafall.png", licht:"../sprites/arena/tdm/fx_respawn_licht.png"});
  function fiBilderStart(){
    if(fiSt.gestartet)return; fiSt.gestartet=true;
    for(const n of Object.keys(FI_BILDER)){
      const im=engineBild(FI_BILDER[n]); fiSt.bilder[n]=im; fiSt.gesamt++;
      const fertig=()=>{ fiSt.fertig++; fiSt.bake=null; if(fiSt.fertig>=fiSt.gesamt){ try{ if(!running)draw(); }catch(e){} } };
      if(im.complete&&im.naturalWidth>0)fertig(); else { im.addEventListener("load",fertig); im.addEventListener("error",fertig); }
    }
  }
  const fiBild=(n)=>{ const im=fiSt.bilder[n]; return (im&&im.complete&&im.naturalWidth>0)?im:null; };

  // Gilt die Iso-Buehne? Immer -- auch in Spielstaenden ohne Planke-Stempel (Regel erst ab Saisonwechsel) und unabhaengig vom Kern-Stempel (er ist fuer das
  // Fechten ohne Wirkung): dort zeigt sie die gebuchte Treffer-Rechnung (Front = Trefferabstand, kein Sturz, kein Wortgefecht). Der Takt gilt auch im
  // Node-Motor: gleiche Wertung, nur andere Wartezeiten. Die alte flache Bahn gibt es nur noch ueber den Sicht-Schalter `fechtIsoQa("flach")`.
  function fechtPlankeTaktAktiv(){ return fiQa!=="flach"; }
  // Ohne Wortgefecht sind die Pausen knapper bemessen, damit die Stoesse nicht gehetzt wirken.
  const fiSchlag=()=>fechtenPlankeAktiv()?FI.SCHLAG:0.85;
  const fiSetzen=()=>fechtenPlankeAktiv()?FI.SETZEN:0.9;
  function fechtIsoAktiv(){ return disc==="fechten"&&fechtPlankeTaktAktiv()&&typeof KERN_ANSICHTEN!=="undefined"; }

  // ---------------- Takt und Lage (reine Funktionen der Warteschlange) ----------------
  // Die Gang-Paare der Warteschlange. Unter der Dauer-Regel laeuft sie BLOCKWEISE (erst Gang 1 bis 9 aller Gefechte, dann 10 bis 18), ein Gefecht kommt also zweimal auf die Planke:
  // Gang-Nummer und Stand davor haengen deshalb am Fechter (a), nicht an der Position in der Warteschlange.
  function fiListe(){
    if(fiSt.liste&&fiSt.listeQ===buehneQueue&&fiSt.listeN===buehneQueue.length)return fiSt.liste;
    const paare=[], zahl=new Map(), gefechte=[];
    for(let p=0;2*p+1<buehneQueue.length;p++){
      const a=buehneQueue[2*p], b=buehneQueue[2*p+1]; if(!a||!b)break;
      const r=zahl.get(a)||0; zahl.set(a,r+1);
      let g=gefechte.findIndex(x=>x.a===a); if(g<0){ g=gefechte.length; gefechte.push({a,b,letztes:p}); } gefechte[g].letztes=p;
      paare.push({p,r,bout:g,a,b,neu:p===0||paare[p-1].a!==a});
    }
    fiSt.liste={paare,gefechte}; fiSt.listeQ=buehneQueue; fiSt.listeN=buehneQueue.length;
    return fiSt.liste;
  }
  const fiPaare=()=>fiListe().paare.length;
  // Unter der Dauer-Regel laeuft jedes Gefecht in zwei Runden (Bloecken); ohne sie gibt es nur eine.
  const fiRundenZahl=()=>bnBloecke(BB());
  const fiRunde=(r)=>bnBlockVon(BB(),r)+1;
  // Ohne Planke-Regel (laufender Spielstand vor dem Saisonwechsel) gibt es nur Treffer: die Front zeigt, wer vorn liegt (nie bis ans Ende, kein Sturz).
  function fiTrefferStand(e,r){
    const ok=BUEHNE_ART.fechten.erfolgWort, zahl=(u)=>{ let n=0; for(let i=0;i<=r;i++){ const x=u.runden[i]; if(x){ if(x.ereignis===ok)n++; if(x.mensurTreffer)n++; } } return n; };
    const h=zahl(e.a), g=zahl(e.b);
    return {ohneWort:true,front:fiK((h-g)*0.5,-2,2),dgE:h,dgG:g,wort:{durchgang:0,gunst:0,umschlag:0,sieger:null}};
  }
  function fiPaar(p){
    const e=p>=0?fiListe().paare[p]:null; if(!e)return null;
    const ra=e.a.runden[e.r], vr=e.r>0?e.a.runden[e.r-1]:null;
    if(!fechtenPlankeAktiv())return {...e,st:fiTrefferStand(e,e.r),vorSt:e.r>0?fiTrefferStand(e,e.r-1):null};
    return {...e,st:(ra&&PLANKE_RUNDE.get(ra))||null,vorSt:(vr&&PLANKE_RUNDE.get(vr))||null};
  }
  const fiSturz=(pa)=>(pa&&pa.st&&pa.st.wort.durchgang)||0;           // +1 Heim gewinnt den Durchgang, -1 Gast
  const fiWortKandidat=(pa)=>!!(pa&&pa.st)&&!pa.st.ohneWort&&(pa.r===0||!!pa.st.wort.umschlag||!!pa.st.wort.durchgang);
  // Lesezeit je Blase (Chris, 22.12.: die Sprueche waren zu kurz): 2,5 s, lange Saetze bekommen mehr, hoechstens 4,6 s.
  const fiLesezeit=(s)=>Math.min(4.6,2.5+Math.max(0,String(s||"").length-45)*0.045);
  const fiWortTeile=(pa)=>{ const w=pa.st.wort, spott=fiLesezeit(w.spott), antwort=fiLesezeit(w.antwort); return {spott,antwort,L:spott+antwort+0.2}; };
  // Damit ein Spiel nicht zu lang wird, laufen nur die besten Wortgefechte in voller Laenge (Durchgang vor Gefechtsbeginn vor umgeschlagenem Treffer, dann die
  // fruehesten); die uebrigen zeigen nur die kurze Marke "Wort" am Gewinner. Einmal je Warteschlange bestimmt, reine Anzeige.
  function fiWortWahl(){
    const li=fiListe(); if(li.voll)return li.voll;
    const voll=li.voll=new Set(); let zeit=FI.ENDE+(buehneBlockGrenzen?buehneBlockGrenzen.size:0)*BUEHNE_BLOCK_PAUSE;
    const kand=[];
    for(let p=0;p<li.paare.length;p++){
      const pa=fiPaar(p), vor=fiPaar(p-1); if(!pa)continue;
      zeit+=fiSchlag()+(vor?fiSetzen():0)+(fiSturz(vor)?FI.STURZ:0)+(pa.neu?(pa.r===0?FI.EIN:FI.EIN*0.7):0);
      if(fiWortKandidat(pa))kand.push({p,rang:fiSturz(pa)?3:pa.r===0?2:1,dauer:fiWortTeile(pa).L});
    }
    kand.sort((a,b)=>b.rang-a.rang||a.p-b.p);
    for(const k of kand){ if(voll.size>=4&&zeit+k.dauer>FI.SPIEL_MAX)continue; voll.add(k.p); zeit+=k.dauer; }
    return voll;
  }
  const fiVoll=(pa)=>fiWortKandidat(pa)&&fiWortWahl().has(pa.p);
  const fiVollBild=(pa)=>fiVoll(pa)&&(!fiRgSchnitt()||fiRgPlan().wort.has(pa.p));
  const fiFrontVor=(pa)=>pa&&pa.vorSt?pa.vorSt.front:0;
  const fiStandVor=(pa)=>pa&&pa.vorSt?{dgE:pa.vorSt.dgE,dgG:pa.vorSt.dgG}:{dgE:0,dgG:0};
  const fiStandNach=(pa)=>pa&&pa.st?{dgE:pa.st.dgE,dgG:pa.st.dgG}:{dgE:0,dgG:0};
  // Teile der Pause VOR dem Heim-Stoss des Paars p: Setzen (Front rueckt), Sturz, Einsprung (Paar kommt auf die Planke), Wort (nur wenn es etwas bewegt).
  function fiTeile(p){
    const pa=fiPaar(p), vor=fiPaar(p-1);
    const setzen=vor?fiSetzen():0, sturz=fiSturz(vor)?FI.STURZ:0, ein=(pa&&pa.neu)?(pa.r===0?FI.EIN:FI.EIN*0.7):0, wort=fiVoll(pa)?fiWortTeile(pa).L:0;
    return {setzen,sturz,ein,wort,L:setzen+sturz+ein+wort};
  }
  // Wartezeit bis zur naechsten Enthuellung (44-01 und fechtenStaffelBauen lesen sie).
  function fechtPlankeTakt(){
    const q=buehneZeiger;
    if(q>=buehneQueue.length)return 0.5;
    if(q%2===1)return fiSchlag();
    return fiTeile(q/2).L;
  }
  // Dauer eines ganzen Spiels (Sim-s) nach der Warteschlange, fuer die Laufgrenze der Messungen (83-02).
  function fechtPlankeDauer(){
    let s=FI.ENDE+10; const P=fiPaare(); for(let p=0;p<P;p++)s+=fiTeile(p).L+fiSchlag();
    return s+(buehneBlockGrenzen?buehneBlockGrenzen.size:0)*BUEHNE_BLOCK_PAUSE;
  }

  // Die Lage in diesem Bild.
  function fiLage(){
    const q=buehneZeiger, P=fiPaare(); if(!P)return null;
    const L={q,p:0,phase:"wort",e:0,teile:null,front:0,ziel:0,sturz:0,sturzT:-1,einT:1,wortT:-1,wortL:1,setzT:1,dg:{dgE:0,dgG:0},paar:null,vor:null,fertig:false};
    if(q%2===1){                                            // Heim-Stoss enthuellt, Gast folgt
      L.p=(q-1)/2; L.phase="schlag"; L.e=fiSchlag()-Math.max(0,buehneAkt);
      L.paar=fiPaar(L.p); if(!L.paar)return null;
      L.front=fiFrontVor(L.paar); L.dg=fiStandVor(L.paar);
      return L;
    }
    const p=q/2;
    if(p>=P){                                               // alles enthuellt: letztes Paar setzen bzw. stuerzen lassen
      const vor=fiPaar(P-1); L.p=P-1; L.paar=vor; L.vor=vor; L.fertig=true;
      const e=Math.max(0,buehneT-(fiSt.endeT==null?buehneT:fiSt.endeT)); L.e=e;
      const d=fiSturz(vor);
      L.setzT=Math.min(1,e/fiSetzen()); L.ziel=d?3*d:vor.st?vor.st.front:0; L.front=fiLerp(fiFrontVor(vor),L.ziel,fiSanft(L.setzT));
      if(d&&e>=fiSetzen()){ L.sturz=d; L.sturzT=e-fiSetzen(); if(L.sturzT>FI.HALT)L.front=fiLerp(3*d,0,fiSanft(Math.min(1,(L.sturzT-FI.HALT)/1.2))); }
      L.dg=(d&&L.sturzT<FI.PLATSCH)?fiStandVor(vor):fiStandNach(vor); L.phase="ende";
      return L;
    }
    fiSt.endeT=null;
    const t=fiTeile(p); const e=Math.max(0,t.L-buehneAkt);
    L.p=p; L.teile=t; L.e=e; L.paar=fiPaar(p); if(!L.paar)return null;
    const vor=fiPaar(p-1); L.vor=vor;
    if(vor&&(e<t.setzen+t.sturz)){                          // das vorige Paar wird noch ausgespielt
      const d=fiSturz(vor);
      L.paar=vor; L.ziel=d?3*d:(vor.st?vor.st.front:0);
      L.setzT=Math.min(1,e/Math.max(0.01,t.setzen)); L.front=fiLerp(fiFrontVor(vor),L.ziel,fiSanft(L.setzT)); L.phase="setzen";
      if(d&&e>=t.setzen){ L.sturz=d; L.sturzT=e-t.setzen; L.phase="sturz"; if(L.sturzT>FI.HALT)L.front=fiLerp(3*d,0,fiSanft(Math.min(1,(L.sturzT-FI.HALT)/1.2))); }
      L.dg=(d&&L.sturzT<FI.PLATSCH)?fiStandVor(vor):fiStandNach(vor);
      return L;
    }
    const rest=e-t.setzen-t.sturz;
    L.front=fiFrontVor(L.paar); L.dg=fiStandVor(L.paar);
    if(rest<t.ein){ L.phase="ein"; L.einT=rest/t.ein; return L; }
    L.phase="wort"; L.wortT=rest-t.ein; L.wortL=Math.max(0.01,t.wort);
    return L;
  }
  const fiLerp=(a,b,t)=>a+(b-a)*t;
  const fiSanft=(t)=>{ const q=Math.max(0,Math.min(1,t)); return q*q*(3-2*q); };
  const fiK=(v,a,b)=>v<a?a:v>b?b:v;

  // ---------------- Gezeigter Stand: EINE Quelle fuer Tafel, Karten und Kopf der Seite (nur Anzeige) ----------------
  // Gebucht wird beim Enthuellen, das Bild zeigt den Stoss erst danach. Karten und Kopf lesen deshalb denselben Zeitpunkt wie die Tafel auf der Leinwand:
  // ein Paar zaehlt erst, wenn seine Stoesse gelaufen sind (Setzen), ein Durchgang erst nach dem Aufschlag in der Lava.
  function fechtIsoGezeigt(){
    const L=fiLage(); if(!L)return null;
    const planke=fechtenPlankeAktiv(), ok=BUEHNE_ART.fechten.erfolgWort, liste=fiListe();
    const bis=(L.phase==="setzen"||L.phase==="sturz"||L.phase==="ende")?L.paar.p:L.p-1;   // beim Setzen/Sturz zeigt die Buehne noch das vorige Paar (L.paar)
    const zahl=(u,r)=>{ let n=0; for(let i=0;i<=r;i++){ const x=u.runden[i]; if(x){ if(x.ereignis===ok)n++; if(x.mensurTreffer)n++; } } return n; };
    const bretter=new Map();
    for(const [g,ge] of liste.gefechte.entries()){
      let letzt=null; for(let p=0;p<=bis&&p<liste.paare.length;p++)if(liste.paare[p].bout===g)letzt=liste.paare[p];
      const jetzt=!!L.paar&&L.paar.bout===g;
      const h=letzt?zahl(letzt.a,letzt.r):0, gast=letzt?zahl(letzt.b,letzt.r):0;
      const st=letzt?fiPaar(letzt.p).st:null;
      const dg=jetzt?L.dg:(st?{dgE:st.dgE,dgG:st.dgG}:{dgE:0,dgG:0});
      const front=st?st.front:0;
      const wertH=planke?dg.dgE*100+Math.max(0,front):h, wertG=planke?dg.dgG*100+Math.max(0,-front):gast;
      bretter.set(ge.a.rubberIdx??ge.a.brett,{nr:g+1,treffer:[h,gast],durchgaenge:[dg.dgE,dg.dgG],anzeige:planke?[dg.dgE,dg.dgG]:[h,gast],
        einheit:planke?"Durchg.":"Treffer",vorn:wertH>wertG?1:wertH<wertG?0:0.5,begonnen:!!letzt||jetzt,aktuell:jetzt&&!L.fertig,
        fertig:!!letzt&&letzt.p===ge.letztes&&!(jetzt&&L.phase==="sturz"&&L.sturzT<FI.PLATSCH)});
    }
    // Was die Seite gerade gelesen hat, zeigt auch die Tafel (fiTafelStand): sonst liefe die Leinwand den Karten um bis zu einen Lesetakt voraus.
    const zeichen=JSON.stringify([...bretter.values()].map(z=>z.anzeige)), neu=!fiSt.pub||fiSt.pub.zeichen!==zeichen;
    fiSt.pub={bretter,planke,zeichen,t:jetztMs()};
    if(neu&&!running&&!done&&fiImHud())setTimeout(()=>{ try{ draw(); }catch(e){} },0);      // angehalten: Tafel nachziehen
    return {bretter,anzahl:liste.gefechte.length,planke};
  }
  // Zahlen der Tafel: in der App der Stand, den Kopf und Karten zuletzt gelesen haben (hoechstens 0,7 s alt), sonst der Stand dieses Bildes.
  function fiTafelStand(L,imHud){
    const key=L.paar.a.rubberIdx??L.paar.a.brett, z=imHud&&fiSt.pub&&jetztMs()-fiSt.pub.t<700?fiSt.pub.bretter.get(key):null;
    return {brett:key,stand:z?z.anzeige:[L.dg.dgE,L.dg.dgG]};
  }

  // ---------------- Projektion und gebackener Raum ----------------
  function fiKr(zoom,cx,cy,cz,ax,ay){
    const a=KERN_ANSICHTEN.raute, T=Math.min(52,W*0.042)*zoom;
    const ex=ax-T*(a.a*cx+a.c*cy), ey=ay-T*(a.b*cx+a.d*cy)+cz*T;
    return {ans:a,T,ex,ey,fig:T*0.0178,zoom};
  }
  const fiP=(kr,x,y,z)=>[kr.ex+kr.T*(kr.ans.a*x+kr.ans.c*y), kr.ey+kr.T*(kr.ans.b*x+kr.ans.d*y)-(z||0)*kr.T];
  // Sturz (29.12.): der Sieger auf der Planke bleibt unter der Anzeige sichtbar. Reicht der Platz bis zur Lava nicht, rueckt die Kamera ab.
  function fiSiegerFrei(ziel,siegerX,impX){
    const kr=fiKr(ziel.zoom,ziel.cx,ziel.cy,ziel.cz,ziel.ax,ziel.ay);
    const kopf=fiP(kr,siegerX,FI.YM,0)[1]-1.9*kr.T-ziel.ay, unten=fiP(kr,impX,FI.YM,-FI.TIEFE)[1]-ziel.ay;
    if(ziel.ay+kopf>=H*0.34)return;
    const s=Math.min(1,H*0.40/(unten-kopf));
    ziel.zoom*=s; ziel.ay=H*0.34-kopf*s;
  }
  function fiBacken(farben,kurz){
    const F=FI, TB=F.TB, AX0=(F.WY1-F.WX0)*TB/2+TB, AY0=-(F.WX0+F.WY0)*TB/4+(F.WAND+0.6)*TB;
    const AW=Math.ceil(AX0+(F.WX1-F.WY0)*TB/2+TB), AH=Math.ceil(AY0+(F.WX1+F.WY1)*TB/4+(F.TIEFE+1.2)*TB);
    const c=document.createElement("canvas"); c.width=AW; c.height=AH;
    const g=c.getContext("2d"); g.imageSmoothingEnabled=false;
    const pt=(x,y,z)=>[AX0+(x-y)*TB/2, AY0+(x+y)*TB/4-(z||0)*TB];
    const boden=(z,f)=>{ g.save(); g.setTransform(TB/2,TB/4,-TB/2,TB/4,AX0,AY0-z*TB); f(); g.restore(); };       // Ebene (x,y) auf Hoehe z
    const wandY=(y,f)=>{ g.save(); const o=pt(0,y,0); g.setTransform(TB/2,TB/4,0,-TB,o[0],o[1]); f(); g.restore(); };  // Wand laengs x (Koordinaten x, z)
    const poly=(pts,fill,stroke,lw)=>{ g.beginPath(); pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1])); g.closePath(); if(fill){ g.fillStyle=fill; g.fill(); } if(stroke){ g.strokeStyle=stroke; g.lineWidth=lw||2; g.stroke(); } };
    const muster=(im,breite,x0,y0,w,h,tint)=>{                 // Textur mit `breite` Metern je Kachelbild
      if(im){ g.save(); const s=breite/im.naturalWidth; g.translate(x0,y0); g.scale(s,s); g.fillStyle=g.createPattern(im,"repeat"); g.fillRect(0,0,w/s,h/s); g.restore(); }
      if(tint){ g.fillStyle=tint; g.fillRect(x0,y0,w,h); }
    };
    const GY0=F.GAL0, GY1=F.GAL1, PX0=F.WX0, PX1=F.WX1, BREIT=PX1-PX0;
    g.fillStyle="#1c100c"; g.fillRect(0,0,AW,AH);
    // Lavaboden in der Tiefe (bis weit ueber jeden Ausschnitt hinaus)
    boden(-F.TIEFE,()=>{ muster(fiBild("lava"),7,PX0,GY1,BREIT,F.WY1-GY1,"rgba(60,8,0,.18)");
      const gr=g.createRadialGradient(15,10.5,2,15,10.5,30); gr.addColorStop(0,"rgba(255,120,30,.32)"); gr.addColorStop(0.45,"rgba(0,0,0,.3)"); gr.addColorStop(1,"rgba(0,0,0,.66)"); g.fillStyle=gr; g.fillRect(PX0,GY1,BREIT,F.WY1-GY1); });
    // Grubenwand hinten (unter der Galerie)
    wandY(GY1,()=>{ g.save(); g.scale(1,-1); muster(fiBild("klippe"),6.4,PX0,0,BREIT,F.TIEFE,"rgba(0,0,0,.22)"); const gr=g.createLinearGradient(0,0,0,F.TIEFE); gr.addColorStop(0,"rgba(0,0,0,.45)"); gr.addColorStop(0.55,"rgba(0,0,0,0)"); gr.addColorStop(1,"rgba(255,90,0,.3)"); g.fillStyle=gr; g.fillRect(PX0,0,BREIT,F.TIEFE); g.restore(); });
    // Lavafaelle an der hinteren Grubenwand
    const fall=fiBild("fall");
    if(fall)for(const x of [-9.5,-2.6,3.4,13.2,23.6,31.8,38.5]){ const o=pt(x,GY1,-0.1), w=TB*1.5, h=w*fall.naturalHeight/fall.naturalWidth; g.drawImage(fall,o[0]-w/2,o[1],w,h*1.9); }
    // Felsplateau hinter der Rueckwand (auf Hoehe der Wandkrone)
    boden(F.WAND,()=>{ muster(fiBild("klippe"),7.5,PX0,F.WY0,BREIT,GY0-F.WY0,"rgba(16,7,7,.62)");
      const gr=g.createLinearGradient(0,GY0,0,GY0-14); gr.addColorStop(0,"rgba(0,0,0,0)"); gr.addColorStop(1,"rgba(0,0,0,.6)"); g.fillStyle=gr; g.fillRect(PX0,GY0-14,BREIT,14); });
    // Galerie: Boden aus Steinplatten, Kante mit Gelaender
    boden(0,()=>{ muster(fiBild("stein"),4.2,PX0,GY0,BREIT,GY1-GY0,"rgba(20,10,8,.45)");
      g.fillStyle=fiFarbe(farben[0],0.13); g.fillRect(PX0,GY0,15-PX0-0.4,GY1-GY0); g.fillStyle=fiFarbe(farben[1],0.13); g.fillRect(15.4,GY0,PX1-15.4,GY1-GY0);
      g.fillStyle="rgba(0,0,0,.5)"; g.fillRect(14.6,GY0,0.8,GY1-GY0); });
    poly([pt(PX0,GY1,0),pt(PX1,GY1,0),pt(PX1,GY1,-0.22),pt(PX0,GY1,-0.22)],"#5d5150","#14100f");
    for(let x=PX0+0.3;x<PX1-0.5;x+=13.4){ const x1=Math.min(PX1,x+13); const farbe=fiFarbe(farben[(x+x1)/2<15?0:1],0.9); poly([pt(x,GY1,0.02),pt(x1,GY1,0.02),pt(x1,GY1,-0.08),pt(x,GY1,-0.08)],farbe); }
    // Rueckwand mit Bannern
    wandY(GY0,()=>{ g.save(); g.scale(1,-1); muster(fiBild("stein"),5,PX0,-F.WAND,BREIT,F.WAND,"rgba(22,10,10,.55)"); g.restore();
      g.fillStyle="#1a100c"; g.fillRect(PX0,F.WAND-0.14,BREIT,0.14);
      for(const [m,s] of [[-13,0],[-7.4,0],[-2,0],[3.4,0],[8.6,0],[20,1],[25.2,1],[30.6,1],[36,1],[41.4,1]]){
        g.fillStyle="#2a1a10"; g.fillRect(m-0.1,F.WAND-0.45,1.7,0.08);
        g.fillStyle=farben[s]; g.beginPath(); g.moveTo(m,F.WAND-0.45); g.lineTo(m+1.5,F.WAND-0.45); g.lineTo(m+1.5,0.8); g.lineTo(m+0.75,0.5); g.lineTo(m,0.8); g.closePath(); g.fill();
        g.fillStyle="rgba(0,0,0,.25)"; g.fillRect(m+1.15,0.8,0.35,F.WAND-1.25);
        g.save(); g.translate(m+0.75,1.35); g.scale(1,-1); g.fillStyle="#fff6e0"; g.font="700 0.56px 'RaniraSeason',Georgia,serif"; g.textAlign="center"; g.textBaseline="middle"; g.fillText(kurz[s],0,0); g.restore();
      }
    });
    const deko=(n,x,y,h)=>{ const im=fiBild(n); if(!im)return; const o=pt(x,y,0), w=h*TB*im.naturalWidth/im.naturalHeight; g.drawImage(im,o[0]-w/2,o[1]-h*TB*0.92,w,h*TB); };
    for(const x of [-12,-3.5,5,14.2,24,33,41]){ const o=pt(x,GY0-3.2,F.WAND), im=fiBild("pfeiler"); if(im){ const h=2.4*TB, w=h*im.naturalWidth/im.naturalHeight; g.drawImage(im,o[0]-w/2,o[1]-h*0.92,w,h); } }
    deko("statue",15,1.3,2.5); deko("pfeiler",1.7,GY0+0.5,2.2); deko("pfeiler",28.5,GY0+0.5,2.2); deko("pfeiler",-6.5,GY0+0.5,2.2); deko("pfeiler",37,GY0+0.5,2.2); deko("kessel",12.3,1.5,1.0); deko("kessel",17.7,1.5,1.0); deko("kessel",-10,2,1.0); deko("kessel",40,2,1.0);
    // Stuetzen der Planke
    for(let x=F.X0+1.2;x<F.X1;x+=4.6){
      for(const y of [F.Y0+0.3,F.Y1-0.3]){ poly([pt(x-0.16,y,-0.3),pt(x+0.16,y,-0.3),pt(x+0.16,y,-F.TIEFE),pt(x-0.16,y,-F.TIEFE)],"#2c190d","#120a05"); }
      g.strokeStyle="#3a2210"; g.lineWidth=TB*0.08; g.beginPath(); const u=pt(x,F.Y1-0.3,-0.45), v=pt(x+2.3,F.Y1-0.3,-F.TIEFE+0.4); g.moveTo(u[0],u[1]); g.lineTo(v[0],v[1]); g.stroke();
    }
    // Planke: Schatten auf der Lava, Seiten, Bretter
    boden(-F.TIEFE,()=>{ g.fillStyle="rgba(0,0,0,.45)"; g.fillRect(F.X0+1.6,F.Y0+1.6,F.X1-F.X0,F.Y1-F.Y0); });
    poly([pt(F.X0,F.Y1,0),pt(F.X1,F.Y1,0),pt(F.X1,F.Y1,-0.42),pt(F.X0,F.Y1,-0.42)],"#5a3517","#1d1007");
    poly([pt(F.X1,F.Y0,0),pt(F.X1,F.Y1,0),pt(F.X1,F.Y1,-0.42),pt(F.X1,F.Y0,-0.42)],"#3f2410","#1d1007");
    const holz=fiBild("holz");
    boden(0,()=>{
      for(let x=F.X0,i=0;x<F.X1-0.01;x+=0.7,i++){
        const w=Math.min(0.7,F.X1-x);
        g.fillStyle="#7d4f28"; g.fillRect(x,F.Y0,w,F.Y1-F.Y0);
        if(holz){ const sy=4+(i%3)*3; g.save(); g.translate(x+w,F.Y0); g.rotate(Math.PI/2); g.drawImage(holz,8+(i*11)%30,sy,18,4,0,0,F.Y1-F.Y0,w); g.restore(); }
        g.fillStyle=kernHash(i,3,9)<0.5?"rgba(0,0,0,.16)":"rgba(255,214,150,.07)"; g.fillRect(x,F.Y0,w,F.Y1-F.Y0);
        g.fillStyle="rgba(20,8,0,.75)"; g.fillRect(x,F.Y0,0.05,F.Y1-F.Y0);
        g.fillStyle="#2a1c12"; g.fillRect(x+w*0.5-0.04,F.Y0+0.14,0.08,0.08); g.fillRect(x+w*0.5-0.04,F.Y1-0.22,0.08,0.08);
      }
      g.fillStyle="#3b220e"; g.fillRect(F.X0,F.Y0,F.X1-F.X0,0.09); g.fillRect(F.X0,F.Y1-0.09,F.X1-F.X0,0.09);
      // fuenf Areale mit roemischen Zahlen, Enden mit Warnstreifen
      const breit=FI.SCHRITT;
      for(let k=-2;k<=2;k++){ const x=15+k*breit;
        g.fillStyle="rgba(255,238,196,.55)"; g.fillRect(x-breit/2,F.Y0+0.1,0.07,F.Y1-F.Y0-0.2); if(k===2)g.fillRect(x+breit/2,F.Y0+0.1,0.07,F.Y1-F.Y0-0.2);
        g.save(); g.translate(x,F.Y1-0.55); g.fillStyle="rgba(255,238,196,.62)"; g.font="800 0.62px 'RaniraSeason',Georgia,serif"; g.textAlign="center"; g.textBaseline="middle"; g.fillText(["I","II","III","IV","V"][k+2],0,0); g.restore();
      }
      for(const [x0,x1] of [[F.X0,F.X0+0.9],[F.X1-0.9,F.X1]]){ g.save(); g.beginPath(); g.rect(x0,F.Y0,x1-x0,F.Y1-F.Y0); g.clip(); for(let m=-3;m<4;m+=0.55){ g.fillStyle="rgba(190,40,24,.85)"; g.beginPath(); g.moveTo(x0+m,F.Y0); g.lineTo(x0+m+0.28,F.Y0); g.lineTo(x0+m+0.28+2.4,F.Y1); g.lineTo(x0+m+2.4,F.Y1); g.fill(); } g.restore(); }
    });
    return {cv:c,AX0,AY0,TB};
  }
  function fiFarbe(farbe,a){
    const m=/^#([0-9a-f]{6})$/i.exec(String(farbe||"").trim());
    if(!m)return "rgba(200,180,150,"+a+")";
    const v=parseInt(m[1],16); return "rgba("+(v>>16)+","+((v>>8)&255)+","+(v&255)+","+a+")";
  }

  // ---------------- Figuren ----------------
  // Wo ist bei DIESER Figur die Hand? Die Figur wird allein (ohne Degen) auf eine Hilfsleinwand gezeichnet; die vorderste deckende Stelle auf Brust-/Huefthoehe
  // ist die Faust (bzw. Pranke, Tentakelspitze). Duenne Auslaeufer (Lauf einer Waffe im Bild, Fluegelspitze) zaehlen nicht: es braucht eine faustdicke Stelle. Gemessen je Bild, also folgt die Klinge jeder Pose. Masse in Figur-Einheiten ueber dem Fusspunkt.
  const FI_MASS=Object.freeze({B:300,H:300,X:150,Y:230,K:3});
  function fiHandMessen(u,dir){
    try{
      if(!fiSt.mass){ const c=document.createElement("canvas"); c.width=FI_MASS.B; c.height=FI_MASS.H; fiSt.mass=c; fiSt.massG=c.getContext("2d",{willReadFrequently:true}); }
      const g=fiSt.massG, {B,H,X,Y,K}=FI_MASS; if(!g||typeof g.getImageData!=="function")return null;
      g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,B,H); g.imageSmoothingEnabled=false; g.translate(X,Y); g.scale(K,K);
      const aus=fechtDegenAus; fechtDegenAus=true; try{ zeichneSprite(g,u,0,-19,true); }finally{ fechtDegenAus=aus; }
      const d=g.getImageData(0,0,B,H).data, deckt=(x,y)=>d[(y*B+x)*4+3]>200;
      let oben=-1; for(let y=0;y<Y&&oben<0;y++){ let n=0; for(let x=0;x<B;x++)if(deckt(x,y)&&++n>3){ oben=y; break; } }
      if(oben<0)return null;
      const hoch=Math.max(24,Math.min(Y,Y-oben)), y0=Math.max(0,Math.round(Y-hoch*0.60)), y1=Math.round(Y-hoch*0.34);
      let kante=null;
      for(let i=0;i<B&&kante==null;i++){ const x=dir>0?B-1-i:i; let n=0; for(let y=y0;y<=y1;y++)if(deckt(x,y))n++; if(n>=10)kante=x; }
      if(kante==null)return null;
      let sy=0, n=0; for(let k=0;k<=9;k++){ const x=kante-dir*k; for(let y=y0;y<=y1;y++)if(x>=0&&x<B&&deckt(x,y)){ sy+=y; n++; } }
      let unten=-1; for(let y=H-1;y>oben&&unten<0;y--){ let m=0; for(let x=0;x<B;x++)if(deckt(x,y)&&++m>3){ unten=y; break; } }
      return {dx:(kante-dir*7-X)/K, dy:(sy/n-Y)/K, hoch:hoch/K, fuss:unten<0?0:(Y-unten)/K};
    }catch(e){ return null; }
  }
  // Ein Fechter auf der Buehne: Fusspunkt (x,y,z) in Metern, Blick (0 hinten, 1 links, 2 vorn, 3 rechts), Sicht-Objekt mit Pose. `dreh` und `alpha` nur beim Sturz.
  // `nurHand` zeichnet die Figur ein zweites Mal nur im Kreis um die Hand: die Faust liegt UEBER dem Griff.
  function fiFigur(kr,d){
    const b=fiP(kr,d.x,d.y,d.z), u=d.sicht, s=kr.fig;
    if(!d.nurHand&&d.schatten!==false&&(d.z||0)>-0.05){ const sb=fiP(kr,d.x,d.y,0); ctx.fillStyle="rgba(0,0,0,.34)"; ctx.beginPath(); ctx.ellipse(sb[0],sb[1],s*17,s*6,0,0,6.2832); ctx.fill(); }
    if(!d.nurHand&&d.ring){ ctx.strokeStyle=d.ring; ctx.lineWidth=Math.max(1.5,s*1.6); ctx.beginPath(); ctx.ellipse(b[0],b[1],s*19,s*7.5,0,0,6.2832); ctx.stroke(); }
    const vx0=u.vx, vy0=u.vy, sp=d.geht?12:2.9;
    u.vx=d.blick===1?-sp:d.blick===3?sp:0; u.vy=d.blick===0?-sp:d.blick===2?sp:0;
    if(d.fang&&!d.nurHand){
      const m=fiHandMessen(u,d.blick===1?-1:1);
      if(m){
        // Manche Bilder haben unten leeren Rand (Taube, Krake): sie schwebten ueber ihrem Ring. Fusspunkt je Figur gemessen und nach unten gesetzt.
        const tief=Math.max(0,Math.min(34,m.fuss-4)), altF=fiSt.fuss.get(d.wer); fiSt.fuss.set(d.wer,altF==null?tief:altF+(tief-altF)*0.1);
        let {dx,dy}=m; dy+=fiSt.fuss.get(d.wer);
        if(d.dreh){ const c=Math.cos(d.dreh), sn=Math.sin(d.dreh), ry=dy+19, x=dx*c-ry*sn; dy=dx*sn+ry*c-19; dx=x; }
        // Klingengroesse nach der Figur (geglaettet, damit sie im Lauf nicht pumpt)
        const soll=fiK(m.hoch/46,0.7,1.35), alt=fiSt.hand.get(d.wer);
        fiSt.hand.set(d.wer,{dx,dy,z:alt?alt.z+(soll-alt.z)*0.15:soll});
      }
    }
    ctx.save();
    if(d.nurHand){ ctx.beginPath(); ctx.arc(d.nurHand[0],d.nurHand[1],d.nurHand[2],0,6.2832); ctx.clip(); }
    if(d.schnitt!=null){ ctx.beginPath(); ctx.rect(0,0,W,d.schnitt); ctx.clip(); }      // versinkt: nur, was ueber der Lava ist
    ctx.globalAlpha=d.alpha==null?1:d.alpha;
    ctx.translate(b[0],b[1]+(fiSt.fuss.get(d.wer||d.u)||0)*s);
    if(d.dreh){ ctx.translate(0,-19*s); ctx.rotate(d.dreh); ctx.translate(0,19*s); }
    ctx.scale(s,s);
    fechtDegenNeigung=d.neigung||0; fechtDegenAus=!!d.ohneDegen||!!d.fang;
    try{ zeichneSprite(ctx,u,0,-19,true); }finally{ fechtDegenNeigung=0; fechtDegenAus=false; ctx.restore(); u.vx=vx0; u.vy=vy0; }
    return b;
  }

  // ---------------- Klingen: Treffer und Paraden muessen sich beruehren ----------------
  const fiHandVon=(u,side)=>fiSt.hand.get(u)||{dx:side?-8:8,dy:-21,z:1};
  const fiLaenge=(z,f)=>30*z*f;                                   // Klingenlaenge in Figur-Einheiten
  const fiKoerper=(z)=>({y:-(19+4*z),rx:9*z,ry:17*z});             // Rumpf in Figur-Einheiten ueber dem Fusspunkt
  // Die Stoesse aus der Regie mitschreiben (z.akt wird kurz nach dem Treffer geraeumt, die Klinge soll aber sichtbar anliegen).
  function fiStoesse(za,zb){
    for(const [z,side] of [[za,0],[zb,1]]){ const ak=z.akt; if(ak&&!fiSt.stoesse.has(ak))fiSt.stoesse.set(ak,{ak,side,t0:ak.t0,tTreff:ak.tTreff,erfolg:ak.erfolg,abwehr:ak.abwehr,paar:buehneZeiger}); }
    const aktiv=[null,null];
    for(const [k,st] of fiSt.stoesse){
      const dt=fechtUhr-st.tTreff;
      if(dt>0.5||dt<-1.5){ fiSt.stoesse.delete(k); continue; }
      const e=fechtUhr<st.tTreff?fiSanft((fechtUhr-st.t0)/Math.max(0.05,st.tTreff-st.t0)):dt<0.28?1:1-fiSanft((dt-0.28)/0.17);
      if(e>0)aktiv[st.side]={...st,e};
    }
    return aktiv;
  }
  // Abstand (Meter, entlang der Planke), bei dem die Spitze des Angreifers ihr Ziel erreicht.
  function fiAbstand(fig,T,von,zu,st){
    const ha=fiHandVon(von.u,von.side), hb=fiHandVon(zu.u,zu.side), dir=von.side?-1:1;
    const ux=dir*0.5*T, uy=dir*0.25*T, wx=-ha.dx*fig, wy=(fiKoerper(hb.z).y-ha.dy)*fig;
    const zugabe=st.erfolg?4:st.abwehr==="parade"?13:20;                  // Treffer: Spitze im Rumpf; Parade: kreuzt davor; ausgewichen: sichtbar zu kurz
    const r=(fiLaenge(ha.z,1.16)+zugabe*ha.z)*fig, uu=ux*ux+uy*uy, uw=ux*wx+uy*wy, dis=uw*uw-uu*(wx*wx+wy*wy-r*r);
    return Math.max(0.75,(-uw+Math.sqrt(Math.max(0,dis)))/uu);
  }
  const fiAbstandStrecke=(p,q,r,s)=>{                                    // kleinster Abstand zweier Strecken (0 = sie kreuzen sich)
    const kreuz=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    if(kreuz(p,q,r)*kreuz(p,q,s)<0&&kreuz(r,s,p)*kreuz(r,s,q)<0)return 0;
    const punkt=(a,b,c)=>{ const vx=b[0]-a[0], vy=b[1]-a[1], t=fiK(((c[0]-a[0])*vx+(c[1]-a[1])*vy)/(vx*vx+vy*vy||1),0,1); return Math.hypot(c[0]-a[0]-t*vx,c[1]-a[1]-t*vy); };
    return Math.min(punkt(p,q,r),punkt(p,q,s),punkt(r,s,p),punkt(r,s,q));
  };
  // Beide Klingen eines Paars: Grundstellung laengs der Planke, beim Stoss auf den Rumpf, bei der Parade gekreuzt. Misst am Kontakt-Bild.
  function fiKlingen(kr,pos,paar,stoss){
    const fig=kr.fig, achse=Math.atan(0.5), k=[null,null];
    for(const h of paar){
      const i=h.side, P=pos[i]; if(!P)continue;
      const hd=fiHandVon(h.u,i), H=[P.b[0]+hd.dx*fig,P.b[1]+hd.dy*fig], z=hd.z;
      const heben=h.sicht.vizFechtPhase==="getroffen"?-0.45:0.22;
      let w=i?Math.PI+achse+heben:achse-heben, len=fiLaenge(z,0.82)*fig;    // Bildschirmwinkel (y nach unten)
      k[i]={H,z,w,len,fig};
    }
    for(const i of [0,1]){
      const st=stoss[i], A=k[i], B=k[1-i], PB=pos[1-i]; if(!st||!A||!B||!PB)continue;
      const kb=fiKoerper(B.z), ziel=[PB.b[0],PB.b[1]+kb.y*fig], w1=Math.atan2(ziel[1]-A.H[1],ziel[0]-A.H[0]);
      let dw=w1-A.w; while(dw>Math.PI)dw-=6.2832; while(dw<-Math.PI)dw+=6.2832;
      // Doppeltreffer: beide Figuren stehen auf dem MITTEL ihrer Reichweiten (z. B. klein gegen breit). Jede Klinge wird deshalb genau so lang, dass ihre Spitze
      // im Rumpf endet -- sonst sticht die eine durch und hinaus, die andere bleibt in der Luft.
      let lang=fiLaenge(A.z,1.16)*fig;
      if(st.erfolg&&stoss[1-i])lang=fiK(Math.hypot(ziel[0]-A.H[0],ziel[1]-A.H[1])-0.4*kb.rx*fig,fiLaenge(A.z,0.5)*fig,fiLaenge(A.z,1.9)*fig);
      A.w+=dw*st.e; A.len=fiLerp(A.len,lang,st.e); A.stoss=st;
    }
    // Parade: die Hand bleibt an der Figur. Der Verteidiger stellt die Klinge schraeg auf, die Angriffsklinge laeuft hinein (deutlich gekreuzt).
    for(const i of [0,1]){
      const st=stoss[i], A=k[i], B=k[1-i]; if(!st||st.erfolg||st.abwehr!=="parade"||!A||!B||stoss[1-i])continue;
      const S=B.z*fig, vor=i?1:-1;                                                       // vom Verteidiger zum Angreifer
      const wp=Math.atan2(-Math.sin(0.96),vor*Math.cos(0.96)), P=[B.H[0]+Math.cos(wp)*17*S,B.H[1]+Math.sin(wp)*17*S];
      let dv=wp-B.w; while(dv>Math.PI)dv-=6.2832; while(dv<-Math.PI)dv+=6.2832; B.w+=dv*st.e; B.len=fiLerp(B.len,27*S,st.e);
      let da=Math.atan2(P[1]-A.H[1],P[0]-A.H[0])-A.w; while(da>Math.PI)da-=6.2832; while(da<-Math.PI)da+=6.2832; A.w+=da*st.e;
      A.len=fiLerp(A.len,Math.min(46*A.z*fig,Math.hypot(P[0]-A.H[0],P[1]-A.H[1])+7*S),st.e); A.kreuz=P;
    }
    fiSt.kontakt=[null,null];
    for(const i of [0,1]){
      const A=k[i]; if(!A)continue;
      const ux=Math.cos(A.w), uy=Math.sin(A.w), S=A.z*fig, T0=[A.H[0]+ux*A.len,A.H[1]+uy*A.len]; A.spitze=T0;
      ctx.save(); ctx.lineCap="round";
      ctx.strokeStyle="rgba(10,8,10,.85)"; ctx.lineWidth=Math.max(3,2.3*S); ctx.beginPath(); ctx.moveTo(A.H[0],A.H[1]); ctx.lineTo(T0[0],T0[1]); ctx.stroke();
      ctx.strokeStyle="#e8edf5"; ctx.lineWidth=Math.max(1.4,1.15*S); ctx.beginPath(); ctx.moveTo(A.H[0],A.H[1]); ctx.lineTo(T0[0],T0[1]); ctx.stroke();
      ctx.strokeStyle="#2c2620"; ctx.lineWidth=Math.max(1.5,2.1*S); ctx.beginPath(); ctx.moveTo(A.H[0]-ux*5*S,A.H[1]-uy*5*S); ctx.lineTo(A.H[0],A.H[1]); ctx.stroke();
      ctx.fillStyle="#9aa2b0"; ctx.strokeStyle="#3a3d46"; ctx.lineWidth=Math.max(0.8,0.7*S); ctx.beginPath(); ctx.arc(A.H[0],A.H[1],Math.max(2,2.3*S),0,6.2832); ctx.fill(); ctx.stroke();
      ctx.fillStyle="#ffffff"; ctx.beginPath(); ctx.arc(T0[0],T0[1],Math.max(1,0.95*S),0,6.2832); ctx.fill();
      ctx.restore();
    }
    for(const i of [0,1]){ const A=k[i], P=pos[i]; if(A&&P&&P.h)fiFigur(kr,{...P.h,nurHand:[A.H[0],A.H[1],Math.max(3,3.4*fig)]}); }
    for(const i of [0,1]){
      const st=stoss[i], A=k[i], B=k[1-i], PB=pos[1-i]; if(!st||!A||!B||!PB)continue;
      fiSt.kontakt[i]=st.erfolg?A.spitze:(A.kreuz||A.spitze);
      if(st.e<0.999||fiSt.gemessen.has(st.ak)||fiSt.mess.length>4000)continue;
      // Messung am Kontakt-Bild, je Stoss einmal: Spitze gegen den Rumpf des Gegners (0 = im Koerper) bzw. Klinge gegen Klinge
      const kb=fiKoerper(B.z), cx=PB.b[0], cy=PB.b[1]+kb.y*fig, rx=kb.rx*fig, ry=kb.ry*fig;
      const nx=(A.spitze[0]-cx)/rx, ny=(A.spitze[1]-cy)/ry, n=Math.hypot(nx,ny), aussen=n<=1?0:(n-1)*Math.hypot(nx*rx,ny*ry)/n;
      const meter=(px)=>+(px/(0.559*kr.T)).toFixed(3);
      const art=st.erfolg?"treffer":st.abwehr==="parade"?"parade":"daneben";
      fiSt.mess.push({art,doppel:!!stoss[1-i],koerper:meter(aussen),klingen:art==="parade"&&!stoss[1-i]?meter(fiAbstandStrecke(A.H,A.spitze,B.H,B.spitze)):null,
        abstand:meter(Math.hypot(PB.b[0]-pos[i].b[0],PB.b[1]-pos[i].b[1]))});
      fiSt.gemessen.add(st.ak);
    }
  }
  // Sicht-Objekt fuer wartende bzw. springende Fechter (ohne Regie): stehend oder laufend.
  const fiRuheSichten=new WeakMap();
  function fiRuhe(u,geht){
    let s=fiRuheSichten.get(u); if(!s){ s=Object.create(u); fiRuheSichten.set(u,s); }
    s.vx=0; s.vy=0; s.vizArt=null; s.vizArtProg=0; s.lunge=0; s.vizFechtPhase="engarde"; s.vizAniPhase=geht?jetztMs()/160:null;
    return s;
  }
  const fiBank=(seite,bout)=>({x:seite===0?13.5-bout*1.55:16.5+bout*1.55, y:4.25+(bout%2)*0.0});
  function fiText(txt,x,y,farbe,px,gewicht,ausrichtung){
    ctx.font=(gewicht||"700")+" "+px+"px 'RaniraSeason',Georgia,'Times New Roman',serif";
    ctx.textAlign=ausrichtung||"center"; ctx.textBaseline="middle"; ctx.lineJoin="round"; ctx.lineWidth=Math.max(3,px*0.22); ctx.strokeStyle="rgba(8,6,8,.9)";
    ctx.strokeText(txt,x,y); ctx.fillStyle=farbe; ctx.fillText(txt,x,y);
  }
  const fiZahl=(px,gewicht)=>(gewicht||"700")+" "+px+"px 'Barlow Condensed','Roboto Condensed','Arial Narrow',sans-serif";

  // ---------------- Sprechblase ----------------
  function fiBlase(x,y,text,farbe,kopf,stumm,pop,seite){
    const px=14.5, maxB=270;
    ctx.save();
    ctx.font=fiZahl(px,stumm?"italic 600":"700");
    const zeilen=[""]; for(const w of String(text).split(" ")){ const z=zeilen[zeilen.length-1], n=z?z+" "+w:w; if(ctx.measureText(n).width>maxB&&z)zeilen.push(w); else zeilen[zeilen.length-1]=n; }
    let bb=0; for(const z of zeilen)bb=Math.max(bb,ctx.measureText(z).width);
    ctx.font=fiZahl(11,"800"); bb=Math.max(bb,ctx.measureText(kopf).width)+22;
    const h=zeilen.length*(px+2)+28, bx=fiK(x-bb/2+(seite?1:-1)*bb*0.3,6,W-bb-6), by=fiK(y-h-14,182,H-h-6);
    const sk=0.86+0.14*fiSanft(pop); ctx.translate(x,by+h); ctx.scale(sk,sk); ctx.translate(-x,-(by+h));
    ctx.fillStyle=stumm?"#d8d4cc":"#fbf2da"; ctx.strokeStyle=farbe; ctx.lineWidth=2.5;
    const r=9; ctx.beginPath(); ctx.moveTo(bx+r,by); ctx.lineTo(bx+bb-r,by); ctx.quadraticCurveTo(bx+bb,by,bx+bb,by+r); ctx.lineTo(bx+bb,by+h-r); ctx.quadraticCurveTo(bx+bb,by+h,bx+bb-r,by+h);
    const sx=fiK(x,bx+18,bx+bb-18); ctx.lineTo(sx+8,by+h); ctx.lineTo(x,by+h+13); ctx.lineTo(sx-8,by+h); ctx.lineTo(bx+r,by+h); ctx.quadraticCurveTo(bx,by+h,bx,by+h-r); ctx.lineTo(bx,by+r); ctx.quadraticCurveTo(bx,by,bx+r,by); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.font=fiZahl(11,"800"); ctx.fillStyle="#8a5a20"; ctx.fillText(kopf,bx+bb/2,by+11);
    ctx.font=fiZahl(px,stumm?"italic 600":"700"); ctx.fillStyle="#1d140c"; zeilen.forEach((z,i)=>ctx.fillText(z,bx+bb/2,by+25+i*(px+2)));
    ctx.restore();
  }

  // ---------------- HUD ----------------
  // Ein Kasten in der Mitte (die Seiten gehoeren in der App den Spielerkarten): Gefecht/Gang, Durchgaenge (bzw. Treffer), Front und Gunst der Menge.
  function fiHud(L,farben,kurz){
    const n=BUEHNE_ART.fechten.rundenN, pa=L.paar, bouts=fiListe().gefechte.length, planke=fechtenPlankeAktiv();
    const mw=470, mx=W/2-mw/2, HH=planke?128:100, z=fiRgZeile;
    // Zusammenfassung steht an der Stelle der Tafel: darunter bleiben die Figuren frei
    if(fiRgSchnitt()&&fiRg.karte){ fiRgKarteZeichnen(fiRg.karte,farben,fiImHud()?8:100); return; }
    ctx.save(); ctx.translate(0,fiImHud()?4:96);              // App: oberer Rand, direkt unter dem Spielstand; Motorseite: unter Vereinsschildern und Spielstand
    ctx.fillStyle="rgba(14,9,8,.9)"; ctx.fillRect(mx,4,mw,HH); ctx.strokeStyle="rgba(217,169,74,.75)"; ctx.lineWidth=1.2; ctx.strokeRect(mx,4,mw,HH);
    ctx.textBaseline="middle";
    const top=fiRgSchnitt()&&pa.bout===fiRgPlan().top;
    ctx.textAlign="left"; ctx.font=fiZahl(11,"700"); ctx.fillStyle="#f2e9d8"; ctx.fillText((top?"TOPGEFECHT · ":"")+(fiRundenZahl()>1?"Runde "+fiRunde(pa.r)+" · ":"")+"Gefecht "+(pa.bout+1)+"/"+bouts+" · Gang "+(pa.r+1)+"/"+n,mx+8,14);
    const tafel=fiTafelStand(L,fiImHud()).stand, th=fechtTrefferGezeigt(pa.a), tg=fechtTrefferGezeigt(pa.b);
    ctx.textAlign="center"; ctx.font=fiZahl(11,"800"); ctx.fillStyle="#d9a94a"; ctx.fillText("TREFFER",W/2,14);
    fiText(String(th),W/2-34,34,farben[0],27,"800"); fiText(":",W/2,33,"#f2e9d8",20); fiText(String(tg),W/2+34,34,farben[1],27,"800");
    fiText(pa.a.n,W/2-62,34,farben[0],15,"800","right"); fiText(pa.b.n,W/2+62,34,farben[1],15,"800","left");
    if(planke){ ctx.textAlign="right"; ctx.font=fiZahl(11,"800"); ctx.fillStyle="#f2e9d8"; ctx.fillText("Durchgänge "+tafel[0]+" : "+tafel[1],mx+mw-8,14); }
    const enden=planke?3:2, zw=(mw-16)/(2*enden+1);
    for(let k=-enden;k<=enden;k++){
      const x=mx+8+(k+enden)*zw, ende=Math.abs(k)===3, heimGebiet=k<L.front-0.5, da=Math.abs(k-L.front)<0.5;
      ctx.fillStyle=ende?"rgba(190,40,24,.55)":heimGebiet?fiFarbe(farben[0],0.6):da?"rgba(255,246,208,.95)":fiFarbe(farben[1],0.6);
      ctx.fillRect(x+1,50,zw-2,13);
      ctx.textAlign="center"; ctx.font=fiZahl(9.5,"800"); ctx.fillStyle=da?"#1d140c":"#fff6e6"; ctx.fillText(ende?"ABSTURZ":["I","II","III","IV","V"][k+2],x+zw/2,57,zw-6);
    }
    // Was gerade passiert: Ansage, dann Treffer/Parade mit Grund
    if(planke&&z){ fiText(z.kopf,W/2,82,z.farbe,21,"800"); ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.font=fiZahl(14,"700"); ctx.fillStyle="#f2e9d8"; ctx.fillText(z.unten,W/2,106,mw-20); }
    else if(!planke&&z){ fiText(z.kopf,W/2,78,z.farbe,18,"800"); ctx.textAlign="center"; ctx.font=fiZahl(12,"700"); ctx.fillStyle="#f2e9d8"; ctx.fillText(z.unten,W/2,94,mw-20); }
    ctx.restore();
  }
  // Laeuft die Buehne in der App unter dem HUD der Seite? Dann gibt es oben keine Motor-Schilder, die Tafel darf an den Rand.
  function fiImHud(){ try{ return !!(typeof cv!=="undefined"&&cv&&cv.closest&&cv.closest('[data-hud-erlebnis="1"]')); }catch(e){ return false; } }
  function fiBanner(titel,unter,farbe,a){
    const y=fiImHud()?386:186;                                // App: unten ueber der Lava -- oben stehen Sieger und Tafel, in der Mitte faellt die Figur
    ctx.save(); ctx.globalAlpha=a;
    ctx.fillStyle="rgba(14,8,6,.9)"; ctx.fillRect(W/2-230,y,460,66); ctx.strokeStyle=farbe; ctx.lineWidth=3; ctx.strokeRect(W/2-230,y,460,66);
    fiText(titel,W/2,y+22,"#fbe9b4",26,"800"); ctx.font=fiZahl(15,"700"); ctx.textAlign="center"; ctx.fillStyle="#f2e9d8"; ctx.fillText(unter,W/2,y+51);
    ctx.restore();
  }

  // ---------------- Hauptzeichnung ----------------
  // Namen der Wartenden erscheinen nur, wenn man mit der Maus darauf zeigt (reine Anzeige).
  function fiMausStart(){
    if(fiSt.mausAn||typeof cv==="undefined"||!cv||!cv.addEventListener)return; fiSt.mausAn=true;
    const neu=()=>{ try{ if(!running&&fechtIsoAktiv())draw(); }catch(e){} };
    cv.addEventListener("pointermove",(ev)=>{ if(!fechtIsoAktiv())return; const r=cv.getBoundingClientRect(); fiSt.maus=r.width?{x:(ev.clientX-r.left)*W/r.width,y:(ev.clientY-r.top)*H/r.height}:null; neu(); });
    cv.addEventListener("pointerleave",()=>{ fiSt.maus=null; neu(); });
  }
  function fechtIsoBoden(){ ctx.fillStyle="#0b0504"; ctx.fillRect(0,0,W,H); }
  function fechtIsoZeichnen(art){
    fiBilderStart(); fiMausStart();
    fechtGardeU=FI.GARDE;                                   // En-garde-Abstand der Regie (stepFechten) in Einheiten
    if(done&&fiSt.endeT==null)fiSt.endeT=buehneT;
    const L=fiLage(); if(!L)return;
    if(L.sturz&&fechtVmLiegt(L.sturz>0?L.paar.b:L.paar.a))L.sturz=0;   // 44-12: der Ausgeschiedene liegt, er faellt nicht auch noch in den Schlund
    const farben=[css("--home"),css("--away")], kurz=[(VEREIN[0]&&VEREIN[0].kurz)||"HEIM",(VEREIN[1]&&VEREIN[1].kurz)||"GAST"];
    const bs=farben.join("|")+"|"+kurz.join("|")+"|"+fiSt.fertig;
    if(!fiSt.bake||fiSt.bakeSchluessel!==bs){ fiSt.bake=fiBacken(farben,kurz); fiSt.bakeSchluessel=bs; }
    const pa=L.paar, a=pa.a, b=pa.b, za=fechtZ(a), zb=fechtZ(b);
    const F=FI, m=F.M, G=F.GARDE;
    // Positionen auf der Planke: Regie (Beinarbeit, Ausfall, Rueckstoss) um die Front
    const cxF=15+L.front*F.SCHRITT;
    const gapU=2*G-za.f-zb.f, ausA=fechtAusfall(a,za,gapU), ausB=fechtAusfall(b,zb,gapU);
    const rueck=(z)=>(z.reakt&&z.reakt.typ==="treffer")?-9*Math.sin(Math.PI*Math.min(1,(fechtUhr-z.reakt.t0)/FECHT_TREFFER_T)):0;
    const vorA=za.f+ausA.l+rueck(za), vorB=zb.f+ausB.l+rueck(zb);
    let xa=cxF-(G-vorA)*m, xb=cxF+(G-vorB)*m;
    const rand0=F.X0+0.25, rand1=F.X1-0.25;
    if(xb>rand1){ const u=xb-rand1; xb-=u; xa-=u; } if(xa<rand0){ const u=rand0-xa; xa+=u; xb+=u; }
    // Ausfall: der Angreifer geht so weit, dass die Spitze wirklich trifft (bzw. die Klingen sich kreuzen oder sichtbar zu kurz bleiben)
    const stoss=fiStoesse(za,zb), mitKlinge=!L.sturz&&L.phase!=="ein"&&!fechtVmSzene(a,b)&&!fechtVmLiegt(a)&&!fechtVmLiegt(b);
    if(mitKlinge&&(stoss[0]||stoss[1])){
      const kr0=fiSt.kam?fiKr(fiSt.kam.zoom,0,0,0,0,0):fiKr(2.35,0,0,0,0,0), wer=[{u:a,side:0},{u:b,side:1}];
      const d=[0,1].map(i=>stoss[i]?fiAbstand(kr0.fig,kr0.T,wer[i],wer[1-i],stoss[i]):0), luecke=xb-xa;
      if(stoss[0]&&stoss[1]){ const zu=(luecke-(d[0]+d[1])/2)/2, e=Math.max(stoss[0].e,stoss[1].e); xa+=zu*e; xb-=zu*e; }
      else if(stoss[0])xa+=(luecke-d[0])*stoss[0].e;
      else xb-=(luecke-d[1])*stoss[1].e;
    }
    const pix=[!!pixelFigurBereit(a.n),!!pixelFigurBereit(b.n)];
    const haupt=[
      {u:a,side:0,x:xa,y:F.YM,z:0,blick:3,sicht:fechtSicht(a,za,ausA,pix[0]),ring:farben[0],neigung:0.34,geht:Math.abs(za.laufV)>18},
      {u:b,side:1,x:xb,y:F.YM,z:0,blick:1,sicht:fechtSicht(b,zb,ausB,pix[1]),ring:farben[1],neigung:0.34,geht:Math.abs(zb.laufV)>18}];
    // Ausfall als Vorlage aus dem Stand: manche Figuren tragen im Angriffsbild eigene Waffen (Pistole, Bogen) -- im Gefecht zaehlt nur der Degen.
    for(const h of haupt){ if(h.sicht.vizArt==="angriff"){ const k=Math.min(1,h.sicht.vizArtProg||0); h.sicht.vizArt=null; h.dreh=(h.side?-1:1)*0.17*Math.sin(Math.PI*k); } h.sicht.lunge=0; h.sicht.vizArtProg=h.sicht.vizArt?h.sicht.vizArtProg:0; }
    // Front rueckt: die getroffene Seite stolpert zurueck, die andere setzt nach
    if(L.phase==="setzen"&&L.setzT<1){
      const vonF=fiFrontVor(L.vor), d=Math.sign(L.ziel-vonF);
      if(d){ const v=haupt[d>0?1:0]; v.sicht.vizArt="treffer"; v.sicht.vizArtProg=Math.min(0.99,L.setzT); v.z=Math.sin(Math.PI*L.setzT)*0.28; v.geht=false;
        const g=haupt[d>0?0:1]; g.geht=true; g.sicht.vizArt=null; g.sicht.vizAniPhase=jetztMs()/120; }
    }
    // Sturz vom Ende der Planke (Durchgang): wackeln, fallen, in die Lava klatschen und versinken (Kamera haelt darauf), dann mit Lichtstrahl zurueck
    let sturzV=null;
    if(L.sturz){
      const vi=L.sturz>0?1:0, v=haupt[vi], g=haupt[1-vi], dir=L.sturz>0?1:-1, kante=dir>0?F.X1:F.X0, t=L.sturzT, impX=kante+dir*1.6;
      g.sicht=fiRuhe(g.u,false); sturzV={v,dir,kante,t,impX,nah:t<F.HALT};
      if(t<F.HALT){
        v.sicht=fiRuhe(v.u,false); v.sicht.vizArt="treffer"; v.ring=null; v.neigung=0; v.schatten=false; v.ohneName=true; v.geht=false;
        g.x=kante-dir*1.9; g.z=0;
        if(t<F.WACKEL){ v.x=kante-dir*0.15; v.z=0; v.dreh=dir*0.22*Math.sin(t*34); v.sicht.vizArtProg=0.4; }
        else if(t<F.PLATSCH){ const k=(t-F.WACKEL)/(F.PLATSCH-F.WACKEL);
          v.x=fiLerp(kante-dir*0.15,impX,fiSanft(k)*0.35+k*0.65); v.z=1.2*k-(F.TIEFE+1.2)*k*k; v.dreh=dir*2.6*k*k; v.sicht.vizArtProg=Math.min(0.99,0.3+k); }
        else{ const k=Math.min(1,(t-F.PLATSCH)/(F.HALT-F.PLATSCH));
          v.x=impX; v.z=-F.TIEFE-0.04-Math.pow(k,2.2)*1.05; v.dreh=dir*(0.5+0.22*Math.sin(t*13)); v.sicht.vizArtProg=0.6; v.ohneDegen=true;
          v.schnitt=fiSt.lavaY; v.alpha=k>0.85?Math.max(0,1-(k-0.85)/0.15):1; }
      }else{
        const k=fiSanft(Math.min(1,(t-F.HALT)/1.2)), mitte=15+L.front*F.SCHRITT;
        v.x=mitte+(vi?1:-1)*1.25; v.z=(1-k)*2.2; v.alpha=0.35+0.65*k; v.sicht=fiRuhe(v.u,false); v.licht=1-k*0.5;
        g.x=fiLerp(kante-dir*1.9,mitte+(vi?-1:1)*1.25,k); g.y=F.YM-0.9*Math.sin(Math.PI*k); g.sicht=fiRuhe(g.u,k<1); g.blick=(vi?(k<1?(dir>0?1:3):3):(k<1?(dir>0?1:3):1)); g.geht=k<1;
      }
      if(t>=F.PLATSCH&&t<F.PLATSCH+0.35&&fiSt.zischP!==L.p){ fiSt.zischP=L.p; sfx("fechten","zisch"); }
    }
    // Einsprung zu Beginn eines Gefechts
    if(L.phase==="ein"){
      for(const h of haupt){
        const bk=fiBank(h.side,pa.bout), zx=15+L.front*F.SCHRITT+(h.side?1:-1)*1.25, k=L.p===0?1:fiSanft(fiK(L.einT*1.35-0.1,0,1));   // ganz am Anfang stehen beide schon da (keine leere Planke)
        h.x=fiLerp(bk.x,zx,k); h.y=fiLerp(bk.y,F.YM,k); h.z=Math.sin(Math.PI*k)*1.5; h.blick=k<1?2:h.blick; h.sicht=fiRuhe(h.u,k>0&&k<1); h.geht=k>0&&k<1; h.schatten=false; h.ring=k>=1?h.ring:null;
      }
    }
    // VERLETZUNG ALS MOMENT (44-12): Sturzpose, Liegenbleiben
    const vmS=fechtVmSzene(a,b); if(!L.sturz)for(const h of haupt)fechtVmFigur(h,vmS);
    // Kamera: Totale zum Einsprung, sonst nah am Paar, beim Sturz mit dem Fallenden
    const mitteX=(haupt[0].x+haupt[1].x)/2;
    let ziel={zoom:2.35,cx:mitteX,cy:F.YM,cz:0,ax:W/2,ay:H*0.76};
    const totale={zoom:0.86,cx:15,cy:7.6,cz:0,ax:W/2,ay:H*0.52};
    if(L.phase==="ein"&&L.einT<0.45&&L.p>0)ziel=totale;
    if(sturzV&&sturzV.nah){ const tief=fiSanft(fiK((L.sturzT-F.WACKEL)/(F.PLATSCH-F.WACKEL),0,1));
      ziel={zoom:fiLerp(1.75,1.55,tief),cx:fiLerp(sturzV.kante,sturzV.impX,tief),cy:F.YM,cz:-2.4*tief,ax:W/2,ay:H*0.62}; fiSiegerFrei(ziel,sturzV.kante-sturzV.dir*1.9,sturzV.impX); }
    if(L.fertig&&!(sturzV&&sturzV.nah)&&L.e>fiSetzen()+(L.sturz?FI.STURZ:0))ziel=totale;
    if(vmS){ const h=haupt[vmS.u===a?0:1]; ziel={zoom:2.9,cx:h.x+(h.side?-0.5:0.5),cy:F.YM,cz:0,ax:W/2,ay:H*0.76}; }
    const dt=fiSt.letzteT==null?0:buehneT-fiSt.letzteT; fiSt.letzteT=buehneT;
    if(!fiSt.kam||dt<-0.2||dt>2)fiSt.kam={...ziel};
    else{ const q=1-Math.exp(-Math.max(0,dt)*(sturzV&&sturzV.nah?6:4.2)); for(const k of ["zoom","cx","cy","cz","ax","ay"])fiSt.kam[k]+=(ziel[k]-fiSt.kam[k])*q; }
    const K=fiSt.kam, kr=fiKr(K.zoom,K.cx,K.cy,K.cz,K.ax,K.ay);
    fiSt.lavaY=sturzV?fiP(kr,sturzV.impX,F.YM,-F.TIEFE)[1]+2:null;
    if(sturzV&&haupt[L.sturz>0?1:0].schnitt!==undefined)haupt[L.sturz>0?1:0].schnitt=fiSt.lavaY;
    // Raum
    ctx.fillStyle="#1c100c"; ctx.fillRect(0,0,W,H);
    const bk=fiSt.bake, sk=kr.T/bk.TB, o=fiP(kr,0,0,0);
    ctx.save(); ctx.imageSmoothingEnabled=true; ctx.drawImage(bk.cv,o[0]-bk.AX0*sk,o[1]-bk.AY0*sk,bk.cv.width*sk,bk.cv.height*sk); ctx.restore();
    // Glut ueber der Lava
    ctx.save(); ctx.globalCompositeOperation="lighter";
    for(let i=0;i<46;i++){ const t=(jetztMs()/2600+kernHash(i,5,1))%1, q=fiP(kr,-4+kernHash(i,1,2)*38,10.8+kernHash(i,3,4)*9,-F.TIEFE+t*2.6); ctx.fillStyle="rgba(255,"+(120+Math.floor(kernHash(i,7,8)*100))+",40,"+(0.75*(1-t))+")"; const s=Math.max(1.5,kr.T*0.035); ctx.fillRect(q[0]+Math.sin(t*6+i)*kr.T*0.1,q[1],s,s); }
    ctx.restore();
    // Gebiet auf der Planke: wem gehoert wie viel (die Front wandert sichtbar)
    const frontX=(L.phase==="ein")?15:fiK((haupt[0].x+haupt[1].x)/2,F.X0,F.X1);
    const flaeche=(x0,x1,fill)=>{ const q=[fiP(kr,x0,F.Y0,0),fiP(kr,x1,F.Y0,0),fiP(kr,x1,F.Y1,0),fiP(kr,x0,F.Y1,0)]; ctx.beginPath(); q.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1])); ctx.closePath(); ctx.fillStyle=fill; ctx.fill(); };
    flaeche(F.X0,frontX,fiFarbe(farben[0],0.20)); flaeche(frontX,F.X1,fiFarbe(farben[1],0.20));
    { const p0=fiP(kr,frontX,F.Y0-0.05,0), p1=fiP(kr,frontX,F.Y1+0.05,0); ctx.save(); ctx.globalCompositeOperation="lighter"; ctx.strokeStyle="rgba(255,226,140,.55)"; ctx.lineWidth=kr.T*0.14; ctx.beginPath(); ctx.moveTo(p0[0],p0[1]); ctx.lineTo(p1[0],p1[1]); ctx.stroke(); ctx.strokeStyle="#fff3c4"; ctx.lineWidth=kr.T*0.035; ctx.stroke(); ctx.restore();
      const fl=fiBild("fackel"); if(fl){ const fr=Math.floor(jetztMs()/95)%9, w=kr.T*0.36; for(const p of [p0]){ ctx.drawImage(fl,fr*32,0,32,64,p[0]-w/2,p[1]-w*1.9,w,w*2); } } }
    // Publikum auf der Galerie; die Seite, die gerade gewinnt, jubelt
    const jubelSeite=L.sturz?(L.sturz>0?0:1):(pa.st&&L.phase==="wort"&&fiVoll(pa)&&L.wortT>fiWortTeile(pa).spott)?pa.st.wort.sieger:(za.funkeT>0&&za.funkeArt==="koerper")?0:(zb.funkeT>0&&zb.funkeArt==="koerper")?1:null;
    for(let reihe=0;reihe<2;reihe++)for(let x=-10.9+reihe*0.9,i=0;x<40;x+=1.85,i++){
      if(x>13.4&&x<16.8&&reihe===0)continue;
      const seite=x<15?0:1, jub=jubelSeite===seite, v=kernHash(i,reihe,11)<0.5;
      const im=publikumBank(fiBild(jub?(v?"pub_ja":"pub_jb"):(v?"pub_sa":"pub_sb")),i*3+reihe*5); if(!im)continue;
      const q=fiP(kr,x,1.7+reihe*1.15,0), w=kr.T*1.25, h=w*im.naturalHeight/im.naturalWidth, hops=jub?Math.abs(Math.sin(jetztMs()/130+i))*kr.T*0.14:0;
      ctx.drawImage(im,q[0]-w/2,q[1]-h-hops,w,h);
    }
    // Wartende Fechter auf der Galerie (und die Rueckkehrer des letzten Gefechts)
    const gefechte=fiListe().gefechte, warte=[], vorigesPaar=L.phase==="ein"&&L.p>0?fiPaar(L.p-1):null, naechstes=fiPaar(pa.p+1);
    gefechte.forEach((g,i)=>{
      if(i===pa.bout)return;
      const fertig=L.fertig||g.letztes<pa.p;
      for(const [fig,seite] of [[g.a,0],[g.b,1]]){
        const bp=fiBank(seite,i); let x=bp.x, y=bp.y, z=0, geht=false;
        if(vorigesPaar&&vorigesPaar.bout===i){ const k=fiSanft(fiK(L.einT*1.7,0,1)); if(k<1){ const vx=15+(seite?1:-1)*1.25+(vorigesPaar.st?vorigesPaar.st.front:0)*F.SCHRITT; x=fiLerp(vx,bp.x,k); y=fiLerp(F.YM,bp.y,k); z=Math.sin(Math.PI*k)*1.5; geht=true; } }
        warte.push({u:fig,side:seite,x,y,z,blick:geht?0:2,geht,sicht:fiRuhe(fig,geht),schatten:true,fertig,sieg:fig.gefechtSieg,remis:fig.gefechtRemis,naechster:!!(naechstes&&naechstes.neu&&naechstes.bout===i)});
      }
    });
    warte.sort((p,q)=>(p.x+p.y)-(q.x+q.y));
    let schild=null;
    for(const w of warte){
      const q=fiFigur(kr,{...w,ohneDegen:true,alpha:vmS?0.3:w.fertig?0.8:1,ring:w.naechster?"#fff3c4":null});
      const zeigen=fiSt.maus&&Math.abs(fiSt.maus.x-q[0])<kr.fig*16&&fiSt.maus.y>q[1]-kr.fig*58&&fiSt.maus.y<q[1]+kr.fig*6;
      if(zeigen)schild={text:w.u.n+(w.fertig?(w.remis?"  ½":w.sieg?"  ✓":"  ✗"):""),x:q[0],y:q[1]-kr.fig*56,farbe:farben[w.side]};
      else if(w.fertig)fiText(w.remis?"½":w.sieg?"✓":"✗",q[0],q[1]+kr.fig*10,farben[w.side],Math.max(9,kr.fig*7.5));
    }
    if(schild)fiText(schild.text,schild.x,Math.max(186,schild.y),schild.farbe,16,"800");
    // Aufschlag in der Lava, hintere Schicht (vor den Figuren gezeichnet): Glut, Wellenringe, Lavasaeule
    const platsch=(sturzV&&L.sturzT>=F.PLATSCH&&L.sturzT<F.HALT+0.5)?{d:L.sturzT-F.PLATSCH,q:fiP(kr,sturzV.impX,F.YM,-F.TIEFE),T:kr.T}:null;
    if(platsch){
      const {d,q,T}=platsch;
      ctx.save(); ctx.globalCompositeOperation="lighter";
      { const r=T*(0.8+Math.min(1,d/0.2)*0.4), gl=ctx.createRadialGradient(q[0],q[1],2,q[0],q[1],r*1.5); const al=Math.max(0,0.6-d*0.32);
        gl.addColorStop(0,"rgba(255,210,120,"+al+")"); gl.addColorStop(0.5,"rgba(255,110,30,"+al*0.55+")"); gl.addColorStop(1,"rgba(255,60,0,0)");
        ctx.fillStyle=gl; ctx.beginPath(); ctx.ellipse(q[0],q[1],r*1.5,r*0.75,0,0,6.2832); ctx.fill(); }
      for(let r=0;r<3;r++){ const k=fiK((d-r*0.22)/1.0,0,1); if(k<=0||k>=1)continue; ctx.strokeStyle="rgba(255,"+(160+r*30)+",60,"+(1-k)+")"; ctx.lineWidth=T*0.12*(1-k)+1; ctx.beginPath(); ctx.ellipse(q[0],q[1],T*(0.35+k*2.1),T*(0.18+k*1.05),0,0,6.2832); ctx.stroke(); }
      if(d<0.45){ const k=d/0.45, h=T*2.2*Math.sin(Math.PI*k), br=T*0.42*(1-k*0.6); ctx.fillStyle="rgba(255,150,40,"+(0.9-k*0.5)+")"; ctx.beginPath(); ctx.moveTo(q[0]-br,q[1]); ctx.quadraticCurveTo(q[0]-br*0.25,q[1]-h*0.7,q[0],q[1]-h); ctx.quadraticCurveTo(q[0]+br*0.25,q[1]-h*0.7,q[0]+br,q[1]); ctx.closePath(); ctx.fill(); }
      ctx.restore();
    }
    fiRgZeile=!vmS&&!fechtVmLiegt(a)&&!fechtVmLiegt(b)&&(L.phase==="ein"||L.phase==="wort"&&!(za.akt||zb.akt))?null:fiRgAktuell(L,za,zb);
    if(!fiRgZeile)fiRgZeile={kopf:a.n+" gegen "+b.n,unten:L.phase==="wort"?"Wortgefecht: Wer den anderen aus dem Takt bringt, hat es leichter":"Gefecht "+(pa.bout+1),farbe:"#fbe9b4"};
    // das Paar auf der Planke
    const namen=(h,q)=>{ if(h.alpha!=null&&h.alpha<0.5)return; fiText(h.u.n,q[0]+(h.side?1:-1)*kr.fig*9,q[1]+kr.fig*17,farben[h.side],Math.max(12,Math.min(17,kr.fig*9.5))); };
    const pos=[];
    for(const h of haupt.slice().sort((p,q)=>(p.x+p.y)-(q.x+q.y))){
      if(h.licht){ const im=fiBild("licht"), q=fiP(kr,h.x,h.y,0); ctx.save(); ctx.globalCompositeOperation="lighter"; ctx.globalAlpha=h.licht; if(im){ const fr=Math.floor(jetztMs()/85)%12, w=kr.T*1.7, ih=w*112/64; ctx.drawImage(im,(fr%4)*64,Math.floor(fr/4)*112,64,112,q[0]-w/2,q[1]-ih*0.86,w,ih); } ctx.fillStyle="rgba(255,214,120,.25)"; ctx.fillRect(q[0]-kr.T*0.35,q[1]-kr.T*3,kr.T*0.7,kr.T*3); ctx.restore(); }
      const q=h.alpha!=null&&h.alpha<0.02?fiP(kr,h.x,h.y,h.z):fiFigur(kr,mitKlinge?{...h,wer:h.u,fang:true}:h); pos[h.side]={b:q,h};
      if((L.phase!=="ein"||L.p===0)&&!h.ohneName)namen(h,q);
    }
    if(mitKlinge)fiKlingen(kr,pos,haupt,stoss);
    if(vmS){ const i=vmS.u===a?0:1; if(pos[i])fechtVmSchild(kr,pos[i].b,vmS); }
    // Wer greift an: Pfeil ueber dem Angreifer, solange der Stoss noch nicht entschieden ist
    if(fiRgZeile&&fiRgZeile.angreifer!=null&&pos[fiRgZeile.angreifer]){ const q=pos[fiRgZeile.angreifer].b, hy=q[1]-kr.fig*66+Math.sin(jetztMs()/120)*3, f=kr.fig*6;
      ctx.save(); ctx.fillStyle=farben[fiRgZeile.angreifer]; ctx.strokeStyle="#0a0608"; ctx.lineWidth=2.5; ctx.beginPath(); ctx.moveTo(q[0]-f,hy-f); ctx.lineTo(q[0]+f,hy-f); ctx.lineTo(q[0],hy+f*0.5); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore(); }
    // Aufschlag, vordere Schicht: Lavakante am Koerper, Tropfen, Dampf und das Zischen
    if(platsch){
      const {d,q,T}=platsch;
      ctx.save();
      const im=haupt[L.sturz>0?1:0];
      if(im.schnitt!=null&&im.alpha>0.05){ ctx.globalAlpha=im.alpha; ctx.strokeStyle="#ffcf5a"; ctx.lineWidth=Math.max(2,T*0.07); ctx.beginPath(); ctx.ellipse(q[0],q[1]+1,T*(0.42+0.05*Math.sin(d*18)),T*0.13,0,0,Math.PI); ctx.stroke();
        ctx.fillStyle="rgba(255,110,20,.75)"; ctx.beginPath(); ctx.ellipse(q[0],q[1]+T*0.07,T*0.4,T*0.1,0,0,6.2832); ctx.fill(); ctx.globalAlpha=1; }
      ctx.globalCompositeOperation="lighter";
      for(let i=0;i<34;i++){ const tt=d/(0.75+kernHash(i,9,9)*0.45); if(tt>=1)continue; const an=kernHash(i,2,2)*3.1416, v=0.8+kernHash(i,4,4)*1.7;
        const x=q[0]+Math.cos(an)*T*tt*v*1.1, y=q[1]-Math.sin(an)*T*v*tt*2.2+T*tt*tt*2.9; if(y>q[1]+T*0.35)continue;
        ctx.fillStyle="rgba(255,"+(90+i*4)+",30,"+(1-tt*0.7)+")"; const sz=T*(0.05+kernHash(i,6,6)*0.08); ctx.beginPath(); ctx.arc(x,y,sz,0,6.2832); ctx.fill(); }
      ctx.globalCompositeOperation="source-over";
      for(let i=0;i<12;i++){ const tt=fiK((d-0.15-kernHash(i,3,7)*0.5)/1.25,0,1); if(tt<=0||tt>=1)continue;
        const x=q[0]+(kernHash(i,5,3)-0.5)*T*1.8+Math.sin(tt*5+i)*T*0.12, y=q[1]-tt*T*(1.3+kernHash(i,8,1)*0.9);
        ctx.fillStyle="rgba(226,214,206,"+(0.34*(1-tt))+")"; ctx.beginPath(); ctx.arc(x,y,T*(0.12+tt*0.3),0,6.2832); ctx.fill(); }
      ctx.restore();
      if(d<1.2){ const gr=1+0.35*Math.max(0,1-d/0.18); fiText("ZISCH!",q[0]+T*1.6,q[1]-T*(0.3+d*0.2),"#ffd45a",Math.round(30*gr),"800"); }
    }
    // Stoesse: Funke und Wort am Ziel (aus der laufenden Aktion der Regie)
    const fig=kr.fig;
    if(!L.sturz&&L.phase!=="ein"&&!vmS){
      for(const [z,von,zu] of [[za,0,1],[zb,1,0]]){
        const ak=z.akt;
        if(ak&&fechtUhr>=ak.tTreff&&!fiSt.marken.has(ak)){ fiSt.marken.set(ak,true); fiSt.funken.push({t:buehneT,von,zu,bout:pa.bout,text:ak.doppel?"DOPPELTREFFER":ak.erfolg?"TOUCHÉ!":ak.abwehr==="parade"?"PARADE":"DANEBEN",art:ak.erfolg?"koerper":ak.abwehr==="parade"?"klinge":"luft"}); }
      }
    }
    fiSt.funken=fiSt.funken.filter(f=>buehneT>=f.t&&buehneT-f.t<0.75&&f.bout===pa.bout);
    // zweimal dasselbe ohne Treffer: ein Wort statt zweier gleicher uebereinander
    const gleich=fiSt.funken.length===2&&fiSt.funken[0].art!=="koerper"&&fiSt.funken[0].text===fiSt.funken[1].text;
    for(const [fi,f] of (vmS?[]:fiSt.funken).entries()){
      const A=pos[f.von], B=pos[f.zu]; if(!A||!B)continue; const k=buehneT-f.t;
      if(!f.ort&&fiSt.kontakt[f.von])f.ort=[fiSt.kontakt[f.von][0]-B.b[0],fiSt.kontakt[f.von][1]-B.b[1]];
      const fx=B.b[0]+(f.ort?f.ort[0]:(A.b[0]-B.b[0])*0.18), fy=B.b[1]+(f.ort?f.ort[1]:-24*fig);
      if(f.art!=="luft"&&k<0.3&&!zeichneFxBild("fx_klingen",fx,fy,k/0.3,null,fig*(f.art==="klinge"?0.95:1.6))){ ctx.save(); ctx.globalCompositeOperation="lighter"; ctx.fillStyle="rgba(255,236,160,"+(1-k/0.3)+")"; ctx.beginPath(); ctx.arc(fx,fy,8*fig*(1+k*3),0,6.2832); ctx.fill(); ctx.restore(); }
      const oben=(B.b[1]+A.b[1])/2-58*fig-k*10-(gleich?0:fi*24);
      if(!fiRgSchnitt()&&!(f.text==="DOPPELTREFFER"&&f.von===1)&&!(gleich&&fi===0))fiText(gleich?(f.art==="klinge"?"DOPPELPARADE":"BEIDE DANEBEN"):f.text,f.text==="DOPPELTREFFER"?(A.b[0]+B.b[0])/2:fx,oben,f.art==="koerper"?"#ffd45a":f.art==="klinge"?"#cfe4ff":"#d0c8ba",f.art==="koerper"?22:18,"800");
    }
    // Ohne Planke-Regel zaehlt auch das Ueberschreiten der eigenen Endlinie (Mensur): jeder solche Treffer wird benannt
    if(pa.st&&pa.st.ohneWort&&(L.phase==="schlag"||L.phase==="setzen")){
      for(const i of [0,1]){ if(i===1&&L.phase==="schlag")continue; const x=(i?b:a).runden[pa.r], P=pos[1-i];
        if(x&&x.mensurTreffer&&P&&pos[i])fiText("ÜBER DIE LINIE: +1 "+kurz[i],(pos[0].b[0]+pos[1].b[0])/2,Math.max(pos[0].b[1],pos[1].b[1])+fig*34+i*17,farben[i],15,"800"); }
    }
    // Wortgefecht: erst der Spott, dann der Konter, nie zwei Blasen zugleich
    const st=pa.st;
    if(st&&!fiRgSchnitt()&&!fiVoll(pa)&&(L.phase==="schlag"||L.phase==="setzen")&&pos[st.wort.sieger]){
      const g=pos[st.wort.sieger].b; fiText("Wort ✓",g[0],g[1]+fig*33,farben[st.wort.sieger],14,"800");
    }
    if(st&&!vmS&&L.phase==="wort"&&fiVollBild(pa)&&!(stoss[0]&&stoss[0].e>0.3)&&!(stoss[1]&&stoss[1].e>0.3)){
      const w=st.wort, sp=w.sprecher, ko=1-sp;
      {
        const wt=fiWortTeile(pa), A=pos[sp], B=pos[ko];
        if(L.wortT<wt.spott&&A)fiBlase(A.b[0],A.b[1]-52*fig,w.spott,farben[sp],haupt[sp].u.n.toUpperCase()+" SPOTTET",false,Math.min(1,L.wortT/0.2),sp);
        else if(B)fiBlase(B.b[0],B.b[1]-52*fig,w.antwort,farben[ko],haupt[ko].u.n.toUpperCase()+(w.konter?" KONTERT":""),!w.konter,Math.min(1,(L.wortT-wt.spott)/0.2),ko);
        if(L.wortT>=wt.spott+0.6&&pos[w.sieger]&&pos[1-w.sieger]){
          const g=pos[w.sieger].b, v=pos[1-w.sieger].b;
          fiText("WORT GEWONNEN",g[0],g[1]+fig*33,"#8fe6a8",15,"800"); fiText("aus dem Takt",v[0]+Math.sin(jetztMs()/60)*3,v[1]+fig*33,"#ff9a7a",14,"800");
        }
      }
    }
    // Banner: Durchgang, Gefechtsende
    if(L.sturz&&L.sturzT>FI.PLATSCH+0.35&&L.sturzT<FI.HALT+1.2){ const s=L.sturz>0?0:1; fiBanner("DURCHGANG FÜR "+pa[s?"b":"a"].n.toUpperCase(),haupt[1-s].u.n+" stürzt von der Planke in den Schlund",farben[s],Math.min(1,(L.sturzT-FI.PLATSCH-0.35)/0.25)); }
    else if(L.phase==="ein"){ fiBanner(pa.r>0&&pa.bout===0?"Runde "+fiRunde(pa.r)+" beginnt":a.n+" gegen "+b.n,"Gefecht "+(pa.bout+1)+(pa.r>0?(pa.bout===0?": "+a.n+" gegen "+b.n:"")+" · weiter ab Gang "+(pa.r+1):fechtenPlankeAktiv()?" · drei Schritte bis zum Durchgang":" · wer mehr Treffer setzt, gewinnt"),'#d9a94a',Math.min(1,L.einT*5)); }
    // App: beim Sturz hat er Vorrang, die Tafel tritt zurueck (sie laege ueber dem Sieger auf der Planke).
    if(!(fiImHud()&&L.sturz&&L.sturzT>=0))fiHud(L,farben,kurz);
  }
  // Halbzeit-Tafel: die Durchgaenge beider Seiten aus allen Gefechten bisher (Brettsiege gibt es erst am Ende).
  function fechtHalbzeitTafel(){
    let e=0, g=0; const st=new Map();
    for(const pa of fiListe().paare){ if(2*pa.p+1>=buehneZeiger)break; const x=fiPaar(pa.p); if(x&&x.st)st.set(pa.a,x.st); }
    for(const x of st.values()){ e+=x.dgE; g+=x.dgG; }
    const planke=fechtenPlankeAktiv();
    return {titel:planke?"Halbzeit · Durchgänge":"Halbzeit · Treffer",stand:e+" : "+g,unter:"Gleich: Gang "+(BUEHNE_ART.fechten.blockN+1)+" bis "+BUEHNE_ART.fechten.rundenN+(planke?" · Front und Gunst bleiben stehen":"")};
  }
  function sondenFechtIso(){ return {
    // Messhebel fuer den Test "Tafel = Karten": das laufende Spiel um n Takte weiterrechnen; die Zahlen der Tafel, wie sie jetzt gezeichnet wuerden.
    fechtIsoSchritt:(n)=>{ for(let i=0;i<n&&!done;i++)stepBuehne(1/60); return done; },
    fechtIsoTafel:(imHud)=>{ if(!fechtIsoAktiv()||!buehneQueue.length)return null; const L=fiLage(); return L&&L.paar?fiTafelStand(L,!!imHud):null; },
    fechtIsoKlingen:(leeren)=>{ const r=fiSt.mess.slice(); if(leeren)fiSt.mess.length=0; return r; },
    fechtIsoQa:(v)=>{ fiQa=v==="flach"?"flach":null; try{ draw(); }catch(e){} return fiQa; },
    // Lesestand fuer Aufnahmen und Tests: Takt, Phase, Paar (nur lesen)
    fechtIsoStand:()=>{ if(!fechtIsoAktiv()||!buehneQueue.length)return null; const L=fiLage(); if(!L||!L.paar)return null;
      return {t:+buehneT.toFixed(2),q:L.q,paar:L.p,gefecht:L.paar.bout+1,gang:L.paar.r+1,neu:L.paar.neu,phase:L.phase,front:+L.front.toFixed(2),sturz:L.sturz,sturzT:+L.sturzT.toFixed(2),wortT:+(L.wortT==null?-1:L.wortT).toFixed(2),voll:fiVoll(L.paar),dg:L.dg,heim:L.paar.a.n,gast:L.paar.b.n,done}; },
    fechtIsoPlan:()=>{ const P=fiPaare(), out=[]; let s=0; for(let p=0;p<P;p++){ const pa=fiPaar(p), t=fiTeile(p); out.push({p,gefecht:pa.bout+1,gang:pa.r+1,start:+s.toFixed(2),voll:fiVoll(pa),sturz:fiSturz(pa),umschlag:pa.st?pa.st.wort.umschlag:null}); s+=t.L+fiSchlag(); } return {dauer:+fechtPlankeDauer().toFixed(1),paare:out}; },
  }; }
  // </hash-aus>
