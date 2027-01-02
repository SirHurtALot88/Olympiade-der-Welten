  // "GEZEIGT = GEBUCHT" FUER MINI-DM-FFA (PR 6 des 6-PR-Opus-Plans 21.10., "Buehnen-Anzeige",
  // derselbe Gedanke wie `gebuchteSaatFuerAktuelleDisziplin()` oben, nur fuer das eigene
  // Vierer-Pod-Chassis statt des generischen Zwei-Seiten-`seedByDisciplineId`): Mini-DM ist
  // NICHT in `ARENA_RESOLVED_DISCIPLINE_IDS` (eigener Pod-Resolve-Pfad, s. dortiger Kommentar),
  // `seedByDisciplineId["mini-dm"]` wird vom Host also nie gesetzt -- diese drei Felder sind
  // der eigene Kanal dafuer. `FoundationBattleArenaHost.tsx` setzt `miniDmFfaK`/`miniDmFfaSaat`/
  // `miniDmFfaAufstellung` NUR, wenn `getMiniDmPodForTeam()` fuer das gerade als Heim gewaehlte
  // Team an diesem Spieltag einen ECHTEN Vierer-Pod findet -- exakt dieselbe Funktion, exakt
  // dieselbe Saat (`buildMiniDmFfaPodMatchSeed()`+`seedZuZahl()`), exakt dasselbe `k`
  // (`resolveMiniDmFfaPlayerCountForMatchday()`) und exakt dieselbe `buildArenaAufstellung()`
  // je Pod-Team, die auch `lib/resolve/mini-dm-ffa-matchday.ts` fuer den ZAEHLENDEN Lauf
  // verwendet. Ohne Treffer (kein `echterKader`, kein echter Pod fuer dieses Team-Paar an
  // diesem Spieltag) bleiben alle drei Felder `null` -- `renderMiniDmFfa()` faellt dann auf
  // sein altes Verhalten zurueck (Ersatzsaat 1337 ueber `gebuchteSaatFuerAktuelleDisziplin()`,
  // kein `k`, kein `platzJeTeam`), BYTE-IDENTISCH zu vorher.
  function gebuchteMiniDmFfaKontext(){
    const k=echterKader&&echterKader.miniDmFfaK;
    const saat=echterKader&&echterKader.miniDmFfaSaat;
    const aufstellung=echterKader&&echterKader.miniDmFfaAufstellung;
    return{
      k:Number.isInteger(k)?k:null,
      saat:(typeof saat==="string"||typeof saat==="number")?saat:null,
      aufstellung:Array.isArray(aufstellung)?aufstellung:null,
    };
  }

  // LIVE-REVEAL-TIMER FUER MINI-DM (Bugfix 27.09., Opus-Review "kein Spoiler vor dem
  // Anpfiff"): haelt den setTimeout-Handle der laufenden Rundenoffenbarung in
  // renderMiniDmFfa() weiter unten. Deklariert HIER, vor `reset()` (das ihn beim Verlassen
  // von Mini-DM abbricht) statt erst bei renderMiniDmFfa() selbst — `reset()` laeuft schon
  // beim allerersten Seitenaufbau (s. Aufruf am Ende dieser Datei), lange bevor
  // renderMiniDmFfa() definiert wird; eine `let`-Deklaration dort waere zu diesem Zeitpunkt
  // noch in der Temporal Dead Zone. Reines Timer-Housekeeping fuer die Anzeige — beruehrt
  // weder spieleMiniDmFfaEvent() noch dessen Rueckgabewert.
  // <hash-aus> HUD (02.01.): Mini-DM endet nicht ueber finish(), `done` bleibt false. Dieser Merker sagt dem Arena-HUD, dass der
  // Endstand im Bild steht (Endbildschirm und „Endstand“ wie in den anderen Disziplinen). Reine Anzeige.
  var mdffaEndstandGezeigt=false, mdffaEndstandZeilen=null;
  // </hash-aus>
  let mdffaOffenbarungsTimer=null;
  // PAUSE (30.11., Chris: "die Pausen haben auch nicht funktioniert"): die Rundenshow ist eine setTimeout-Kette, die Leertaste fand
  // keinen Knopf (#mdffaStart ist nach dem Start gesperrt) und die Eckkarten-Buehne zaehlt in Wandzeit. Jetzt haelt `mdffaPauseUmschalten()`
  // die Kette an (Restzeit des laufenden Schritts bleibt erhalten) und friert die Buehnenuhr ein. Reine Anzeige, keine Wertung.
  let mdffaPausiertSeit=0, mdffaPausenSumme=0, mdffaTimerRec=null, mdffaGestartet=false;
  const mdffaWand=()=>(typeof performance!=="undefined"?performance.now():Date.now());
  function mdffaPlane(fn,ms){
    const rec={fn,ms,start:mdffaWand(),rest:ms};
    mdffaTimerRec=rec;
    if(mdffaPausiertSeit)return null;
    return setTimeout(()=>{ if(mdffaTimerRec===rec)mdffaTimerRec=null; fn(); },ms);
  }
  function mdffaPauseAnzeige(){
    const b=document.getElementById("mdffaStart"), w=document.getElementById("minidmffa");
    if(w&&w.classList)w.classList.toggle("mdffa-pausiert",!!mdffaPausiertSeit);
    if(b&&mdffaGestartet&&mdffaNaechsteRunde)b.textContent=mdffaPausiertSeit?"Weiter":"Pause";
  }
  function mdffaPauseUmschalten(){
    if(!mdffaGestartet||!mdffaNaechsteRunde)return false;
    if(!mdffaPausiertSeit){
      mdffaPausiertSeit=mdffaWand();
      const rec=mdffaTimerRec;
      if(rec)rec.rest=Math.max(0,rec.ms-(mdffaPausiertSeit-rec.start));
      if(mdffaOffenbarungsTimer){ clearTimeout(mdffaOffenbarungsTimer); mdffaOffenbarungsTimer=null; }
    }else{
      mdffaPausenSumme+=mdffaWand()-mdffaPausiertSeit; mdffaPausiertSeit=0;
      const rec=mdffaTimerRec;
      if(rec)mdffaOffenbarungsTimer=setTimeout(()=>{ if(mdffaTimerRec===rec)mdffaTimerRec=null; rec.fn(); },rec.rest);
    }
    mdffaPauseAnzeige();
    return true;
  }
  // Schau abgebrochen/neu aufgesetzt/zu Ende gezeigt: kein haengender Halt, keine verwaiste Restzeit.
  function mdffaPauseZuruecksetzen(){
    if(mdffaPausiertSeit){ mdffaPausenSumme+=mdffaWand()-mdffaPausiertSeit; mdffaPausiertSeit=0; }
    mdffaTimerRec=null; mdffaGestartet=false;
    try{ const w=document.getElementById("minidmffa"); if(w&&w.classList)w.classList.remove("mdffa-pausiert"); }catch(e){}
  }
  // RUNDENSHOW-ZUSTAND (Broadcast-Paket C, "Mini-DM-Rundenshow", 06.10.): Start-/Alles-
  // zeigen-/Tempo-Knoepfe sitzen fest im Markup (battle-mode.html) und werden EINMAL beim
  // Laden verdrahtet, lange bevor renderMiniDmFfa() (weiter unten) je gelaufen ist -- genau
  // dasselbe Hoisting-Problem wie bei mdffaOffenbarungsTimer direkt darueber. Die drei
  // Variablen halten deshalb hier oben, WELCHE laufende Schau (falls ueberhaupt eine) die
  // Knoepfe gerade ansteuern sollen; renderMiniDmFfa() ueberschreibt sie bei jedem Aufruf
  // (jeder Disziplinwechsel/Reset) mit frischen Funktionen ueber das dann neu berechnete
  // Ereignis, nie mit einem zweiten Berechnungspfad.
  let mdffaNaechsteRunde=null; // Funktion(rundenIndex) der aktuell sichtbaren Schau, oder null
  let mdffaSpringeZumEnde=null; // Funktion() fuer "Alles zeigen", oder null
  // TEMPO DIESER SENDUNGS-CHOREOGRAFIE (1x/2x) -- ausdruecklich NICHT dasselbe wie `speed`
  // (das Kampftempo der klassischen Zwei-Seiten-Arena, die Mini-DM gar nicht zeigt). Bleibt
  // ueber Disziplinwechsel hinweg stehen (Komfort: wer 2x gewaehlt hat, behaelt es beim
  // naechsten Mini-DM-Besuch), wird aber nie von traegheitsarm()/prefers-reduced-motion
  // ueberschrieben -- diese Pruefung sitzt in renderMiniDmFfa() selbst.
  let mdffaTempo=1;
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
    // BLUT-EFFEKTE (07.12., s. blutSchichtNeu() in 70-01): eigene Schicht auf dieser Buehne, Uhr = jetzt(). Gemeldet wird beim
    // Takt mit dem Zeitpunkt des Schlags; den Ort liest die Schicht erst dann (die Figuren laufen). Reine Anzeige.
    const blut=blutSchichtNeu();
    function blutMelden(e,ab,tod){
      if(!BLUT_AKTIV||!z||!z.kaempfer)return;
      const zk=z.kaempfer[e.ziel], ak=e.wer!=null?z.kaempfer[e.wer]:null;
      if(!zk||zk.abwesend||!zk.n)return;
      const max=Math.max(1,zk.max||1), w=Math.max(0,e.wucht||0), vor=zk.hpZiel;
      if(!tod&&!(w>0))return;
      const viel=e.typ==="schwachstelle"||grosserTreffer(vor,Math.max(0,vor-w),w,max,false);
      blut.melden({stufe:tod?"tod":viel?"viel":"wenig",name:zk.n,anteil:w/max,k:1.35,ab,
        ort:()=>{ if(!z||!z.kaempfer)return null;
          // <hash-aus> ISO-BUEHNE (61-23): Blut dort, wo die Figur in der Grube steht
          if(mdiAktiv()){ const s=mdiStand.get(zk), a=ak?mdiStand.get(ak):null; if(!s)return null; const d=a&&s.x<a.x?-1:1; return {x:s.x-d*8,y:s.y-34,fuss:s.y,dir:d}; }
          // </hash-aus>
          const n=jetzt(), p=position(zk,n,true), q=ak&&!ak.abwesend?position(ak,n,true):null;
          const dir=q&&p.x<q.x?-1:1; return {x:p.x-dir*8,y:p.y-FIG_H*0.45,fuss:p.y,dir}; }},jetzt());
    }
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
      momentVerletzt.clear();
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
          eigRunde:t.eig, kachel:k0?k0.eig:null, verletzt:!!(k0&&k0.verletzt), kr:t.rolle||null,
          von:ort, nach:ort, lauf0:0, laufD:0, ziel:null};
      });
      z.mitOrt=!!r.start;
      // <hash-aus> ISO-BUEHNE (61-23): Rundenbeginn (Licht beim Betreten), Rundenergebnis noch offen
      z.rundeAb=jetzt(); z.rundeErg=null; z.mf=!!r.fallen; z.beute=null;
      // </hash-aus>
      // DAUER-REGEL "neu2" (01.12.): lange Runden und Finale laufen im natuerlichen Tempo (s. takt()).
      z.lang=!!r.lang;
      z.titel=r.finale?"Finale":"Runde "+nr+" von "+z.runden; z.unterzeile=rolle; z.pakt=null; z.ringStufe=0; z.effekte=[];
      blut.leeren(); // BLUT-EFFEKTE: Lachen und Flecken gehoeren zur abgelaufenen Runde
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
      // FALLEN (82-08): wer gestossen wird, laeuft erst an den Ort VOR dem Stoss; der Stoss schiebt ihn dann auf die Platte.
      const vorStoss=new Map();
      for(const e of tk.ereignisse||[])if(e.typ==="stoss"){
        if(e.ausgang==="drin")vorStoss.set(e.ziel,{x:e.vx,y:e.vy});
        else if(e.ausgang==="selbst")vorStoss.set(e.wer,{x:e.ax,y:e.ay});
      }
      // LAUFWEGE (neue Kampf-Regel): jeder laeuft vom gerade gezeigten Ort zum Ort dieses Taktes, die Schlaege fallen danach.
      // Die Laufzeit waechst mit dem weitesten Weg (gut 420 px/s bei Tempo 1), damit niemand springt.
      if(z.mitOrt){
        let weit=0;
        for(const s of tk.stand||[]){
          const k=z.kaempfer[s.side]; if(!k||k.abwesend||s.x==null)continue;
          const jetztOrt=position(k,t0,true), ziel=stageOrt(vorStoss.get(s.side)||s);
          weit=Math.max(weit,Math.hypot(ziel.x-jetztOrt.x,ziel.y-jetztOrt.y));
          k.von=jetztOrt; k.nach=ziel; k.lauf0=t0; k.ziel=s.ziel;
        }
        const laufD=(lang?Math.max(0.35,Math.min(1.6,weit/LANG_TEMPO)):Math.max(0.12,Math.min(0.9,weit/420)))/tempo();
        for(const k of z.kaempfer)if(!k.abwesend)k.laufD=laufD;
        t0+=laufD;
      }
      const ev=(tk.ereignisse||[]).filter(e=>e.wer!=null||e.ziel!=null||e.typ==="ring");
      const n=Math.max(1,ev.filter(e=>["treffer","schwachstelle","zange","daneben","leer","finisher","stoss"].includes(e.typ)).length);
      let i=0, halteVm=0, halteMf=0;
      for(const k of z.kaempfer)if(k)k.schub=null;
      const schlagT=new Map();   // wer in diesem Takt wann zuschlaegt (fuer den Verletzungs-Moment und den Ruf)
      for(const e of tk.ereignisse||[]){
        const k=z.kaempfer;
        if(["treffer","schwachstelle","zange","daneben","leer","finisher"].includes(e.typ)){
          const ta=t0+dauer*(i++)/n;
          schlagT.set(e.wer,ta+0.08);
          k[e.wer].lunge={ziel:e.ziel, t:ta, d:Math.min(lang?0.45:0.2,dauer*0.9)};
          if(e.typ==="daneben"||e.typ==="leer")effekt({art:"text", side:e.ziel, t:ta+0.08, text:e.typ==="leer"?"ins Leere":"daneben", farbe:"#d8dde6"});
          else if(e.typ==="finisher")effekt({art:"text", side:e.ziel, t:ta+0.08, text:"FINISHER", farbe:"#ffd36b", gross:true});
          else{
            effekt({art:"hieb", von:e.wer, side:e.ziel, t:ta+0.08, farbe:FARBE_HELL[e.wer], schwach:e.typ==="schwachstelle"});
            effekt({art:"text", side:e.ziel, t:ta+0.08, text:"−"+Math.round(e.wucht||0)+(e.typ==="schwachstelle"?" Schwachstelle":e.typ==="zange"?" Zange":""), farbe:e.typ==="schwachstelle"?"#ffd36b":"#ff8a80"});
            k[e.ziel].treffer=ta+0.08;
            blutMelden(e,ta+0.08,false); // BLUT-EFFEKTE (07.12.)
          }
        }else if(e.typ==="stoss"){
          // STOSS (82-08): Angreifer geht ran, Kamera haelt auf das Paar, der Ausgang ist als Schrift und an der Platte zu sehen.
          const ta=t0+dauer*(i++)/n+halteMf, A=k[e.wer], B=k[e.ziel], nA=A.n.split(" ")[0], nB=B.n.split(" ")[0];
          halteMf+=1.3/tempo();
          A.lunge={ziel:e.ziel, t:ta, d:0.55/tempo()};
          effekt({art:"fokus", a:e.wer, b:e.ziel, t:ta-0.2, dauer:1.5/tempo()});
          effekt({art:"text", side:e.wer, t:ta, text:"STOSS!", farbe:"#ffd36b", gross:true});
          if(e.retter!=null)effekt({art:"ruf", side:e.retter, t:ta, lang:true, text:k[e.retter].n.split(" ")[0]+": „Vorsicht, "+nB+"!“", farbe:"#9fe0ff"});
          const t1=ta+0.3/tempo();
          if(e.ausgang==="drin"||e.ausgang==="selbst"){
            const O=e.ausgang==="drin"?B:A, f=MDF.fallen[e.falle];
            O.schub={von:stageOrt(e.ausgang==="drin"?{x:e.vx,y:e.vy}:{x:e.ax,y:e.ay}), nach:stageOrt(f), t:t1, d:0.35/tempo()};
            O.treffer=t1+0.3/tempo();
            effekt({art:"stachel", falle:e.falle, t:t1+0.25/tempo()});
            effekt({art:"text", side:e.ausgang==="drin"?e.ziel:e.wer, t:t1+0.35/tempo(), gross:true, farbe:"#ff5a52",
              text:(e.ausgang==="drin"?"IN DIE STACHELN −":"SELBST REINGETRETEN −")+Math.round(e.wucht||0)});
            // Wer hineinfaellt, stuerzt, zuckt und kaempft sich heraus (61-23); die Kamera geht dabei nah an ihn heran.
            O.stachelAb=t1+0.28/tempo(); O.stachelD=1.5/tempo();
            effekt({art:"fokus", a:O.side, b:O.side, nah:true, t:O.stachelAb, dauer:1.2/tempo()});
            halteMf+=0.7/tempo();
            blutMelden({typ:"treffer", wer:e.ausgang==="drin"?e.wer:e.ziel, ziel:e.ausgang==="drin"?e.ziel:e.wer, wucht:e.wucht},t1+0.3,false);
          }else effekt({art:"text", side:e.ziel, t:t1, farbe:"#b6f0a0", gross:true, text:e.ausgang==="rand"?nB+" fängt sich!":e.ausgang==="gewarnt"?"ausgewichen!":nB+" hält dagegen!"});
        }else if(e.typ==="deckt"){
          effekt({art:"ruf", side:e.wer, t:t0+dauer*0.3, lang:true, text:k[e.wer].n.split(" ")[0]+" deckt "+k[e.ziel].n.split(" ")[0]+"!", farbe:"#9fe0ff"});
        }else if(e.typ==="beute-da"){
          z.beute={x:e.x, y:e.y, t:t0}; effekt({art:"banner", t:t0, text:"Beutekiste in der Grube!"});
        }else if(e.typ==="beute-weg"){ z.beute=null; }
        else if(e.typ==="beute-lauf"){ effekt({art:"text", side:e.wer, t:t0, text:"will die Kiste", farbe:"#ffd36b"}); }
        else if(e.typ==="zerren"){
          const ta=t0+dauer*0.5+halteMf; halteMf+=1.2/tempo();
          // Beide gehen AN die Kiste und ziehen (61-23); der Griff des Siegers beendet das Gezerre.
          if(z.beute)z.beute.zerr={a:e.wer, b:e.ziel, t:ta, bis:ta+1.2/tempo()};
          effekt({art:"fokus", a:e.wer, b:e.ziel, t:ta-0.2, dauer:1.5/tempo()});
          effekt({art:"text", side:e.ziel, t:ta, text:"Gezerre um die Kiste!", farbe:"#ffd36b", gross:true});
        }else if(e.typ==="beute-greift"){
          const ta=t0+dauer+halteMf;
          if(z.beute){ z.beute.greift={wer:e.wer, t:ta, d:1.5/tempo()}; if(z.beute.zerr)z.beute.zerr.bis=ta; }
          effekt({art:"fokus", a:e.wer, b:e.wer, t:ta-0.1, dauer:1.3/tempo()});
          effekt({art:"text", side:e.wer, t:ta, gross:true, farbe:"#ffd36b", text:"BEUTE!"+(e.heil?" +"+e.heil:"")});
          halteMf+=1.5/tempo();
        }else if(e.typ==="verletzung"){
          // VERLETZUNG ALS MOMENT (23.12.): die Figur geht zu Boden, Schild an der Figur, Kamera haelt kurz drauf (61-23); die Schau wartet so lange.
          const kv=k[e.wer], ta=e.von!=null&&schlagT.has(e.von)?schlagT.get(e.von):t0+dauer*0.5;
          momentVerletzt.add(kv.n); kv.vmAb=ta;
          if(e.raus){ kv.raus=true; kv.rausT=ta; kv.rausArt="verletzt"; }
          effekt({art:"verletzt", side:e.wer, von:e.von, t:ta, name:e.name, raus:e.raus, lang:true});
          halteVm=2.4/tempo();
        }else if(e.typ==="soz"){
          // FREUND/RIVALE: kurzer Ruf ueber der Figur, nur bei echter Naehe (in der Rechnung geprueft).
          effekt({art:"ruf", side:e.wer, t:e.wer!=null&&schlagT.has(e.wer)?schlagT.get(e.wer):t0+dauer*0.3, lang:true,
            text:sozGrund(e.art==="hilfe"?"helfen":"angreifen",k[e.wer].n.split(" ")[0],k[e.ziel].n.split(" ")[0],e.w), farbe:e.w>0?SOZ.farbe.freund:SOZ.farbe.rivale});
        }else if(e.typ==="position")effekt({art:"text", side:e.wer, t:t0, text:"weicht aus", farbe:"#9fe0ff"});
        else if(e.typ==="uebersteht")effekt({art:"text", side:e.wer, t:t0+dauer*0.6, text:"hält stand!", farbe:"#b6f0a0"});
        else if(e.typ==="bruchpunkt")effekt({art:"text", side:e.wer, t:t0+dauer*0.7, text:"angeschlagen", farbe:"#ffb26b"});
        else if(e.typ==="buendnis")effekt({art:"banner", t:t0, text:"Zweckbündnis gegen "+z.teams[e.gegen]});
        else if(e.typ==="ring"){ z.ringStufe++; effekt({art:"ring", t:t0}); }
        else if(e.typ==="ko"||e.typ==="ring-aus"){ effekt({art:"text", side:e.ziel, t:t0+dauer, text:e.typ==="ko"?"K.O.":"bleibt liegen", farbe:"#ff5a52", gross:true});
          blutMelden(e,t0+dauer,true); } // BLUT-EFFEKTE (07.12.): Tod mit Lache oder eigenem Ende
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
      return (t0-jetzt())+dauer+halteVm+halteMf;
    }
    function rundenEnde(r){
      if(!z||!z.kaempfer)return;
      const sieger=r.teams.find(t=>t.rundenPlatz===1);
      // <hash-aus> ISO-BUEHNE (61-23): Rundenpunkte ueber den Figuren
      z.rundeErg=r;
      // </hash-aus>
      for(const t of r.teams){
        const k=z.kaempfer[t.side]; k.hpZiel=t.hp; k.max=t.max;
        if(t.down&&!k.raus){ k.raus=true; k.rausT=jetzt()-1; k.rausArt=t.rausArt; }
      }
      for(const k of z.kaempfer)if(k)k.vmAb=null;
      z.pakt=null;
      if(sieger)effekt({art:"banner", t:jetzt(), text:"Rundensieg: "+sieger.n+" ("+z.teams[sieger.side]+")", lang:true});
      anstossen();
    }
    function punkte(summe,nr){ if(!z)return; z.punkte=summe.slice(); z.nachRunde=nr; anstossen(); }
    function endstand(ereignis){
      if(!z)return;
      const erg=ereignis.teams.slice().sort((a,b)=>a.eventPlatz-b.eventPlatz);
      z.ende=erg; z.punkte=[0,1,2,3].map(s=>ereignis.teams.find(t=>t.side===s).rundenPunkteSumme);
      z.titel=z.teams[erg[0].side].toUpperCase()+" GEWINNT"; z.unterzeile="Endstand · Ligapunkte "+[2,1,0,0].map(p=>podPunkteGezeigt(p,"mini-dm")).join("-");
      z.pakt=null; z.effekte=[]; z.ringStufe=0; blut.leeren();
      // Zum Endstand stehen alle vier wieder auf (die Platzierung gilt fuer das Team ueber alle Runden,
      // nicht fuer den Stand am Ende der letzten Runde).
      if(z.kaempfer)for(const k of z.kaempfer){ if(k.abwesend)continue; k.raus=false; k.rausT=null; k.hp=k.hpZiel=k.max; k.angeschlagen=false; k.lunge=null;
        if(z.mitOrt){ const o={x:ECK[k.side].x,y:ECK[k.side].y}; k.von=position(k,jetzt(),true); k.nach=o; k.lauf0=jetzt(); k.laufD=0.6/tempo(); k.ziel=null; } }
      anstossen();
    }
    function abbau(){
      z=null; blut.leeren(); if(raf){ cancelAnimationFrame(raf); raf=0; }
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
      const S=k.schub;
      if(S&&now>=S.t){ const p=Math.max(0,Math.min(1,(now-S.t)/S.d)), q=p*p; return {x:S.von.x+(S.nach.x-S.von.x)*q, y:S.von.y+(S.nach.y-S.von.y)*q, laeuft:false}; }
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
    function kopf(nurTitel){
      // Titel rechts oben (die Mitte oben gehoert dem Kaempfer in Ecke 1 und seinen Einblendungen)
      cx.save();
      cx.textAlign="right";
      cx.font="800 18px system-ui,sans-serif";
      const tb=Math.max(220,cx.measureText(z.titel).width+28);
      cx.fillStyle="rgba(10,12,18,.72)"; cx.fillRect(BW-10-tb,10,tb,46);
      cx.fillStyle="#eef1f6"; cx.fillText(z.titel,BW-24,32);
      cx.font="600 12px system-ui,sans-serif"; cx.fillStyle="#aab3c2"; cx.fillText(z.unterzeile||"",BW-24,49);
      // <hash-aus> ISO-BUEHNE (61-23): ohne eigene Punkte-Tafel
      if(nurTitel){ cx.restore(); return; }
      // </hash-aus>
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
        cx.fillText(erg?podPunkteGezeigt(erg.ligaPunkte,"mini-dm")+" Liga":String(z.punkte[side]),232,y);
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
      // <hash-aus> ISO-BUEHNE (22.12., 61-23): eigene Grube in der Raute, gleiche Takte und Effekte; ?mdAnsicht=alt zeigt die Szene darunter.
      if(mdiAktiv()){ mdiZeichnen(cx,z,now,{farben:FARBE_HELL,grundOrt,stageMitte:MITTE,eignungsZeile,kopf,faktor:(scharf&&scharf.faktor)?scharf.faktor():1,blut}); return; }
      // </hash-aus>
      boden();
      blut.boden(cx,now); // BLUT-EFFEKTE: Flecken und Lachen unter den Figuren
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
        blut.oben(cx,now); // BLUT-EFFEKTE: fliegende Teile ueber den Figuren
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


