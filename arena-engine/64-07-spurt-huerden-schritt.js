  // ================ SPURT: DER SCHRITT KOMMT AUS DEM TEMPO (stepHuerden, Ziel 9) ================
  // Angeschlossen ueber bahnBewegung() oben, exklusiv auf `art.spurt` gegated
  // (`if(art.spurt && typeof stepHuerden==="function"){...}` — dieser Waechter wartete seit
  // PR 0.3 auf genau diese Funktion, "Rein deskriptiv, ohne Wirkung, bis Ziel-PR 9
  // stepHuerden() liefert", s. BAHN_ART.spurt-Kopfkommentar). Spurt war damit die letzte der
  // vier Bahnen ohne eigene Bewegungspose — Takeshi (stepParcours)/Staffel (stepStaffel)/
  // Zeitfahren (stepZeitfahren) hatten ihre schon.
  //
  // DIESELBE URSACHE WIE BEI ZEITFAHREN (Chris 13.09., "lauf animationen! momentan schweben
  // alle" — PR #908, s. stepZeitfahren-Kommentar direkt oberhalb): `stepSim()` springt fuer
  // JEDE Bahn-Disziplin ueber `if(istBahn(disc))return stepSpurt(dt);` aus der Funktion,
  // BEVOR die Zeile `t+=dt;` erreicht wird — die globale Sprite-Animationsuhr `t` bleibt auf
  // der gesamten Bahn eingefroren. `zeichneSpurt()`s `parcSpriteArg.vizAniPhase:u.vizSchritt`
  // liest deshalb, wenn niemand `u.vizSchritt` schreibt, `zeichneSprite()`s Rueckfallformel
  // `(t*7+u.id)` — bei eingefrorenem `t` eine KONSTANTE je Laeufer: jede Figur gleitet als
  // stehendes Einzelbild ueber die Bahn. PR #908 hat das nur fuer Time-Trial behoben
  // (`art.zeitfahren`-Zweig in bahnBewegung); dieselbe Lecke stand fuer Spurt weiterhin offen
  // (empirisch bestaetigt VOR dieser Aenderung: `typeof stepHuerden` war `"undefined"`, der
  // Waechter in bahnBewegung() also ein stiller No-Op, exakt wie der Kopfkommentar an
  // BAHN_ART.spurt es seit PR 0.3 ankuendigt).
  //
  // DAS MUSTER 1:1 AUS stepZeitfahren UEBERTRAGEN — mit einer Kuerzung: Spurt kennt keine
  // Startrampe (`art.startAbstand` ist nur bei Time-Trial gesetzt, s. BAHN_ART["time-trial"];
  // Spurts `u.startT` bleibt fuer jeden Laeufer 0, alle starten gemeinsam), der
  // `wartet`/`vizRampe`-Zweig aus stepZeitfahren entfaellt deshalb ganz. Neu dazu kommt der
  // Hindernis-Stopp: waehrend `u.huerde>0` (Technik-/Wucht-Wurf an einer Station laeuft, s.
  // BAHN_ART.spurt.hindernisTypen/huerdePreis) treten die Beine still, genau wie beim
  // Warten auf der Zeitfahren-Rampe.
  //
  // DERSELBE VERTRAG WIE stepZeitfahren/stepStaffel/stepParcours, WOeRTLICH: geschrieben
  // werden AUSSCHLIESSLICH neue, praesentationale viz*-Felder (`vizSchritt`,
  // `vizErschoepft`, seit dem Ton-/Pose-Auftrag unten zusaetzlich `vizHuerdeTon`,
  // `vizRissTon`, `vizZielTon`, `vizHuerde`), NIEMALS
  // u.pos/u.v/u.reserve/u.huerde/u.fertig/rennT/rennFertig/done, und es faellt KEIN
  // rr()-Aufruf an — disziplinProbe()/miss-alle-disziplinen.mjs durchlaufen diese Funktion
  // mit jedem Frame mit. NACHGEMESSEN, nicht nur behauptet: `node scripts/miss-alle-
  // disziplinen.mjs 24 spurt` liefert vor und nach dieser Funktion exakt dieselbe
  // Rangtreue (s. PR-Beschreibung) — die einzige Bewegung, die Spurt in dieser PR zeigt,
  // kommt aus der Feldgroessen-Aenderung (jeSeite 4->6) oben, nicht von hier. `sfx()` ruft
  // nachweislich nie `rr()` und ist ohne AudioContext ein stiller No-Op — derselbe Vertrag,
  // mit dem stepStaffel()/stepZeitfahren() oben schon Ton aus einer step*-Funktion loesen.
  const HUERDEN_SCHRITT_PX=46;   // dieselbe Trittfrequenz-Kalibrierung wie ZF_SCHRITT_PX oben
  let spurtStartschussAn=false;  // rein praesentational; s. reset() fuer den N1-Fix (PR #879-Muster)
  function stepHuerden(dt,art){
    // STARTSCHUSS: einmal je Rennen, dasselbe Modul-Flaggen-Muster wie
    // staffelStartschussAn (s. dort) — reset() setzt sie explizit zurueck (N1-Fix), sonst
    // bliebe der Startschuss ab dem zweiten Spurt-Rennen stumm.
    if(!spurtStartschussAn){ sfx("spurt","startschuss"); spurtStartschussAn=true; }
    const dtSicht=dt*zeitFaktor();          // Sekunden, die der ZUSCHAUER erlebt
    for(const u of LAEUFER){
      if(u.vizSchritt==null){
        u.vizSchritt=(u.id||0)*2.3; u.vizErschoepft=0;
        // TON-/POSE-MERKER (A4+M4, Opus-Plan 16.09. Abschnitt 5.2): dasselbe Init-Muster
        // wie bei stepZeitfahren oben. `vizHuerdeTon` haelt den zuletzt GESEHENEN
        // Huerde-Zustand fest (Kante, nicht Zustand — sonst ein Klick je Frame waehrend der
        // ganzen Huerdenberuehrung statt eines einzigen). `vizHuerde` ist NEU fuer M4 (den
        // Sprungausschlag in zeichneSpurt(), s. dort): weich nachgezogen aus `u.huerde>0`,
        // exakt dieselbe `1-Math.exp(-dt/…)`-Glaettung wie `vizErschoepft` zwei Zeilen
        // darunter.
        u.vizHuerdeTon=false; u.vizRissTon=false; u.vizZielTon=false; u.vizHuerde=0;
      }
      // BUGFIX (Chris' Meldung, Screenshot "Von vorn"/Nahili-Ke: "sie hat beim rennen
      // teilweise immer die stand animation noch mit drin"): die Zeile stand bis hierher
      // als `const faehrt=u.fertig==null && !(u.huerde>0); if(faehrt)u.vizSchritt+=...` —
      // "WAEHREND EINES HINDERNIS-STOPPS TRETEN DIE BEINE STILL, derselbe Gedanke wie
      // stepZeitfahrens Startrampe". Das stimmte, SOLANGE `u.huerde>0` auch wirklich
      // `u.v===0` bedeutete. Seit dem "Kriechen"-Paket (spurtSaeule.kriechen, per Default
      // AN, s. `let spurtSaeule={aktiv:true,...,kriechen:true}` oben und Chris' Freigabe
      // 04.10.) ist das nicht mehr so: tempoVon() multipliziert waehrend `u.huerde>0` mit
      // `(u.kriechK||0)` statt mit 0 (Spurt: `kriechAnteil:0.25`, s. BAHN_ART.spurt) — der
      // Laeufer KRIECHT mit 25% Tempo weiter vorwaerts, steht also nicht mehr wirklich.
      // Nachgemessen (Playwright, echtes Spurt-Rennen): `u.pos` ruckelt an jeder der sieben
      // Huerden-Stationen sichtbar weiter (v ~25% statt 0), waehrend `u.vizSchritt` hier
      // exakt einfriert (gemessen: 20 Frames in Folge exakt derselbe Wert) — die Figur
      // gleitet die ganze Stationsdauer (`huerdePreis`, hier 1,45s) im eingefrorenen
      // Gehbild voran: genau die "Stand-Animation mitten im Rennen", die Chris sah, und das
      // an JEDER der sieben Stationen, nicht nur bei einem echten Sturz (den zeigt ohnehin
      // schon `u.down` -> "hurt"/"tod", unabhaengig von dieser Zeile).
      //
      // FIX: derselbe Lesezugriff wie bei stepParcours/stepClimbing (`u.v`, das tempoVon()
      // bereits korrekt auf die Kriech-Geschwindigkeit herunterskaliert hat) OHNE die
      // zusaetzliche `!(u.huerde>0)`-Bremse — ist `u.v` durch das Kriechen klein, aber
      // nicht 0, laeuft die Schrittphase proportional langsam mit statt stillzustehen; ist
      // `u.v` (z. B. ohne das Kriechen-Paket, QA-Schalter aus) wirklich 0, bleibt die
      // Schrittphase trotzdem von selbst stehen (0*dt=0) — bit-identisch zum alten
      // Verhalten fuer genau den Fall, fuer den es gedacht war. Reine Praesentation: liest
      // nur `u.v`/`u.fertig`, schreibt ausschliesslich `u.vizSchritt` (dasselbe Feld wie
      // vorher), kein rr(), keine Ruecklesung durch tempoVon()/MOTOREN.spurt.wert() —
      // derselbe Vertrag wie der Rest dieser Funktion.
      if(u.fertig==null)u.vizSchritt+=dtSicht*Math.max(0,u.v||0)/HUERDEN_SCHRITT_PX;
      // ---- HUERDEN-TON (TON_KATALOG.spurt.huerde), an der KANTE `u.huerde>0`: feuert nur
      // beim EINTRITT in den Hindernis-Stopp, nicht in jedem Frame, waehrend er anhaelt.
      const huerdeAktiv=u.huerde>0;
      if(huerdeAktiv && !u.vizHuerdeTon)sfx("spurt","huerde");
      u.vizHuerdeTon=huerdeAktiv;
      // M4: HUERDENFLUG-POSE, weich aus `u.huerde>0` nachgezogen (s. Kommentar oben) --
      // gelesen von zeichneSpurt() als Sprunghoehe/Beinstreckung, exakt nach dem
      // zfTilt/zfHaltung-Muster, das PR #948 fuer Zeitfahren vorgemacht hat.
      u.vizHuerde+=((huerdeAktiv?1:0)-u.vizHuerde)*(1-Math.exp(-dt/0.12));
      // ---- RISS-TON (TON_KATALOG.spurt.riss), an der Kante `u.leer` (Erschoepfung
      // erreicht) -- derselbe Zustand, den `ziel` zwei Zeilen unten fuer `vizErschoepft`
      // schon liest, hier nur als Einmal-Ereignis statt einer stetigen Anzeige.
      if(u.leer && !u.vizRissTon){ u.vizRissTon=true; sfx("spurt","riss"); }
      // ERSCHOEPFUNG, 0..1 — zeichenidentisch zu stepZeitfahren (s. dort fuer die
      // Begruendung der Konstanten 0,35).
      const anteil=u.reserveMax>0?Math.max(0,Math.min(1,u.reserve/u.reserveMax)):1;
      const ziel=u.leer?1:Math.max(0,1-anteil/0.35);
      u.vizErschoepft+=(ziel-u.vizErschoepft)*(1-Math.exp(-dt/0.35));
      // ---- ZIEL-TON (TON_KATALOG.spurt.ziel), einmalig wie bei stepZeitfahren/stepStaffel.
      if(u.fertig!=null && !u.vizZielTon){ u.vizZielTon=true; sfx("spurt","ziel"); }
    }
  }

  // PHASE 2 SCHRITT 2 (06.12.): aus dem Zieleinlauf von stepSpurt() gezogen, Aufruf dort an derselben Stelle als
  // `if(BA().spurt&&spurtSaeule.aktiv&&zielPlatz===2&&!spurtFotofinishGezeigt)spurtFotofinish(u);`. Kein rr().
  function spurtFotofinish(u){
    // S-N5 FOTOFINISH-LUPE (Spurt, nur mit QA-Schalter): liegt Platz 2 weniger als
    // 0,1 echte Sekunden hinter Platz 1, ein eigener Banner mit dem Abstand. KEINE
    // Pause, kein Standbild, keine Wandzeit — nur der Banner ueber den laufenden Bildern
    // (die angehaltene Sekunde aus dem Konzept waere Klasse T und ist nicht gebaut).
    const erster=rennFertig.filter(x=>!x.raus)[0];
    const real=erster?bahnRealSek(rennT-erster.fertig):null;
    if(real!=null&&real<SPURT_FOTOFINISH_SEK){
      spurtFotofinishGezeigt=true;
      callout("FOTOFINISH · "+erster.n+" vor "+u.n+" um "+real.toFixed(2).replace(".",",")+" s");
    }
  }

  // PHASE 2 SCHRITT 2 (06.12.): aus der Hindernis-Schleife von stepSpurt() gezogen, Aufruf dort als
  // `if(u.jokerIdx!=null && !u.jokerGenommen && HUERDEN_N().indexOf(h)===u.jokerIdx){ spurtJokerNehmen(u,A,h); continue; }`
  // -- das `continue` bleibt im Chassis. Kein rr().
  function spurtJokerNehmen(u,A,h){
  // S-N1 JOKER (Spurt, QA-Schalter): an SEINER Joker-Station kein Stopp, kein Wurf,
  // kein Sturz — er biegt in die Schleife ab. Der Ueberstand dieses Ticks zaehlt schon
  // als Schleifenstrecke. Ohne Schalter ist u.jokerIdx undefined, der Vergleich falsch.
    u.jokerGenommen=true; u.jokerPos=h;
    u.umwegRest=Math.max(0,(A.jokerLaenge||0)-(u.pos-h)); u.pos=h;
    const ji=u.jokerIdx, jw=(A.hindernisWorte||[])[ji]||("Station "+(ji+1));
    schwebe({...laeuferSchwebeXY(u,-20),txt:"JOKER",life:1.1,crit:false,_laeufer:u.id});
    feedEreignis(u.seite,u.n+" nimmt den Joker — läuft außen um "+jw+" herum.");
  }

  // PHASE 2 SCHRITT 2 (06.12.): aus stepSpurt() gezogen (Fortschritt des Ticks), Aufruf dort als
  // `if(u.umwegRest>0)spurtJokerSchleife(u,dt,strecke); else u.pos+=u.v*dt/strecke;`. Kein rr().
  function spurtJokerSchleife(u,dt,strecke){
    // S-N1 JOKER-SCHLEIFE (Spurt, QA-Schalter): solange `u.umwegRest` offen ist, fliesst der
    // Fortschritt zuerst in die Schleife — er laeuft, aber nicht auf der Hauptstrecke. Ohne
    // Schalter ist umwegRest undefined und die Zeile im else-Zweig die alte.
    const schritt=u.v*dt/strecke, ab=Math.min(u.umwegRest,schritt);
    u.umwegRest-=ab; u.pos+=schritt-ab;
    if(u.umwegRest<=0){
      u.umwegRest=0;
      schwebe({...laeuferSchwebeXY(u,-20),txt:"zurück auf der Bahn",life:.8,crit:false,_laeufer:u.id});
    }
  }

  // ---- SPURT, TACKLE NUR BEI ECHTER NAEHE (23.12., Stempel spurtTackleNaehe, lib/resolve/spurt-tackle-naehe.ts). Gerempelt wird nur, wenn beide in der
  // Rechnung hoechstens SPURT_NAEHE.maxM auseinander sind (Vorbild Zeitfahren, 1,4 m). Weltmass wie die Iso-Bahn (65-03): 200 m, Spurbreite 1,35 m.
  // Nur der Kader-Umschlag (`formatByDisciplineId.spurtTackleNaehe="nah"`) oder der Messhebel schalten ein; ohne beides rechnet der Spurt wie vorher.
  // `rate` ersetzt unter der Regel die Gelegenheitsrate (BAHN_ART.spurt.tackleRate 1,0): echte Naehe ist selten, wer dran ist, langt zu. Gezaehlt am 23.12.
  // (40 Rennen): Versuche je Rennen alt 0,45 (Abstand bis 6,5 m), neu ohne Rate 0,03, neu mit Rate 30 rund 0,53 (Abstand nie ueber 1,4 m).
  const SPURT_NAEHE=Object.freeze({weltM:200, spurM:1.35, maxM:1.4, rate:30});
  let spurtNaeheExplizit=null;          // Messhebel window.__arena.spurtTackleNaehe("neu"|"alt"|null)
  const spurtTackleLog=[];              // nur Buchhaltung je Rennen: {t, id, ziel, abstandM}; ohne Wirkung auf die Rechnung
  function spurtNaeheAktiv(){
    if(spurtNaeheExplizit)return spurtNaeheExplizit==="neu";
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.spurtTackleNaehe;
    return f==="nah";
  }
  function spurtAbstandM(u,o){ return Math.hypot((o.pos-u.pos)*SPURT_NAEHE.weltM,(o.bahnZ-u.bahnZ)*SPURT_NAEHE.spurM); }

  // ---- SPURT, DRAENGELN MIT WIRKUNG (30.12., Chris: "man muss nicht auf seiner startlane bleiben sondern kann auch draengeln und rangeln"), Stempel
  // spurtDraengeln (lib/resolve/spurt-draengeln.ts), nur neue Spiele; hier der Huerdenlauf, die Hatz steht in 63-08. Unter der Regel ist die QUERLAGE GERECHNET (Meter, dieselbe
  // Welt wie die Iso-Bahn: Spuren 0,95 m): nach dem Start laeuft das Feld zusammen, webt, schert zum Ueberholen aus, niemand laeuft durch einen anderen.
  // Die Anzeige (65-03) zeichnet genau diese Lage. Gedraengt wird nur, wenn zwei GEGNER gerechnet hoechstens SPURT_NAEHE.maxM beieinander sind; das
  // ersetzt den alten Rempler. Durchsetzen Kraft/Qual/Entschlossenheit, Stehenbleiben Geschick/Wille/Gesundheit, Ausweichen Wahrnehmung/Geschick;
  // Haerte und Aggressivitaet der Persoenlichkeit = wie oft, wenig Disziplin = mehr Fouls. Jeder Versuch kostet Kraft, ein Fehlversuch wirft den
  // Angreifer selbst zurueck. Zufall nur aus dem eigenen Strom; Zustand je Rennen in einer WeakMap am LAEUFER-Feld, kein Feld am Laeufer.
  const SPURT_DRG=Object.freeze({spur:0.95, ab:4, voll:14, sep:0.74, lang:1.15, hPulk:1.5, hRaus:2.3, rampe:14, weben:0.2, raus:0.45, vor:5,
    bis:0.95, rate:9, cd:1.0, schon:0.7, dauerDuell:0.22, puste:4, bremse:0.5,
    ausBasis:0.12, foulBasis:0.11, strauchelAnteil:0.26,
    tFehl:0.2, tLeer:0.15, tDraengMin:0.2, tDraengSpanne:0.2, tStrauchel:0.6, tFoul:0.8, tFoulOpfer:0.15});
  let spurtDrgExplizit=null;          // Messhebel window.__arena.spurtDraengeln("neu"|"alt"|null)
  const spurtDrgRennen=new WeakMap(); // LAEUFER-Feld eines Rennens -> {s, log, z: WeakMap je Laeufer}
  function spurtDrgAktiv(){
    if(spurtDrgExplizit)return spurtDrgExplizit==="neu";
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.spurtDraengeln;
    return f==="ja";
  }
  const spurtDrgAn=()=>spurtDrgAktiv()&&!!BA().spurt&&!bahnHatzAktiv&&!bahnHyroxAktiv;
  const spurtDrgStand=()=>spurtDrgRennen.get(LAEUFER)||null;
  const spurtDrgVon=(u)=>{ const R=spurtDrgStand(); return R?R.z.get(u)||null:null; };
  function spurtDrgRr(R){
    R.s=(R.s+0x6D2B79F5)>>>0;
    let z=R.s;
    z=Math.imul(z^(z>>>15),z|1);
    z^=z+Math.imul(z^(z>>>7),z|61);
    return ((z^(z>>>14))>>>0)/4294967296;
  }
  // Tempo-Faktor der laufenden Bremse (1 = keine); gelesen von stepSpurt() direkt nach tempoVon().
  function spurtDrgTempo(u){ const m=spurtDrgVon(u); return m&&rennT<m.bremsBis?SPURT_DRG.bremse:1; }
  // `verlust` Sekunden Zeit: so lange auf halbem Tempo, dass am Ende `verlust` fehlt.
  function spurtDrgBremsen(m,verlust){ m.bremsBis=Math.max(rennT,m.bremsBis)+verlust/(1-SPURT_DRG.bremse); }
  const spurtDrgAttr=(u,k)=>{ const a=zfKoAttr.get(u)||{}; return Number.isFinite(a[k])?a[k]:50; };
  const spurtDrgDurch=(u)=>0.4*spurtDrgAttr(u,"power")+0.3*spurtDrgAttr(u,"torment")+0.3*spurtDrgAttr(u,"determination");
  const spurtDrgSteh=(u)=>0.4*spurtDrgAttr(u,"dexterity")+0.4*spurtDrgAttr(u,"will")+0.2*spurtDrgAttr(u,"health");
  const spurtDrgAus=(u)=>0.5*spurtDrgAttr(u,"awareness")+0.5*spurtDrgAttr(u,"dexterity");
  const spurtDrgKlemme=(v,a,b)=>Math.max(a,Math.min(b,v));
  // Einmal je Schritt, VOR der Laeufer-Schleife von stepSpurt(): Querlage fortschreiben, dann die Zweikaempfe.
  function spurtDrgSchritt(dt){
    if(!spurtDrgAn())return;
    let R=spurtDrgRennen.get(LAEUFER);
    if(!R){ R={s:(seed^0x44524731)>>>0, log:[], z:new WeakMap(), breite:LAEUFER.length*SPURT_DRG.spur}; spurtDrgRennen.set(LAEUFER,R); }
    const D=SPURT_DRG, L=SPURT_NAEHE.weltM, mitte=R.breite/2, engen=(BA().hindernisse||[]).map(h=>h*L+0.6);
    const liste=[];
    for(const u of LAEUFER){
      let m=R.z.get(u);
      const x=u.pos*L;
      if(!m){ m={q:(u.bahnZ+0.5)*D.spur, x, dx:0, neig:0, cd:0, schon:-1, bremsBis:-1, duell:null, ueber:null, lo:0, hi:R.breite}; R.z.set(u,m); }
      m.dx=spurtDrgKlemme(x-m.x,0,3); m.x=x;
      if(u.fertig!=null||u.raus)continue;
      const los=spurtDrgKlemme((x-D.ab)/(D.voll-D.ab),0,1);
      let nah=9e9; for(const e of engen){ const d=Math.abs(x-e); if(d<nah)nah=d; }
      // VOR DER HUERDE FAECHERT DAS FELD AUF (jeder an sein Stueck), dazwischen laeuft es zusammen -- sonst stapeln sich zwoelf an einer Station.
      m.fach=spurtDrgKlemme((D.rampe-nah)/(D.rampe*0.6),0,1);
      const voll=mitte-0.35, hh=voll+(D.hRaus-voll)*los*(1-m.fach);
      m.los=los; m.lo=mitte-hh; m.hi=mitte+hh;
      liste.push({u,m,q0:(u.bahnZ+0.5)*D.spur});
    }
    const vorn=[...liste].sort((a,b)=>b.m.x-a.m.x||a.u.id-b.u.id);
    const je=new Map(liste.map(a=>[a.u.id,a]));
    for(const a of vorn){
      const m=a.m, u=a.u;
      if(m.duell&&rennT>m.duell.bis){ m.duell=null; }
      let ziel, rate=D.weben;
      const partner=m.duell&&je.get(m.duell.id);
      if(m.los>0.5&&!m.ueber)for(const b of vorn){
        const w=b.m.x-m.x; if(b===a||w<=0.2||w>D.vor||Math.abs(b.m.q-m.q)>1||(u.v||0)<=(b.u.v||0)*1.01)continue;
        const seite=m.q-b.m.q>0.05?1:(m.q-b.m.q<-0.05?-1:(m.hi-b.m.q>b.m.q-m.lo?1:-1));
        m.ueber={id:b.u.id,seite:(b.m.q+seite*1.3>m.hi||b.m.q+seite*1.3<m.lo)?-seite:seite}; break;
      }
      const v=m.ueber&&je.get(m.ueber.id);
      if(m.ueber&&!v)m.ueber=null;
      m.neig=0;
      if(partner){
        // Schulterduell: erst hineindraengen, dann loesen (der Verlierer bzw. der Abgeprallte wird weggedrueckt)
        const sg=m.q>=partner.m.q?1:-1, t=1-(m.duell.bis-rennT)/D.dauerDuell;
        if(t<0.45){ ziel=partner.m.q+sg*0.6; rate=0.6; m.neig=sg*0.2; }
        else if(m.duell.weicht){ ziel=m.q+sg*0.6; rate=0.5; m.neig=sg*-0.16; }
        else ziel=m.q;
      } else if(v){
        const w=m.x-v.m.x; rate=D.raus;
        ziel=w<D.lang+0.1?v.m.q+m.ueber.seite*1.3:v.m.q;
        if(w>4.5||w<-D.vor-2||(w>D.lang&&Math.abs(m.q-v.m.q)<0.2))m.ueber=null;
      } else {
        ziel=mitte+(kernHash(u.id,Math.floor((m.x+u.id*7)/17),97)-0.5)*2*D.hPulk;   // Weben: alle paar Meter ein neuer Platz (fester Streuwert)
      }
      ziel=a.q0+(ziel-a.q0)*m.los;
      if(m.fach>0&&!partner){ ziel+=(a.q0-ziel)*m.fach; rate=Math.max(rate,0.7*m.fach); }
      const s=rate*m.dx; m.q+=spurtDrgKlemme(ziel-m.q,-s,s);
    }
    // Niemand laeuft durch einen anderen: laengs naeher als `lang` heisst quer mindestens `sep`.
    for(let n=0;n<8;n++)for(let i=0;i<vorn.length;i++)for(let j=i+1;j<vorn.length;j++){
      const a=vorn[i], b=vorn[j], d=Math.abs(a.m.x-b.m.x); if(d>=D.lang)continue;
      const soll=D.sep*Math.min(1,(D.lang-d)/(D.lang*0.4)), dq=b.m.q-a.m.q, fehlt=soll-Math.abs(dq); if(fehlt<=0)continue;
      const sg=dq>0.001?1:(dq<-0.001?-1:(b.q0>=a.q0?1:-1));
      const aq=spurtDrgKlemme(a.m.q-sg*fehlt/2,a.m.lo,a.m.hi), rest=fehlt-Math.abs(aq-a.m.q);
      a.m.q=aq; b.m.q=spurtDrgKlemme(b.m.q+sg*rest,b.m.lo,b.m.hi);
    }
    // ---- ZWEIKAEMPFE
    for(const a of liste){
      const u=a.u, m=a.m;
      if(m.los<1||u.huerde>0||u.stolper>0||m.duell||rennT<m.cd||rennT<m.bremsBis||u.pos>=D.bis)continue;
      let ziel=null, best=9e9;
      for(const b of liste){
        const o=b.u, n=b.m;
        if(o.seite===u.seite||o.huerde>0||o.stolper>0||n.duell||n.los<1||rennT<n.schon||o.pos>=D.bis)continue;
        if(Math.abs(n.x-m.x)>D.lang||Math.abs(n.q-m.q)>1.05)continue;
        const d=Math.hypot(n.x-m.x,n.q-m.q);
        if(d<=SPURT_NAEHE.maxM&&(d<best||(d===best&&o.id<ziel.u.id))){ best=d; ziel=b; }
      }
      if(!ziel)continue;
      const pr=kontaktProfilBahn(u,{s3:true});
      if(spurtDrgRr(R)>=D.rate*(pr.kb/50)*dt)continue;
      spurtDrgVersuch(R,u,m,ziel.u,ziel.m,pr,best);
    }
  }
  // Ein Versuch: kostet den Angreifer Puste; Ausgang aus den Attributen beider und dem eigenen Strom.
  function spurtDrgVersuch(R,u,m,o,n,pr,abstandM){
    const D=SPURT_DRG;
    u.reserve=Math.max(0,u.reserve-D.puste); u.tackles++;
    const {art,p}=spurtDrgAusgang(R,u,o,pr);
    let verlust=0, selbst=0;
    if(art==="foul"){ selbst=D.tFoul; verlust=D.tFoulOpfer; }
    else if(art==="leer")selbst=D.tLeer;
    else if(art==="haelt")selbst=D.tFehl;
    else { verlust=art==="strauchelt"?D.tStrauchel:D.tDraengMin+D.tDraengSpanne*p; o.getackelt++; }
    if(selbst)spurtDrgBremsen(m,selbst);
    if(verlust)spurtDrgBremsen(n,verlust);
    m.cd=rennT+D.cd; n.schon=rennT+D.schon;
    m.ueber=n.ueber=null;
    const bis=rennT+D.dauerDuell, opferWeicht=art==="abgedraengt"||art==="strauchelt";
    m.duell={id:o.id,bis,weicht:!opferWeicht}; n.duell={id:u.id,bis,weicht:opferWeicht};
    R.log.push({t:rennT, id:u.id, ziel:o.id, art, verlust, selbst, abstandM});
    spurtDrgMelden(art,u,o);
  }
  // Ausgang eines Versuchs aus den Attributen beider und dem eigenen Strom (Huerdenlauf und Hatz).
  function spurtDrgAusgang(R,u,o,pr){
    const D=SPURT_DRG, durch=spurtDrgDurch(u), steh=spurtDrgSteh(o);
    if(spurtDrgRr(R)<D.foulBasis*(pr.ha/50)*((100-pr.di)/50))return {art:"foul"};
    if(spurtDrgRr(R)<spurtDrgKlemme(D.ausBasis+(spurtDrgAus(o)-durch)*0.004,0.05,0.35))return {art:"leer"};
    const p=spurtDrgKlemme(0.64+(durch-steh)*0.012,0.1,0.9);
    if(spurtDrgRr(R)>=p)return {art:"haelt"};
    return {art:spurtDrgRr(R)<D.strauchelAnteil?"strauchelt":"abgedraengt",p};
  }
  function spurtDrgMelden(art,u,o,hatz){
    if(art==="foul")feed(u.seite,u.n+" foult "+o.n+" — Zeit verloren.",true,undefined,"rempler");
    else if(art==="strauchelt")feed(u.seite,u.n+" bringt "+o.n+" zum Straucheln.",true,undefined,"rempler");
    else if(art==="abgedraengt")feed(u.seite,u.n+" drängt "+o.n+" ab.",!!hatz,undefined,hatz?"rempler":undefined);
    else feedRoutine(o.seite,art==="leer"?o.n+" sieht "+u.n+" kommen und weicht aus.":o.n+" hält gegen "+u.n+" stand — "+u.n+" verliert selbst den Tritt.");
  }

  // ===================================================================================
  // SONDEN SPURT (Hatz, HYROX) (Phase 2 Schritt 3, 06.12.): die Mess- und Lesesonden dieser Disziplin aus
  // `window.__arena`, vorher im Objektliteral in 90-03-sonden-export-bootstrap.js. Rumpf jeder Eigenschaft
  // unveraendert. Aufgerufen wird die Funktion nur an EINER Stelle: 90-03 mischt ihr Objekt mit `...sondenSpurt()`
  // in das window.__arena-Literal (am Ende der IIFE, alle Namen sind dann initialisiert). Dieselben Schluessel,
  // dieselben Funktionen (Waechter tests/arena-sonden-schluessel.test.ts).
  function sondenSpurt(){ return {
    // <hash-aus> SPURT ISO (65-03): Ansicht-Schalter (reine Anzeige): "iso" | "alt" | null (= Adresse/Speicher)
    spurtAnsicht:(wert)=>{ spiQa=(wert==="iso"||wert==="alt")?wert:null; spiKam.T=0; return spiWunsch(); },
    spurtIsoStand:()=>spiStand(),   // was die Iso-Ansicht gerade zeigt (fuer Aufnahmen und Tests)
    // Vorspulen fuer Aufnahmen: rechnet das Rennen mit denselben 1/60-Schritten wie die App bis rennT=ziel und zeichnet dabei (Kamera zieht nach); HUD-DOM erst am Ende.
    spurtVorlauf:(ziel,nachSek)=>{
      sondenAktiv=true; const zf=zeitFaktor(); let n=0;
      while(!done&&rennT<ziel&&n<6000){ stepSpurt(1/60); sondenSimMs+=1000/60*zf; if((++n)%6===0){ stepFloats(); draw(); } }
      for(let i=0;i<Math.round((nachSek||0)*10);i++){ sondenSimMs+=100; stepFloats(); draw(); }   // Nachlauf in Zuschauzeit (nach dem Ziel)
      updateHudBahn(); spiKam.T=0; draw(); return rennT;
    },
    // </hash-aus>
    // TACKLE-NAEHE: Messhebel und Lesezugriff auf die Versuche des laufenden bzw. zuletzt gerechneten Rennens.
    spurtTackleNaehe:(v)=>{ const vorher=spurtNaeheExplizit; spurtNaeheExplizit=(v==="neu"||v==="alt")?v:null; return vorher; },
    spurtTackleLog:()=>spurtTackleLog.map(e=>({...e})),
    // DRAENGELN MIT WIRKUNG: Messhebel, Versuche des laufenden Rennens und die gerechnete Lage (x, q in Metern).
    spurtDraengeln:(v)=>{ const vorher=spurtDrgExplizit; spurtDrgExplizit=(v==="neu"||v==="alt")?v:null; return vorher; },
    spurtDraengelLog:()=>(spurtDrgStand()?spurtDrgStand().log:[]).map(e=>({...e})),
    // Plan eines anderen Rennens (Saat), ohne den sichtbaren Stand zu aendern (Sichern, Bauen, Zurueck).
    spurtDraengelPlanSaat:(saat)=>{ const M=MOTOREN.spurt, g=M.sichern(); if(M.vorher)M.vorher(); M.bau(saat);
      const aus=bahnHatzAktiv&&HATZ_WELLEN?HATZ_WELLEN.map(w=>({raus:[...w.rausIds],duelle:w.hdr?w.hdr.duelle.map(d=>({...d})):[]})):[]; M.zurueck(g); return aus; },
    spurtDraengelPlan:()=>(bahnHatzAktiv&&HATZ_WELLEN?HATZ_WELLEN.map(w=>({ende:w.ende,dauer:HATZ_WELLEN_DAUER,finale:w.finale,raus:[...w.rausIds],duelle:w.hdr?w.hdr.duelle.map(d=>({...d})):[]})):[]),
    spurtDraengelLage:()=>LAEUFER.map(u=>{ const m=spurtDrgVon(u); return {id:u.id,n:u.n,seite:u.seite,x:u.pos*SPURT_NAEHE.weltM,q:m?m.q:null,fertig:u.fertig??null}; }),
    // KALIBRIERUNGS-SCHNITTSTELLE "DIE HATZ" (nur Messung/QA, s. HATZ_W/HATZ_RAUSCHEN nahe
    // stepSpurt): erlaubt scripts/messe-spurt-hatz-einfluss.mjs/miss-spurt-hatz-rangtreue.mjs,
    // die Kombinationsgewichte INNERHALB einer Browser-Sitzung durchzuprobieren, ohne die
    // Engine jedes Mal neu zu laden. Kein echtes Spiel ruft das auf; die Matrix-Gewichte
    // selbst (BAHN_ART.spurt.rezept) bleiben unberuehrt.
    hatzGewichte:(neu)=>{
      if(neu&&typeof neu==="object"){
        for(const k of Object.keys(HATZ_W))if(Number.isFinite(Number(neu[k])))HATZ_W[k]=Number(neu[k]);
        if(neu.finale&&typeof neu.finale==="object")
          for(const k of Object.keys(HATZ_W_FINALE))if(Number.isFinite(Number(neu.finale[k])))HATZ_W_FINALE[k]=Number(neu.finale[k]);
        if(Number.isFinite(Number(neu.rauschen)))HATZ_RAUSCHEN_AKTUELL.nichtFinale=Number(neu.rauschen);
        if(Number.isFinite(Number(neu.rauschenFinale)))HATZ_RAUSCHEN_AKTUELL.finale=Number(neu.rauschenFinale);
      }
      return {...HATZ_W, finale:{...HATZ_W_FINALE}, rauschen:HATZ_RAUSCHEN_AKTUELL.nichtFinale, rauschenFinale:HATZ_RAUSCHEN_AKTUELL.finale};
    },
    // KALIBRIERUNGS-SCHNITTSTELLE "HYROX-STATIONEN" (nur Messung/QA, dasselbe Muster wie
    // hatzGewichte direkt darueber): erlaubt scripts/messe-spurt-hyrox-einfluss.mjs/
    // miss-spurt-hyrox-rangtreue.mjs, HYROX_W/HYROX_RAUSCHEN_AKTUELL/HYROX_BASIS_SEK/
    // HYROX_SKALA_SEK innerhalb einer Browser-Sitzung durchzuprobieren. Kein echtes Spiel
    // ruft das auf; BAHN_ART.spurt.rezept bleibt unberuehrt.
    hyroxGewichte:(neu)=>{
      if(neu&&typeof neu==="object"){
        for(const k of Object.keys(HYROX_W))if(Number.isFinite(Number(neu[k])))HYROX_W[k]=Number(neu[k]);
        if(Number.isFinite(Number(neu.rauschen)))HYROX_RAUSCHEN_AKTUELL.wert=Number(neu.rauschen);
        if(Number.isFinite(Number(neu.basis)))HYROX_BASIS_SEK_AKTUELL.wert=Number(neu.basis);
        if(Number.isFinite(Number(neu.skala)))HYROX_SKALA_SEK_AKTUELL.wert=Number(neu.skala);
      }
      return {...HYROX_W, rauschen:HYROX_RAUSCHEN_AKTUELL.wert, basis:HYROX_BASIS_SEK_AKTUELL.wert, skala:HYROX_SKALA_SEK_AKTUELL.wert};
    },
    // NAHKAMERA-SONDE (nur Messung/QA, Nahkamera-PR 08.11.): reiner Lesezugriff auf den
    // Kamera-Zustand, den kameraUpdate()s eigener Hyrox-Zweig pflegt (s. docs/design/
    // spurt-hyrox-nahkamera-08-11.md) -- fuer Screenshot-/Bildbeleg-Skripte, die sonst nur aus
    // Pixeln raten koennten, ob die Kamera wirklich zwischen Stationen wechselt. Kein echtes
    // Spiel ruft das auf, kein rr()-Aufruf, keine Schreibzugriffe.
    // FORMATWAHL-SONDE (16.11., s. spurtFormatWaehlen()): welches Spurt-Format haette diese Saat
    // JETZT. Reines Lesen, kein rr(), keine Schreibzugriffe.
    spurtFormatProbe:(saat)=>spurtFormatWaehlen(saat),
    hyroxKameraProbe:()=>({
      aktiv:!!bahnHyroxAktiv, halle:istHyroxHalle(), stationIdx:hyroxCamStationIdx,
      station:(bahnHyroxAktiv&&HYROX_STATIONEN&&hyroxCamStationIdx>=0)?HYROX_STATIONEN[hyroxCamStationIdx].name:null,
      // HALLENRUNDE (Stufe 2, Design-Dokument 7.9): `ziel` ist eines von "technik"/"kletter"/
      // "kraft"/"strecke" (oder null ausserhalb der Halle), `camR` die Weltmitte -- fuer den
      // Bildbeleg dieser PR (Screenshot-/QA-Skripte koennten sonst nur aus dem Bild raten, OB
      // die Kamera zwischen Zonen schneidet).
      ziel:hyroxCamZiel, camR:{x:camR.x,y:camR.y},
      naechsterSchnitt:hyroxCamNaechsterSchnitt, rennT, zoom:cam.zoom, cx:cam.cx,
      laufend:LAEUFER.filter(u=>u.fertig==null).length, gesamt:LAEUFER.length,
      // JE LAEUFER: Name/Fortschritt/aktuelle Arbeitspose -- fuer den Posen-Bildbeleg dieser PR
      // (Screenshot-Skripte koennten sonst nur raten, WANN genau u.stolper>0/u.hyroxGruppe
      // gesetzt ist, ein 0,4-s-Fenster). Reiner Lesezugriff, nichts hier schreibt. `s`/`art`/
      // `gruppe` (Halle) ergaenzen dieselbe Groesse wie hyroxFahrplanProbe(), hier zusammen
      // mit der Kamera-Zugehoerigkeit (`imBild`) an einer Stelle.
      laeufer:LAEUFER.map(u=>{ const z=(bahnHyroxAktiv&&u.hyroxPlan)?hyroxZustand(u):null;
        return {n:u.n, pos:u.pos, stolper:u.stolper, hyroxGruppe:u.hyroxGruppe||null, fertig:u.fertig!=null,
          s:z?z.s:null, art:z?z.art:null, gruppe:z?z.gruppe:null,
          imBild:!!(hyroxCamGruppe&&hyroxCamGruppe.has(u.id))}; }) }),
    // FAHRPLAN-SONDE (Hallenrunde-PR, nur Messung/QA, Design-Dokument Abschnitt 11): reiner
    // Lesezugriff auf `u.hyroxPlan`/`hyroxZustand(u)` fuer tests/spurt-hyrox-fahrplan.test.ts
    // -- ohne sie koennte ein Test die internen Felder (per Closure gekapselt) ueberhaupt
    // nicht pruefen. Kein rr()-Aufruf, kein Schreibzugriff, kein echtes Spiel ruft das auf.
    hyroxFahrplanProbe:()=>({
      aktiv:!!(bahnHyroxAktiv&&LAEUFER[0]&&LAEUFER[0].hyroxPlan),
      halle:istHyroxHalle(), rennT,
      abschnitte:((istHyroxHalle()?HYROX_WEG:HYROX_WEG_BAHN)||{abschnitte:[]}).abschnitte
        .map(a=>({art:a.art, gruppe:a.gruppe, station:a.station})),
      laeufer:LAEUFER.map(u=>{
        const P=u.hyroxPlan, z=P?hyroxZustand(u):null;
        return {n:u.n, hyroxZeit:u.hyroxZeit, fertig:u.fertig,
          teile:u.hyroxTeile?{...u.hyroxTeile}:null,
          t0:P?Array.from(P.t0):null,
          s:z?z.s:null, art:z?z.art:null, gruppe:z?z.gruppe:null, prog:z?z.prog:null};
      }) }),
    // ARENA B (17.11., tests/spurt-hyrox-arena.test.ts): Geometrie der HYROX-Arena zum Nachmessen -- die
    // Wegpunkte, die sieben Geraete und je Arbeitsabschnitt die Zeichenposition seiner Mitte (hallenXY) samt
    // Kamerastand. Reiner Lesezugriff, kein rr(), kein Schreibzugriff.
    hyroxArenaProbe:()=>({
      halle:istHyroxHalle(), zoom:cam.zoom, camR:{x:camR.x,y:camR.y}, w:W, h:H,
      pts:HYROX_WEG?HYROX_WEG.pts.map(p=>({x:p.x,y:p.y})):[],
      geraete:HYROX_GERAETE.map(g=>({...g})), inseln:JSON.parse(JSON.stringify(HYROX_INSELN)), inselY:HYROX_INSEL_Y,
      arbeitMitten:HYROX_WEG?HYROX_WEG.abschnitte.filter(a=>a.art==="arbeit")
        .map(a=>({station:a.station, gruppe:a.gruppe, ...hallenXY((a.s0+a.s1)/2)})):[],
      // Weglaenge je Abschnitt im ARENA-Weg (Pixel) fuer scripts/miss-hyrox-tempo.mjs (Pixel je Sim-Sekunde).
      segLaenge:HYROX_WEG?HYROX_WEG.seg.map(g=>g.c1-g.c0):[],
      pferch:{...HYROX_PFERCH}, ringR:HYROX_RING.r,
      // Anzeige-y der zwoelf Bahnen mitten im Arbeitsabschnitt je Station (S1: stehen sie auf den Geraete-Reihen?).
      reihen:HYROX_WEG?HYROX_WEG.abschnitte.filter(a=>a.art==="arbeit").map(a=>({station:a.station, gruppe:a.gruppe,
        bahnen:HYROX_INSELN[a.gruppe].bahnen,
        y:Array.from({length:BAHNEN_N()},(_,k)=>hyroxAnzeigeXY((a.s0+a.s1)/2,k,a.gruppe).y),
        reihenY:Array.from({length:HYROX_INSELN[a.gruppe].bahnen},(_,k)=>hyroxBahnY(k,HYROX_INSELN[a.gruppe].bahnen))})):[],
      regie:HYROX_REGIE_AN }),
    // SPURT "DIE SAEULE MUSS LAUFEN" (Paket S-N1+S-N2, 04.10.) — QA-SCHALTER, Muster wie
    // staffelMarkeZug() oben. spurtSaeule(true) = freigegebenes Paket (Joker + Kriechen),
    // spurtSaeule(true,{joker:false}) bzw. {kriechen:false} fuer die Einzelmessung,
    // spurtSaeule(false) aus. Wirkt ab dem naechsten Rennaufbau.
    spurtSaeule:(an,opt)=>{
      const o=opt||{};
      spurtSaeule=an
        ?{aktiv:true, joker:o.joker!==false, kriechen:o.kriechen!==false}
        :{aktiv:false, joker:true, kriechen:true};
      return {...spurtSaeule};
    },
    // SZENEN-SONDE (Spurt-Konzept 4.1/4.2): je Rennen in 1/60-Ticks — derselbe Takt wie
    // MOTOREN.spurt.lauf(), also dieselben Rennen wie disziplinProbe — Stillstand (Anteil der
    // Laeuferzeit mit Tempo 0), Saeulenzeit (Anteil der Rennzeit, in der mindestens das halbe
    // Feld an EINER Station steht), Rest-Puste im Ziel, Einbrueche, Renndauer und wo
    // gejokert wurde. Reine Diagnose mit dem gerade gesetzten Schalterstand.
    spurtSzenenProbe:(opt)=>{
      const o=opt||{}, n=o.n||24, saat0=o.saat0!=null?o.saat0:1337, schritt=o.schritt||7919;
      const M=MOTOREN.spurt, gesichert=M.sichern(), kaderVorher={SQUAD,OPP}, mutatorenVorher=MUTATOREN;
      const familie=Array.isArray(o.kaderFamilie)&&o.kaderFamilie.length?o.kaderFamilie:[null];
      const rennen=[];
      try{
        if(M.vorher)M.vorher();
        for(const v of familie){
          if(v){ SQUAD=mitKit(v.heim); OPP=mitKit(v.gast); neuPersBerechnen(); }
          for(let i=0;i<n;i++){
            zieheFormkarten(20260823+i*104729);
            MUTATOREN=zieheMutatorenWieSpiel(20260823+i*15485863);
            M.bau(saat0+i*schritt);
            const H=HUERDEN_N(), feld=LAEUFER.length;
            let laeuferT=0, stehT=0, saeuleT=0, g=0, einbr=0;
            const warLeer=new Map(LAEUFER.map(u=>[u.id,false]));
            while(!done&&g<bahnMaxT()){
              stepSpurt(1/60); g+=1/60;
              const anStation=new Array(H.length).fill(0);
              for(const u of LAEUFER){
                if(u.fertig!=null)continue;
                laeuferT+=1/60;
                if(!(u.v>0)){ stehT+=1/60;
                  const k=H.findIndex(h=>Math.abs(u.pos-h)<0.02); if(k>=0)anStation[k]++; }
                if(u.leer&&!warLeer.get(u.id))einbr++;
                warLeer.set(u.id,!!u.leer);
              }
              if(Math.max(0,...anStation)*2>=feld)saeuleT+=1/60;
            }
            const joker={}; for(const u of LAEUFER)if(u.jokerIdx!=null){ joker[u.jokerIdx]=(joker[u.jokerIdx]||0)+1; }
            rennen.push({label:v?v.label:null, dauer:+rennT.toFixed(3),
              stillstand:laeuferT?+(stehT/laeuferT).toFixed(4):0,
              saeule:rennT?+(saeuleT/rennT).toFixed(4):0,
              restPuste:+(LAEUFER.reduce((s,u)=>s+(u.reserveMax?u.reserve/u.reserveMax:0),0)/feld).toFixed(4),
              einbrueche:einbr, stuerze:LAEUFER.reduce((s,u)=>s+(u.gestolpert||0),0), joker,
              draengeln:(spurtDrgStand()?spurtDrgStand().log:[]).map(e=>({...e})), zeitFaktor:zeitFaktor(),
              zeiten:LAEUFER.map(u=>({id:u.id,n:u.n,seite:u.seite,t:u.fertig}))});
          }
        }
      } finally {
        MUTATOREN=mutatorenVorher; M.zurueck(gesichert); zieheFormkarten(20260823);
        SQUAD=kaderVorher.SQUAD; OPP=kaderVorher.OPP; neuPersBerechnen();
      }
      return rennen;
    },
  }; }

