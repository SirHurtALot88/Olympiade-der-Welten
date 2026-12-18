  // <hash-aus> TAKESHI-MECHANIK (Iso-Bau Scheibe 3a, 18.12.): reine Rechnung des Hindernis-Pools, nicht ans Chassis und nicht an die Anzeige gekoppelt; zaehlt nicht zum Motor-Hash.
  // ==================== TAKESHI: DER RECHEN-KERN DES HINDERNIS-POOLS (O01 bis O04) ====================
  // Quelle: docs/design/takeshi-hindernis-pool-15-12.md Abschnitte 0, 2 bis 6, Plan docs/design/takeshi-iso-bau-18-12.md ("Scheibe 3a Mechanik").
  // Aus Laeufer-Werten (die zehn Matrix-Werte), Persoenlichkeit (Neigungen) und Saat werden je Laeufer und Station berechnet: Zeit,
  // Fehlversuche, Nerven, Wartezeit, Hilfe, Weg-Wahl, Zielzeit, Platz. NICHTS davon laeuft im Spiel: der Stempel `takeshiPool` ("alt" = Standard)
  // wird erst in der Anschluss-Scheibe angelegt; `tkPoolAn()` liest ihn nur. Keine Wertung ruehrt sich, kein rr(), nichts an Laeufer- oder
  // Spielerobjekten (alles in eigenen Datensaetzen dieser Rechnung), eigener Zufall `tkPoolZufall(saat)` aus der Saat.
  //
  // WIE GERECHNET WIRD (alle Zahlen sind Entwurf, erst in der Abnahmemessung festgezogen):
  //   Eignung   E = Summe (Anteil_i/100 x norm(Wert_i)); norm ist linear von Wert 5 (0,25) bis Wert 90 (0,90), darunter/darueber gedeckelt.
  //             Im Standardkader (17 Spieler) liegen die zehn Werte bei Median 41, 10 % bei 6, 90 % bei 75; ein Station-E aus mehreren Werten
  //             liegt typisch bei 0,35 bis 0,75. Monoton: mehr Wert gibt nie weniger E.
  //   Zeit      spanneMin + (spanneMax - spanneMin) x (1 - E) aus dem Karteiblatt (63-10), PLUS Warten und Strafen der Station.
  //   Wege      Laufanteil Doc 5.1: Speed 60 / Stamina 30 / Dexterity 10, 32 s + 3 s x (1 - E) ueber den ganzen Kurs (rund 170 m Weg bei etwa 5,3 m/s; der Dauer-Hebel, siehe Doku), aufgeteilt auf die Wegstuecke.
  //   Fehlversuche nur ueber eine Wahrscheinlichkeit aus den Werten (Bruecke, Tueren, Kanone, Fegearm-Lesen); jeder Versuch lernt dazu
  //             (+6 % je Fehlversuch), die technische Obergrenze 12 gilt, wird aber praktisch nie erreicht. Nerven senken die Chance nur leicht (max. 10 %).
  //   Entscheidungen Nutzen = Lage x Neigung + Beziehung - Risiko (Lage = Platz im Feld, Beziehung vorerst 0 ueber `ctx.beziehung`),
  //             dazu eine kleine Tagesform der Neigung (+-0,05 bis 0,15, aus der Saat). Die Fallen selbst sind Takt, kein Wuerfel.
  //   Buchhaltung je Station: bis - von = basis + strafe + wartet + hilfe; Zielzeit = Startverzug + Summe der Wege + Summe der Stationszeiten.
  // ANSCHLUSS WEITERER STATIONEN (O05 bis O12): ein Eintrag in TK_STATION_REGELN[id] = {id, pos, gruppe(ctx, recs)}; `recs` sind die Laeufer der Welle in
  //   Ankunftsreihenfolge, die Funktion setzt ueber `ctx.buche(rec, id, {...})` Zeit, Nerven, Weg, Versuche; Hilfsmittel stehen in `ctx`
  //   (E, basis, strom, lageHinten, nervenMalus, ereignis, beziehung, zustand). Die Station kommt in den Kurs (`kurs`-Parameter oder TK_KURS_STANDARD).
  const TK_POOL_FASSUNG="3a";
  const TK_POOL_WERTE=Object.freeze(["will","determination","charisma","intelligence","awareness","torment","stamina","dexterity","health","speed"]);
  const TK_NORM=Object.freeze({unten:5,oben:90,min:0.25,max:0.90});
  const TK_WEG=Object.freeze({minS:32,spanneS:3,meter:170,werte:Object.freeze({speed:60,stamina:30,dexterity:10})});
  const TK_ABLAUF=Object.freeze({startReaktionS:0.6,wellenPauseS:4,gruppeTeams:4,nervenStart:100,nervenMalus:0.10,versucheMax:12,lernen:0.06,fotofinishS:0.3,nervenMin:0});
  const TK_O01=Object.freeze({takt:3.6,gefahr:0.6,treffS:8,treffNerven:12,fensterS:1.0,schubsS:0.6,fehlLesen:0.4,vorlaufS:0.6,
    wirkungS:0.3,schubsAbstandM:Object.freeze([0.8,0.6]),schubsSchwelle:0.5});
  const TK_O02=Object.freeze({lockS:1.5,pauseS:3.0,treffS:7,treffNerven:15,deckungM:2,laufMS:6,deckungS:0.8,streifS:3,streifNerven:5,
    reaktion:Object.freeze({basis:0.6,spanne:1.6,jitter:0.3,nerven:0.3}),werte:Object.freeze({awareness:50,speed:25,dexterity:25}),flugS:0.4,deckungMinE:0.35});
  const TK_O03=Object.freeze({bruecke:Object.freeze({werte:Object.freeze({dexterity:50,will:50}),minS:4,spanneS:10,fehlS:4,fehlNerven:8,pBasis:0.45,pE:0.5,laengeM:7.35,kappenM:2.0,kappenSchwelle:0.5}),
    tueren:Object.freeze({werte:Object.freeze({intelligence:55,awareness:45}),lesenS:3,lesenWissenS:1,gehenS:1,spanneS:7,pappeS:1.5,pappeNerven:3,wandS:3,wandNerven:8,pBasis:0.25,pE:0.7}),
    schlamm:Object.freeze({werte:Object.freeze({determination:45,stamina:30,health:25}),minS:5,spanneS:9})});
  const TK_O04=Object.freeze({alleinMin:3,alleinSpanne:12,leiterMin:2,leiterSpanne:2,seilMin:2.5,seilSpanne:3,fensterS:1.2,hochziehS:2,umstossS:3,umstossNerven:8,
    umstossSchwelle:0.5,anlaeufe:3,leiterM:1.0});
  // Der Kurs: Reihenfolge und Lage (Streckenanteil 0..1) der Stationen; Wege sind die fuenf Stuecke dazwischen (Anteile an der Weg-Zeit).
  const TK_KURS_STANDARD=Object.freeze([Object.freeze({id:"O01",pos:0.17}),Object.freeze({id:"O03",pos:0.45}),Object.freeze({id:"O02",pos:0.65}),Object.freeze({id:"O04",pos:0.84})]);
  const TK_WEG_ANTEILE=Object.freeze([0.22,0.24,0.22,0.20,0.12]);

  // ---------- Zufall und kleine Hilfen (nur aus der Saat, kein globales rr()) ----------
  function tkPoolHash(text){ let h=2166136261>>>0; const s=String(text);
    for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619)>>>0; }
    h^=h>>>15; h=Math.imul(h,2246822519)>>>0; h^=h>>>13; return h>>>0; }
  function tkPoolZufall(saat){ let a=tkPoolHash("tkpool|"+saat)||1;
    return ()=>{ a=(a+0x6D2B79F5)|0; let t=Math.imul(a^(a>>>15),1|a); t=(t+Math.imul(t^(t>>>7),61|t))^t; return ((t^(t>>>14))>>>0)/4294967296; }; }
  const tkPoolStrom=(saat,...teile)=>tkPoolZufall(saat+"|"+teile.join("|"));
  const tkPoolKlemme=(v,a,b)=>Math.max(a,Math.min(b,v));
  const tkPoolRunde=(v,n=3)=>{ const f=Math.pow(10,n); return Math.round(v*f)/f; };
  function tkPoolNorm(v){ const n=TK_NORM; const x=tkPoolKlemme(((+v||0)-n.unten)/(n.oben-n.unten),0,1); return n.min+(n.max-n.min)*x; }
  // E aus Werten und Anteilen (in Prozent oder beliebiger Summe): gewichteter Mittelwert der Normierung
  function tkPoolEignung(werte,anteile){ let s=0,w=0; for(const k in anteile){ const g=anteile[k]||0; if(g>0){ s+=g*tkPoolNorm(werte[k]); w+=g; } } return w?s/w:TK_NORM.min; }
  const tkPoolHind=(id)=>TK_HINDERNISSE.find(h=>h.id===id);
  function tkPoolStationE(werte,id){ const h=tkPoolHind(id); return h?tkPoolEignung(werte,h.werte):TK_NORM.min; }
  function tkPoolBasisZeit(id,E){ const h=tkPoolHind(id); return h.spanneMin+(h.spanneMax-h.spanneMin)*(1-E); }
  function tkPoolWegGesamt(werte){ return TK_WEG.minS+TK_WEG.spanneS*(1-tkPoolEignung(werte,TK_WEG.werte)); }
  function tkPoolMischen(feld,z){ const a=feld.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(z()*(i+1)); const t=a[i]; a[i]=a[j]; a[j]=t; } return a; }

  // ---------- Kurs pruefen (Streckenregeln des Pools, Abschnitt 5, soweit sie O01 bis O04 betreffen) ----------
  function tkPoolKursNormal(kurs){
    const liste=(kurs&&kurs.length?kurs:TK_KURS_STANDARD).map((e,i,a)=>typeof e==="string"?{id:e,pos:(i+0.5)/a.length}:{id:e.id,pos:e.pos!=null?e.pos:(i+0.5)/a.length});
    const std=liste.length===TK_KURS_STANDARD.length;
    return {folge:liste,wegAnteile:std?TK_WEG_ANTEILE:liste.concat([0]).map(()=>1/(liste.length+1))};
  }
  function tkPoolKursPruefen(kurs){
    const probleme=[], k=tkPoolKursNormal(kurs), ids=k.folge.map(e=>e.id);
    for(const e of k.folge){ if(!TK_STATION_REGELN[e.id])probleme.push("Station "+e.id+" hat noch keine Regel"); }
    if(new Set(ids).size!==ids.length)probleme.push("Station doppelt im Kurs");
    const o2=k.folge.find(e=>e.id==="O02"); if(o2&&o2.pos<=0.5)probleme.push("Kanone (O02) nur in der zweiten Streckenhaelfte");
    const fam=ids.map(i=>(tkPoolHind(i)||{}).familie); for(let i=1;i<fam.length;i++)if(fam[i]&&fam[i]===fam[i-1])probleme.push("zwei gleiche Familien nebeneinander: "+ids[i-1]+", "+ids[i]);
    return probleme;
  }

  // ---------- die Stationen ----------
  // Jede Station: gruppe(ctx, recs) bearbeitet ALLE Laeufer der Welle an dieser Station (recs in Ankunftsreihenfolge, rec.t = Ankunft)
  // und ruft je Laeufer ctx.buche(rec, id, {basis, strafe, wartet, hilfe, versuche, nerven, weg}); danach steht rec.t auf dem Austritt.
  const TK_STATION_REGELN={
    // ---- O01 Fegearm: Takt 3,6 s; rennen (gefegt, wenn der Arm gefaehrlich steht) oder den Takt lesen und warten ----
    O01:{id:"O01",
      gruppe(ctx,recs){
        const C=TK_O01, P=C.takt, D=C.gefahr*P, n=recs.length;
        const ph=(t)=>((t%P)+P)%P;
        const frei=(t)=>{ const f=ph(t); return f>=D?t:t+(D-f); };
        const plan=recs.map((r,i)=>{
          const E=ctx.E(r,"O01"), z=ctx.strom(r,"O01"), nm=ctx.nervenMalus(r), nz=r.l.pers, lh=ctx.lageHinten(i,n);
          const nutzen=0.55*nz.mut+0.35*lh+0.25*(1-nz.geduld)-0.6-0.4*(E-0.5)+(z()-0.5)*0.3;
          const p={r,i,E,rennt:nutzen>0,basis:ctx.basis("O01",E),z,lh,wartet:0,strafe:0,nerven:0,versuche:1,weg:"",ev:[],gepusht:false,pusher:false,fenster:r.t};
          if(p.rennt){
            p.weg="rennen";
            if(ph(r.t)<D)ctx.gefegt(p,r.t);
          }else{
            p.weg="warten"; p.fenster=frei(r.t);
            if(p.fenster>r.t){
              const falschGelesen=z()<C.fehlLesen*(1-E)+nm*0.5;
              if(falschGelesen){ p.wartet=Math.max(0,p.fenster-C.vorlaufS-r.t); ctx.gefegt(p,r.t+p.wartet); p.weg="warten, falsch gelesen"; }
              else p.wartet=p.fenster-r.t;
            }
          }
          return p;
        });
        // Schubsen: wer dicht hinter einem Zoegerer ankommt, solange der Arm noch gefaehrlich steht, und dazu neigt
        for(const Z of plan){
          if(Z.rennt||Z.strafe>0||Z.wartet<=0||Z.gepusht)continue;
          for(let j=Z.i+1;j<plan.length;j++){
            const S=plan[j], dt=S.r.t-Z.r.t;
            if(dt>C.fensterS)break;
            if(S.pusher||S.r.t>=Z.fenster)continue;
            const nz=S.r.l.pers, zz=ctx.strom(S.r,"O01-schubs");
            const wille=nz.aggression*(1-nz.fairness)+0.25*S.lh+(zz()-0.5)*0.2;
            if(wille<=C.schubsSchwelle)continue;
            S.pusher=true; Z.gepusht=true;
            const abstand=Math.min(1.4,C.schubsAbstandM[0]+C.schubsAbstandM[1]*dt);
            Z.wartet=S.r.t-Z.r.t; Z.weg="geschubst";
            S.strafe+=C.schubsS;
            ctx.ereignis({t:S.r.t,station:"O01",art:"schubs",akteur:S.r.l.id,ziel:Z.r.l.id,abstand_m:tkPoolRunde(abstand,2)});
            ctx.gefegt(Z,S.r.t+C.wirkungS+0.1);
            if(zz()<0.3+0.5*(1-nz.fairness)){ ctx.ereignis({t:S.r.t+0.1,station:"O01",art:"gelb",akteur:S.r.l.id,ziel:Z.r.l.id,abstand_m:tkPoolRunde(abstand,2)}); S.r.gelb++; }
            break;
          }
        }
        for(const p of plan)ctx.buche(p.r,"O01",{basis:p.basis,strafe:p.strafe,wartet:p.wartet,versuche:p.versuche,nerven:p.nerven,weg:p.weg});
      }},

    // ---- O02 Kanone: nur zweite Streckenhaelfte; zielt auf den Fuehrenden der Welle, nie zweimal dieselbe Figur in Folge ----
    O02:{id:"O02",
      gruppe(ctx,recs){
        const C=TK_O02;
        const P=recs.map(r=>{ const E=ctx.E(r,"O02"), Ea=tkPoolEignung(r.werte,C.werte); const basis=ctx.basis("O02",E);
          return {r,E,Ea,basis,aus:r.t+basis,strafe:0,nerven:0,weg:"frei",versuche:1,gedeckt:false}; });
        let tr=P[0].r.t, letzter=null;
        for(let wache=0;wache<40;wache++){
          const tl=tr+C.lockS;
          const kand=P.filter(p=>p.r.t<=tl&&p.aus>tl&&p!==letzter);
          if(!kand.length){
            const naechste=P.find(p=>p.r.t>tl);
            if(!naechste)break;
            tr=naechste.r.t; continue;
          }
          const ziel=kand[0];
          const z=ctx.strom(ziel.r,"O02-schuss"+wache);
          const reakt=C.reaktion.basis+C.reaktion.spanne*(1-ziel.Ea)+C.reaktion.nerven*(1-ziel.r.nerven/TK_ABLAUF.nervenStart)+(z()-0.5)*2*C.reaktion.jitter;
          const tE=tl+C.flugS;
          if(reakt<C.lockS){ ziel.weg="ausgewichen"; ctx.ereignis({t:tE,station:"O02",art:"ausgewichen",akteur:"O02",ziel:ziel.r.l.id}); }
          else{
            ziel.strafe+=C.treffS; ziel.nerven-=C.treffNerven; ziel.versuche=2; ziel.weg="getroffen";
            ctx.ereignis({t:tE,station:"O02",art:"einschlag",akteur:"O02",ziel:ziel.r.l.id});
            ziel.r.getroffen++;
          }
          // Hintermaenner dicht hinter dem Ziel (hoechstens 2 m, Ankunftsabstand mal Lauftempo): Deckung nehmen oder Streifschuss
          for(const q of P){
            if(q===ziel||q.gedeckt||q.aus<=tl)continue;
            const dt=q.r.t-ziel.r.t, dm=dt*C.laufMS;
            if(dt<=0||dm>C.deckungM)continue;
            q.gedeckt=true;
            if(q.Ea>=C.deckungMinE){ q.strafe+=C.deckungS; if(q.weg==="frei")q.weg="gedeckt"; ctx.ereignis({t:tE,station:"O02",art:"deckung",akteur:q.r.l.id,ziel:ziel.r.l.id,abstand_m:tkPoolRunde(dm,2)}); }
            else{ q.strafe+=C.streifS; q.nerven-=C.streifNerven; if(q.weg==="frei")q.weg="gestreift"; ctx.ereignis({t:tE,station:"O02",art:"streifschuss",akteur:"O02",ziel:q.r.l.id,abstand_m:tkPoolRunde(dm,2)}); }
          }
          ctx.zustand("O02",()=>({schuesse:[]})).schuesse.push({t:tE,ziel:ziel.r.l.id,treffer:reakt>=C.lockS});
          letzter=ziel; tr=tl+C.pauseS;
        }
        for(const p of P)ctx.buche(p.r,"O02",{basis:p.basis,strafe:p.strafe,wartet:0,versuche:p.versuche,nerven:p.nerven,weg:p.weg});
      }},

    // ---- O03 Gabelung: Bruecke (Dexterity, Will), Tuerenwand (Intelligence, Awareness), Schlammpfad (Determination, Stamina, Health) ----
    O03:{id:"O03",
      gruppe(ctx,recs){
        const C=TK_O03, n=recs.length;
        const z=ctx.zustand("O03",()=>({tueren:tkPoolMischen(["echt","pappe","wand"],ctx.strom(null,"O03-tueren")),bekannt:[],bruecke:[],gewaehlt:[]}));
        for(let i=0;i<n;i++){
          const r=recs[i], nz=r.l.pers, lh=ctx.lageHinten(i,n), nm=ctx.nervenMalus(r), zj=ctx.strom(r,"O03-wahl");
          const Eb=tkPoolEignung(r.werte,C.bruecke.werte), Et=tkPoolEignung(r.werte,C.tueren.werte), Es=tkPoolEignung(r.werte,C.schlamm.werte);
          const wissen=z.bekannt.filter(b=>b.t<=r.t), echtBekannt=wissen.some(b=>b.art==="echt");
          // Weg-Wahl: Nutzen = Lage x Neigung + Beziehung - Risiko, dazu die Passung der Werte (jede Figur liegt einem Weg mehr)
          const nutzen={
            bruecke:1.2*Eb+0.6*nz.mut*(0.5+lh)-0.55*(1-Eb)+0.1,
            tueren:1.2*Et+0.3*nz.geduld+(wissen.length?0.3+0.15*wissen.length:0)+(echtBekannt?0.4:0)-0.3*(1-Et)-(wissen.length?0:0.1),
            schlamm:1.2*Es+0.5*nz.geduld+0.3*(1-nz.mut)-0.45
          };
          let weg="schlamm", best=-1e9;
          for(const w of ["bruecke","tueren","schlamm"]){ const v=nutzen[w]+ctx.beziehung(r.l,null)+(zj()-0.5)*0.2; if(v>best){ best=v; weg=w; } }
          z.gewaehlt.push({id:r.l.id,weg,t:r.t});
          let basis=0, strafe=0, nerven=0, versuche=1, wegText=weg;
          if(weg==="schlamm"){ basis=C.schlamm.minS+C.schlamm.spanneS*(1-Es); }
          else if(weg==="bruecke"){
            const B=C.bruecke, zb=ctx.strom(r,"O03-bruecke"); basis=B.minS+B.spanneS*(1-Eb);
            // Halteseil kappen: wer die Bruecke gerade verlaesst, schickt einen Verfolger in den letzten 2 m ins Wasser (nur im ersten Versuch)
            let gekappt=false;
            for(const s of z.bruecke){
              if(s.gekappt)continue;
              const ab=B.laengeM*(1-(s.ende-r.t)/basis);
              if(s.ende<r.t||s.ende>r.t+basis||ab>B.kappenM)continue;
              const sz=ctx.strom(s.rec,"O03-kappen-"+r.l.id), sn=s.rec.l.pers;
              if(sn.aggression*(1-sn.fairness)+(sz()-0.5)*0.2<=B.kappenSchwelle)continue;
              s.gekappt=true; gekappt=true;
              ctx.ereignis({t:s.ende,station:"O03",art:"seil_gekappt",akteur:s.rec.l.id,ziel:r.l.id,abstand_m:tkPoolRunde(Math.max(0,ab),2)});
              if(sz()<0.3+0.5*(1-sn.fairness)){ ctx.ereignis({t:s.ende+0.1,station:"O03",art:"gelb",akteur:s.rec.l.id,ziel:r.l.id,abstand_m:tkPoolRunde(Math.max(0,ab),2)}); s.rec.gelb++; }
              break;
            }
            let tv=r.t;
            for(let v=1;v<=TK_ABLAUF.versucheMax;v++){
              versuche=v;
              const p=Math.min(0.98,tkPoolKlemme(B.pBasis+B.pE*Eb-0.1*(1-r.nerven/TK_ABLAUF.nervenStart),0.2,0.95)+TK_ABLAUF.lernen*(v-1));
              const faellt=(v===1&&gekappt)||(v<TK_ABLAUF.versucheMax&&zb()>=p);
              if(!faellt)break;
              strafe+=B.fehlS; nerven-=B.fehlNerven;
              ctx.ereignis({t:tv+basis*0.5,station:"O03",art:"bruecke_sturz",akteur:(v===1&&gekappt)?"seil":"bruecke",ziel:r.l.id});
              tv+=B.fehlS;
            }
            z.bruecke.push({rec:r,ende:r.t+basis+strafe,gekappt:false});
            if(versuche>1)wegText="bruecke, von vorn";
          }else{
            const T=C.tueren, zt=ctx.strom(r,"O03-tueren");
            const lesen=echtBekannt?T.lesenWissenS:T.lesenS; basis=lesen+T.gehenS+T.spanneS*(1-Et);
            const tSel=r.t+lesen; let kand=[0,1,2].filter(d=>!z.bekannt.some(b=>b.tuer===d&&b.t<=tSel&&b.art==="wand"));
            const pL=tkPoolKlemme(T.pBasis+T.pE*Et-nm,0.2,0.95); let tv=tSel;
            for(let v=1;v<=TK_ABLAUF.versucheMax;v++){
              versuche=v;
              const echtD=z.tueren.indexOf("echt");
              const bekEcht=z.bekannt.some(b=>b.art==="echt"&&b.t<=tSel);
              let d;
              if(bekEcht||echtD>=0&&kand.includes(echtD)&&zt()<pL)d=echtD; else d=kand.length?kand[Math.floor(zt()*kand.length)]:echtD;
              const art=z.tueren[d];
              if(art==="echt"){ z.bekannt.push({tuer:d,art:"echt",t:tv+0.5}); break; }
              if(art==="pappe"){ strafe+=T.pappeS; nerven-=T.pappeNerven; z.bekannt.push({tuer:d,art:"pappe",t:tv+0.5});
                ctx.ereignis({t:tv+0.5,station:"O03",art:"tuer_pappe",akteur:"tuerenwand",ziel:r.l.id}); tv+=T.pappeS; break; }
              strafe+=T.wandS; nerven-=T.wandNerven; z.bekannt.push({tuer:d,art:"wand",t:tv+0.5});
              ctx.ereignis({t:tv+0.5,station:"O03",art:"tuer_wand",akteur:"tuerenwand",ziel:r.l.id}); tv+=T.wandS;
              kand=kand.filter(x=>x!==d);
            }
            if(echtBekannt)wegText="tueren, Wissen";
          }
          ctx.buche(r,"O03",{basis,strafe,wartet:0,versuche,nerven,weg:wegText});
        }
      }},

    // ---- O04 Mauer: Raeuberleiter (3 s, Helfer zur selben Zeit am Fuss), Seil (4 s, nur einer), allein (9 s) ----
    O04:{id:"O04",
      gruppe(ctx,recs){
        const C=TK_O04, z=ctx.zustand("O04",()=>({seilBelegtBis:0,seilNutzung:[]}));
        const rang=new Map(recs.map((r,i)=>[r,i])), offen=recs.slice(), n=recs.length;
        const chN=(r)=>(tkPoolNorm(r.werte.charisma)-TK_NORM.min)/(TK_NORM.max-TK_NORM.min);
        const zeiten=(r)=>{ const E=ctx.E(r,"O04"); return {E,allein:C.alleinMin+C.alleinSpanne*(1-E),leiter:C.leiterMin+C.leiterSpanne*(1-E),seil:C.seilMin+C.seilSpanne*(1-E)}; };
        while(offen.length){
          const R=offen.shift(), zr=zeiten(R);
          // Helfer in der Naehe: wer innerhalb des Fensters am Fuss ankommt und will (Hilfsbereitschaft, Charisma des Bittenden, Lage, Beziehung)
          let H=null, bestN=0;
          for(const c of offen){
            if(c.t-R.t>C.fensterS)break;
            const zj=ctx.strom(c,"O04-hilfe-"+R.l.id);
            const nutzen=0.7*c.l.pers.hilfe+0.25*chN(R)+0.2*ctx.lageHinten(rang.get(c),n)-0.5+ctx.beziehung(c.l,R.l)+(zj()-0.5)*0.2;
            if(nutzen>bestN){ bestN=nutzen; H=c; }
          }
          if(H){
            offen.splice(offen.indexOf(H),1);
            const bereit=Math.max(R.t,H.t); let strafeR=0, nervenR=0, versucheR=1, wegR="leiter";
            // Leiter umstossen (Gelb): ein Dritter im Fenster, der dazu neigt
            for(const y of offen){
              if(Math.abs(y.t-bereit)>C.fensterS)continue;
              const yz=ctx.strom(y,"O04-umstoss"), yn=y.l.pers;
              if(yn.aggression*(1-yn.fairness)+(yz()-0.5)*0.2<=C.umstossSchwelle)continue;
              strafeR=C.umstossS; nervenR=-C.umstossNerven; versucheR=2; wegR="leiter, umgestossen";
              ctx.ereignis({t:bereit+0.8,station:"O04",art:"leiter_umgestossen",akteur:y.l.id,ziel:R.l.id,abstand_m:C.leiterM});
              ctx.ereignis({t:bereit+0.9,station:"O04",art:"gelb",akteur:y.l.id,ziel:R.l.id,abstand_m:C.leiterM}); y.gelb++;
              break;
            }
            ctx.ereignis({t:bereit+0.3,station:"O04",art:"raeuberleiter",akteur:H.l.id,ziel:R.l.id,abstand_m:C.leiterM});
            H.helfer++; z.leitern=(z.leitern||0)+1;
            ctx.buche(R,"O04",{basis:zr.leiter,strafe:strafeR,wartet:bereit-R.t,versuche:versucheR,nerven:nervenR,weg:wegR});
            ctx.buche(H,"O04",{basis:C.hochziehS,strafe:0,wartet:bereit-H.t,hilfe:zr.leiter,versuche:1,nerven:0,weg:"helfer"});
            continue;
          }
          // kein Helfer: Seil (immer nur einer, Belegt-bis-Zeit) oder allein, je nach Geduld
          const start=Math.max(R.t,z.seilBelegtBis), wartSeil=start-R.t;
          if(wartSeil+zr.seil<=zr.allein+(R.l.pers.geduld-0.5)*4){
            z.seilBelegtBis=start+zr.seil; z.seilNutzung.push({id:R.l.id,von:start,bis:start+zr.seil});
            ctx.ereignis({t:start,station:"O04",art:"seil",akteur:R.l.id,ziel:"seil"});
            ctx.buche(R,"O04",{basis:zr.seil,strafe:0,wartet:wartSeil,versuche:1,nerven:0,weg:"seil"});
          }else ctx.buche(R,"O04",{basis:zr.allein,strafe:0,wartet:0,versuche:C.anlaeufe,nerven:0,weg:"allein"});
        }
      }}
  };

  // ---------- eine Welle rechnen ----------
  function tkPoolWelleRechnen(w,kurs,saat,opt){
    const K=tkPoolKursNormal(kurs), zustaende={}, ereignisse=[];
    const recs=w.laeufer.map((l,i)=>({l,werte:(opt.ohneForm&&l.werteRein)?l.werteRein:l.werte,t:0,nerven:TK_ABLAUF.nervenStart,helfer:0,gelb:0,getroffen:0,
      stationen:[],wege:[],startVerzug:0,idx:i}));
    const ctx={
      welle:w.id, saat,
      strom:(r,key)=>tkPoolStrom(saat,w.id,r?r.l.id:"-",key),
      E:(r,id)=>{ r.eCache=r.eCache||{}; return r.eCache[id]!=null?r.eCache[id]:(r.eCache[id]=tkPoolStationE(r.werte,id)); },
      basis:(id,E)=>tkPoolBasisZeit(id,E),
      lageHinten:(i,n)=>n>1?i/(n-1):0.5,
      nervenMalus:(r)=>TK_ABLAUF.nervenMalus*(1-r.nerven/TK_ABLAUF.nervenStart),
      beziehung:(a,b)=>opt.beziehung?opt.beziehung(a,b):0,
      zustand:(id,neu)=>zustaende[id]||(zustaende[id]=neu()),
      ereignis:(e)=>{ e.t=tkPoolRunde(e.t,3); e.welle=w.id; ereignisse.push(e); },
      gefegt:(p,t)=>{ p.strafe+=TK_O01.treffS; p.nerven-=TK_O01.treffNerven; p.versuche=2; p.r.gefegt=(p.r.gefegt||0)+1;
        ctx.ereignis({t:t+TK_O01.wirkungS,station:"O01",art:"gefegt",akteur:"O01",ziel:p.r.l.id}); },
      buche:(r,id,b)=>{
        const basis=b.basis||0, strafe=b.strafe||0, wartet=b.wartet||0, hilfe=b.hilfe||0, von=r.t, bis=von+basis+strafe+wartet+hilfe;
        r.stationen.push({id,von,bis,basis,strafe,wartet,hilfe,versuche:b.versuche||1,nerven:b.nerven||0,weg:b.weg||"",ereignisse:[]});
        r.nerven=Math.max(TK_ABLAUF.nervenMin,r.nerven+(b.nerven||0)); r.t=bis;
      }
    };
    // Startverzug (Reaktion am Startschuss) je Laeufer aus der Saat, dann die Wegstuecke und Stationen der Reihe nach
    for(const r of recs){ r.startVerzug=ctx.strom(r,"start")()*TK_ABLAUF.startReaktionS; r.t=r.startVerzug; r.wegGesamt=tkPoolWegGesamt(r.werte); }
    for(let s=0;s<=K.folge.length;s++){
      for(const r of recs){ const dt=r.wegGesamt*K.wegAnteile[s]; r.wege.push({von:r.t,bis:r.t+dt}); r.t+=dt; }
      if(s===K.folge.length)break;
      const regel=TK_STATION_REGELN[K.folge[s].id];
      const reihe=recs.slice().sort((a,b)=>(a.t-b.t)||(a.idx-b.idx));
      regel.gruppe(ctx,reihe);
    }
    // Ereignisse den Laeufer-Stationen zuordnen (Akteur und Ziel)
    const byId=new Map(recs.map(r=>[r.l.id,r]));
    ereignisse.sort((a,b)=>a.t-b.t);
    for(const e of ereignisse)for(const id of [e.akteur,e.ziel]){ const r=byId.get(id); if(!r)continue; const st=r.stationen.find(x=>x.id===e.station); if(st&&!st.ereignisse.includes(e))st.ereignisse.push(e); }
    return {recs,ereignisse,zustaende};
  }

  // Gruppen aus je hoechstens vier Teams (gleichmaessig verteilt), Wellen = je zwei Slots (Slot 1+2, 3+4, 5+6; ungerades k: letzte Welle ein Laeufer je Team)
  function tkPoolWellenPlan(laeufer,teams,k){
    const T=teams&&teams.length?teams.slice():[...new Set(laeufer.map(l=>l.team))];
    const g=Math.max(1,Math.ceil(T.length/TK_ABLAUF.gruppeTeams)), basis=Math.floor(T.length/g), extra=T.length%g, gruppen=[];
    for(let i=0,p=0;i<g;i++){ const n=basis+(i<extra?1:0); gruppen.push(T.slice(p,p+n)); p+=n; }
    const kk=k||Math.max(1,...laeufer.map(l=>l.slot||1)), nw=Math.ceil(kk/2), wellen=[];
    gruppen.forEach((gt,gi)=>{ for(let wi=1;wi<=nw;wi++){
      const mitglieder=[];
      for(const t of gt)for(const l of laeufer.filter(x=>x.team===t&&Math.ceil((x.slot||1)/2)===wi&&(x.slot||1)<=kk).sort((a,b)=>(a.slot||0)-(b.slot||0)))mitglieder.push(l);
      if(mitglieder.length)wellen.push({id:"G"+(gi+1)+"-W"+wi,gruppe:gi+1,nr:wi,teams:gt,laeufer:mitglieder});
    } });
    return {gruppen,wellen};
  }

  // Der Einstieg. laeufer: [{id,team,slot,name,werte,werteRein?,pers}], teams (optional, sonst aus den Laeufern), k, kurs, saat, ohneForm (reine Eignung), beziehung(a,b)
  function tkPoolRennen(o){
    o=o||{}; const saat=o.saat==null?1:o.saat, laeufer=o.laeufer||[];
    const plan=tkPoolWellenPlan(laeufer,o.teams,o.k), K=tkPoolKursNormal(o.kurs);
    const probleme=tkPoolKursPruefen(o.kurs);
    if(probleme.length)return {ok:false,probleme,wellen:[],laeufer:{},ereignisse:[],gesamtDauer:0};
    const ausL={}, ausW=[], alleE=[], endeJeGruppe={};
    for(const w of plan.wellen){
      const e=tkPoolWelleRechnen(w,o.kurs,saat,o);
      const start=endeJeGruppe[w.gruppe]!=null?endeJeGruppe[w.gruppe]+TK_ABLAUF.wellenPauseS:0;
      const reihe=e.recs.slice().sort((a,b)=>(a.t-b.t)||(a.idx-b.idx));
      const foto=[];
      reihe.forEach((r,i)=>{ r.platz=i+1; if(i>0&&r.t-reihe[i-1].t<TK_ABLAUF.fotofinishS){ foto.push([reihe[i-1].l.id,r.l.id,tkPoolRunde(r.t-reihe[i-1].t,3)]); r.foto=reihe[i-1].foto=true; } });
      const dauer=reihe.length?reihe[reihe.length-1].t:0; endeJeGruppe[w.gruppe]=start+dauer;
      for(const r of e.recs){
        const st=r.stationen.map(s=>({...s,von:tkPoolRunde(s.von),bis:tkPoolRunde(s.bis),basis:tkPoolRunde(s.basis),strafe:tkPoolRunde(s.strafe),wartet:tkPoolRunde(s.wartet),hilfe:tkPoolRunde(s.hilfe)}));
        ausL[r.l.id]={id:r.l.id,name:r.l.name,team:r.l.team,slot:r.l.slot,welle:w.id,zielzeit:r.t,platz:r.platz,fotofinish:!!r.foto,startVerzug:r.startVerzug,
          stationen:r.stationen,wege:r.wege.map(x=>({von:x.von,bis:x.bis})),nerven:r.nerven,helferPunkte:r.helfer,gefegt:r.gefegt||0,
          geschubst:e.ereignisse.filter(x=>x.art==="schubs"&&x.ziel===r.l.id).length,getroffen:r.getroffen,gelb:r.gelb};
      }
      ausW.push({id:w.id,gruppe:w.gruppe,nr:w.nr,teams:w.teams,laeufer:w.laeufer.map(l=>l.id),start:tkPoolRunde(start),dauer:tkPoolRunde(dauer),ende:tkPoolRunde(start+dauer),
        platzFolge:reihe.map(r=>r.l.id),fotofinish:foto,
        kanone:(e.zustaende.O02?e.zustaende.O02.schuesse:[]),ereignisse:null});
      alleE.push(...e.ereignisse);
    }
    ausW.forEach((w,i)=>{ w.ereignisse=alleE.filter(x=>x.welle===w.id); });
    const gesamt=Math.max(0,...Object.values(endeJeGruppe));
    return {ok:true,fassung:TK_POOL_FASSUNG,saat,k:o.k||null,wellen:ausW,laeufer:ausL,ereignisse:alleE,gesamtDauer:tkPoolRunde(gesamt),kurs:K.folge.map(e=>e.id)};
  }

  // Buchhaltung und Grundregeln nachrechnen (gibt eine Liste von Abweichungen zurueck; leer = in Ordnung)
  function tkPoolPruefen(erg){
    const p=[];
    for(const id in erg.laeufer){
      const l=erg.laeufer[id]; let summe=l.startVerzug;
      for(const w of l.wege)summe+=w.bis-w.von;
      for(const s of l.stationen){
        const d=s.bis-s.von; summe+=d;
        if(Math.abs(d-(s.basis+s.strafe+s.wartet+s.hilfe))>1e-6)p.push(id+" "+s.id+": Dauer != basis+strafe+wartet+hilfe");
        if(s.versuche<1||s.versuche>TK_ABLAUF.versucheMax-1)p.push(id+" "+s.id+": Versuche "+s.versuche);
      }
      if(Math.abs(summe-l.zielzeit)>1e-6)p.push(id+": Zielzeit != Summe");
      if(!(l.zielzeit>0))p.push(id+": kein Ziel");
    }
    for(const w of erg.wellen){ const pl=w.platzFolge.map(i=>erg.laeufer[i].platz); if(pl.some((x,i)=>x!==i+1))p.push(w.id+": Plaetze mit Luecke"); }
    return p;
  }

  // ---------- Adapter: echte Engine-Spieler (SQUAD/OPP/echterKader) -> Eingabe ----------
  // werte = mit Form/Moral/Formkarten ueber die vorhandene Eignungs-Kette (gehoben + breitPunkteVon, wie in bauSpurt), werteRein = Rohwerte (Abnahme-Sicht, `ohneForm`).
  // Neigungen aus der Persoenlichkeit (leitePers/persOf) ueber das Kontaktprofil (kb, ha, di, aw) und PERS (form, selb), alle 0..1:
  //   mut = (kb + (100-selb))/200, geduld = (aw + selb + di)/300, hilfe = 0,5 form + 0,3 schutz + 0,2 di, fairness = di/100, aggression = (kb + ha + (100-di))/300.
  function tkPoolNeigungen(p){
    const key=(typeof persOf!=="undefined"&&persOf[p.n])||leitePers(p).key, kp=kontaktProfil(p,key), P=PERS[key]||PERS.duellant;
    return {key,mut:(kp.kb+(100-P.selb))/200,geduld:(kp.aw+P.selb+kp.di)/300,hilfe:0.5*P.form/100+0.3*(kp.schutz?1:0)+0.2*kp.di/100,fairness:kp.di/100,aggression:(kp.kb+kp.ha+(100-kp.di))/300};
  }
  function tkPoolLaeufer(p,opt){
    opt=opt||{}; const d="takeshis-castle", roh=p.a||{}, pick=(a)=>{ const o={}; for(const k of TK_POOL_WERTE)o[k]=a[k]!=null?+a[k]:0; return o; };
    let mit=roh;
    try{ mit=mitAufschlag(gehoben(p),breitPunkteVon(p,d),betroffeneAttribute(null,d,false),d); }catch(e){ mit=roh; }
    return {id:opt.id!=null?opt.id:p.n,name:p.n,team:opt.team,slot:opt.slot,werte:pick(mit),werteRein:pick(roh),pers:tkPoolNeigungen(p)};
  }
  function tkPoolSpielerVon(u){
    if(u&&u.a)return u;
    const liste=[].concat(typeof SQUAD!=="undefined"?SQUAD:[],typeof OPP!=="undefined"?OPP:[]);
    return liste.find(x=>x.n===(u&&u.n))||null;
  }
  // Standardkader fuer Sonden und Tests: nTeams Teams mit je k Laeufern, reihum aus SQUAD/OPP (Namen mit Teamnummer, damit sie eindeutig sind)
  function tkPoolKader(nTeams,k,opt){
    const quelle=[].concat(SQUAD,OPP).filter(x=>x&&x.a), res=[];
    for(let t=0;t<nTeams;t++)for(let s=1;s<=k;s++){ const p=quelle[(t*k+s-1)%quelle.length];
      res.push(tkPoolLaeufer(p,{id:"T"+(t+1)+"-"+s+" "+p.n,team:"T"+(t+1),slot:s,...(opt||{})})); }
    return res;
  }
  // Stempel-Leser (noch nichts angeschlossen): "pool" = neue Mechanik; Standard/alt = heutiger Kurs. Muster takeshiKursWaehlen (63-01).
  function tkPoolAn(){ const f=(typeof echterKader!=="undefined")&&echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.takeshiPool; return f==="pool"; }

  function tkPoolKarte(){
    const E=(id)=>({id,werte:tkPoolHind(id).werte});
    const ids=Object.keys(TK_STATION_REGELN), allePw=ids.some(i=>{ const w=tkPoolHind(i).werte; return w.power||w.spirit; });
    return {fassung:TK_POOL_FASSUNG,norm:TK_NORM,weg:TK_WEG,ablauf:TK_ABLAUF,o01:TK_O01,o02:TK_O02,o03:TK_O03,o04:TK_O04,kurs:TK_KURS_STANDARD,wegAnteile:TK_WEG_ANTEILE,
      stationen:ids.map(E),kursProbleme:tkPoolKursPruefen(),powerSpiritAnteil:allePw,stempel:tkPoolAn()};
  }
  function sondenTkPool(){ return {
    tkPoolRennen:(o)=>{ o=o||{}; const k=o.k||6, laeufer=o.laeufer||tkPoolKader(o.teamsN||4,k,{});
      const erg=tkPoolRennen({...o,laeufer,k}); erg.probleme=tkPoolPruefen(erg); return erg; },
    tkPoolKarte:()=>tkPoolKarte(),
  }; }
  // </hash-aus>
