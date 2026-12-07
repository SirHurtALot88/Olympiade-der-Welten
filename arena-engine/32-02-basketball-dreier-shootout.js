  // ===================================================================================
  // BASKETBALL-DREIER-SHOOTOUT (29.11., Konzept docs/design/format-varianten-katalog-29-11.md Abschnitt 4, Bau und Messung
  // docs/design/basketball-dreier-bau-29-11.md). Chris am 29.11.: „fuer Basketball z. B. ein 3-Point-Shootout als 1v1“; danach
  // sollte der PM die besprochenen Varianten bauen. Baumuster: der Hockey-Shootout (Block „HOCKEY-SHOOTOUT“ oberhalb).
  //
  // ZWEITES BASKETBALL-FORMAT, EIGENER BAUPFAD. bauFeldspiel baut die Spieler wie immer (Slot, Form, Eignung, Rezept); gilt der
  // Dreier-Shootout (Umschlag `formatByDisciplineId.basketballFormat = "dreier"`, Messhebel `basketballFormat("dreier")`),
  // rechnet bdBauen() danach den ganzen Ablauf vorab durch (wie die Buehne, wie der Hockey-Shootout: der Stand steht fest, bevor
  // die Enthuellung beginnt) und stepFeldspiel spielt ihn ab. Kein Live-Feldspiel (fsLive bleibt null). Ohne Umschlag-Feld ist das
  // Basketball-Spiel Zeichen fuer Zeichen das Feldspiel (Wertungs-Fingerabdruck GESAMT unveraendert).
  //
  // ABLAUF: Slot gegen Slot (Spieler i der Heimseite gegen Spieler i der Gastseite). Beide werfen GLEICHZEITIG an ihrem eigenen
  // Korb (Heim links, Gast rechts) ihre 30 Sekunden: fuenf Staender rund um die Dreierlinie (Ecke, Fluegel, Mitte, Fluegel, Ecke),
  // je vier Baelle (drei zu 1 Punkt, der Moneyball zu 2), dazu zwei tiefe Baelle (3 Punkte) auf dem Weg zwischen Staender 2/3
  // und 4/5. Hoechstwert 31. Durchgaenge je Feldgroesse (jeSeite 2: 3, 3 und 4: 2, 5 und 6: 1; der zweite Durchgang in umgekehrter
  // Reihenfolge). Jeder Spieler wirft in jedem Durchgang -- kein Nicht-Teilnehmer.
  // ZWEI WEGE (CLAUDE.md „mehrere Wege zum Erfolg“): SAUBER werfen (Primaerweg: Fuesse setzen, volle Trefferchance, kostet Zeit)
  // oder SCHNELLFEUER (Nebenweg: kurze Ausloesezeit, schlechtere Chance). Die Figur waehlt je Staender den Weg, der mehr Punkte
  // verspricht (reicht die Zeit im sauberen Takt fuer den Rest?). HEISSLAUFEN: nach zwei Treffern in Folge steigt die Chance, bei
  // hohen Nerven staerker. KANAELE (Budget-Methode, Matrix nur gelesen): jede Attribut-Zeile verteilt genau ihr Matrixgewicht auf
  // WURF / NERVEN / TEMPO / WEITE (health, will, determination wiegen im Basketball 0 und kommen nicht vor).
  // EIN MASS: Team-Score = Summe der Treffer-Punkte (Ballwert 1 / 2 / 3, Konstanten `wertNormal|wertMoney|wertTief`; die Wurfguete
  // zaehlt NIE gegen das Ergebnis); Solo-Duelle = Slot i gegen Slot i nach Punkten ueber alle Durchgaenge, Gleichstand = Remis.
  // SPIELERWERT: ¼ Treffer-Punkte + ¾ Wurfguete (Summe der Trefferchance je Wurf x Ballwert) -- sonst traegt die Ereigniszahl
  // die Rangtreue nicht (Katalog 4.4). Zufall: dieselbe Saat wie das Feldspiel (rr()); keine neuen Felder an Spielerobjekten
  // (Kanaele, Zaehler und Wege in WeakMaps/BD, Fingerabdruck).
  // ===================================================================================
  const BD_KONSTANTE={
    staender:5, baelle:4, tiefNach:[2,4], sek:30,
    // Trefferchance (Logit-Mitte) normaler / tiefer Ball; Ballwerte (Punkte je Treffer).
    pNormal:0.46, pTief:0.30, wertNormal:1, wertMoney:2, wertTief:3,
    // Steilheiten je Kanalpunkt (wirken mit dem Kanalgewicht kanal/25), Moneyball-Druck, Heisslaufen, muede Beine.
    // (Pp-Runde 29.11.: Tempo 0,024 -> 0,016, Weite 0,06 -> 0,085, Wurf 0,024 -> 0,026, Nerven 0,08 -> 0,09; Pp-Abweichung 19,5 -> 5,8)
    wurfSteil:0.026, nervenSteil:0.09, weiteSteil:0.085, moneyDruck:-0.18,
    heiss:0.16, heissSteil:0.025, beine:0.09, beineSteil:0.01,
    // Zeit je Ball (Sekunden): sauber / Schnellfeuer, Weg zwischen zwei Staendern, Tempo-Steilheit, Malus des Schnellfeuers.
    sauberZeit:1.22, schnellZeit:0.78, schnellMalus:-0.45, wegZeit:2.3, tempoSteil:0.016,
    streuung:0.45,
    // Spielerwert: Anteil der Treffer-Punkte (der Rest Wurfguete).
    punkteAnteil:0.25,
    kanal:{WURF:38,NERVEN:22,TEMPO:20,WEITE:20},
    rezept:{
      WURF:{intelligence:12,awareness:10,spirit:10,dexterity:6},
      NERVEN:{charisma:11,spirit:8,torment:3},
      TEMPO:{speed:10,stamina:4,awareness:4,dexterity:2},
      WEITE:{power:7,intelligence:4,spirit:4,torment:3,stamina:2}
    },
    durchgaenge:{1:3,2:3,3:2,4:2,5:1,6:1},
    // Ablauf (Sim-Sekunden): Vorlauf, Pause vor jedem weiteren Duell (Ansage, Wechsel), Nachlauf; Flugzeit des Balls.
    vorlauf:3.0, pause:4.5, nachlauf:2.0, flug:0.8, nachWurf:1.4
  };
  const bdKopie=(r)=>JSON.parse(JSON.stringify(r));
  let BD_REGEL=bdKopie(BD_KONSTANTE);
  // Messhebel: null = Kader-Umschlag; "dreier"/"standard"; `BD_WM_EXPLIZIT` = Wertungsmodus fuer Messungen ("team"|"solo"|null).
  let BD_EXPLIZIT=null, BD_WM_EXPLIZIT=null, BD_JE_SEITE_VORHER=null;
  // Der Zustand des laufenden Dreier-Shootouts (null = Feldspiel). Mitgesichert in MOTOREN.basketball.sichern/zurueck.
  let BD=null;
  let BD_SKILL=new WeakMap();
  // ===================================================================================
  // DREIER-COUNTDOWN „KNAPP“ (07.12., Regel-Stempel `seasonState.basketballDreierUhr`, lib/resolve/basketball-dreier-uhr.ts,
  // Doku docs/design/basketball-dreier-countdown-07-12.md). Chris am 07.12., woertlich: „und beim shootout muss n knapper coutner
  // runter laufen damit geschwindigkeit auch was bringt, leute die genau schißeen aber langsam sind schaffen dann nicht alle bälle
  // zb“ und „geschwindigkeit soll sich im movement etc zeigen“.
  // NUR MIT UMSCHLAG `formatByDisciplineId.basketballDreierUhr = "knapp"` (bzw. Messhebel `basketballDreierUhr("knapp")`); ohne ihn
  // rechnet der Dreier-Shootout Zeichen fuer Zeichen wie am 29.11. (bdDurchgang, Schutzsumme BASKETBALL-DREIER im Fingerabdruck).
  //  * Die 30 Sekunden bleiben, aber jeder Ball kostet Arbeit in drei Teilen: AUFNEHMEN (Ball vom Staender), WURFVORBEREITUNG
  //    (sauber: Fuesse setzen, zielen; Schnellfeuer: kurz) und ABWURF. Aufnehmen und Vorbereitung skalieren mit dem Tempo-Faktor
  //    `tf`, der Abwurf (Armzug, Flug) nicht.
  //  * LAUFWEGE AUS DER GEOMETRIE: Strecke Staender -> Staender (bzw. Staender -> tiefer Ball -> Staender) in Metern, geteilt durch
  //    die Laufgeschwindigkeit `lauf / tf` (m/s). Dieselbe Zahl legt die Weg-Stuetzpunkte der Figur (Bildschirm) und die Uhr fest;
  //    der Gehzyklus der Figur folgt der gelaufenen Strecke (`schritt` m je Zyklus) -- gezeigt = gebucht.
  //  * KNAPP BEMESSEN: ein mittelschneller Schuetze schafft nicht alle 22 Baelle, ein langsamer deutlich weniger, nur die schnellen
  //    werfen alle. Was bei Ablauf der Uhr im Staender liegt, bleibt liegen (Zaehler `liegen`, am Ende rot markiert) und zaehlt nichts.
  //  * Die Trefferchance je Wurf ist unveraendert (Rezept, Kanaele, Logit wie oben): die Quote bestimmt, wie viele fallen.
  // Budget (Matrix nur gelesen, Rezept unveraendert): nur die Tempo-Steilheit ist eine eigene Konstante, weil die knappe Uhr jede
  // gesparte Sekunde mehr wert macht (Pp-Abnahme in der Doku).
  // ===================================================================================
  const BD_UHR_KONSTANTE={aufnehmen:0.40, vorSauber:0.70, vorSchnell:0.28, abwurf:0.36, lauf:1.9, tempoSteil:0.016, schritt:1.45};
  // Messhebel: null = Kader-Umschlag; "knapp" / "alt".
  let BD_UHR_EXPLIZIT=null;
  let BD_UHR_REGEL=bdKopie(BD_UHR_KONSTANTE);
  function bdUhrAn(){
    if(BD_UHR_EXPLIZIT!=null)return BD_UHR_EXPLIZIT==="knapp";
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.basketballDreierUhr;
    return f==="knapp";
  }
  function bdAn(){
    if(BD_EXPLIZIT!=null)return BD_EXPLIZIT==="dreier";
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.basketballFormat;
    return f==="dreier";
  }
  // Wertungsmodus des Dreier-Shootouts: Team-Score (Standard) oder Solo-Duelle (Umschlag `formatByDisciplineId.wertungsModus.basketball`).
  function bdWertungsModus(){
    if(BD_WM_EXPLIZIT==="team"||BD_WM_EXPLIZIT==="solo")return BD_WM_EXPLIZIT;
    if(WM_EXPLIZIT&&typeof WM_EXPLIZIT==="object"&&(WM_EXPLIZIT.basketball==="team"||WM_EXPLIZIT.basketball==="solo"))return WM_EXPLIZIT.basketball;
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.wertungsModus;
    return f&&typeof f==="object"&&f.basketball==="solo"?"solo":"team";
  }
  // Kanaele eines Spielers aus seinen Attributen (inkl. Slot-/Form-Aufschlag), aufgerufen in bauSpieler.
  function bdSkillVon(attr){
    const R=BD_REGEL.rezept, o={};
    for(const k of ["WURF","NERVEN","TEMPO","WEITE"])o[k]=mische({a:attr},R[k]);
    return o;
  }
  // WELT (Meter, relativ zum EIGENEN Korb): wx = Abstand vom Ring in Richtung Spielfeldmitte, wy = quer (plus = unten).
  // Heim wirft auf den linken Korb, Gast auf den rechten; bdPx() bildet auf die Leinwand ab (BK_FIBA-Massstab der Halle).
  const BD_BOGEN=7.0, BD_TIEF=8.7;
  // Winkel zur Ringachse: die Eckstaender liegen bei +-60 Grad (nicht in der Ecke selbst), damit die Figur dort nicht unter dem Mannschaftsschild
  // der Leinwand verschwindet (Sichtpruefung 29.11.).
  const BD_WINKEL=[-60,-30,0,30,60];
  const bdStaender=(st)=>{ const a=BD_WINKEL[st]*Math.PI/180; return {wx:Math.cos(a)*BD_BOGEN,wy:Math.sin(a)*BD_BOGEN}; };
  const bdTiefPunkt=(st)=>{ const a=(BD_WINKEL[st]+BD_WINKEL[st+1])/2*Math.PI/180; return {wx:Math.cos(a)*BD_TIEF,wy:Math.sin(a)*BD_TIEF}; };
  const bdKorbX=(seite)=>seite===0?W*BK_KORB_X_ANTEIL:W*(1-BK_KORB_X_ANTEIL);
  function bdPx(seite,wx,wy){ const F=BK_FIBA; return {x:bdKorbX(seite)+(seite===0?1:-1)*wx*F.mx, y:H/2+wy*F.my}; }
  function bdBankPlatz(u){
    const team=FSTEAM[u.side]||[], i=Math.max(0,team.indexOf(u));
    // Bank an der oberen Seitenlinie, zwischen Mannschaftsschild (Ecke) und Spielstand-Band (Mitte) der Motor-Seite.
    return {wx:4.6+i*0.85,wy:-8.1};
  }
  function bdWeg(u){ let w=BD.wege.get(u); if(!w){ const b=bdBankPlatz(u); w=[{t:0,wx:b.wx,wy:b.wy,s:0}]; BD.wege.set(u,w); } return w; }
  // `s` = bis zu diesem Stuetzpunkt gelaufene Strecke in Metern (nur Anzeige: Gehzyklus der Figur, DREIER-COUNTDOWN 07.12.).
  function bdGehe(u,t0,t1,wx,wy){
    const w=bdWeg(u), l=w[w.length-1];
    const a=Math.max(t0,l.t);
    if(Math.hypot(l.wx-wx,l.wy-wy)<1e-6)return;
    if(a>l.t)w.push({t:a,wx:l.wx,wy:l.wy,s:l.s||0});
    w.push({t:Math.max(t1,a+0.05),wx,wy,s:(l.s||0)+Math.hypot(l.wx-wx,l.wy-wy)});
  }
  function bdPos(u,t){
    const w=BD.wege.get(u);
    if(!w){ const b=bdBankPlatz(u); return {wx:b.wx,wy:b.wy,vx:0,vy:0,s:0}; }
    if(t<=w[0].t)return {wx:w[0].wx,wy:w[0].wy,vx:0,vy:0,s:0};
    for(let i=1;i<w.length;i++){
      const a=w[i-1], b=w[i];
      if(t<=b.t){ const dt=Math.max(1e-6,b.t-a.t), f=(t-a.t)/dt;
        return {wx:a.wx+(b.wx-a.wx)*f, wy:a.wy+(b.wy-a.wy)*f, vx:(b.wx-a.wx)/dt, vy:(b.wy-a.wy)/dt, s:(a.s||0)+((b.s||0)-(a.s||0))*f}; }
    }
    const l=w[w.length-1]; return {wx:l.wx,wy:l.wy,vx:0,vy:0,s:l.s||0};
  }
  // EIN DURCHGANG eines Schuetzen im Fenster f, Start `start` (Sim-Zeit des Spiels). Schreibt Wuerfe (BD.wuerfe) und Wege.
  // Ablauf und Konstanten wie das Zufallsmodell scripts/miss-basketball-dreier-modell.mjs, nur mit Zeitstempeln und Wegen.
  function bdDurchgang(f,sch,start){
    const R=BD_REGEL, sk=BD_SKILL.get(sch)||{WURF:50,NERVEN:50,TEMPO:50,WEITE:50};
    const GW={WURF:R.kanal.WURF/25,NERVEN:R.kanal.NERVEN/25,TEMPO:R.kanal.TEMPO/25,WEITE:R.kanal.WEITE/25};
    const tf=hsKl(1/Math.max(0.45,1+(sk.TEMPO-50)*R.tempoSteil*GW.TEMPO),0.5,2.2);
    let zeit=0, serie=0, letzter=start;
    const seite=sch.side;
    const wurf=(art,st,idx,basisP,wert,extra,schnell,pos)=>{
      const z=(schnell?R.schnellZeit:R.sauberZeit)*tf;
      if(zeit+z>R.sek)return false;
      const t0=start+zeit; zeit+=z;
      const q=hsLogit(basisP)+(sk.WURF-50)*R.wurfSteil*GW.WURF+extra+(schnell?R.schnellMalus:0)
        +(serie>=2?R.heiss+(sk.NERVEN-50)*R.heissSteil*GW.NERVEN:0)+hsNormal()*R.streuung;
      const p=hsSigm(q), tor=rr()<p;
      const tRel=t0+z*0.62, tAus=tRel+R.flug;
      BD.wuerfe.push({fenster:f.nr,seite,schuetze:sch,art,stand:st,idx,wert,p,tor,schnell,heiss:serie>=2,t0,tRel,tAus,wx:pos.wx,wy:pos.wy});
      serie=tor?serie+1:0;
      letzter=Math.max(letzter,tAus);
      return true;
    };
    // Position zum Zeitpunkt: wer wirft, steht am Staender (bzw. am tiefen Punkt).
    const gehe=(t0,t1,p)=>bdGehe(sch,t0,t1,p.wx,p.wy);
    const s0=bdStaender(0); gehe(start-R.pause*0.35,start,s0);
    for(let st=0;st<R.staender;st++){
      if(zeit>=R.sek)break;
      const rest=(R.staender-st)*R.baelle+R.tiefNach.filter(x=>x>=st+1).length;
      const restWege=(R.staender-st-1)*R.wegZeit*tf;
      const schnell=zeit+rest*R.sauberZeit*tf+restWege>R.sek;
      const beine=-st*hsKl(R.beine-(sk.WEITE-50)*R.beineSteil*GW.WEITE,0,0.3);
      const sp=bdStaender(st);
      for(let b=0;b<R.baelle;b++){
        const money=b===R.baelle-1;
        const t0=start+zeit;
        const ok=wurf(money?"money":"normal",st,b,R.pNormal,money?R.wertMoney:R.wertNormal,
          beine+(money?R.moneyDruck+(sk.NERVEN-50)*R.nervenSteil*GW.NERVEN:0),schnell,sp);
        if(!ok)break;
        gehe(Math.min(t0,start+zeit),start+zeit,sp);
      }
      if(st<R.staender-1){
        const tiefHier=R.tiefNach.includes(st+1), tp=bdTiefPunkt(st), sn=bdStaender(st+1);
        const wz=R.wegZeit*tf;
        if(zeit+wz>R.sek)break;
        if(tiefHier){
          const ta=start+zeit; zeit+=wz/2; gehe(ta,start+zeit,tp);
          const t0=start+zeit;
          const ok=wurf("tief",st,R.baelle,R.pTief,R.wertTief,beine+(sk.WEITE-50)*R.weiteSteil*GW.WEITE,false,tp);
          if(ok)gehe(t0,start+zeit,tp);
          const tb=start+zeit; zeit+=wz/2; gehe(tb,start+zeit,sn);
        } else { const ta=start+zeit; zeit+=wz; gehe(ta,start+zeit,sn); }
      }
    }
    f.ende=Math.max(f.ende,Math.max(start+R.sek,letzter)+R.nachWurf);
  }
  // DREIER-COUNTDOWN „KNAPP“ (07.12.): EIN DURCHGANG mit Arbeit je Ball (Aufnehmen + Vorbereitung + Abwurf) und Laufwegen aus der
  // Geometrie. Zufall in derselben Reihenfolge wie bdDurchgang (je Wurf hsNormal(), dann rr()); Wahl sauber/Schnellfeuer wie dort:
  // reicht die Zeit im sauberen Takt fuer den Rest (Baelle UND Wege)? Wer bei Ablauf der Uhr unterwegs ist, bleibt dort stehen.
  function bdStaenderWeg(st){ const a=bdStaender(st), b=bdStaender(st+1), tp=bdTiefPunkt(st);
    return BD_REGEL.tiefNach.includes(st+1)?{tief:true,a:Math.hypot(a.wx-tp.wx,a.wy-tp.wy),b:Math.hypot(tp.wx-b.wx,tp.wy-b.wy)}:{tief:false,a:Math.hypot(a.wx-b.wx,a.wy-b.wy),b:0}; }
  function bdDurchgangUhr(f,sch,start){
    const R=BD_REGEL, U=BD.uhr, sk=BD_SKILL.get(sch)||{WURF:50,NERVEN:50,TEMPO:50,WEITE:50};
    const GW={WURF:R.kanal.WURF/25,NERVEN:R.kanal.NERVEN/25,TEMPO:R.kanal.TEMPO/25,WEITE:R.kanal.WEITE/25};
    const tf=hsKl(1/Math.max(0.45,1+(sk.TEMPO-50)*U.tempoSteil*GW.TEMPO),0.5,2.2);
    // Laufgeschwindigkeit (m/s): dieselbe Zahl fuer Uhr und Bildschirm.
    const v=U.lauf/tf;
    const zz=BD.zahl.get(sch); if(zz)zz.laufMs=v;
    const ballZeit=(schnell)=>(U.aufnehmen+(schnell?U.vorSchnell:U.vorSauber))*tf+U.abwurf;
    let zeit=0, serie=0, letzter=start, geworfen=0;
    const seite=sch.side;
    const wurf=(art,st,idx,basisP,wert,extra,schnell,pos)=>{
      const z=ballZeit(schnell);
      if(zeit+z>R.sek)return false;
      const t0=start+zeit; zeit+=z;
      const q=hsLogit(basisP)+(sk.WURF-50)*R.wurfSteil*GW.WURF+extra+(schnell?R.schnellMalus:0)
        +(serie>=2?R.heiss+(sk.NERVEN-50)*R.heissSteil*GW.NERVEN:0)+hsNormal()*R.streuung;
      const p=hsSigm(q), tor=rr()<p;
      const tGriff=t0+U.aufnehmen*tf, tRel=t0+z-U.abwurf*0.55, tAus=tRel+R.flug;
      BD.wuerfe.push({fenster:f.nr,seite,schuetze:sch,art,stand:st,idx,wert,p,tor,schnell,heiss:serie>=2,t0,tGriff,tRel,tAus,tEnde:t0+z,wx:pos.wx,wy:pos.wy});
      serie=tor?serie+1:0; geworfen++;
      letzter=Math.max(letzter,tAus);
      return true;
    };
    const gehe=(t0,t1,p)=>bdGehe(sch,t0,t1,p.wx,p.wy);
    // Laufen bis zur Uhr: reicht die Zeit nicht fuer die ganze Strecke, endet der Weg dort, wo die Uhr ablaeuft.
    const laufe=(von,nach,dist)=>{
      const dt=dist/v;
      if(zeit+dt<=R.sek){ const ta=start+zeit; zeit+=dt; gehe(ta,start+zeit,nach); return true; }
      const anteil=Math.max(0,(R.sek-zeit)/dt), ta=start+zeit; zeit=R.sek;
      if(anteil>0.02)gehe(ta,start+zeit,{wx:von.wx+(nach.wx-von.wx)*anteil,wy:von.wy+(nach.wy-von.wy)*anteil});
      return false;
    };
    const s0=bdStaender(0); gehe(start-R.pause*0.35,start,s0);
    const wegZeitAb=(st)=>{ let t=0; for(let k=st;k<R.staender-1;k++){ const w=bdStaenderWeg(k); t+=(w.a+w.b)/v; } return t; };
    for(let st=0;st<R.staender;st++){
      if(zeit>=R.sek)break;
      const tiefRest=R.tiefNach.filter(x=>x>=st+1).length;
      const rest=(R.staender-st)*R.baelle;
      const schnell=zeit+(rest+tiefRest)*ballZeit(false)+wegZeitAb(st)>R.sek;
      const beine=-st*hsKl(R.beine-(sk.WEITE-50)*R.beineSteil*GW.WEITE,0,0.3);
      const sp=bdStaender(st);
      let ok=true;
      for(let b=0;b<R.baelle;b++){
        const money=b===R.baelle-1;
        ok=wurf(money?"money":"normal",st,b,R.pNormal,money?R.wertMoney:R.wertNormal,
          beine+(money?R.moneyDruck+(sk.NERVEN-50)*R.nervenSteil*GW.NERVEN:0),schnell,sp);
        if(!ok)break;
      }
      if(!ok){ zeit=R.sek; break; }
      if(st<R.staender-1){
        const w=bdStaenderWeg(st), sn=bdStaender(st+1);
        if(w.tief){
          const tp=bdTiefPunkt(st);
          if(!laufe(sp,tp,w.a))break;
          if(!wurf("tief",st,R.baelle,R.pTief,R.wertTief,beine+(sk.WEITE-50)*R.weiteSteil*GW.WEITE,false,tp)){ zeit=R.sek; break; }
          if(!laufe(tp,sn,w.b))break;
        } else if(!laufe(sp,sn,w.a))break;
      }
    }
    // Liegengebliebene Baelle dieses Durchgangs: gebucht beim Ablauf der Uhr (bdVerbucheBis), gezeigt am Staender und im Streifen.
    const gesamt=R.staender*R.baelle+R.tiefNach.length;
    BD.liegen.push({t:start+R.sek,schuetze:sch,n:Math.max(0,gesamt-geworfen),fenster:f.nr});
    f.ende=Math.max(f.ende,Math.max(start+R.sek,letzter)+R.nachWurf);
  }
  function bdBauen(){
    const R=BD_REGEL;
    BD={wege:new Map(),wuerfe:[],fenster:[],zahl:new Map(),zeiger:0,dauer:0,
      n:Math.max(FSTEAM[0].length,FSTEAM[1].length),wertung:bdWertungsModus(),punkte:[0,0],
      // DREIER-COUNTDOWN (07.12.): Regel der knappen Uhr dieses Spiels (null = Ablauf vom 29.11.), liegengebliebene Baelle je Fenster.
      uhr:bdUhrAn()?bdKopie(BD_UHR_REGEL):null,liegen:[],liegenZeiger:0};
    for(const team of FSTEAM)for(const u of team)BD.zahl.set(u,{wuerfe:0,treffer:0,punkte:0,xp:0,money:0,moneyT:0,tief:0,tiefT:0,schnell:0,serie:0,liegen:0});
    const A=FSTEAM[0], B=FSTEAM[1];
    const durch=R.durchgaenge[BD.n]!=null?R.durchgaenge[BD.n]:(BD.n<=2?3:BD.n<=4?2:1);
    const maxS=Math.max(A.length,B.length);
    let nr=0;
    for(let d=0;d<durch;d++){
      const reihe=[...Array(maxS).keys()]; if(d%2===1)reihe.reverse();
      for(const i of reihe)BD.fenster.push({nr:nr++,durchgang:d,index:i,schuetzen:[A[i]||null,B[i]||null],start:0,ende:0,ansage:0});
    }
    // Zeitplan: vor jedem Duell eine Pause (Ansage, Wechsel); in ihr laufen die beiden Schuetzen an den ersten Staender, wer nicht
    // dran ist, geht zur Bank -- jede Bewegung ist ein Weg, kein Sprung.
    let cursor=0;
    const alle=[...A,...B];
    for(const u of alle)bdWeg(u);
    const platziere=(t0,t1,f)=>{
      for(const u of alle){
        const dran=f&&f.schuetzen.includes(u);
        const z=dran?bdStaender(0):bdBankPlatz(u);
        bdGehe(u,t0,t1,z.wx,z.wy);
      }
    };
    BD.fenster.forEach((f,j)=>{
      const p=j===0?R.vorlauf:R.pause;
      f.ansage=cursor; f.start=cursor+p; f.ende=f.start+R.sek;
      platziere(cursor,cursor+p*0.9,f);
      for(const s of f.schuetzen)if(s)(BD.uhr?bdDurchgangUhr:bdDurchgang)(f,s,f.start);
      // zurueck zur Bank am Ende des Duells (die naechste Platzierung ueberschreibt das ohnehin; bdGehe haengt nur an)
      cursor=f.ende;
    });
    platziere(cursor,cursor+R.nachlauf*0.9,null);
    BD.dauer=cursor+R.nachlauf;
    BD.wuerfe.sort((a,b)=>a.tAus-b.tAus||a.t0-b.t0);
    BD.liegen.sort((a,b)=>a.t-b.t);
    fsPunkte=[0,0];
    for(const u of alle){ const p=bdPos(u,0), px=bdPx(u.side,p.wx,p.wy); u.x=px.x; u.y=px.y; }
  }
  // Wuerfe bis zur Zeit t verbuchen (gezeigt = gebucht: Stand und Spielerwerte wachsen mit dem Abspielen).
  function bdVerbucheBis(t){
    // DREIER-COUNTDOWN (07.12.): beim Ablauf der Uhr zaehlt, was noch im Staender liegt (nur Anzeige/Tabelle, kein Wertanteil).
    while(BD.liegen&&BD.liegenZeiger<BD.liegen.length&&BD.liegen[BD.liegenZeiger].t<=t+1e-9){
      const l=BD.liegen[BD.liegenZeiger++], z=BD.zahl.get(l.schuetze);
      if(z)z.liegen+=l.n;
      if(!stumm&&l.n>0)feed(l.schuetze.side,l.schuetze.n+": Zeit um — "+l.n+(l.n===1?" Ball bleibt":" Bälle bleiben")+" liegen",false);
    }
    while(BD.zeiger<BD.wuerfe.length&&BD.wuerfe[BD.zeiger].tAus<=t+1e-9){
      const e=BD.wuerfe[BD.zeiger++];
      const z=BD.zahl.get(e.schuetze);
      if(z){
        z.wuerfe++; z.xp+=e.p*e.wert; if(e.schnell)z.schnell++;
        if(e.art==="money"){ z.money++; if(e.tor)z.moneyT++; }
        if(e.art==="tief"){ z.tief++; if(e.tor)z.tiefT++; }
        if(e.tor){ z.treffer++; z.punkte+=e.wert; }
      }
      if(e.tor){ fsPunkte[e.seite]+=e.wert; BD.punkte[e.seite]+=e.wert; }
      if(!stumm&&e.tor&&e.art!=="normal"){
        feed(e.seite,e.schuetze.n+(e.art==="money"?" trifft den Moneyball (+"+e.wert+")":" trifft den tiefen Ball (+"+e.wert+")")+(e.heiss?" — heiß gelaufen!":""),true,undefined,"tor");
      }
    }
  }
  // Der Spielerwert (Rohwert der Buchung; feldspielWert liest ihn): ¼ Treffer-Punkte + ¾ Wurfguete (Summe der Chancen x Ballwert).
  function bdWertTeile(u){
    const a=BD_REGEL.punkteAnteil, z=BD&&BD.zahl.get(u);
    if(!z)return null;
    return {punkte:z.punkte,guete:z.xp,wert:a*z.punkte+(1-a)*z.xp};
  }
  function bdWert(u){ const t=bdWertTeile(u); return t?t.wert:0; }
  // Duelle: Slot i gegen Slot i, Summe der Punkte ueber alle Durchgaenge. Ueberzaehlige Schuetzen einer Seite haben keinen Gegner.
  function bdDuelle(){
    if(!BD)return [];
    const A=FSTEAM[0], B=FSTEAM[1], aus=[], n=Math.min(A.length,B.length);
    for(let i=0;i<n;i++){
      const a=A[i], b=B[i], za=BD.zahl.get(a), zb=BD.zahl.get(b);
      const fs=BD.fenster.filter(f=>f.index===i);
      aus.push({art:"schuetze",i,a,b,stand:[za.punkte,zb.punkte],fertig:fs.length>0&&fs.every(f=>fsT>=f.ende),
        begonnen:fs.some(f=>fsT>=f.start),dran:fs.some(f=>fsT>=f.ansage&&fsT<f.ende)});
    }
    return aus;
  }
  // Seitenstand des gewaehlten Masses (Kopf, Endstand UND Buchung: spieleFeldspiel `seiten`).
  function bdSeiten(){
    if(!BD)return [fsPunkte[0],fsPunkte[1]];
    if(BD.wertung!=="solo")return [BD.punkte[0],BD.punkte[1]];
    let pa=0,pb=0;
    for(const d of bdDuelle()){
      if(!done&&!d.fertig)continue;
      const [x,y]=d.stand, r=x>y?1:x<y?0:0.5;
      pa+=r; pb+=1-r;
    }
    return [pa,pb];
  }
  function stepDreier(dt){
    if(done){ bdFigurenSetzen(); return; }
    fsT+=dt;
    bdVerbucheBis(fsT);
    bdFigurenSetzen();
    if(fsT>=BD.dauer){ bdVerbucheBis(Infinity); done=true; }
  }
  // Figuren stellen: Position aus dem Weg, Blickrichtung und Animation (walk/angriff) aus dem Ablauf. Nur Anzeige.
  function bdFigurenSetzen(){
    if(!BD)return;
    const tt=fsT, F=BK_FIBA;
    for(const team of FSTEAM)for(const u of team){
      const p=bdPos(u,tt), px=bdPx(u.side,p.wx,p.wy), z=u.side===0?1:-1;
      u.x=px.x; u.y=px.y;
      const vx=p.vx*z*F.mx, vy=p.vy*F.my;
      const geht=Math.abs(vx)+Math.abs(vy)>=3;
      u.vx=geht?vx:-z*0.5; u.vy=geht?vy:0;
      u.vizArt=null; u.vizArtProg=0;
    }
    for(const e of BD.wuerfe){
      // DREIER-COUNTDOWN (07.12.): mit knapper Uhr laeuft die Wurfbewegung vom Griff (Ball aufgenommen) bis kurz nach dem
      // Abwurf -- ihre Dauer ist die gebuchte Vorbereitung, ein schneller Schuetze wirft sichtbar schneller hintereinander.
      const a0=e.tGriff!=null?e.tGriff:e.tRel-0.3, a1=e.tGriff!=null?e.tRel+0.18:e.tRel+0.3;
      if(tt<a0||tt>a1)continue;
      const s=e.schuetze;
      s.vizArt="angriff"; s.vizArtProg=hsKl((tt-a0)/Math.max(0.05,a1-a0),0,1); s.vx=(s.side===0?-0.5:0.5); s.vy=0;
    }
  }
  // DREIER-COUNTDOWN (07.12.): Uhr eines Duells (eine Quelle fuer Leinwand-Countdown, Kopfzeile und Lesesonde). Restzeit, Baelle je
  // Seite (geworfen / gesamt / liegen geblieben) -- alles aus BD (gezeigt = gebucht), kein rr(), kein Schreiben.
  function bdUhrStand(f,tt){
    if(!BD||!f)return null;
    const R=BD_REGEL, gesamt=R.staender*R.baelle+R.tiefNach.length;
    const rest=Math.max(0,Math.min(R.sek,f.start+R.sek-tt));
    const seiten=f.schuetzen.map(s=>{
      if(!s)return null;
      const geworfen=BD.wuerfe.filter(e=>e.fenster===f.nr&&e.schuetze===s&&tt>=e.t0).length;
      const ab=tt>=f.start+R.sek;
      return {n:s.n,geworfen,gesamt,liegen:ab?gesamt-geworfen:0,fertig:geworfen>=gesamt};
    });
    return {sek:R.sek,rest,vorStart:tt<f.start,laeuft:tt>=f.start&&tt<f.start+R.sek,abgelaufen:tt>=f.start+R.sek,knapp:!!BD.uhr,seiten};
  }

  // ===================================================================================
  // BASKETBALL-DREIER-SHOOTOUT -- ANZEIGE (29.11.). Reine Zeichnung aus BD (Wege, Wuerfe, Zaehler), kein rr(), kein Schreiben in
  // die Wertung. Die Halle der Basketball-Arena (Parkett, Linien, Koerbe) mit zwei Halbfeldern: Heim wirft links, Gast rechts,
  // beide gleichzeitig; die Baenke stehen an der oberen Seitenlinie. Ballstaender und Baelle sind Canvas-Zeichnung (keine
  // PixelLab-Requisiten: Guthaben abgelaufen), Figuren nur mit den Basis-Animationen walk / angriff.
  // ===================================================================================
  // EINE ZAEHLWEISE (30.11.) fuer Canvas-Uhr, #clock und Host-Kopf (hudErlebnis `duellText`): Duell = Slot i gegen Slot i wie in der
  // Duell-Leiste (bdDuelle, min der beiden Kader); ein Fenster ohne Gegenueber (ungleiche Kader) ist kein Duell, sondern "Ohne Gegner"
  // -- der Schuetze wirft trotzdem und zaehlt fuer den Team-Score, nicht fuer ein Duell (wie Hockey-Shootout und Buehnen-Duelle).
  function bdFensterText(f){
    if(!BD||!f)return {kopf:"Dreier-Shootout",durchgang:""};
    const nD=Math.min(FSTEAM[0].length,FSTEAM[1].length);
    let dMax=0; for(const x of BD.fenster)if(x.durchgang>dMax)dMax=x.durchgang;
    const allein=!f.schuetzen[0]||!f.schuetzen[1];
    return {kopf:allein?"Ohne Gegner · "+(f.schuetzen[0]||f.schuetzen[1]).n:"Duell "+(f.index+1)+" von "+nD,
      durchgang:dMax>0?(f.durchgang+1)+". Durchgang":""};
  }
  function bdFensterJetzt(t){
    if(!BD||!BD.fenster.length)return null;
    for(const f of BD.fenster)if(t<f.ende)return f;
    return BD.fenster[BD.fenster.length-1];
  }
  function bdWuerfeVon(f){ return f?BD.wuerfe.filter(e=>e.fenster===f.nr):[]; }
  function bdBall(x,y,r,gold){
    ctx.save();
    ctx.fillStyle=gold?"#f2c24a":"#e0701f"; ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle=gold?"#8a6410":"#6d2f08"; ctx.lineWidth=Math.max(0.8,r*0.16);
    ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x-r,y); ctx.lineTo(x+r,y); ctx.moveTo(x,y-r); ctx.lineTo(x,y+r); ctx.stroke();
    ctx.restore();
  }
  // Ballstaender: kleine Saeule mit den noch liegenden Baellen (drei normale, oben der Moneyball in Gold).
  function bdStaenderZeichnen(seite,st,uebrig,liegen){
    const sp=bdStaender(st), z=seite===0?1:-1;
    const p=bdPx(seite,sp.wx+z*0+0.9*Math.cos(BD_WINKEL[st]*Math.PI/180),sp.wy+0.9*Math.sin(BD_WINKEL[st]*Math.PI/180));
    ctx.save();
    ctx.fillStyle="rgba(20,24,32,.55)"; ctx.beginPath(); ctx.ellipse(p.x,p.y+2,10,4,0,0,Math.PI*2); ctx.fill();
    ctx.fillStyle="#2b3442"; ctx.fillRect(p.x-3,p.y-14,6,16);
    ctx.fillStyle="#59677d"; ctx.fillRect(p.x-12,p.y-16,24,4);
    ctx.restore();
    for(let b=0;b<4;b++){
      if(b>=uebrig)continue;
      const money=b===3;
      bdBall(p.x+(b%2?5.5:-5.5),p.y-23-(b>>1)*10,5,money);
      // DREIER-COUNTDOWN (07.12.): nach Ablauf der Uhr rot umrandet -- liegen geblieben.
      if(liegen){ ctx.save(); ctx.strokeStyle="#ff4a3d"; ctx.lineWidth=1.6; ctx.beginPath(); ctx.arc(p.x+(b%2?5.5:-5.5),p.y-23-(b>>1)*10,6.8,0,Math.PI*2); ctx.stroke(); ctx.restore(); }
    }
    if(liegen&&uebrig>0)bdText("liegen "+uebrig,p.x,p.y+11,{px:7.5,farbe:"#fff",gewicht:"800",box:"rgba(179,38,30,.92)",pad:3});
    else if(uebrig>0)bdText(String(st+1),p.x,p.y+11,{px:8,farbe:"rgba(255,255,255,.85)",gewicht:"800"});
  }
  function bdTiefBall(seite,st,da,liegen){
    const tp=bdTiefPunkt(st), ein=0.9, a=(BD_WINKEL[st]+BD_WINKEL[st+1])/2*Math.PI/180;
    const p=bdPx(seite,tp.wx+ein*Math.cos(a),tp.wy+ein*Math.sin(a));
    ctx.save();
    ctx.fillStyle="rgba(20,24,32,.5)"; ctx.beginPath(); ctx.ellipse(p.x,p.y+2,8,3.2,0,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle="#59677d"; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(p.x,p.y+1); ctx.lineTo(p.x,p.y-9); ctx.stroke();
    ctx.restore();
    if(da)bdBall(p.x,p.y-13,4.6,true);
    if(da&&liegen){ ctx.save(); ctx.strokeStyle="#ff4a3d"; ctx.lineWidth=1.6; ctx.beginPath(); ctx.arc(p.x,p.y-13,6.4,0,Math.PI*2); ctx.stroke(); ctx.restore(); }
    bdText("3",p.x,p.y+10,{px:8,farbe:da&&liegen?"#ff8a80":"#9ec9ff",gewicht:"800"});
  }
  function bdText(txt,x,y,o){
    const k=o||{};
    ctx.save();
    ctx.font=(k.gewicht||"700")+" "+(k.px||11)+"px "+(k.haus?HS_SCHRIFT_HAUS:HS_SCHRIFT_ZAHL);
    ctx.textAlign=k.ausrichtung||"center"; ctx.textBaseline=k.basis||"middle";
    if(k.box){
      const w=ctx.measureText(txt).width+(k.pad||8)*2, h=(k.px||11)+8;
      const bx=k.ausrichtung==="left"?x-(k.pad||8):k.ausrichtung==="right"?x-w+(k.pad||8):x-w/2;
      ctx.fillStyle=k.box; ctx.beginPath();
      if(ctx.roundRect)ctx.roundRect(bx,y-h/2,w,h,4); else ctx.rect(bx,y-h/2,w,h);
      ctx.fill();
      if(k.rand){ ctx.strokeStyle=k.rand; ctx.lineWidth=1.2; ctx.stroke(); }
    }
    ctx.fillStyle=k.farbe||"#fff"; ctx.fillText(txt,x,y);
    ctx.restore();
  }
  // Ball im Flug / im Netz / am Ring, gezeichnet ueber den Figuren (Netz und Ring „vorne“ danach).
  function bdBallFlug(e,tt){
    const F=BK_FIBA, seite=e.seite, z=seite===0?1:-1, kx=bdKorbX(seite), my=H/2, ringZ=F.ringZ;
    const hand=bdPx(seite,e.wx,e.wy);
    if(tt>=e.tRel&&tt<e.tAus){
      const ph=(tt-e.tRel)/Math.max(0.01,e.tAus-e.tRel);
      const gx=hand.x+(kx-hand.x)*ph, gy=hand.y+(my-hand.y)*ph, zz=bkBogenZ(ph,52+Math.hypot(hand.x-kx,hand.y-my)*0.12);
      bdBall(gx,gy-zz,F.ballD/2+0.5,e.art==="money");
      return;
    }
    const d=tt-e.tAus;
    if(d<0||d>0.7)return;
    if(e.tor){
      const zz=d<0.2?ringZ-(d/0.2)*(F.netzTiefe+6):Math.max(6,ringZ-F.netzTiefe-6-(d-0.2)*220);
      bdBall(kx+z*Math.max(0,d-0.2)*14,my+Math.max(0,d-0.2)*10-zz,F.ballD/2+0.5,false);
    } else {
      const p=d/0.7, ab=z*(14+p*52), zz=Math.max(6,ringZ+4-p*p*(ringZ-6)+Math.sin(p*Math.PI)*18);
      bdBall(kx+ab,my+p*18-zz,F.ballD/2+0.5,false);
    }
  }
  function zeichneDreier(){
    if(!BD)return;
    const tt=fsT, f=bdFensterJetzt(tt), R=BD_REGEL, F=BK_FIBA;
    bodenFeldspiel();
    for(const links of [true,false])zeichneKorbAnlage(links,"hinten");
    const wuerfe=f?bdWuerfeVon(f):[];
    const imFenster=f&&tt>=f.ansage-0.01;
    // Ballstaender und tiefe Baelle des laufenden Duells (je Seite mit Schuetze).
    const abgelaufen=f&&tt>=f.start+R.sek;
    if(imFenster)for(const s of f.schuetzen){
      if(!s)continue;
      const mine=wuerfe.filter(e=>e.schuetze===s&&tt>=e.t0);
      for(let st=0;st<R.staender;st++){
        const n=mine.filter(e=>e.stand===st&&e.art!=="tief").length;
        bdStaenderZeichnen(s.side,st,Math.max(0,R.baelle-n),abgelaufen);
        if(st<R.staender-1&&R.tiefNach.includes(st+1))bdTiefBall(s.side,st,!mine.some(e=>e.stand===st&&e.art==="tief"),abgelaufen);
      }
    }
    // Figuren nach Tiefe.
    const alle=[...FSTEAM[0],...FSTEAM[1]].sort((a,b)=>a.y-b.y);
    for(const u of alle){
      const farbe=u.side===0?css("--home"):css("--away");
      const istSch=f&&f.schuetzen.includes(u)&&tt>=f.ansage;
      const amBank=u.y<H/2-F.my*7.6, versatz=amBank&&((FSTEAM[u.side]||[]).indexOf(u)%2===1)?13:0;
      ctx.save(); ctx.globalAlpha=0.25; ctx.fillStyle="#000"; ctx.beginPath(); ctx.ellipse(u.x,u.y+20,13,4,0,0,Math.PI*2); ctx.fill(); ctx.restore();
      if(istSch){ ctx.save(); ctx.strokeStyle=farbe; ctx.lineWidth=2; ctx.globalAlpha=0.85; ctx.beginPath(); ctx.ellipse(u.x,u.y+20,16,5.5,0,0,Math.PI*2); ctx.stroke(); ctx.restore(); }
      // DREIER-COUNTDOWN (07.12.): Gehzyklus = gelaufene Strecke / Schrittlaenge (Weg-Stuetzpunkte, dieselben Zeiten wie die Uhr):
      // ein schneller Laeufer setzt die Beine sichtbar schneller. Nur waehrend des Zeichnens gesetzt, danach wieder entfernt.
      const pz=bdPos(u,tt), laeuftJetzt=Math.hypot(pz.vx,pz.vy)>0.25&&!u.vizArt;
      const aniVorher=u.vizAniPhase, hatteAni=Object.prototype.hasOwnProperty.call(u,"vizAniPhase");
      if(laeuftJetzt)u.vizAniPhase=pz.s/(BD.uhr?BD.uhr.schritt:BD_UHR_KONSTANTE.schritt);
      zeichneSprite(ctx,u,u.x,u.y,true);
      if(laeuftJetzt){ if(hatteAni)u.vizAniPhase=aniVorher; else delete u.vizAniPhase; }
      bdText(u.n,u.x,u.y+34+versatz,{px:8.5,haus:true,gewicht:"400",farbe:"#fff",box:istSch?"rgba(17,24,35,.86)":"rgba(17,24,35,.62)",rand:istSch?farbe:null,pad:4});
    }
    // DREIER-COUNTDOWN (07.12.): Ball in den Haenden vom Aufnehmen bis zum Abwurf (knappe Uhr: Aufnehmen und Zielen sind gebuchte Zeit).
    if(BD.uhr)for(const e of wuerfe){
      if(e.tGriff==null||tt<e.t0||tt>=e.tRel)continue;
      const s=e.schuetze, z=s.side===0?1:-1, a=hsKl((tt-e.t0)/Math.max(0.05,e.tGriff-e.t0),0,1);
      // vom Staender (seitlich, Huefte) in die Wurfhaltung ueber dem Kopf
      bdBall(s.x+z*(10-6*a),s.y-6-24*a,F.ballD/2+0.5,e.art==="money");
    }
    // Baelle im Flug (alle Wuerfe im Zeitfenster).
    for(const e of BD.wuerfe){ if(tt>=e.tRel-0.01&&tt<e.tAus+0.7)bdBallFlug(e,tt); }
    for(const links of [true,false])zeichneKorbAnlage(links,"vorne");
    // Uhr ueber dem Schuetzen (Restzeit, die letzten 5 s rot) und Punkte-Ruf am Korb.
    if(f&&tt>=f.start&&tt<f.ende){
      const rest=f.start+R.sek-tt;
      for(const s of f.schuetzen){
        if(!s)continue;
        // Oben am Rand (Eckstaender am Mannschaftsschild, Bank dahinter) steht die Uhr unter der Figur statt darueber.
        bdText(rest>0?hsKomma(Math.max(0,rest))+" s":"letzter Ball",s.x,s.y<H*0.4?s.y+58:s.y-54,{px:12,box:rest>5?"rgba(17,24,35,.86)":"#b3261e",farbe:"#fff",gewicht:"800",pad:5});
      }
    }
    bdZeichneCountdown(f,tt);
    for(const seite of [0,1]){
      const ruf=BD.wuerfe.filter(e=>e.seite===seite&&tt>=e.tAus&&tt<e.tAus+0.9).slice(-1)[0];
      if(!ruf)continue;
      const kx=bdKorbX(seite);
      bdText(ruf.tor?("+"+ruf.wert):(ruf.p>=0.5?"Ring":"daneben"),kx+(seite===0?1:-1)*50,H/2-F.ringZ-34,
        {px:ruf.tor?19:13,haus:true,gewicht:"400",farbe:ruf.tor?"#ffd76b":"#fff",box:ruf.tor?(ruf.art==="normal"?"rgba(160,22,22,.92)":"rgba(188,120,12,.95)"):"rgba(17,24,35,.85)",pad:7});
    }
    bdZeichneHud(f,tt);
  }
  // ===================================================================================
  // ANZEIGE-ELEMENT „COUNTDOWN“ (07.12., Chris: „knapper counter runter laufen“). EIN abgegrenztes Element, gezeichnet im
  // Mittelkreis zwischen den beiden Halbfeldern (dort steht nie eine Figur: die Schuetzen werfen am eigenen Korb, die Bank sitzt
  // oben). Inhalt: Restzeit gross (unter 10 s mit Zehnteln), Zeitbalken, je Seite „geworfen / 22“ in Teamfarbe; die letzten 5 s rot
  // und pulsierend, danach „ZEIT!“ mit den liegengebliebenen Baellen. Daten nur aus bdUhrStand() (dieselbe Lesesonde
  // `basketballDreierUhrStand` fuer das Arena-HUD des Hosts). Ein anderes HUD kann das Element abschalten:
  // window.__arena.basketballDreierCountdown(false).
  // ===================================================================================
  let BD_COUNTDOWN_AN=true;
  function bdZeichneCountdown(f,tt){
    if(!BD_COUNTDOWN_AN||!f||tt<f.ansage-0.01)return;
    const u=bdUhrStand(f,tt); if(!u)return;
    const cx=W/2, cy=H/2, bw=150, bh=88, x0=cx-bw/2, y0=cy-bh/2;
    const rot=u.laeuft&&u.rest<=5, puls=rot?1+0.07*Math.abs(Math.sin(tt*Math.PI*2)):1;
    ctx.save();
    ctx.fillStyle="rgba(10,13,19,.9)";
    ctx.beginPath(); if(ctx.roundRect)ctx.roundRect(x0,y0,bw,bh,10); else ctx.rect(x0,y0,bw,bh); ctx.fill();
    ctx.strokeStyle=u.abgelaufen?"#e2685f":rot?"#ff4a3d":"rgba(255,255,255,.22)"; ctx.lineWidth=rot||u.abgelaufen?2.4:1.4; ctx.stroke();
    ctx.restore();
    bdText(u.vorStart?"GLEICH GEHT'S LOS":u.abgelaufen?"ZEIT!":"RESTZEIT",cx,y0+10,{px:7.5,farbe:u.abgelaufen?"#ff8a80":"#9aa6b5",gewicht:"800"});
    const zahl=u.vorStart?hsKomma(u.sek,0):u.rest<10?hsKomma(u.rest,1):hsKomma(Math.ceil(u.rest-1e-9),0);
    ctx.save(); ctx.translate(cx,y0+33); ctx.scale(puls,puls);
    bdText(zahl,0,0,{px:31,gewicht:"800",farbe:u.abgelaufen?"#ff6b5f":rot?"#ff4a3d":u.vorStart?"rgba(255,255,255,.55)":"#fff"});
    ctx.restore();
    // Zeitbalken
    const bx=x0+12, bwi=bw-24, by=y0+52;
    ctx.save(); ctx.fillStyle="rgba(255,255,255,.12)"; ctx.fillRect(bx,by,bwi,4);
    ctx.fillStyle=rot||u.abgelaufen?"#ff4a3d":"#e8c25a"; ctx.fillRect(bx,by,bwi*(u.rest/u.sek),4); ctx.restore();
    // Baelle je Seite (Heim links, Gast rechts)
    for(const i of [0,1]){
      const sd=u.seiten[i]; if(!sd)continue;
      const xx=i===0?x0+12:x0+bw-12, aus=i===0?"left":"right";
      const txt=u.abgelaufen&&sd.liegen>0?sd.liegen+" liegen":sd.fertig?"alle "+sd.gesamt:sd.geworfen+"/"+sd.gesamt;
      bdText(txt,xx,y0+68,{ausrichtung:aus,px:9.5,gewicht:"800",farbe:u.abgelaufen&&sd.liegen>0?"#ff8a80":(i===0?css("--home"):css("--away"))});
      bdText("BÄLLE",xx,y0+79,{ausrichtung:aus,px:6.5,farbe:"#9aa6b5",gewicht:"700"});
    }
  }

  // HUD IN DER LEINWAND (unten): je Halbfeld ein Streifen mit allen 22 Baellen des laufenden Duells (Treffer gruen, Moneyball
  // gold umrandet, tiefer Ball blau, Schnellfeuer mit Blitz), in der Mitte Uhr-Ring und Duellstand. Stand (Team-Score / Solo-Duelle),
  // Duell-Leiste und Spielerkarten zeigt das Arena-HUD des Hosts darueber (ArenaHudErlebnis, Lesesonde hudErlebnis).
  function bdZeichneHud(f,tt){
    if(!f)return;
    const R=BD_REGEL, y0=H-52, h=46;
    const reihe=[]; for(let st=0;st<R.staender;st++){ for(let b=0;b<R.baelle;b++)reihe.push({st,b,art:b===R.baelle-1?"money":"normal"}); if(st<R.staender-1&&R.tiefNach.includes(st+1))reihe.push({st,b:R.baelle,art:"tief"}); }
    const bw=11.5, gap=2, gesamt=reihe.length*(bw+gap)-gap+(R.staender-1)*5;
    const wuerfe=bdWuerfeVon(f);
    const lauft=tt>=f.start, rest=lauft?Math.max(0,f.start+R.sek-tt):R.sek;
    for(const seite of [0,1]){
      const s=f.schuetzen[seite]; if(!s)continue;
      const bx0=seite===0?W*0.065:W*0.935-gesamt-24, bx1=bx0+gesamt+24;
      ctx.save(); ctx.fillStyle="rgba(13,17,24,.88)";
      if(ctx.roundRect){ ctx.beginPath(); ctx.roundRect(bx0,y0,bx1-bx0,h,7); ctx.fill(); } else ctx.fillRect(bx0,y0,bx1-bx0,h);
      ctx.strokeStyle="rgba(255,255,255,.12)"; ctx.lineWidth=1; ctx.stroke(); ctx.restore();
      const imD=wuerfe.filter(e=>e.schuetze===s&&tt>=e.tAus);
      const pDuell=imD.reduce((a,e)=>a+(e.tor?e.wert:0),0);
      const nLiegen=tt>=f.start+R.sek?reihe.length-wuerfe.filter(e=>e.schuetze===s).length:0;
      bdText(s.n+"  ·  "+pDuell+" P  ·  "+imD.filter(e=>e.tor).length+"/"+imD.length+" Treffer"+(nLiegen>0?"  ·  "+nLiegen+" liegen":""),bx0+12,y0+10,{ausrichtung:"left",px:10.5,farbe:"#fff",gewicht:"700"});
      let x=bx0+12, lastSt=0;
      for(const c of reihe){
        if(c.st!==lastSt){ x+=5; lastSt=c.st; }
        const e=wuerfe.find(w=>w.schuetze===s&&w.stand===c.st&&((c.art==="tief"&&w.art==="tief")||(c.art!=="tief"&&w.art!=="tief"&&w.idx===c.b)));
        const fertig=e&&tt>=e.tAus, unterwegs=e&&tt>=e.tRel&&!fertig;
        // DREIER-COUNTDOWN (07.12.): nach Ablauf der Uhr ist ein nie geworfener Ball „liegen geblieben“ (rot, Strich).
        const liegen=!e&&tt>=f.start+R.sek;
        ctx.save();
        ctx.fillStyle=fertig?(e.tor?"rgba(46,160,67,.55)":"rgba(255,255,255,.10)"):unterwegs?"rgba(255,255,255,.30)":liegen?"rgba(179,38,30,.55)":"rgba(255,255,255,.05)";
        ctx.fillRect(x,y0+19,bw,20);
        if(liegen){ ctx.strokeStyle="#ff8a80"; ctx.lineWidth=1.4; ctx.beginPath(); ctx.moveTo(x+2.5,y0+29); ctx.lineTo(x+bw-2.5,y0+29); ctx.stroke(); }
        if(c.art==="money"){ ctx.strokeStyle="#f2c24a"; ctx.lineWidth=1.3; ctx.strokeRect(x+0.5,y0+19.5,bw-1,19); }
        else if(c.art==="tief"){ ctx.strokeStyle="#6fb4ff"; ctx.lineWidth=1.3; ctx.strokeRect(x+0.5,y0+19.5,bw-1,19); }
        ctx.restore();
        if(fertig){
          bdText(e.tor?(c.art==="normal"?"1":String(e.wert)):"×",x+bw/2,y0+26,{px:9,gewicht:"800",farbe:e.tor?"#7ee08a":"#9aa6b5"});
          ctx.save(); ctx.fillStyle="#5fb3ff"; ctx.fillRect(x+1.5,y0+34,(bw-3)*Math.min(1,e.p/0.7),2.6); ctx.restore();
          if(e.schnell){ ctx.save(); ctx.fillStyle="#f2c94c"; ctx.fillRect(x+bw-4.5,y0+20.5,3,3); ctx.restore(); }
        }
        x+=bw+gap;
      }
    }
    // Mitte: Uhr-Ring, Duellstand. Seit dem grossen Countdown im Mittelkreis (07.12.) nur noch, wenn der abgeschaltet ist.
    const cx=W/2, cy=y0+h/2, farbeUhr=rest>5?"#e8c25a":"#e2685f";
    const ft=bdFensterText(f);
    bdText((ft.kopf+(ft.durchgang?" · "+ft.durchgang:"")).toUpperCase(),cx,y0-9,{px:9,farbe:"#fff",gewicht:"800",box:"rgba(13,17,24,.8)",pad:6});
    if(BD_COUNTDOWN_AN)return;
    ctx.save();
    ctx.fillStyle="rgba(13,17,24,.88)"; ctx.beginPath(); ctx.arc(cx,cy,25,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle="rgba(255,255,255,.14)"; ctx.lineWidth=4; ctx.beginPath(); ctx.arc(cx,cy,21,0,Math.PI*2); ctx.stroke();
    ctx.strokeStyle=farbeUhr; ctx.beginPath(); ctx.arc(cx,cy,21,-Math.PI/2,-Math.PI/2+Math.PI*2*(rest/R.sek)); ctx.stroke();
    ctx.restore();
    bdText(hsKomma(rest,0),cx,cy-1,{px:15,gewicht:"800",farbe:"#fff"});
    bdText("SEK",cx,cy+11,{px:6.5,farbe:"#9aa6b5"});
  }
  // Kopfzeile der Motor-Seite (#score/#clock/#phase) und Endstand. Gezeigt = gebucht: der Stand ist bdSeiten().
  function bdUpdateHud(){
    const f=bdFensterJetzt(fsT), R=BD_REGEL;
    const clock=document.getElementById("clock");
    if(clock){
      const lauf=f&&fsT>=f.start&&fsT<f.ende;
      clock.textContent=done?"Dreier-Shootout · Ende":f?(bdFensterText(f).kopf+(lauf?" · "+hsKomma(Math.max(0,f.start+R.sek-fsT))+" s":" · Ansage")):"Dreier-Shootout";
    }
    const ph=document.getElementById("phase"); if(ph)ph.textContent=done?"beendet":(running?"läuft":"bereit");
    if(done){ const pl=document.getElementById("play"); if(pl)pl.textContent="Vorbei"; }
    const st=fsStand();
    const sc=document.getElementById("score");
    if(sc)sc.textContent=st.text+(BD.wertung==="solo"?" (Punkte "+BD.punkte[0]+" : "+BD.punkte[1]+")":"");
    const m=Math.max(1,st.a,st.b);
    const tl=document.getElementById("thpL"), tr=document.getElementById("thpR");
    if(tl)tl.style.width=(st.a/m*100)+"%"; if(tr)tr.style.width=(st.b/m*100)+"%";
    const sd=document.querySelector(".hpbars .sd");
    if(sd)sd.textContent="Basketball · Dreier-Shootout · "+WM_TEXT[BD.wertung];
    const kls=document.getElementById("klsuffix"); if(kls)kls.textContent=BD.wertung==="solo"?"Duelle":"Punkte";
    document.querySelectorAll(".scoreline .tname em").forEach(e=>{
      if(e.dataset.origHtml===undefined)e.dataset.origHtml=e.innerHTML;
      e.innerHTML=e.dataset.origHtml
        .replace(/\s*·\s*<span id="alive[LR]">\d+<\/span>\s*im Kampf/,"")
        .replace(/<span id="alive[LR]">\d+<\/span>\s*im Kampf\s*·\s*/,"");});
    try{ renderWertungTabelle(); }catch(e){}
    try{ renderKader(); }catch(e){}
    try{ aktualisiereBbug(); }catch(e){}
    if(done&&!fsEndeGemeldet){
      fsEndeGemeldet=true;
      endstandVormerken(renderEndstandFeldspiel,fsSieger());
    }
    endstandNachlaufPruefen();
  }
  // Live-Tabelle und Endstand: jede Zahl aus BD.zahl (dieselben Zaehler wie der Spielerwert, gezeigt = gebucht).
  function WERTUNG_BASKETBALL_DREIER(){
    const zeilen=()=>[...FSTEAM[0],...FSTEAM[1]].map(u=>({n:u.n,side:u.side,raus:false,eig:u.eig,u,torwart:false,
      z:BD.zahl.get(u)||{},imp:feldspielWert(u,"basketball")}));
    return {namen:"Spieler", zeilen, sortierung:(a,b)=>b.imp-a.imp,
      spalten:[
        {id:"pkt", kopf:"Pkt", top:true, titel:"Treffer-Punkte (Ballwert 1, Moneyball 2, tiefer Ball 3) -- das zählt für das Ergebnis", wert:z=>z.z.punkte||0},
        {id:"wue", kopf:"Wü", titel:"Würfe", wert:z=>z.z.wuerfe||null},
        {id:"tr", kopf:"Tr", titel:"Treffer", wert:z=>z.z.treffer||null},
        {id:"trp", kopf:"Tr%", titel:"Trefferquote", wert:z=>z.z.wuerfe?Math.round(z.z.treffer/z.z.wuerfe*100):null, fmt:v=>v+"%"},
        {id:"gue", kopf:"Güte", top:true, titel:"Wurfgüte: erwartete Punkte aus der Trefferchance jedes Wurfs (glatt durch / Ring / daneben) -- fließt in den Spielerwert, nicht ins Ergebnis", wert:z=>z.z.xp||null, fmt:v=>v.toFixed(1)},
        {id:"mb", kopf:"MB", titel:"Moneyball: Treffer / Versuche", wert:z=>z.z.money?(z.z.moneyT+"/"+z.z.money):null},
        {id:"tf", kopf:"3er", titel:"tiefe Bälle (3 Punkte): Treffer / Versuche", wert:z=>z.z.tief?(z.z.tiefT+"/"+z.z.tief):null},
        {id:"sf", kopf:"SF", titel:"Schnellfeuer (Nebenweg): Würfe mit kurzer Auslösezeit", wert:z=>z.z.schnell||null},
        {id:"imp", kopf:"Imp", titel:"Spielerwert der Buchung: ¼ Treffer-Punkte + ¾ Wurfgüte", wert:z=>z.imp||null, fmt:v=>v.toFixed(1)},
        {id:"eig", kopf:"Eig", wert:z=>z.eig?Math.round(z.eig):null}],
      fuss:"Dreier-Shootout: fünf Ständer, je vier Bälle (der letzte, der Moneyball, zählt 2), dazu zwei tiefe Bälle zu 3 Punkten, 30 Sekunden je Duell. Das Ergebnis zählt nur die Treffer-Punkte; „Imp“ = ¼ Treffer-Punkte + ¾ Wurfgüte."};
  }

  // ===================================================================================
  // SONDEN BASKETBALL (Phase 2 Schritt 3, 06.12.): die Mess- und Lesesonden dieser Disziplin aus
  // `window.__arena`, vorher im Objektliteral in 90-03-sonden-export-bootstrap.js. Rumpf jeder Eigenschaft
  // unveraendert. Aufgerufen wird die Funktion nur an EINER Stelle: 90-03 mischt ihr Objekt mit `...sondenBasketball()`
  // in das window.__arena-Literal (am Ende der IIFE, alle Namen sind dann initialisiert). Dieselben Schluessel,
  // dieselben Funktionen (Waechter tests/arena-sonden-schluessel.test.ts).
  function sondenBasketball(){ return {
    // EFFEKT-/TON-MODUL: Synth-Ton an/aus (gemerkt), gibt den Zustand zurueck.
    bkSynthTon:(an)=>{ if(an!=null){ bkSynthAn=!!an; try{ localStorage.setItem("bkSynthTon",bkSynthAn?"1":"0"); }catch(e){} } return bkSynthAn; },
    basketballProbe:(opt)=>feldspielProbe("basketball",opt),
    // MESSWERKZEUG (Bedraengnis-Bugfix-Runde, 26.08.): spielt EIN komplettes
    // Basketballspiel headless durch (kein Rendering, feste 1/60-Ticks statt
    // Zeit-Dehnung, exakt das Muster von diagPositionen direkt darueber) und liefert das
    // rohe fsZuege()-Ereignisprotokoll zurueck — read-only wie diagPositionen/fsZuege
    // daneben, damit sich FG% nach Deckerabstand/Doppeln ueber viele Spiele auswerten
    // laesst (s. Bericht), ohne die UI zu bedienen.
    // ABNAHME DES FOKUS-DOPPELNS (29.08.): optional der Name eines GEGNERISCHEN
    // Spielers, der vor dem ersten Tick als fsLive.fokusZiel gesetzt wird — dieselbe
    // eine Zustandsvariable, die auch der Klick in der UI setzt, nur ohne UI.
    // SEIT DEM 06.09.-ANSCHLUSS NICHT MEHR DIE "KEIN FOKUS"-KONTROLLE: ohne das Argument
    // greift jetzt die automatische Vorgabe (berechneFokusAuto, staerkster Feldspieler
    // des Gegners je Viertel) wie in jedem echten Ligaspiel — der Durchlauf ist NICHT
    // mehr zeichenweise der von vorher. Ein garantierter Nie-Fokus-Lauf steht als
    // `window.__arena.spieleBasketballOhneFokus(saat)` daneben (s. dort).
    //
    // SEIT DER VERALLGEMEINERUNG (Plan 1.2 Punkt 2) ist das hier ein ALIAS auf
    // spieleDisziplin("basketball", ...) — Aufbau, Fokus-Ziel, Boxscore und Aufraeumen
    // laufen fuer alle 20 Disziplinen durch denselben Code. Rueckgabe unveraendert das
    // rohe fsZuege-Protokoll (nicht das Ergebnis-Objekt von spiele()), und der Zustand
    // bleibt wie bisher nach dem Lauf stehen — beides, damit bestehende Aufrufer nichts
    // merken. (Einziger Unterschied im Hinterlassenen: `disc` steht danach auf
    // "basketball", weil das jetzt M.vorher() mitsetzt statt nur `feldspielDisc` wie der
    // alte Aufruf. Auf den Spielverlauf hat das nachweislich keinen Einfluss — das
    // Protokoll bei Saat 1337 ist byte-identisch zum Stand davor.)
    //
    // VERALTETER TICK-DECKEL GERAEUMT (01.09., die eigene Runde, die der Umbau-Kommentar
    // hier angekuendigt hatte): dieser Aufruf brachte seine historische Laufschleife als
    // `opt.lauf` mit — `while(!done && fsT<SPIELDAUER_BASKETBALL+5 && guard<20000)`. Der
    // Deckel `guard<20000` sind 20000 Ticks a 1/60 s, also 333 s Simulationszeit; ein
    // Spiel dauert seit der Viertel-Umstellung auf 4 x 1:30 aber SPIELDAUER_BASKETBALL
    // = 360 s (s. dort). Der Deckel griff damit VOR dem Schlusspfiff und schnitt jedem
    // headless gespielten Spiel die letzten ~27 s ab — bei Saat 1337 waren das 166 statt
    // 183 Ereignisse. Beim Umbau auf spieleDisziplin() blieb er bewusst wortgleich
    // stehen, damit jener Umbau ein reiner Struktur-Umbau blieb; jetzt faellt er weg und
    // dieser Hook nimmt wie alle anderen Aufrufer M.lauf(). Kein Endlosschleifen-Risiko:
    // MOTOREN[fd].lauf() hat eine eigene Obergrenze (Budget SPIELDAUER_BASKETBALL + 60 s
    // Reserve fuer die Freiwurf-Standphasen, s. der Opus-Review-Fund dort), also
    // hoechstens 25200 Ticks statt der 20000 hier — nur eben oberhalb der Spieldauer
    // statt darunter.
    spieleBasketball:(saat,fokusName)=>spieleDisziplin("basketball",saat,{fokusName,zustandBehalten:true}).protokoll,
    // Garantiertes Nie-Doppeln (06.09.-Anschluss): seit die automatische Vorgabe
    // (berechneFokusAuto) jedes Spiel ohne `fokusName` trifft, ist `spieleBasketball(saat)`
    // KEIN "kein Fokus"-Referenzlauf mehr — wer den braucht (Vorher/Nachher-Vergleich der
    // Fokus-Mechanik selbst), nutzt diesen Einstiegspunkt.
    spieleBasketballOhneFokus:(saat)=>spieleDisziplin("basketball",saat,{fokusAus:true,zustandBehalten:true}).protokoll,
    // B2a (07.10.): read-only Einblick in den Freiwurf-Kanal fuer
    // scripts/verify-basketball-freiwurf-paket-07-10.mjs — Mischung, Band und die Formel
    // selbst (kein rr(), kein Zustand). `chance(w)` rechnet fuer einen Kanalwert w.
    freiwurfKanal:()=>({kanal:{...FREIWURF_KANAL},band:[FW_MIN,FW_MAX],
      chance:(w)=>freiwurfChance({ftWert:w}),
      chanceOhneKanal:(abschluss)=>freiwurfChance({ftWert:null,ABSCHLUSS:abschluss})}),
    basketballPuste:(r)=>{
      const vorher={...BB_PUSTE};
      BB_PUSTE_EXPLIZIT=r!=null;
      if(r==="alt")BB_PUSTE={...BB_PUSTE_KONSTANTE,an:false};
      else if(r&&typeof r==="object")BB_PUSTE={...BB_PUSTE_KONSTANTE,...r};
      else BB_PUSTE={...BB_PUSTE_KONSTANTE};
      return vorher;
    },
    // BASKETBALL-REGEL "DEFENSE" (28.11.) -- MESSHEBEL, Muster `basketballPuste`: `basketballRegel("puste"|"defense"|obj|null)`.
    // "puste" = Rueckweg (Regel vom 22.11. ohne Defense), Objekt = Rezept-Ueberschreibung (flach, `antiz`/`lage` werden
    // gemischt), null = Spielkonstante bzw. Kader-Umschlag. Liefert den vorherigen Stand zurueck.
    basketballRegel:(r)=>{
      const vorher={...BB_REGEL,explizit:BB_REGEL_EXPLIZIT};
      BB_REGEL_EXPLIZIT=r!=null;
      const basis={...BB_REGEL_KONSTANTE,antiz:{...BB_REGEL_KONSTANTE.antiz},lage:{...BB_REGEL_KONSTANTE.lage}};
      if(r==="puste"||r==="alt"||r==="aus")BB_REGEL={...basis,an:false};
      else if(r&&typeof r==="object")BB_REGEL={...basis,...r,antiz:{...basis.antiz,...(r.antiz||{})},lage:{...basis.lage,...(r.lage||{})}};
      else BB_REGEL=basis;
      return vorher;
    },
    basketballRegelKonstante:()=>JSON.parse(JSON.stringify(BB_REGEL_KONSTANTE)),
    // BASKETBALL-REGEL "RANG" (07.12.) -- MESSHEBEL, Muster `basketballRegel`: `basketballRang("aus"|"defense"|obj|null)`.
    // "aus"/"defense" = Rueckweg (Defense-Regel vom 28.11. ohne das Paket), Objekt = Ueberschreibung (flach), null = Spielkonstante
    // bzw. Kader-Umschlag. Liefert den vorherigen Stand zurueck.
    basketballRang:(r)=>{
      const vorher={...BB_RANG,explizit:BB_RANG_EXPLIZIT};
      BB_RANG_EXPLIZIT=r!=null;
      if(r==="aus"||r==="defense"||r==="alt")BB_RANG={...BB_RANG_KONSTANTE,an:false};
      else if(r&&typeof r==="object")BB_RANG={...BB_RANG_KONSTANTE,...r};
      else BB_RANG={...BB_RANG_KONSTANTE};
      return vorher;
    },
    basketballRangKonstante:()=>({...BB_RANG_KONSTANTE}),
    // BASKETBALL-DREIER-SHOOTOUT (29.11.) -- MESSHEBEL, Muster `hockeyModus`: `basketballFormat("dreier"|"standard"|obj|null)`.
    // "dreier" = der Dreier-Shootout fuer jedes Basketballspiel, "standard" = das Feldspiel, Objekt = Dreier-Shootout mit
    // Konstanten-Ueberschreibung (flach; `rezept`, `kanal`, `durchgaenge` werden gemischt; `wertung:"team"|"solo"` waehlt den
    // Wertungsmodus; `jeSeite` die Kadergroesse der Anzeige), null = Kader-Umschlag (`formatByDisciplineId.basketballFormat`).
    // Liefert den vorherigen Stand zurueck. Baut neu auf, wenn Basketball gerade gezeigt wird (Sichtpruefung).
    // DREIER-COUNTDOWN (07.12.): "dreier-knapp" bzw. ein Objekt mit `uhr` ("knapp" | "alt" | {Konstanten der knappen Uhr}) schalten
    // die knappe Uhr mit; jeder andere Aufruf setzt sie auf den Umschlag zurueck (null), damit "dreier" immer der Ablauf vom 29.11. ist.
    basketballFormat:(m)=>{
      const vorher={explizit:BD_EXPLIZIT,wertung:BD_WM_EXPLIZIT,regel:bdKopie(BD_REGEL),uhr:BD_UHR_EXPLIZIT};
      const basis=bdKopie(BD_KONSTANTE);
      BD_WM_EXPLIZIT=null; BD_UHR_EXPLIZIT=null; BD_UHR_REGEL=bdKopie(BD_UHR_KONSTANTE);
      if(m==null){ BD_EXPLIZIT=null; BD_REGEL=basis; if(BD_JE_SEITE_VORHER!=null){ FELDSPIEL_ART.basketball.jeSeite=BD_JE_SEITE_VORHER; BD_JE_SEITE_VORHER=null; } }
      else if(m==="standard"||m==="feld"||m==="aus"){ BD_EXPLIZIT="standard"; BD_REGEL=basis; }
      else if(m==="dreier"){ BD_EXPLIZIT="dreier"; BD_REGEL=basis; }
      else if(m==="dreier-knapp"){ BD_EXPLIZIT="dreier"; BD_REGEL=basis; BD_UHR_EXPLIZIT="knapp"; }
      else if(typeof m==="object"){
        BD_EXPLIZIT="dreier";
        const o=bdKopie(m); const w=o.wertung; delete o.wertung;
        const uhr=o.uhr; delete o.uhr;
        if(uhr==="knapp"||uhr==="alt")BD_UHR_EXPLIZIT=uhr;
        else if(uhr&&typeof uhr==="object"){ BD_UHR_EXPLIZIT="knapp"; BD_UHR_REGEL={...bdKopie(BD_UHR_KONSTANTE),...uhr}; }
        if(o.jeSeite){ if(BD_JE_SEITE_VORHER==null)BD_JE_SEITE_VORHER=FELDSPIEL_ART.basketball.jeSeite; FELDSPIEL_ART.basketball.jeSeite=o.jeSeite; } delete o.jeSeite;
        BD_REGEL={...basis,...o,rezept:{...basis.rezept,...(o.rezept||{})},kanal:{...basis.kanal,...(o.kanal||{})},durchgaenge:{...basis.durchgaenge,...(o.durchgaenge||{})}};
        if(w==="team"||w==="solo")BD_WM_EXPLIZIT=w;
      }
      if(disc==="basketball"&&!running&&!(typeof sondenAktiv!=="undefined"&&sondenAktiv)){ try{ reset(); }catch(e){} }
      return vorher;
    },
    basketballFormatKonstante:()=>bdKopie(BD_KONSTANTE),
    // DREIER-COUNTDOWN (07.12.): Messhebel der knappen Uhr allein ("knapp" | "alt" | null = Umschlag | {Konstanten}); gibt den
    // vorherigen Zustand zurueck. basketballFormat(...) setzt ihn zurueck -- also NACH basketballFormat aufrufen.
    basketballDreierUhr:(m)=>{
      const vorher={explizit:BD_UHR_EXPLIZIT,regel:bdKopie(BD_UHR_REGEL)};
      if(m==null){ BD_UHR_EXPLIZIT=null; BD_UHR_REGEL=bdKopie(BD_UHR_KONSTANTE); }
      else if(m==="knapp"||m==="alt"){ BD_UHR_EXPLIZIT=m; BD_UHR_REGEL=bdKopie(BD_UHR_KONSTANTE); }
      else if(typeof m==="object"){ BD_UHR_EXPLIZIT="knapp"; BD_UHR_REGEL={...bdKopie(BD_UHR_KONSTANTE),...bdKopie(m)}; }
      if(disc==="basketball"&&!running&&!(typeof sondenAktiv!=="undefined"&&sondenAktiv)){ try{ reset(); }catch(e){} }
      return vorher;
    },
    basketballDreierUhrKonstante:()=>bdKopie(BD_UHR_KONSTANTE),
    // Lesesonde des Countdowns (07.12.) fuer das Arena-HUD des Hosts: Restzeit, Baelle je Seite (geworfen / gesamt / liegen), knapp ja/nein.
    basketballDreierUhrStand:()=>BD?bdUhrStand(bdFensterJetzt(fsT),fsT):null,
    // Anzeige-Schalter des Countdown-Elements im Mittelkreis (true/false), gibt den Zustand zurueck. Reine Anzeige.
    basketballDreierCountdown:(an)=>{ if(an!=null)BD_COUNTDOWN_AN=!!an; return BD_COUNTDOWN_AN; },
    // Lesesonde fuer Tests und Sichtpruefung: Duelle, Wuerfe, Zaehler, Stand (gezeigt = gebucht). Read-only.
    basketballDreierStand:()=>BD?{dauer:BD.dauer,n:BD.n,wertung:BD.wertung,t:fsT,done,seiten:bdSeiten(),punkte:[BD.punkte[0],BD.punkte[1]],
      fenster:BD.fenster.map(f=>({nr:f.nr,durchgang:f.durchgang,index:f.index,schuetzen:f.schuetzen.map(u=>u?u.n:null),ansage:+f.ansage.toFixed(3),start:+f.start.toFixed(3),ende:+f.ende.toFixed(3)})),
      wuerfe:BD.wuerfe.map(e=>({fenster:e.fenster,seite:e.seite,schuetze:e.schuetze.n,art:e.art,stand:e.stand,idx:e.idx,wert:e.wert,p:+e.p.toFixed(4),tor:e.tor,schnell:e.schnell,heiss:e.heiss,tRel:+e.tRel.toFixed(3),tAus:+e.tAus.toFixed(3)})),
      spieler:[...FSTEAM[0],...FSTEAM[1]].map(u=>({n:u.n,seite:u.side,eig:u.eig,...(BD.zahl.get(u)||{}),wert:bdWert(u),teile:bdWertTeile(u)})),
      duelle:bdDuelle().map(d=>({art:d.art,i:d.i,a:d.a.n,b:d.b.n,stand:d.stand,fertig:d.fertig}))}:null,
    // Bewegungs-Sonde (Sichtpruefung, Muster hockeyShootoutBewegung): spielt einen Dreier-Shootout und zaehlt Spruenge je Tick
    // ueber `sprungPx`, Zittern (Richtungsumkehr > 150 Grad) und Stapeln (zwei Figuren naeher als 10 px). Read-only.
    basketballDreierBewegung:(saat,jeSeite,sprungPx)=>{
      const M=MOTOREN.basketball; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      const art=FELDSPIEL_ART.basketball, alt=art.jeSeite, exAlt=BD_EXPLIZIT;
      try{
        BD_EXPLIZIT="dreier"; feldspielDisc="basketball"; if(jeSeite)art.jeSeite=jeSeite; bauFeldspiel(saat||1337); art.jeSeite=alt;
        const SP=sprungPx||14, alle=[...FSTEAM[0],...FSTEAM[1]];
        const z=new Map(alle.map(u=>[u,{x:u.x,y:u.y,vx:0,vy:0,spruenge:0,maxSchritt:0,zittern:0}]));
        let stapel=0, ticks=0, guard=0;
        while(!done&&guard<80000){
          stepFeldspiel(1/60); guard++; ticks++;
          for(const u of alle){
            const q=z.get(u), dx=u.x-q.x, dy=u.y-q.y, d=Math.hypot(dx,dy);
            q.x=u.x; q.y=u.y;
            if(d>SP)q.spruenge++; else if(d>q.maxSchritt)q.maxSchritt=d;
            if(d>0.5&&Math.hypot(q.vx,q.vy)>0.5){ const c=(dx*q.vx+dy*q.vy)/(d*Math.hypot(q.vx,q.vy)); if(c<-0.866)q.zittern++; }
            if(d>0.5){ q.vx=dx; q.vy=dy; }
          }
          for(let i=0;i<alle.length;i++)for(let j=i+1;j<alle.length;j++)if(Math.hypot(alle[i].x-alle[j].x,alle[i].y-alle[j].y)<10)stapel++;
        }
        return {ticks,dauer:+fsT.toFixed(2),stapel,spieler:alle.map(u=>({n:u.n,seite:u.side,...z.get(u),x:undefined,y:undefined,vx:undefined,vy:undefined}))};
      } finally { BD_EXPLIZIT=exAlt; art.jeSeite=alt; M.zurueck(g); }
    },
    // STUFE 0 / GEZEIGT = GEBUCHT (28.11.): die Defense-Zahlen des Boxscores (aus den Ereignissen) neben den gebuchten
    // Summen je Spieler (WeakMap, die feldspielWert liest) fuer das zuletzt gespielte Basketball-Spiel.
    basketballDefenseStand:()=>{
      const b=bbDefBisher();
      return {regel:bbR?"defense":"puste",team:b.team,
        spieler:[...FSTEAM[0],...FSTEAM[1]].map(u=>{ const e=b.spieler.get(u.id)||{}; const d=BB_DEF.get(u)||{};
          return {n:u.n,seite:u.side,slotId:u.slotId,eig:u.eig,wert:feldspielWert(u,"basketball"),
            gest:e.gest||0,stops:e.stops||0,dfgV:e.dfgV||0,dfgT:e.dfgT||0,oreb:e.oreb||0,dreb:e.dreb||0,p3V:e.p3V||0,p3T:e.p3T||0,
            offFoulGez:e.offFoulGez||0,xstopEreignis:e.xstop||0,
            xstopGebucht:d.xstop||0,offFoulGebucht:d.offFoulGez||0,abgefaelscht:d.abgefaelscht||0,antiz:d.antiz||0}; })};
    },
  }; }


