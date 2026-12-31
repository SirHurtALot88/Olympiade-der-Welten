  // TDM-ANGRIFFSTEMPO (31.12., Chris: „gefällt mir besser wenn man nicht 20x schlägt bis einer down geht“, „dex könnte noch atk speed
  // beeinflussen … damit assassinen schneller angreifen“). Stempel seasonState.tdmAngriffstempo, docs/regeln/tdm-angriffstempo.md.
  //
  // Jede Figur nutzt nur einen Teil ihrer Angriffs- und Heil-Gelegenheiten (in Reichweite), im Schnitt zwei von drei, und trifft dafür
  // genau um den Kehrwert stärker: der Schaden je Zeit bleibt wie vorher. Wie oft eine Figur zuschlägt, hängt an Dexterity, an der Rolle
  // (Assassine) und an der Rüstung; das verteilt nur den Rhythmus (schnell und leicht gegen langsam und wuchtig), nicht die Stärke.
  // Takt, Wege, Rückkehr und alle Takt-Regeln bleiben. Kein Würfel, kein Feld am Kämpfer (WeakMap); ohne Stempel rechnet alles wie vorher.
  let TDM_RUHIG_EXPLIZIT=null;   // Messhebel `window.__arena.tdmAngriffstempo("an"|"aus"|null)`
  const tdmRuhigAktiv=()=>tdmRegelAn(TDM_RUHIG_EXPLIZIT,"tdmAngriffstempo");
  // anteil = genutzte Gelegenheiten im Schnitt; dexJe je Dexterity-Punkt, assassine Aufschlag, ruestungJe je Rüstungsstufe (schwerer = seltener).
  const TDM_RUHIG=Object.freeze({anteil:2/3, dexJe:0.004, assassine:0.3, ruestungJe:0.06, min:0.45, max:1});
  const TDM_RUHIG_ROH=new WeakMap(), TDM_RUHIG_STAND=new WeakMap();
  // TDM-WENDIGKEIT (31.12., Chris: „viel besser wenn schnelle spieler sich agiler bewegen, schneller angreifen etc. solang es balanced insgesamt ist … bisschen weniger dmg
  // … aber haben vllt bessere armor pen“). Stempel seasonState.tdmWendigkeit, docs/regeln/tdm-wendigkeit.md. Baut auf dem Angriffstempo auf (ohne das ohne Wirkung).
  // Jede Figur bekommt eine Wendigkeit w von -1 (schwer, wuchtig) bis +1 (flink) aus Speed, Dexterity, Assassine und Ruestung, gemessen am Schnitt des Gefechts.
  // w spreizt den Rhythmus (Schaden je Treffer = Kehrwert, der Schaden je Zeit bleibt), hebt fuer Flinke die Durchdringungs-Zeile der K4-Tabelle (jede Zeile teilt im
  // Schnitt 1,00 aus) und bestimmt das gezeigte Laufen (82-10).
  let TDM_WENDIG_EXPLIZIT=null;   // Messhebel `window.__arena.tdmWendigkeit("an"|"aus"|null)`
  const tdmWendigAktiv=()=>tdmRuhigAktiv()&&tdmRegelAn(TDM_WENDIG_EXPLIZIT,"tdmWendigkeit");
  const TDM_WENDIG=Object.freeze({speedJe:0.012, dexJe:0.012, assassine:0.5, ruestungJe:0.3, spreizung:0.45, min:0.38, max:1, durch1:0.3, durch2:0.7});
  const TDM_WENDIG_W=new WeakMap();   // Kaempfer -> -1 .. 1
  const tdmWendigVon=(k)=>TDM_WENDIG_W.get(k)??0;
  // Zeilen, um die die Durchdringung eines Flinken steigt (0, 1 oder 2).
  function tdmWendigDurch(k){ if(!tdmWendigAktiv())return 0; const w=tdmWendigVon(k); return w>=TDM_WENDIG.durch2?2:w>=TDM_WENDIG.durch1?1:0; }
  function tdmWendigStart(kaempfer){
    const q=kaempfer.map(k=>TDM_RUHIG_ROH.get(k)||{dex:50,speed:50,assassine:false,ruestung:1}), n=Math.max(1,q.length), m=(f)=>q.reduce((a,x)=>a+f(x),0)/n;
    const dex=m(x=>x.dex), sp=m(x=>x.speed), ru=m(x=>x.ruestung), T=TDM_WENDIG;
    const roh=q.map(x=>T.speedJe*(x.speed-sp)+T.dexJe*(x.dex-dex)+(x.assassine?T.assassine:0)-T.ruestungJe*(x.ruestung-ru));
    const mr=roh.reduce((a,x)=>a+x,0)/n, w=roh.map(x=>Math.max(-1,Math.min(1,x-mr)));
    const rate=w.map(x=>1+T.spreizung*x), mrate=rate.reduce((a,x)=>a+x,0)/n;
    kaempfer.forEach((k,i)=>{ TDM_WENDIG_W.set(k,w[i]); TDM_RUHIG_STAND.set(k,{rate:Math.max(T.min,Math.min(T.max,TDM_RUHIG.anteil*rate[i]/mrate)), konto:(k.idx*0.6180339887)%1}); });
  }
  function tdmRuhigMerken(kf,p){
    const at=gehoben(p), ru=Object.prototype.hasOwnProperty.call(KAMPFRUESTUNG,p.n)?KAMPFRUESTUNG[p.n]:1;
    TDM_RUHIG_ROH.set(kf,{dex:at.dexterity||0, speed:at.speed||0, assassine:tdmKoerperRolleVon(p)==="assassine", ruestung:ru});
  }
  // Einmal je Gefecht: relativ zum Schnitt aller Kämpfer, damit der Takt im Mittel immer derselbe ist.
  function tdmRuhigStart(kaempfer){
    if(tdmWendigAktiv()){ tdmWendigStart(kaempfer); return; }
    const q=kaempfer.map(k=>TDM_RUHIG_ROH.get(k)||{dex:50,assassine:false,ruestung:1}), m=(f)=>q.reduce((a,x)=>a+f(x),0)/Math.max(1,q.length);
    const dex=m(x=>x.dex), ru=m(x=>x.ruestung);
    const roh=q.map(x=>Math.max(0.3,1+TDM_RUHIG.dexJe*(x.dex-dex)+(x.assassine?TDM_RUHIG.assassine:0)-TDM_RUHIG.ruestungJe*(x.ruestung-ru)));
    const mr=roh.reduce((a,x)=>a+x,0)/Math.max(1,roh.length);
    kaempfer.forEach((k,i)=>TDM_RUHIG_STAND.set(k,{rate:Math.max(TDM_RUHIG.min,Math.min(TDM_RUHIG.max,TDM_RUHIG.anteil*roh[i]/mr)), konto:(k.idx*0.6180339887)%1}));
  }
  const tdmRuhigMal=(k)=>{ const s=TDM_RUHIG_STAND.get(k); return s?1/s.rate:1; };
  // Gezählt werden Gelegenheiten, nicht Takte: wer läuft, spart nichts an.
  function tdmRuhigDarf(k){
    const s=TDM_RUHIG_STAND.get(k); if(!s)return true;
    s.konto+=s.rate;
    if(s.konto<0.999)return false;
    s.konto-=1; return true;
  }
  // ---- ANZEIGE: schwere Treffer sichtbar ------------------------------------------------------------------------------
  // Drei Stufen nach Anteil am vollen Leben. Schwer: große Zahl, weiter Rückstoß, Aufprall, kurzer Bildstillstand und Ruck.
  const TDM_WUCHT=Object.freeze({mittel:0.2, schwer:0.34});
  // Der Stillstand lässt nur die Leinwand stehen (71-01 fragt tdmStillstandJetzt); die Simulation läuft weiter, keine Zeitlupe.
  let TDM_STILL_AB=0, TDM_STILL_BIS=0;
  function tdmStillstandJetzt(){ if(!TDM_STILL_BIS)return false; const n=performance.now(); return n>TDM_STILL_AB&&n<TDM_STILL_BIS; }
  function tdmStillstand(dx,dy){
    const jetzt=performance.now(); if(jetzt-TDM_STILL_AB<900)return;
    TDM_STILL_AB=jetzt+50; TDM_STILL_BIS=jetzt+200;   // erst ein Bild mit Zahl und Aufprall zeichnen, dann 150 ms stehen lassen
    setTimeout(()=>{ if(typeof cv!=="undefined"&&cv&&cv.animate)cv.animate([{transform:"translate(0,0)"},{transform:"translate("+(dx*12)+"px,"+(dy*9)+"px)"},{transform:"translate("+(-dx*7)+"px,"+(-dy*5)+"px)"},{transform:"translate(0,0)"}],{duration:220}); },200);
  }
