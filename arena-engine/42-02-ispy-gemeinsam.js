  // ================== I-SPY GEMEINSAM (27.12.): EIN RAETSEL, ALLE DUERFEN RAN ==================
  // Chris 27.12.: "du hast eine gelbe und eine blaue, aber das ist gar nicht so. Ich will jedes Asset quasi so, dass es das
  // nicht einfach dupliziert gibt, sondern jeder kann an jedes Asset." Dazu: zu zweit an einem Raetsel, abbrechen, und ein
  // anderer (auch der Gegner) macht die halbfertige Truhe fertig. Regel: docs/regeln/ispy-gemeinsam.md. Werte:
  // ISPY_GEMEINSAM (40-17). Gilt nur zusammen mit der ruhigen Schatzsuche (ispyRuhe) und dem Umschlag
  // `formatByDisciplineId.ispyGemeinsam="an"`; ohne ihn rechnet 42-01 Zeichen fuer Zeichen wie bisher.
  //  - Ein Raum je Halle. An einem Raetsel arbeitet nur EIN Team, hoechstens zu zweit (der Zweite bringt 60 % Tempo).
  //  - Der Fortschritt gehoert dem Raetsel: wer geht, laesst ihn liegen.
  //  - Punkte: `arbeit` des Werts steckt in der Arbeit, der Rest im Oeffnen. Was man erarbeitet hat, bleibt einem (`dieb` 0).
  //    Bis Hallenende liegengeblieben: `liegen` der Vorarbeit.
  //  - Fehlversuch kostet Zeit, kein Guthaben (`spur` 1): Balken auf `rueckfall`; die schon bezahlte Strecke (t.marke) zahlt
  //    nicht noch einmal. Nach `aufgebenNach` Fehlversuchen gibt man auf.
  let ISPY_GEMEINSAM_SPIEL=false;
  // Bilanz des letzten gebauten Spiels (nur Sonden und spaetere Anzeige, nie Wertung).
  let ISPY_GEMEINSAM_BILANZ=null;
  // NUR BILD (I2, liest 46-15): je Rundenzeile der Stand des Raetsels NACH diesem Zug -- Guthaben je Team (Anteil am Aufwand),
  // wer daran gearbeitet hat, Balken und offen/zu, und welche Stufe nach dem Oeffnen folgt. Keine Rechnung liest das.
  const ISPY_G_BILD=new WeakMap();

  // ----- ANSCHLUSSSTELLEN fuer Stoeren, Beschuetzen und Pruegeln (Pakete I3 bis I5). -----
  // Gefuellt aus dem Dirty-Sport-Baustein (42-03); ohne die Regel ist `ctx.ds` leer, beide tun nichts und ziehen keinen Zufall.
  // Das alte Schubsen am Doppelmoebel (ispyV2Kontakt) gibt es hier nicht, weil nie beide Teams am selben Raetsel stehen.
  // Je Spieler VOR der Raetselwahl: liefert einen Eingriff (Stoeren oder Beschuetzen, dann raetselt er diesen Zug nicht) oder null.
  function ispyEingriffWaehle(u,ctx,tick){ return ispyDsWaehle(ctx.ds,u); }
  // Nach allen Wahlen, VOR dem Fortschritt: darf je Plan-Eintrag `mult` (Zeitverlust) und am Zustand `verdraengt` setzen.
  function ispyEingriffAnwenden(ctx,plan,tick){ ispyDsAnwenden(ctx.ds,ctx.alle,plan,tick); }

  // Wert eines Raetsels unter dieser Regel (auch fuer Anzeigen: ausserhalb der Regel der normale Punktwert).
  function ispyPunkte(stufe){ return (ISPY_PUNKTWERT[stufe]||ISPY_PUNKTWERT[1])*(ISPY_GEMEINSAM_SPIEL?ISPY_GEMEINSAM.punktFaktor:1); }
  // ZEICHEN ("Die Zeichen sind das Tempo"): je Spieler und Raetsel ein Zustand, der `zDauer` Zuege haelt (normal: 1 Zug).
  // `wz` ist eine eigene Zufallszahl je Spieler und Zug. Liefert den Tempofaktor und merkt das Zeichen an der Plan-Zeile.
  function ispyGZeichen(x,t,tick,bilanz){
    const G=ISPY_GEMEINSAM, z=ispyZ(x.u);
    if(z.zBis==null||tick>=z.zBis||z.zIdx!==t.idx||z.zNr!==t.nr){
      const q=(ispyKEff(x.u,x.weg.skill)-G.zMitte)/100*G.zKoennen;
      z.zArt=x.wz<G.zPFrage-q?"frage":(x.wz>1-G.zP-q?"ruf":null);
      z.zBis=tick+(z.zArt?G.zDauer:1); z.zIdx=t.idx; z.zNr=t.nr;
      if(z.zArt)bilanz[z.zArt]++;
    }
    x.zeichen=z.zArt||undefined;
    return z.zArt==="frage"?G.zLangsam:z.zArt==="ruf"?G.zSchnell:1;
  }
  // Zeichen zu zweit: der Helfer traegt keines, und wer Hilfe hat, bekommt kein neues Fragezeichen (ein laufendes loest sich).
  // Hatte der Helfer an dieser Truhe selbst das Fragezeichen (ein Staerkerer `fuehrt` jetzt), steht `geloest` in SEINER Zeile.
  function ispyGZeichenPaar(x,t,tick,bilanz,istHelfer,mit,fuehrt){
    const z=ispyZ(x.u), alt=z.zArt==="frage";
    if(istHelfer){ if(ispyZeichenVon(x.u,t,tick)==="frage"){ x.geloest=fuehrt.u.n; bilanz.geloest++; } z.zArt=null; z.zBis=null; return 1; }
    const f=ispyGZeichen(x,t,tick,bilanz);
    if(mit&&!alt&&z.zArt==="frage"){ z.zArt=null; x.zeichen=undefined; bilanz.frage--; return 1; }
    return f;
  }
  // HILFERUF: um wie viel ein Fragezeichen des Kollegen `mit` an der Truhe `t` den Wert fuer `u` hebt (0 = hoert ihn nicht).
  // Charakter entscheidet: erst ab TEAMGEIST `rufMitte`, je mehr desto eher; je naeher, desto eher.
  function ispyGRuf(u,z,mit,t,tick,truhen,staerke){
    if(!mit||ispyZeichenVon(mit,t,tick)!=="frage")return 0;
    const G=ISPY_GEMEINSAM, von=z.idx==null?null:truhen.find(q=>q.idx===z.idx), weit=von?Math.abs(von.x-t.x):0.5;
    return staerke*Math.max(0,(u.TEAMGEIST-G.rufMitte)/G.rufSpann)*Math.max(0,1-weit*G.rufWeit);
  }
  // ABFRAGE (auch fuer Stoeren und Klauen): welches Zeichen hat `u` gerade an der Truhe `t`? "frage", "ruf" oder null.
  // `tick<=zBis`: auch das Zeichen des letzten Zuges zaehlt noch ("seit dem letzten Zug").
  function ispyZeichenVon(u,t,tick){ const z=ispyZ(u); return z.zArt&&z.zIdx===t.idx&&z.zNr===t.nr&&tick<=z.zBis?z.zArt:null; }
  function ispyGSchluessel(u){
    const NA=0.3, ks=ISPY_KNACK.kombiSchluessel;
    return NA*u.NERVEN+(1-NA)*((1-ks)*(u.LOGIK+u.MENSCHENKENNTNIS+u.FINGERFERTIGKEIT)/3+ks*(u.KOMBINIEREN||0));
  }
  // EIN Raum fuer beide Teams; so viele Raetsel, wie die groessere Seite braucht (6 / 8 / 10 / 12).
  function ispyGRaum(art,mineT,gegnerT){
    const mehr=mineT.length>=gegnerT.length;
    const G=ISPY_GEMEINSAM, gross=mehr?mineT:gegnerT;
    let truhen=ispyBaueRaum(art,gross);
    if(gross.length>=G.halleAb){ const wenige=new Set(ispyAktiveFundorte(art.fundorte,G.halleK)); truhen=truhen.filter(t=>wenige.has(t.idx)); }
    for(const u of (mehr?gegnerT:mineT)){ u.funde={1:0,2:0,3:0}; u.reaktionen=0; u._arbeitetTresor=false; u._letzteReaktionTick=-Infinity; }
    // anteile: wer wie viel vom Balken erarbeitet hat (v Aufwand-Einheiten, vf dieselben mal Punktfaktor des Wegs).
    for(const t of truhen){ t.nr=0; t.offenBis=-1; t.marke=0; t.anteile=new Map(); }
    return truhen;
  }
  function ispyGSumme(t,side){ let s=0; for(const [u,c] of t.anteile)if(u.side===side)s+=c.v; return s; }
  // WERT JE ZUG, selbst zu loesen: was das eigene Team dabei gewinnt (Oeffnen, eigener Rest, gerettete bzw. gestohlene Vorarbeit).
  function ispyGWertAllein(u,t,weg,tempo,lauf,restTicks,ermued){
    const G=ISPY_GEMEINSAM, E=ispyAufwand(t.stufeAktuell), rest=Math.max(0,E-t.fortschritt), PW=ispyPunkte(t.stufeAktuell);
    const zuege=Math.max(1,Math.ceil(rest/Math.max(1e-6,tempo)-1e-9))+(t.stufeAktuell>=ISPY_RUHE.ansetzen?1:0)+(lauf?ISPY_V2.laufVerlust:0);
    if(zuege>restTicks)return G.arbeit*PW*weg.faktor*G.liegen*Math.min(rest,tempo*restTicks)/E/Math.max(1,restTicks);
    const fremd=ispyGSumme(t,1-u.side)/E, eigen=ispyGSumme(t,u.side)/E;
    const offen=Math.max(0,E-Math.max(t.fortschritt,t.marke))/E;              // nur Strecke ueber der Marke bringt Guthaben
    const gewinn=PW*weg.faktor*(1-G.arbeit+G.arbeit*offen)+PW*G.arbeit*(G.dieb*fremd+(1-G.liegen)*eigen);
    return ispyChance(u,weg.skill,t.stufeAktuell,ermued,false)*gewinn/zuege;
  }
  // WERT JE ZUG, dem Kollegen `lead` zu helfen: schneller fertig (bevor ein anderer drankommt) plus der eigene Anteil am Balken.
  function ispyGWertHilfe(u,t,weg,lead,leadWeg,restTicks){
    const G=ISPY_GEMEINSAM, E=ispyAufwand(t.stufeAktuell), rest=Math.max(0,E-t.fortschritt), PW=ispyPunkte(t.stufeAktuell);
    if(rest<=leadWeg.tempo*1e-3)return 0;
    const ans=t.stufeAktuell>=ISPY_RUHE.ansetzen?1:0, th=weg.tempo*G.helferTempo;
    const z1=Math.ceil(rest/Math.max(1e-6,leadWeg.tempo)-1e-9)+ans, z2=Math.ceil(rest/Math.max(1e-6,leadWeg.tempo+th)-1e-9)+ans;
    if(z2>restTicks)return G.arbeit*PW*weg.faktor*G.liegen*th/E;
    const p=ispyChance(lead,leadWeg.skill,t.stufeAktuell,1,false);
    const schneller=p*PW*leadWeg.faktor*(1/z2-1/Math.max(1,z1));
    const anteil=p*G.arbeit*PW*weg.faktor*Math.min(rest,th*z2)/E/z2;
    return (schneller+anteil)*G.helferLust;
  }

  // PHASE 1: Reaktion je Seite, dann waehlen alle Spieler BEIDER Teams in einer Reihenfolge (wer staerker ist, ist zuerst da).
  // rr() in fester Menge: 1 je Seite, 5 je Spieler (Sicht, zweimal Zufall, Knackwurf, Zeichen), unabhaengig von jedem Ausgang.
  function ispyGWaehle(ctx,tick){
    const {art,teams,alle,truhen,bilanz}=ctx, G=ISPY_GEMEINSAM, restTicks=art.rundenN-tick;
    const reakt=[0,1].map(sd=>ispyReaktion(teams[sd],truhen,tick,ctx.sichtbar[sd],ctx.teamgeist[sd]));
    const wurf=new Map();
    for(const u of alle)wurf.set(u,{x:rr(),w2:(rr()+rr())/2,w3:rr(),wz:rr()});
    // Gleichstand: abwechselnd eine Seite zuerst, damit keine dauerhaft den Vortritt hat.
    const reihenfolge=[...alle].sort((a,b)=>(ispyGSchluessel(b)-ispyGSchluessel(a))
      ||(((a.side+tick)%2)-((b.side+tick)%2))||(a.id-b.id));
    const truheVon=(idx)=>idx==null?null:(truhen.find(t=>t.idx===idx&&!t.leer)||null);
    // BESETZUNG je Raetsel: welche Seite dort arbeitet, wer schon gewaehlt hat (`dran`), wer noch von letztem Zug davorsteht (`noch`).
    const besetzt=new Map();
    const platz=(idx,side)=>{ let b=besetzt.get(idx); if(!b){ b={side,dran:[],noch:new Set()}; besetzt.set(idx,b); } return b; };
    for(const u of alle){
      const z=ispyZ(u), t=truheVon(z.idx);
      if(!t){ z.ansatz=null; continue; }
      if(z.ansatz&&z.ansatz.idx===t.idx)platz(t.idx,u.side).dran.push(u);
      else if(z.amWerk&&!z.verdraengt){ const b=platz(t.idx,u.side); if(b.side===u.side)b.noch.add(u); }
    }
    const plan=[];
    for(const u of reihenfolge){
      const z=ispyZ(u), w=wurf.get(u), r=reakt[u.side];
      u._arbeitetTresor=false;
      const istLaeufer=(u===r.laeufer), zielIdx=r.zielIdx;
      const ermued=Math.max(ISPY_AUSDAUER_BODEN,1-Math.max(0,60-u.AUSDAUER)*ISPY_AUSDAUER_K*(tick/Math.max(1,art.rundenN-1)));
      const eintrag=(extra)=>({u,w2:w.w2,w3:w.w3,wz:w.wz,ermued,tick,letzter:restTicks<=1,istLaeufer,zielIdx,
        lauf:false,wechsel:null,mult:1,schubs:null,hilfe:false,...extra});
      if(z.ansatz){ plan.push(eintrag({t:truheVon(z.ansatz.idx),weg:z.ansatz.weg,ansatz:true})); z.verdraengt=false; continue; }
      for(const b of besetzt.values())b.noch.delete(u);
      const eingriff=ispyEingriffWaehle(u,ctx,tick);
      if(eingriff){ plan.push(eintrag({t:null,eingriff})); z.amWerk=false; continue; }
      const standort=z.verdraengt?null:z.idx, verbot=z.verdraengt?z.idx:null;
      // Geklauter Platz (42-03): wer ihn uebernommen hat, raetselt genau dort weiter. Ohne Dirty Sport nie gesetzt.
      const halt=z.halt&&truhen.some(q=>q.idx===z.halt.idx&&q.nr===z.halt.nr&&!q.leer)?z.halt.idx:null; z.halt=null;
      const sieht2=Math.min(ISPY_SIEHT2_MAX,ISPY_SIEHT2_BASIS+u.SPUERSINN*ISPY_SIEHT2_K);
      const sieht3=Math.min(ISPY_SIEHT3_MAX,ISPY_SIEHT3_BASIS+u.SPUERSINN*ISPY_SIEHT3_K);
      const bonus=(t)=>(istLaeufer&&t.idx===zielIdx)?ISPY_HINWEIS_BONUS:0;
      const sichtbar=(t)=>t.idx===standort||t.fortschritt>0||t.stufeAktuell===1
        ||(t.stufeAktuell===2&&w.x<sieht2+bonus(t))||(t.stufeAktuell===3&&w.x<sieht3+bonus(t));
      let beste=null;
      for(const t of truhen){
        if(t.leer||t.idx===verbot||(halt!=null&&t.idx!==halt)||!sichtbar(t)||(z.fehl.get(t.idx+":"+t.nr)||0)>=G.aufgebenNach)continue;
        const b=besetzt.get(t.idx), leute=b?[...b.dran,...b.noch]:[];
        if(leute.length&&(b.side!==u.side||leute.length>=2))continue;
        const lauf=t.idx!==standort, weg=ispyWegV2(u,t,ermued,!lauf,restTicks);
        const mit=leute[0]||null;
        if(mit&&(ispyDsAllein(ctx.ds,u)||ispyDsAllein(ctx.ds,mit)))continue;   // 42-03: Alleingang aus Frust, er hilft niemandem und holt sich keine Hilfe
        // Wer noch davorsteht, aber schwaecher ist, ordnet sich unter: dann zaehlt der Platz fuer diesen Spieler als eigener.
        const hilfe=!!mit&&(b.dran.length>0||ispyGSchluessel(mit)>=ispyGSchluessel(u));
        let wert, ruf=null;
        if(hilfe){
          if(t.stufeAktuell<G.helferAbStufe)continue;
          const leadWeg=ispyWegV2(mit,t,1,true,restTicks), p=kontaktSpielerMap.get(u);
          const sozial=(sozAn()&&p)?1+sozNeigung(sozWertVon(p,mit.n),"helfen"):1;
          wert=ispyGWertHilfe(u,t,weg,mit,leadWeg,restTicks)*sozial;
          const zug=ispyGRuf(u,z,mit,t,tick,truhen,G.hilfRuf);
          wert*=1+zug;
          if(zug>0&&lauf)ruf=mit;
        } else {
          wert=ispyGWertAllein(u,t,weg,weg.tempo*(lauf?1-ISPY_V2.laufVerlust:1),lauf,restTicks,ermued);
          // Opportunisten und Schleicher lauern auf halbfertige Truhen des Gegners.
          if(ispyGSumme(t,1-u.side)>0)wert*=1+G.lauerLust*Math.max(0,z.aw-50)/50;
          // Auch der Staerkere kommt auf den Hilferuf; er uebernimmt dann die Fuehrung.
          if(lauf){
            const zug=ispyGRuf(u,z,mit,t,tick,truhen,G.starkRuf);
            wert*=1+zug;
            if(zug>0)ruf=mit;
          }
        }
        // Nach einem Hilferuf bleiben beide zusammen; ein einfacher Helfer ist frei, dem naechsten Ruf zu folgen.
        if(z.amWerk&&!lauf){
          if(z.treuIdx===t.idx&&tick<=z.treuBis)wert*=1+z.haft+G.treu;
          else if(!hilfe)wert*=1+z.haft+G.bleiben;
        }
        const naeher=u.side===0?t.x:(1-t.x);
        if(!beste||wert>beste.wert+1e-12||(Math.abs(wert-beste.wert)<=1e-12&&naeher<beste.naeher))beste={t,weg,wert,naeher,hilfe,lauf,ruf};
      }
      const lauf=!!beste&&beste.t.idx!==z.idx;
      const wechsel=(lauf&&z.idx!=null&&(z.amWerk||z.verdraengt))?(z.verdraengt?"verdraengt":"aussicht"):null;
      z.verdraengt=false;
      z.amWerk=!!beste;
      if(beste){ z.idx=beste.t.idx; platz(beste.t.idx,u.side).dran.push(u); }
      if(beste&&beste.ruf){
        bilanz.gerufen++;
        for(const q of [z,ispyZ(beste.ruf)]){ q.treuIdx=beste.t.idx; q.treuBis=tick+G.treuZuege; }
      }
      plan.push(eintrag(beste?{t:beste.t,weg:beste.weg,hilfe:beste.hilfe,lauf,wechsel,kommtWegen:beste.ruf?beste.ruf.n:undefined}:{t:null}));
    }
    return plan;
  }

  // PHASE 2: Fortschritt, Knackversuch, Punkte. Kein rr() (der Zufall kam in Phase 1).
  function ispyGFortschritt(ctx,plan,tick,hallenEnde){
    const {art,truhen,bilanz}=ctx, G=ISPY_GEMEINSAM, R=ISPY_RUHE, r3=(x)=>Math.round(x*1000)/1000;
    const gut=new Map(), gib=(u,roh)=>{ if(roh>0)gut.set(u,(gut.get(u)||0)+roh); };
    const runde=new Map(), ereignisse=[[],[]];
    const merke=(t,side,ok)=>{ if(ispySichtbar(t.stufeAktuell,ok))ereignisse[1-side].push({idx:t.idx,art:t.art,stufe:t.stufeAktuell}); };
    let bildJetzt=null;
    const push=(e,r)=>{ e.u.runden.push(r); runde.set(e.u,r); if(e.t&&bildJetzt)ISPY_G_BILD.set(r,bildJetzt); };
    const basis=(e,t,extra)=>({punkte:0, art:t.art, stufe:t.stufeAktuell, fundort:t.idx, ruhe:true, gemeinsam:true,
      reaktion:(e.istLaeufer&&t.idx===e.zielIdx)||undefined, hinweis:e.istLaeufer||undefined,
      bleibt:!e.lauf||undefined, neben:(e.weg&&e.weg.neben)||undefined, wechsel:e.wechsel||undefined,
      schubs:e.schubs||undefined, zeichen:e.zeichen, kommtWegen:e.kommtWegen, geloest:e.geloest, fv:r3(t.fortschritt/ispyAufwand(t.stufeAktuell)), ...extra});
    for(const e of plan)if(!e.t)push(e,{punkte:0, ereignis:ISPY_ARBEIT_WORT, arbeit:true, ruhe:true, gemeinsam:true, hinweis:e.istLaeufer||undefined});
    for(const t of truhen){
      const leute=plan.filter(e=>e.t===t);
      if(!leute.length)continue;
      // FUEHREND ist, wer schon angesetzt hat, sonst der Staerkere; er macht den Knackversuch.
      leute.sort((a,b)=>((b.ansatz?1:0)-(a.ansatz?1:0))||((a.hilfe?1:0)-(b.hilfe?1:0))||(ispyGSchluessel(b.u)-ispyGSchluessel(a.u)));
      const e=leute[0], u=e.u, z=ispyZ(u), stufe=t.stufeAktuell, E=ispyAufwand(stufe), PW=ispyPunkte(stufe);
      const fv=r3(t.fortschritt/E), mit=leute[1]||null;
      if(u.side!=null&&stufe===3)for(const x of leute)x.u._arbeitetTresor=true;
      if(e.ansatz){ z.ansatz=null; }
      else {
        const wege=leute.map((x,i)=>{
          const zufall=1-G.zufallBreite/2+G.zufallBreite*x.w2;
          return ispyGZeichenPaar(x,t,tick,bilanz,i>0,mit,e)*x.weg.tempo*zufall*(x.lauf?1-ISPY_V2.laufVerlust:1)*x.mult*(i?G.helferTempo:1);
        });
        const summe=wege.reduce((a,b)=>a+b,0), eff=Math.max(0,Math.min(summe,E-t.fortschritt));
        const bezahlt=Math.max(t.fortschritt,t.marke);
        t.fortschritt+=eff;
        const neu=Math.max(0,t.fortschritt-bezahlt);
        leute.forEach((x,i)=>{
          const teil=summe>0?neu*wege[i]/summe:0, c=t.anteile.get(x.u)||{v:0,vf:0};
          c.v+=teil; c.vf+=teil*x.weg.faktor; t.anteile.set(x.u,c);
          const zx=ispyZ(x.u), ueber=summe>0?(summe-eff)*wege[i]/summe:0;
          zx.tempo=(zx.tempo||0)+G.tempoRest*G.arbeit*PW*x.weg.faktor*ueber/E;
        });
        // KNOTEN LOEST SICH: arbeitet ein Zweiter mit, endet das Fragezeichen des Fuehrenden, er ist zwei Zuege lang normal.
        if(mit&&z.zArt==="frage"){ z.zArt=null; z.zBis=tick+G.zDauer; e.geloest=mit.u.n; bilanz.geloest++; }
        if(mit){ bilanz.hilfsZuege++; bilanz.paare.add(t.idx+":"+t.nr+":"+t.halle); mit.u.support=(mit.u.support||0)+1; }
      }
      const fn=r3(Math.min(1,t.fortschritt/E));
      const bild={c:[0,0],wer:[],naechste:null,fn:0,offen:false}; bildJetzt=bild;
      for(const [w,c] of t.anteile){ bild.c[w.side]+=c.v/E; if(c.v>1e-9)bild.wer.push(w.n); }
      // Der Zweite ist nur Helfer: seine Zeile nennt den Fuehrenden.
      const helferZeilen=(extra)=>{ for(const x of leute.slice(1))push(x,basis(x,t,{ereignis:ISPY_ARBEIT_WORT, arbeit:true, hilft:u.n, fv, fn, ...extra})); };
      bild.fn=fn;
      if(!e.ansatz&&t.fortschritt<E-1e-9){ push(e,basis(e,t,{ereignis:ISPY_ARBEIT_WORT, arbeit:true, mit:mit?mit.u.n:undefined, fv, fn})); helferZeilen(); continue; }
      t.fortschritt=E;
      if(!e.ansatz&&stufe>=R.ansetzen&&!e.letzter){
        z.ansatz={idx:t.idx,weg:e.weg};
        push(e,basis(e,t,{ereignis:ISPY_ANSATZ_WORT, versuch:"an", mit:mit?mit.u.n:undefined, fv, fn:1}));
        helferZeilen(); continue;
      }
      const gestoert=!!(e.schubs&&e.schubs.rolle==="opfer"&&(e.schubs.ausgang==="treffer"||e.schubs.ausgang==="foul"));
      const p=ispyChance(u,e.weg.skill,stufe,e.ermued,gestoert), ok=e.w3<p;
      const zeile=basis(e,t,{versuch:e.ansatz?"erg":"sofort", chance:r3(p), mit:mit?mit.u.n:undefined, fv:e.ansatz?1:fv});
      if(ok){
        let beute=0; const von=[];
        for(const [wer,c] of t.anteile){
          const wert=G.arbeit*PW*c.vf/E;
          if(wer.side===u.side){ gib(wer,wert); if(wer!==u)bilanz.weitergemacht++; }
          else { gib(wer,wert*(1-G.dieb)); gib(u,wert*G.dieb); beute+=wert*G.dieb; von.push(wer.n); }
        }
        gib(u,(1-G.arbeit)*PW*e.weg.faktor);
        for(const x of leute){ const zx=ispyZ(x.u); if(zx.tempo){ gib(x.u,zx.tempo); zx.tempo=0; } }
        if(von.length){ bilanz.klaus++; u.klaus=(u.klaus||0)+1; zeile.klau=von.join(", "); zeile.beute=Math.round(beute); }
        u.funde[stufe]=(u.funde[stufe]||0)+1;
        t.leer=true; t.offenBis=tick+G.offenBleiben; t.anteile=new Map();
        for(const x of leute){ ispyZ(x.u).amWerk=false; }
        zeile.ereignis=art.erfolgWort; zeile.fn=1;
        bilanz.geoeffnet++; merke(t,u.side,true);
      } else {
        t.fortschritt=E*G.rueckfall; t.marke=E;
        for(const c of t.anteile.values()){ c.v*=G.spur; c.vf*=G.spur; }
        for(const x of leute){
          const zx=ispyZ(x.u), k=t.idx+":"+t.nr, n=(zx.fehl.get(k)||0)+1;
          zx.fehl.set(k,n);
          if(n>=G.aufgebenNach){ zx.amWerk=false; bilanz.aufgegeben++; if(x===e)zeile.aufgegeben=true; }
        }
        bilanz.fehlversuche++;
        zeile.ereignis=art.failWort; zeile.grund=ispyFehlGrund(u,e.weg.skill,t.art,e.ermued,gestoert); zeile.fn=r3(G.rueckfall);
        merke(t,u.side,false);
      }
      push(e,zeile); helferZeilen();
      bild.fn=ok?1:r3(Math.min(1,t.fortschritt/E)); bild.offen=ok;
      if(ok){ const folge=ISPY_NACHFUELL_FOLGE_BY_ART[t.art]; bild.naechste=folge[t.folgePos%folge.length]; }
    }
    // HALLENENDE: liegengebliebene Vorarbeit wird einmal gesammelt gutgeschrieben.
    if(hallenEnde)for(const t of truhen){
      if(t.leer)continue;
      const E=ispyAufwand(t.stufeAktuell);
      for(const [wer,c] of t.anteile){ const wert=G.liegen*G.arbeit*ispyPunkte(t.stufeAktuell)*c.vf/E; gib(wer,wert); bilanz.liegen+=wert; }
      t.anteile=new Map();
    }
    // AUSZAHLEN: jeder hat in diesem Zug genau eine Zeile; dort kommen seine Punkte an (auch fuer Vorarbeit an fremdem Ort).
    for(const [u,roh] of gut){
      const r=runde.get(u); if(!r)continue;
      const p=ispyAuszahlen(ispyZ(u),roh);
      if(!p)continue;
      r.punkte+=p; delete r.arbeit;
      if(r.ereignis!==art.erfolgWort)r.vorarbeit=p;
      bilanz.punkte[u.side]+=p;
    }
    return ereignisse;
  }

  // DAS GANZE SPIEL (alle Hallen): Gegenstueck zur Tick-Schleife in baueSchatzsuche().
  function ispyGSpiel(art,o){
    const {BL,NBH,mine,gegner,mineT,gegnerT,layoutVariante}=o;
    const avg=(arr)=>arr.length?arr.reduce((s,u)=>s+u.TEAMGEIST,0)/arr.length:0;
    const bilanz={frage:0, ruf:0, gerufen:0, geloest:0, klaus:0, weitergemacht:0, hilfsZuege:0, paare:new Set(), fehlversuche:0, aufgegeben:0, geoeffnet:0, liegen:0, punkte:[0,0]};
    const raum0=ispyWaehleRaum(0,mineT);
    const artH=BL>1?{...art,rundenN:NBH}:art;
    for(const u of mineT.concat(gegnerT)){ u.support=0; u.klaus=0; }
    let ds=null;
    for(let halle=0;halle<BL;halle++){
      const raumName=ISPY_RAUM_FOLGE[(ISPY_RAUM_FOLGE.indexOf(raum0)+halle)%ISPY_RAUM_FOLGE.length];
      const funde=new Map(); if(halle>0)for(const u of mineT.concat(gegnerT))funde.set(u,{f:{...u.funde},r:u.reaktionen});
      const truhen=ispyGRaum({...art,fundorte:ISPY_RAEUME[raumName]},mineT,gegnerT);
      for(const t of truhen)t.halle=halle;
      if(halle===0){
        ISPY_RAUM_AKTIV={0:raumName,1:raumName};
        ispyFallakte={0:{gefunden:new Set(),kategorien:{},gesamt:truhen.length},1:{gefunden:new Set(),kategorien:{},gesamt:truhen.length}};
        if(BL>1)ISPY_HALLEN=[{layout:ISPY_VISUELLES_LAYOUT,raum:{0:raumName,1:raumName},gesamt:[truhen.length,truhen.length],
          kulisse0:kulisseAktiv&&kulisseAktiv.disc===disc?kulisseAktiv.id:null}];
      } else {
        let lv=ispyWaehleLayoutVariante(seed+halle*7919), vers=0;
        while(lv.name===layoutVariante.name&&vers<8){ vers++; lv=ispyWaehleLayoutVariante(seed+halle*7919+vers*104729); }
        for(const [u,v] of funde){ u.funde={1:u.funde[1]+v.f[1],2:u.funde[2]+v.f[2],3:u.funde[3]+v.f[3]}; u.reaktionen+=v.r; }
        ISPY_HALLEN.push({layout:art.fundorte.map(f=>lv.transform(f)),raum:{0:raumName,1:raumName},gesamt:[truhen.length,truhen.length],kulisse0:ISPY_HALLEN[0].kulisse0});
      }
      ispyV2Start(mineT,mine); ispyV2Start(gegnerT,gegner);
      for(const [teamT,spieler] of [[mineT,mine],[gegnerT,gegner]])for(const u of teamT){
        const z=ispyZ(u), p=spieler.find(q=>q.n===u.n)||{};
        z.fehl=new Map(); z.aw=kontaktProfil(p,persOf[p.n]||null).aw;
      }
      // Stoeren und Beschuetzen (42-03): erst hier, weil die Figuren ihre Spielerwerte brauchen (ispyV2Start).
      if(halle===0&&ispyDsAn())ds=ispyDsStart({mineT,gegnerT,seed,zuegeGesamt:BL*artH.rundenN});
      ispyDsHalle(ds,mineT,gegnerT,halle?ISPY_HALLEN[halle].layout:ISPY_VISUELLES_LAYOUT);
      const ctx={art:artH, teams:[mineT,gegnerT], alle:mineT.concat(gegnerT), truhen, bilanz, sichtbar:[[],[]], teamgeist:[avg(mineT),avg(gegnerT)], ds};
      for(let tick=0;tick<artH.rundenN;tick++){
        // Ein geloestes Raetsel bleibt `offenBleiben` Zuege offen stehen, dann liegt dort das naechste derselben Art.
        for(const t of truhen)if(t.leer&&tick>t.offenBis){
          const folge=ISPY_NACHFUELL_FOLGE_BY_ART[t.art];
          t.stufeAktuell=folge[t.folgePos%folge.length];
          t.folgePos++; t.nr++; t.fortschritt=0; t.marke=0; t.leer=false; t.anteile=new Map();
        }
        if(ISPY_NACHFUELL_SONDE)ISPY_NACHFUELL_SONDE(tick,truhen,truhen);
        const plan=ispyGWaehle(ctx,tick);
        ispyEingriffAnwenden(ctx,plan,tick);
        ctx.sichtbar=ispyGFortschritt(ctx,plan,tick,tick===artH.rundenN-1);
        ispyDsNach(ctx.ds);
      }
    }
    ISPY_GEMEINSAM_BILANZ={frage:bilanz.frage, ruf:bilanz.ruf, gerufen:bilanz.gerufen, geloest:bilanz.geloest, klaus:bilanz.klaus, weitergemacht:bilanz.weitergemacht, zuZweit:bilanz.paare.size, hilfsZuege:bilanz.hilfsZuege,
      fehlversuche:bilanz.fehlversuche, aufgegeben:bilanz.aufgegeben, geoeffnet:bilanz.geoeffnet,
      liegen:Math.round(bilanz.liegen), punkte:bilanz.punkte.slice()};
    ISPY_DS_BILANZ=ispyDsBilanz(ds);
    ispyDsSzenenAnheften(ds);
  }
  // Ticker-Zeile einer gemeinsamen Runde.
  function ispyGTickerZeile(u,r){
    const szene=ispyDsZeile(r);
    if(szene)return szene+(r.punkte?" "+u.n+" +"+r.punkte+".":"");
    const vor=r.vorarbeit?" +"+r.vorarbeit+" für Vorarbeit.":"";
    if(r.art==null)return u.n+(r.vorarbeit?" bekommt +"+r.vorarbeit+" für Vorarbeit.":" sucht das nächste Rätsel.");
    const stufe=r.stufe||1, am=ISPY_STUFE_AN[stufe]||"am Fund", was=" ("+(ISPY_ART_LABEL[r.art]||r.art)+", Stufe "+stufe+(r.neben?", Nebenweg":"")+")";
    if(r.hilft)return u.n+" hilft "+r.hilft+" "+am+was+"."+vor;
    if(r.versuch==="an")return u.n+" setzt "+am+" an"+was+" … gelingt es?"+vor;
    if(r.ereignis===BUEHNE_ART["i-spy"].erfolgWort)
      return u.n+(r.mit?" und "+r.mit+" knacken ":" knackt ")+(ISPY_STUFE_AKK[stufe]||"den Fund")+was+" — "+r.ereignis+"!"
        +(r.klau?" Angefangen hatte "+r.klau+".":"")+" +"+r.punkte;
    if(r.versuch)return u.n+" scheitert "+am+was+": "+(r.grund||r.ereignis)+"."+(r.aufgegeben?" "+u.n+" gibt auf.":"")+vor;
    return u.n+(r.mit?" rätselt mit "+r.mit+" "+am+" weiter.":" rätselt weiter.")+vor;
  }
