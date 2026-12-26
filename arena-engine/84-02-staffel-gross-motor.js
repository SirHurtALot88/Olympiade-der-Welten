  // ===================================================================================
  // DIE GROSSE STAFFEL (Variante D), SCHEIBE 1: DER MOTOR (18.12.).
  // Konzept: docs/design/staffel-varianten-15-12.md (Variante D), Bau: docs/design/staffel-gross-bau-18-12.md,
  // Mockup (Quelle der Wahrheit fuer Aussehen und Ablauf): public/mockups/staffel-varianten-15-12.html (Reiter D).
  //
  // ALLE TEAMS DER LIGA (2 BIS 20, heute 16; die Zahl kommt aus teams.length, nichts ist auf 16 verdrahtet) LAUFEN EIN GEMEINSAMES RENNEN auf EINEM Rundkurs: zwoelf Runden, nach jeder Runde
  // Stabuebergabe in der Wechselgasse (bei k Slots laeuft Slot (Runde mod k)), Massenstart mit N, Ueberrundungen,
  // Windschatten, Gedraenge in der Gasse, der Stab kann fallen. Ergebnis: Platz 1 bis N.
  //
  // NUR DIE RECHNUNG. Keine Zeichnung, keine Anzeige, kein Spielplan, keine Stempelkette (das sind die Scheiben 2 bis 5).
  // Dieses Modul ist an KEINE bestehende Stelle angeschlossen: stepSpurt/bauSpurt/BAHN_ART/90-03/HUD bleiben unberuehrt,
  // der Fingerabdruck der Wertung bewegt sich nicht. Zeitfahren-Dateien werden nur GELESEN (Konstanten ZF_RF_SCHATTEN).
  //
  // WAS WIEDERVERWENDET WIRD (nichts davon ist hier nachgebaut):
  //   * Laeufer und Werte: bauSpurt() im Pod-Format (84-01 `bahnPodKader`, hier mit 16 Seiten) baut die Laeufer samt
  //     Aufstellung, Slot, Form, Mutator, Rezept (podRezept) und staffelMengeAusEignung(). Die Eignungsmatrix kommt so an,
  //     das Gewicht bleibt unangetastet.
  //   * Tempo: tempoVon(u) (63-07) mit ANTRITT/ENDTEMPO, Ermuedung `mued`, Plan, Puste-Fade, Stolpern, Kontakt-Haenger.
  //     tempoVon liefert Bildpunkte je Sim-Sekunde; sgGeschw() macht Meter je Sekunde daraus (SG.vMitte/vRef/spreiz, geeicht, s. SG).
  //   * Kurve: KURVE_KOSTEN und die WENDIGKEIT-Rueckgabe der Staffel (63-06), nur nach der ECHTEN Kruemmung des Kurses
  //     verteilt (statt "mittlere 55 % jedes Abschnitts"), im Schnitt dieselbe Last.
  //   * Puste: dieselbe Zehrformel wie stepSpurt (zehrKoeff/zehrExponent/rundePuste.zehrFaktor/leerSchonung/Regeneration),
  //     staffelPlanNachPuste() fuer die Renneinteilung je Runde. Eine Runde ist 1/12 des Rennens: der Verbrauch je Runde ist
  //     (k/12) eines alten Beins, so zehrt ein Laeufer ueber seine (12/k) Runden insgesamt ein Bein wie im Duell (Tempo
  //     haengt nicht an k; das Puste-Mass des Duells staffelRundeMass(k/6) bleibt damit erhalten).
  //   * Wechsel: WECHSEL_*-Konstanten und -Formel aus staffelWechsel (64-03): Verlust aus TECHNIK beider, dreieckige
  //     Streuung, Verlaesslichkeit. Weil es hier elf Wechsel statt fuenf gibt, zaehlt jeder mit SG.wechselGewicht (5/11):
  //     die Zeit, die TECHNIK am Rennen haengt, bleibt die des Duells.
  //   * Windschatten: Zahlen aus ZF_RF_SCHATTEN (61-12): spart nur Kraft (15 %, im Feld 22,5 %), kein Tempo, nur direkt
  //     dahinter (hoechstens 1,4 m, nie naeher als 0,3 m = dann Kontakt).
  //   * Kontakt: NUR der Kontakt-Regler (20-02): kontaktBahnVersuch() mit den Stufen 1 bis 3, Profil aus Persoenlichkeit
  //     und Traits (kontaktProfilBahn). Ein Versuch faellt nur bei echter Naehe (Rechnung = Bild, hoechstens SG.kontaktM = 1,4 m).
  //   * Zufall: eigener Strom `S.zufall` (mulberry32 aus der Saat, wie kontaktRr), der Duell-Wurf im Kontakt-Regler zieht aus rr().
  //
  // ZEITEN. Die Rechnung laeuft in ECHTEN Sekunden (keine Zeitlupe, kein ZEIT_DEHNUNG-Faktor am Ende). Die alten Sim-Zeiten
  // der Staffel-Formeln werden dafuer umgerechnet: SG.simS (Antritt-Phase, so lang wie eine alte Etappe), SG.kontaktS
  // (Dauer von Stolpern/Haenger; ein Ellbogen kostet 2 bis 3 s, nicht ein Zehntel des Rennens wie im Duell).
  //
  // EINSTIEGE:
  //   staffelGrossKurs()                          Kurs: punktBei(s), richtungBei(s), breiteBei(s), kruemmungBei(s), Gasse, Start.
  //   staffelGrossBauen(teamKader, saat, opt)     baut ein Rennen im AKTUELLEN Zustand (der Aufrufer sichert/stellt zurueck).
  //   staffelGrossSchritt(dt)                     Schritt-Einstieg fuer die sichtbare Version (feste Schrittweite SG.dt).
  //   staffelGrossStand(S)                        Zustand je Team/Laeufer (Vertrag fuer Scheibe 2 bis 4).
  //   staffelGrossLauf(teamKader, saat, opt)      headless, stumm, setzt place/persOf und stellt sie wieder her; liefert das Ergebnis.
  //   staffelGrossPunkte(platz, n), staffelGrossBilanz(platz, n)   reine Zahlen: Punkte-Leiter und Bilanz-Viertel, NUR fuer Teamzahlen mit festgelegter Leiter (heute 16), sonst null.
  //
  // ENTWICKLER-HAKEN (nur Entwicklung, bis die Anschluss-Scheibe `sondenStaffelGross()` in 90-03 einmischt): am Modulende
  // haengt ein NICHT aufzaehlbares `window.__arena.staffelGross = {kurs, bauen, schritt, stand, lauf, punkte, bilanz}` an.
  // window.__arena entsteht erst in 90-03 (nach diesem Modul); der Haken legt dafuer einen einmaligen Setter auf `window.__arena`
  // an, der sich nach der Zuweisung selbst entfernt. Nicht aufzaehlbar heisst: Object.keys(window.__arena) und damit
  // tests/fixtures/arena-sonden-schluessel.json bleiben unveraendert. Die Anschluss-Scheibe loescht den Haken (letzter Block).
  // ===================================================================================
  const SG=Object.freeze({
    runden:12, dt:1/60, maxT:760,
    // Teamzahl: 2 bis 20 (Startraster, Wartepunkte und Gedraenge wachsen mit N; Kurs und Rennlaenge bleiben gleich)
    minTeams:2, maxTeams:20, gedraengeMax16:8,
    // Kurs: Wegpunkte aus dem Mockup (WP, Einheit Meter), geschlossen, Catmull-Rom, Abtastung ds.
    wp:Object.freeze([[22,50],[36,50.5],[50,50],[64,49],[73,43],[75,32],[67,23],[50,18],[32,19],[17,25],[10,36],[13,45]].map(p=>Object.freeze(p))),
    ds:0.25,
    // Start/Ziel/Wechselpunkt auf der Zielgeraden (x ~ 42); die Gasse liegt um ihn: 17 m davor, 9 m danach.
    linieS:20, gasseVor:17, gasseNach:9, gasseRampe:4,
    // Halbe Breite: Strecke 7,2 m, in der Gasse 12,8 m (Platz fuer bis zu 20 Teams: laufende Mitte, Wartende an den Raendern).
    breiteBasis:3.6, breiteGasse:6.4, rand:0.6,
    // Kruemmung: 1/KREF = enge Kurve (12 m Radius); die Last jeder Kurve wird so verteilt, dass die mittlere Kurvenlast
    // je Runde die der Staffel-Etappe ist (KURVE_ANTEIL 0,55).
    kref:1/12, linie:0.35,
    // Zeiten (s. Kopfkommentar)
    simS:17.14, kontaktS:3.8,
    // Eichung Bildpunkte -> Meter je Sekunde (gemessen, s. docs/design/staffel-gross-bau-18-12.md): Rennschnitt etwa 5,4 m/s
    // auf 162,7 m Runde = rund 30 s je Runde, zwoelf Runden rund sechs Minuten.
    // vpx (Bildpunkte/Sim-s aus tempoVon) -> m/s: v = vMitte * (1 + spreiz * (vpx/vRef - 1)). Die Spreizung < 1 staucht den Abstand zwischen
    // schwachem und starkem Laeufer (sonst liefen Schwache 4,9 und Starke 9 m/s: ein Feld, das sich in der ersten Runde zerreisst); die Rangfolge
    // und das Verhaeltnis der Attribut-Einfluesse im Tempo bleiben (lineare Stauchung), die Abnahme (Pp) ist Sache der Anschluss-Scheibe.
    vMitte:5.75, vRef:112, spreiz:0.45, vMin:2.0, vMax:8.5, bremse:4.6, beschl:3.2,
    // Windschatten: Weite aus ZF_RF_SCHATTEN, hoechstens 1,4 m (Kontakt-/Naehe-Grenze).
    sogMax:1.4,
    // Wechsel
    wechselGewicht:5/11, anlaufM:14, anlaufBeschl:2.4, kontaktM:1.4, dropAnteil:0.08, aufhebenS:1.0, gedraengeS:0.22,
    // Spurwechsel
    // Eine Runde ist 1/12 des Rennens, ein altes Bein 1/6: Ermuedung und Angriffspunkt (tempoVon liest u.pos und u.ab als Anteil EINES Beins)
    // laufen ueber den halben Rundenanteil, sonst waere jede Runde so schwer wie ein ganzes Bein.
    legAnteil:0.5,
    seitV:1.15, seitVWendig:0.012, auslaufV:2.2
  });
  const SG_ACHT=Object.freeze(["east","south-east","south","south-west","west","north-west","north","north-east"]);
  const sgKl=(v,a,b)=>v<a?a:(v>b?b:v);
  const sgSm=(t)=>{ t=sgKl(t,0,1); return t*t*(3-2*t); };
  const sgLerp=(a,b,t)=>a+(b-a)*t;
  // Differenz a-b auf dem Rundkurs, in (-L/2, L/2]
  const sgWrapD=(a,b,L)=>{ let d=(a-b)%L; if(d>L/2)d-=L; else if(d<=-L/2)d+=L; return d; };

  // ---- KURS --------------------------------------------------------------------------------------------------
  let sgKursCache=null, sgKursGel=null;
  // `gelaende` (20.12., Stempel staffelStrecke, 84-06): Rundkurs mit Profil je Rennsaat (leicht versetzte Wegpunkte, wechselnde Breite, Huegel, Belag). Ohne: der alte Kurs, unveraendert.
  function staffelGrossKurs(saat,gelaende){
    const gel=!!gelaende;
    if(gel&&sgKursGel&&sgKursGel.saat===saat)return sgKursGel.kurs;
    if(!gel&&sgKursCache)return sgKursCache;
    const WP=gel?sgGelWegpunkte(saat,SG.wp):SG.wp, n=WP.length, DS=SG.ds;
    const P=(i)=>WP[((i%n)+n)%n], pts=[];
    for(let i=0;i<n;i++){
      const a=P(i-1),b=P(i),c=P(i+1),d=P(i+2);
      for(let k=0;k<32;k++){
        const t=k/32,t2=t*t,t3=t2*t, f=(q)=>.5*(2*b[q]+(-a[q]+c[q])*t+(2*a[q]-5*b[q]+4*c[q]-d[q])*t2+(-a[q]+3*b[q]-3*c[q]+d[q])*t3);
        pts.push([f(0),f(1)]);
      }
    }
    pts.push(pts[0]);
    const cum=[0]; for(let i=1;i<pts.length;i++)cum.push(cum[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
    const len=cum[cum.length-1], xs=[], ys=[]; let j=0;
    for(let s=0;s<=len+1e-6;s+=DS){
      while(j<cum.length-2&&cum[j+1]<s)j++;
      const u=(s-cum[j])/Math.max(1e-6,cum[j+1]-cum[j]);
      xs.push(sgLerp(pts[j][0],pts[j+1][0],u)); ys.push(sgLerp(pts[j][1],pts[j+1][1],u));
    }
    const N=xs.length;
    const wrap=(s)=>((s%len)+len)%len;
    function punktBei(s){
      const q=wrap(s), f=q/DS, i=Math.min(N-2,Math.floor(f)), t=f-i, i2=i+1;
      const ia=(i-2+N-1)%(N-1), ib=(i+3)%(N-1);
      const tx=xs[ib]-xs[ia], ty=ys[ib]-ys[ia], l=Math.hypot(tx,ty)||1;
      return {x:sgLerp(xs[i],xs[i2],t), y:sgLerp(ys[i],ys[i2],t), tx:tx/l, ty:ty/l, s:q};
    }
    // Kruemmung (1/m, vorzeichenbehaftet): Aenderung der Laufrichtung je Meter ueber +-1,5 m; positiv = Mittelpunkt auf der +Normalen-Seite.
    const winkelBei=(s)=>{ const p=punktBei(s); return Math.atan2(p.ty,p.tx); };
    const kap=new Array(N-1);
    for(let i=0;i<N-1;i++){
      const s=i*DS; let da=winkelBei(s+1.5)-winkelBei(s-1.5);
      while(da>Math.PI)da-=2*Math.PI; while(da<-Math.PI)da+=2*Math.PI;
      kap[i]=da/3;
    }
    const kruemmungBei=(s)=>{ const f=wrap(s)/DS, i=Math.floor(f)%(N-1), i2=(i+1)%(N-1), t=f-Math.floor(f); return sgLerp(kap[i],kap[i2],t); };
    let summeC=0, maxK=0;
    for(let i=0;i<N-1;i++){ summeC+=Math.min(1,Math.abs(kap[i])/SG.kref); maxK=Math.max(maxK,Math.abs(kap[i])); }
    const meanC=Math.max(1e-6,summeC/(N-1));
    // Last der Kurve an der Stelle s, 0 bis 1 (im Schnitt ueber die Runde KURVE_ANTEIL, wie im Duell).
    const kurvenLast=(s)=>Math.min(1,Math.min(1,Math.abs(kruemmungBei(s))/SG.kref)*KURVE_ANTEIL/meanC);
    // Mittlere Kruemmung auf den naechsten `vor` Metern (fuer die Wunschspur)
    const kruemmungVoraus=(s,vor)=>{ let a=0,k=0; for(let m=0;m<=vor;m+=2){ a+=kruemmungBei(s+m); k++; } return a/k; };
    // Gasse: [linieS-gasseVor, linieS+gasseNach], Raender mit Rampe
    const g0=SG.linieS-SG.gasseVor, g1=SG.linieS+SG.gasseNach, gMitte=(g0+g1)/2, gHalb=(g1-g0)/2;
    let profil=null;
    const breiteBei=(s)=>{
      const q=Math.abs(sgWrapD(s,gMitte,len));
      return sgLerp(SG.breiteBasis+(profil?profil.dBreite(s):0),SG.breiteGasse,1-sgSm((q-gHalb)/SG.gasseRampe));
    };
    if(gel)profil=sgGelaendeBauen(len,saat,{von:g0,bis:g1},SG.breiteBasis);
    const imGasse=(s)=>Math.abs(sgWrapD(s,gMitte,len))<=gHalb;
    const richtungBei=(s)=>{
      const p=punktBei(s), dx=p.tx-p.ty, dy=(p.tx+p.ty)/2;    // Iso-Raute wie im Mockup: (x-y, (x+y)/2)
      let w=Math.atan2(dy,dx)*180/Math.PI; if(w<0)w+=360;
      const index=Math.round(w/45)%8;
      return {winkel:w, index, name:SG_ACHT[index]};
    };
    // Ort in der Welt (Meter) fuer Strecke s und seitlichen Versatz d (Normale (-ty, tx), wie im Mockup).
    const ortBei=(s,d)=>{ const p=punktBei(s); return {x:p.x-p.ty*d, y:p.y+p.tx*d, s:p.s, d}; };
    // Startraster fuer N Teams: Reihen zu je vier (die letzte Reihe so viele, wie noch fehlen), versetzt (jede zweite Spalte 0,9 m weiter hinten), hinter der Linie,
    // Spaltenabstand 1,6 m um die Streckenmitte (bei vier Spalten -2,4 / -0,8 / 0,8 / 2,4 wie im Mockup). Bei N=20 fuenf Reihen, die hinterste bei s = 10,6 (noch in der Gasse, 6,4 m halbe Breite). Rueckgabe: s (unverpackt), d.
    const startPlatz=(i,N)=>{ const n=N||16, reihe=i>>2, c=Math.min(4,n-reihe*4), k=i&3;
      return {s:SG.linieS-0.9-reihe*1.9-((k&1)?0.9:0), d:(k-(c-1)/2)*1.6}; };
    // Wartepunkt in der Gasse (vor der Linie, an den Raendern; zwei Reihen je Seite, je vier Teams eine Spalte, 1,5 m Abstand: 16 Plaetze = 4 Spalten, 20 = 5 Spalten bis 7,5 m vor der Wechsellinie, die Gasse ist 17 m lang). `x` ist die Wechsellinie (unverpackt).
    const wartePlatz=(i,x)=>{ const seite=(i&1)?1:-1, reihe=(i>>1)&1, spalte=i>>2;
      return {s:x-1.5-spalte*1.5, d:seite*(SG.breiteGasse-SG.rand-0.2-reihe*1.2)}; };
    const kursNeu={laenge:len, punktBei, richtungBei, breiteBei, kruemmungBei, kruemmungVoraus, kurvenLast, ortBei, imGasse, startPlatz, wartePlatz,
      gasse:{von:g0, bis:g1, breite:SG.breiteGasse*2}, linieS:SG.linieS, runden:SG.runden, gesamtM:len*SG.runden, maxKruemmung:maxK, kurvenAnteilMittel:meanC,
      wp:WP, breiteBasis:SG.breiteBasis, gelaende:profil};
    if(gel){ sgKursGel={saat,kurs:kursNeu}; return kursNeu; }
    sgKursCache=kursNeu;
    return sgKursCache;
  }

  // ---- REINE ZAHLEN: PUNKTE-LEITER UND BILANZ -------------------------------------------------------------------
  // Chris 15.12. (16 Teams): 4,5 / 4 / 3,5 / 3,5 / 3 / 3 / 2,5 / 2,5 / 2 / 2 / 1,5 / 1,5 / 1 / 1 / 0,5 / 0,5 (Summe 36,5), Bilanz nach Vierteln.
  // NUR TABELLE JE TEAMZAHL: fuer jede andere Teamzahl gibt es keine festgelegte Leiter und es wird KEINE erfunden (null; die Anzeige schreibt "-").
  // 20 Teams (Chris 18.12.): 5 / 4,5 / 4 / 4 / 3,5 / 3,5 / 3 / 3 / 2,5 / 2,5 / 2 / 2 / 1,5 / 1,5 / 1 / 1 / 0,5 / 0,5 / 0 / 0 (Summe 45,5, gleicher Schnitt 2,28).
  const STAFFEL_LEITER_JE_TEAMZAHL=Object.freeze({
    16:Object.freeze([4.5,4,3.5,3.5,3,3,2.5,2.5,2,2,1.5,1.5,1,1,0.5,0.5]),
    20:Object.freeze([5,4.5,4,4,3.5,3.5,3,3,2.5,2.5,2,2,1.5,1.5,1,1,0.5,0.5,0,0])});
  function staffelGrossPunkte(platz,n){
    const l=STAFFEL_LEITER_JE_TEAMZAHL[n];
    if(!l||!Number.isInteger(platz)||platz<1||platz>n)return null;
    return l[platz-1]??null;
  }
  // Bilanz-Eintrag: bei 16 Teams nach Vierteln Platz 1-4 "3P", 5-8 "2P", 9-12 "U", 13-16 "N"; bei 20 Teams (Chris 18.12.) 1-8 "3P", 9-12 "2P", 13-16 "U", 17-20 "N"; ohne festgelegte Leiter fuer diese Teamzahl null.
  function staffelGrossBilanz(platz,n){
    if(!STAFFEL_LEITER_JE_TEAMZAHL[n]||!Number.isInteger(platz)||platz<1||platz>n)return null;
    if(n===20)return platz<=8?"3P":platz<=12?"2P":platz<=16?"U":"N";
    return ["3P","2P","U","N"][Math.min(4,Math.max(1,Math.ceil(platz*4/n)))-1];
  }

  // ---- ZUSTAND --------------------------------------------------------------------------------------------------
  let staffelGrossZustand=null;
  const SG_STROM=0x53474f53;
  function sgZufall(saat){
    let z=(normalisiereSaat(saat)^SG_STROM)>>>0;
    return ()=>{ z=(z+0x6D2B79F5)>>>0; let a=z; a=Math.imul(a^(a>>>15),a|1); a^=a+Math.imul(a^(a>>>7),a|61); return ((a^(a>>>14))>>>0)/4294967296; };
  }
  const sgEreignis=(S,e)=>{ e.t=+S.t.toFixed(3); S.ereignisse.push(e); return e; };
  const sgStab=(S,team)=>team.stab;

  // Baut ein Rennen. `teamKader`: Liste von Team-Kadern (ArenaSpieler[]) in Startreihenfolge (Index = Team, = Startplatz, wenn
  // opt.startFolge fehlt). Der AUFRUFER hat place/persOf/Formkarten/bahnPodKader gesetzt (staffelGrossLauf tut das).
  // VERLETZUNG ALS MOMENT UND FREUND/RIVALE (Grosse Staffel): der Wurf (ob, wie schwer, welcher Name) faellt vor dem Rennen in der App und steht als `vm.staffel` am Spieler.
  // Ab `ab` (Anteil der eigenen Runden) haengt er am ersten echten Kontakt, Felsaufprall oder Stabfall des Laeufers, sonst kurz danach an einen Unfall ohne Fremdeinwirkung.
  // Danach: kurz am Boden, halbe Kraft; wer ausscheidet, humpelt die Runde zu Ende und laeuft nicht mehr. Zustaende nur in WeakMap/Rennzustand, kein eigener Zufall.
  const SG_VM=Object.freeze({abFrueh:0.05, vorlauf:0.15, spaet:0.1, ende:0.9, halt:2.6, hinken:0.45});
  const sgVmPlan=new WeakMap();   // Laeufer -> {v, werte, bz}
  function sgVmMerken(L,p,attr){
    const v=verletzungsPlan(p,"staffel"); if(!v&&!(p&&p.bz))return;
    const halb=v&&v.faktor>0?verletzungsSchwaechen({d:{},a:attr},v.faktor).a:null;
    sgVmPlan.set(L,{v:v||null, werte:halb?spurtWerte(p,halb):null, bz:p.bz||null});
  }
  function sgVmWirkung(u){
    const e=sgVmPlan.get(u); if(!e.werte)return;
    const anteil=u.reserveMax>0?u.reserve/u.reserveMax:1;
    Object.assign(u,e.werte); u.reserveMax=KRAFT_VON(u); u.reserve=u.reserveMax*anteil;
  }
  const sgVmRaus=(S,u)=>{ const z=S.vm.get(u.id); return !!(z&&z.raus); };
  function sgVmEintragen(S,u,q,anteil){
    const v=sgVmPlan.get(u).v, raus=v.faktor<=0, halt=q.art==="angeschlagen"?0:SG_VM.halt;
    let von=q.von||null, abstandM=von?+Math.hypot(sgWrapD(von.sg.sAbs,u.sg.sAbs,S.L),von.sg.d-u.sg.d).toFixed(2):null, art=q.art;
    if(abstandM!=null&&abstandM>2){ von=null; abstandM=null; art="sturz"; }   // Verursacher nur bis 2 m
    S.vm.set(u.id,{raus, t0:S.t, liegtBis:S.t+halt, halt});
    sgVmWirkung(u);
    if(halt)u.sg.vAct=0;
    S.vmLog.push(vmVorfall(u.n,von?von.n:null,art,+S.t.toFixed(2),anteil,v,abstandM));
    if(halt)sgEreignis(S,{art:"verletzung", team:u.seite, laeufer:u.n, id:u.id, von:von?von.id:null, vonName:von?von.n:null, wie:art, diagnose:v.name, raus, bis:+(S.t+halt).toFixed(2)});
  }
  function sgVmSchritt(S){
    const neu=S.ereignisse.slice(S.vmLesen); S.vmLesen=S.ereignisse.length;
    for(const u of S.vmAktive){
      if(S.vm.has(u.id))continue;
      const g=u.sg, team=S.teams[u.seite]; if(g.st!=="lauf"||team.fertig)continue;
      const e=sgVmPlan.get(u), soll=Math.max(1,Math.round(SG.runden/team.k)), anteil=(g.rundenN+sgKl((g.sAbs-g.lapS0)/S.L,0,1))/soll, ab=e.v.ab;
      let q=null;
      if(anteil>=Math.max(SG_VM.abFrueh,ab-SG_VM.vorlauf))for(const ev of neu){
        const holen=(id)=>id==null?null:S.laeufer.find(o=>o.id===id)||null;
        if((ev.art==="ellbogen"||ev.art==="verhaken"||ev.art==="abprall"||ev.art==="foul")&&(ev.ziel===u.id||ev.akteur===u.id))q={von:ev.ziel===u.id?holen(ev.akteur):null, art:"treffer"};
        else if(ev.art==="fels_aufprall"&&ev.id===u.id)q={von:holen(ev.von), art:"sturz"};
        else if(ev.art==="stab_faellt"&&ev.id===u.id)q={von:null, art:"sturz"};
        if(q)break;
      }
      if(!q&&anteil>=Math.min(ab+SG_VM.spaet,SG_VM.ende))q={von:null, art:"unfall"};
      if(q)sgVmEintragen(S,u,q,anteil);
    }
  }
  function staffelGrossBauen(teamKader,saat,opt){
    const o=opt||{}, gelAn=o.gelaende!=null?!!o.gelaende:sgGelaendeAn(), kurs=staffelGrossKurs(gelAn?normalisiereSaat(saat):undefined,gelAn), L=kurs.laenge;
    const N=teamKader.length;
    if(N<SG.minTeams||N>SG.maxTeams)throw new Error("staffelGrossBauen: Teamzahl "+N+" ausserhalb "+SG.minTeams+" bis "+SG.maxTeams+".");
    bahnDisc="staffel";
    MOTOREN.staffel.bau(saat);
    const alle=LAEUFER;
    const S={saat:normalisiereSaat(saat), t:0, acc:0, kurs, gel:kurs.gelaende||null, abgedraengt:0, nebenStrecke:0, aufpralle:0, stuerze:0, L, N, laeufer:alle, teams:[], ereignisse:[], zufall:sgZufall(saat),
      K:kontaktStufenVon({stufe:3}), fertig:false, sieger:null, siegerT:null, fuehrung:null, fuehrungSeit:-99, platzFolge:[], zielSchleppT:null,
      kontakte:0, stabStuerze:0, ueberrundungen:0, fuehrungswechsel:0, wechselN:0, lapDiff:null, wechselZeiten:[], sogEreignisT:new Map(),
      opt:o, maxT:o.maxT||SG.maxT, start:{}, vm:new Map(), vmLog:[], vmLesen:0, vmAktive:[], soz:[], sozGesehen:new Set()};
    momentVerletzt.clear();
    const folge=Array.isArray(o.startFolge)&&o.startFolge.length===N?o.startFolge:Array.from({length:N},(_,i)=>i);
    for(let t=0;t<N;t++){
      const mitglieder=alle.filter(u=>u.seite===t).sort((a,b)=>(a.bein??0)-(b.bein??0)||a.id-b.id);
      const k=mitglieder.length||1;
      const team={idx:t, name:(VEREIN[t]&&VEREIN[t].name)||("Team "+(t+1)), runner:mitglieder, k, runde:0, traeger:null, naechster:null, anlauf:false, anlaufT:0,
        stab:"hand", stabBisT:0, fertig:false, platz:null, zielzeit:null, laufRunden:0, finishX:null, P:0, v:0, rundenZeiten:[], stuerze:0, startPlatz:folge.indexOf(t)};
      S.teams.push(team);
      for(const u of mitglieder){
        // Zustand je Laeufer: das Laeuferobjekt selbst traegt die Felder, die tempoVon/Kontakt-Regler lesen; Bewegung steht in `sg`.
        u.beinVon=null; u.beinBis=null; u.beineFertig=undefined; u.beineListe=undefined; u.beineGesamt=6;
        u.pos=0; u.aktiv=false; u.fertig=null; u.imSchatten=false; u.stolper=0; u.kraft=0; u.tackleCd=0; u.leer=false; u.v=0;
        u.reserve=u.reserveMax; u.etappenZeit=null; u.wechselKonto=0; u.wechselN=0; u.wechselVerlust=0; u.gestolpert=0;
        const pr=kontaktProfilBahn(u,S.K);
        u.sg={st:"bank", sAbs:0, d:0, dZiel:0, vAct:0, lapS0:0, startSim:0, laneCd:0, blockT:0, runden:[], rundenN:0, aufheben:0, platzMit:null,
          wunsch:sgKl(0.55+pr.kb/100*0.45+(S.zufall()-0.5)*0.2,0.5,1), gasseT0:null, sog:0, sogAus:0, vor:null, laeufe:0, ziel:{s:0,d:0}, stand:"bank", ausBis:0};
      }
      team.traeger=mitglieder[0]; team.naechster=mitglieder[1%k];
    }
    // Startraster: je Team der erste Laeufer an seinem Startplatz (Massenstart), Wartende in der Gasse.
    for(const team of S.teams){
      const sp=kurs.startPlatz(team.startPlatz,N), A=team.traeger, g=A.sg;
      g.st="lauf"; g.sAbs=sp.s; g.d=sp.d; g.dZiel=sp.d; g.lapS0=SG.linieS; g.lapT0=0; g.startSim=0; A.aktiv=true; A.sg.stand="lauf";
      team.P=g.sAbs;
      sgNaechsterBereit(S,team);
      for(const u of team.runner){ if(u===A)continue; const ort=(u===team.naechster)?kurs.wartePlatz(team.idx,SG.linieS+kurs.laenge):sgBankPlatz(S,team,u); u.sg.sAbs=ort.s; u.sg.d=ort.d; u.sg.ziel=ort; }
      sgPlanSetzen(S,A);
    }
    S.vmAktive=alle.filter(u=>{ const e=sgVmPlan.get(u); return e&&e.v; });
    for(const u of S.vmAktive.slice())if(sgVmPlan.get(u).v.ab<=0){ sgVmEintragen(S,u,{von:null,art:"angeschlagen"},0); }
    S.lapDiff=Array.from({length:N},()=>new Array(N).fill(0));
    sgEreignis(S,{art:"start", teams:N});
    staffelGrossZustand=S;
    return S;
  }

  // Wartepunkt fuer den naechsten Laeufer: in der Gasse, an der Wechsellinie X des naechsten Wechsels (unverpackt).
  function sgWarteAbs(S,team){ return S.kurs.wartePlatz(team.idx,SG.linieS+(team.runde+1)*S.L); }
  function sgBankPlatz(S,team,u){
    const i=team.runner.indexOf(u), seite=(team.idx&1)?1:-1;
    return {s:SG.linieS-2-(i%3)*1.4+S.L*team.runde, d:seite*(SG.breiteGasse+1.6+Math.floor(i/3)*1.1)};
  }
  // Der naechste Laeufer geht an den Wartepunkt, alle anderen auf die Bank.
  function sgNaechsterBereit(S,team){
    const k=team.k, A=team.traeger;
    team.naechster=team.runner[(team.runde+1)%k];
    // Ausgeschiedene laufen nicht mehr: der naechste gesunde Kollege uebernimmt.
    for(let j=2;j<=k&&sgVmRaus(S,team.naechster);j++)team.naechster=team.runner[(team.runde+j)%k];
    for(const u of team.runner){
      if(u===A)continue;
      if(u.sg.st==="lauf"||u.sg.st==="anlauf")continue;
      const warte=(u===team.naechster)&&team.runde<SG.runden-1;
      const ort=warte?S.kurs.wartePlatz(team.idx,SG.linieS+(team.runde+1)*S.L):sgBankPlatz(S,team,u);
      u.sg.ziel=ort; u.sg.stand=warte?"warte":"bank";
      if(u.sg.st==="bank"||u.sg.st==="warte"||u.sg.st==="aus")u.sg.st=warte?"warte":"bank";
    }
  }
  // Renneinteilung je Runde nach der EIGENEN Puste (staffelPlanNachPuste, 63-06) mit dem Mass dieser Runde: eine Runde kostet (k/12) eines alten Beins.
  function sgPlanSetzen(S,u){
    const team=S.teams[u.seite], rm=u.reserveMax, bg=u.beineGesamt;
    u.reserveMax=Math.max(1,u.reserve)*SG.runden/team.k; u.beineGesamt=team.k;
    try{ staffelPlanNachPuste(u); } finally { u.reserveMax=rm; u.beineGesamt=bg; }
    u.ab*=SG.legAnteil;     // Angriffspunkt im selben Mass wie u.pos (s. SG.legAnteil)
  }

  // ---- DER SCHRITT -------------------------------------------------------------------------------------------------
  let sgVF=1;   // Gelaende-Rundkurs (84-06): Grundgeschwindigkeit angehoben, damit die Steigungen die Renndauer nicht dehnen; 1 ohne Stempel
  const sgGeschw=(vpx)=>sgKl(SG.vMitte*sgVF*(1+SG.spreiz*(vpx/SG.vRef-1)),SG.vMin,SG.vMax);
  // Gelaende-Wirkung (84-06) auf Tempo und Puste an der Stelle sm: Steigung, Belag, neben der Strecke. Nur mit S.gel, kein rr().
  function sgGelWirkung(S,u,sm){
    const G=S.gel, g=u.sg, gr=G.steigung(sm), bel=G.belagBei(sm);
    const wen=(u.WENDIGKEIT||0)/100, kraft=((u.STEHEN||0)+(u.WUCHT||0))/200;
    let v=1, z=1;
    if(gr>0){ v*=1-SGG.bergaufV*gr*(1.25-0.5*kraft); z*=1+SGG.bergaufZ*gr; }
    else if(gr<0){ v*=1+SGG.bergabV*(-gr)*(0.7+0.6*wen); z*=1+SGG.bergabZ*gr; }
    v*=1-(1-bel.v)*(1.15-0.5*wen); z*=bel.z;
    if(g.neben){ v*=SGG.vOff+0.1*wen; z*=SGG.zehrOff; }
    return {v,z};
  }
  // Wer ueber die gemalte Wegkante hinaus ist, ist "neben der Strecke" (Ereignis beim Verlassen und bei der Rueckkehr, nur mit S.gel).
  function sgGelNeben(S,u,sm){
    const g=u.sg, kante=S.kurs.breiteBei(sm)-0.25, aus=Math.abs(g.d)>kante;
    if(aus&&!g.neben){ g.neben=true; g.nebenT0=S.t; S.nebenStrecke++; const v=g.stossVon;
      sgEreignis(S,{art:"neben_strecke", team:u.seite, laeufer:u.n, id:u.id, von:v?v.id:null, vonName:v?v.n:null, vonTeam:v?v.team:null, dM:+Math.abs(g.d).toFixed(2), kanteM:+kante.toFixed(2)}); }
    else if(!aus&&g.neben){ g.neben=false; sgEreignis(S,{art:"zurueck_auf_strecke", team:u.seite, laeufer:u.n, id:u.id, dauerS:+(S.t-(g.nebenT0||S.t)).toFixed(2)}); }
  }
  // FELSENWAND (84-06): an den Engstellen steht neben dem Weg eine Wand aus Felsen. Wer nach einem Ellbogen dagegen gestossen wird, prallt auf (nur mit S.gel):
  // das Tempo bricht ein, er ist kurz benommen und stolpert mit Wahrscheinlichkeit aus Tempo und Wendigkeit sogar und faellt. Rechnung und Bild liegen an derselben Stelle (Wand = Innenkante der Felsen).
  function sgGelAufprall(S,u,sm,lim){
    const g=u.sg; if(!(g.stossBis>S.t)||g.aufprallStoss===g.stossBis)return;
    if(Math.abs(g.d)<lim-0.02||S.gel.wand(sm)<0.99)return;
    g.aufprallStoss=g.stossBis; g.stossBis=0;          // der Stoss ist hier zu Ende
    const wen=(u.WENDIGKEIT||0)/100, vAuf=g.vAct;
    const p=sgKl(SGG.sturzP0+SGG.sturzPV*Math.min(1,vAuf/8)-SGG.sturzPWen*wen,0.08,0.75);
    const sturz=S.zufall()<p;
    g.vAct*=SGG.prallV; g.benommenBis=S.t+SGG.benommenS; g.benommenT0=S.t;
    if(sturz){ g.sturzBis=S.t+SGG.sturzS; g.sturzT0=S.t; S.stuerze++; }
    S.aufpralle++;
    const v=g.stossVon;
    const ort=S.kurs.ortBei(g.sAbs,g.d);
    sgEreignis(S,{art:"fels_aufprall", team:u.seite, laeufer:u.n, id:u.id, von:v?v.id:null, vonName:v?v.n:null, vonTeam:v?v.team:null, sturz, tempoMs:+vAuf.toFixed(2), s:+sm.toFixed(2), dM:+Math.abs(g.d).toFixed(2), wandM:+lim.toFixed(2), x:+ort.x.toFixed(2), y:+ort.y.toFixed(2)});
  }
  function sgNeben(S,u,liste){
    // naechster Vordermann in derselben Spur, dazu freie Spuren und Windschatten (alle Positionen in Metern, Rechnung = Bild)
    const L=S.L, g=u.sg; let vorn=null, vornDl=99, hinten=null, reihe=0, sogVm=null, sogD=99;
    for(const o of liste){
      if(o===u)continue;
      const h=o.sg, dl=sgWrapD(h.sAbs,g.sAbs,L), dd=h.d-g.d;
      if(dl>0&&dl<6&&Math.abs(dd)<1.1&&dl<vornDl){ vorn=o; vornDl=dl; }
      if(dl<0&&dl>-6&&Math.abs(dd)<1.1&&(!hinten||dl>sgWrapD(hinten.sg.sAbs,g.sAbs,L)))hinten=o;
      // Windschatten (Zahlen aus ZF_RF_SCHATTEN): direkt dahinter, hoechstens sogMax, nie naeher als minM, hoechstens seitM seitlich
      if(dl>0&&dl<=ZF_RF_SCHATTEN.reiheM&&Math.abs(dd)<=ZF_RF_SCHATTEN.reiheSeitM)reihe++;
      const dist=Math.hypot(dl,dd);
      if(dl>=ZF_RF_SCHATTEN.laengsM&&dist>=ZF_RF_SCHATTEN.minM&&dist<=SG.sogMax&&Math.abs(dd)<=ZF_RF_SCHATTEN.seitM&&dist<sogD){ sogD=dist; sogVm=o; }
    }
    return {vorn,vornDl,hinten,reihe,sogVm,sogD};
  }
  const sgFrei=(S,u,liste,dz)=>{
    for(const o of liste){
      if(o===u)continue;
      const dl=sgWrapD(o.sg.sAbs,u.sg.sAbs,S.L);
      if(dl>-1.0&&dl<1.8&&Math.abs(o.sg.d-dz)<0.85)return false;
    }
    return true;
  };
  function sgWunschSpur(S,u,s){
    // Kurve voraus: auf die Innenseite (Vorzeichen der Kruemmung = Seite des Mittelpunkts), je nach Mut mehr oder weniger weit.
    const K=S.kurs, kv=K.kruemmungVoraus(s,12), hw=K.breiteBei(s)-SG.rand-0.1;
    if(Math.abs(kv)<0.012)return sgKl(u.sg.d,-hw,hw);
    return Math.sign(kv)*hw*u.sg.wunsch;
  }

  function staffelGrossSchritt(dt){
    const S=staffelGrossZustand;
    if(!S||S.fertig)return;
    S.acc+=dt;
    let guard=0;
    while(S.acc>=SG.dt-1e-9&&!S.fertig&&guard++<600){ S.acc-=SG.dt; sgTick(S); }
  }

  function sgTick(S){
    const dt=SG.dt, K=S.K, kurs=S.kurs, L=S.L, A_=BA();
    S.t+=dt; rennT=S.t/SG.simS; sgVF=S.gel?SGG.vFaktor:1;
    if(S.vmAktive.length)sgVmSchritt(S);
    // Puste-Erholung der Nichtlaufenden (Wartende, Bank, Auslaufende): dieselbe Regel wie beim Laufen unter Plantempo (stepSpurt), je Zeit einer Referenzrunde
    for(const u of S.laeufer){
      const g=u.sg; if(g.st==="lauf"||g.st==="anlauf"||u.reserve>=u.reserveMax)continue;
      const k=S.teams[u.seite].k, dtEq=(k/SG.runden)*(dt*SG.vMitte/L)*((W-170)/6)/SG.vRef;
      u.reserve=Math.min(u.reserveMax,u.reserve+A_.pusteRegen*(0.45+u.STEHEN*0.011)*dtEq*10);
    }
    // ---- Zaehler je Laeufer (Sim-Einheiten, 1 Sim-s = kontaktS echte Sekunden)
    for(const u of S.laeufer){
      const g=u.sg;
      if(u.stolper>0)u.stolper=Math.max(0,u.stolper-dt/SG.kontaktS);
      if(u.kraft>0)u.kraft=Math.max(0,u.kraft-dt/SG.kontaktS);
      if(u.tackleCd>0)u.tackleCd=Math.max(0,u.tackleCd-dt/SG.kontaktS);
      if(g.laneCd>0)g.laneCd-=dt;
    }
    // ---- wer ist unterwegs (Traeger im Rennen), wer laeuft sich an
    const lauf=[]; for(const team of S.teams)if(!team.fertig&&team.traeger.sg.st==="lauf")lauf.push(team.traeger);
    const anlauf=[]; for(const team of S.teams)if(team.anlauf&&team.naechster.sg.st==="anlauf")anlauf.push(team.naechster);
    // ---- Wechsel einleiten
    for(const team of S.teams){
      if(team.fertig||team.anlauf)continue;
      const A=team.traeger;
      if(A.sg.st!=="lauf"||team.finishX!=null&&team.finishX<=SG.linieS+(team.runde+1)*L)continue;
      if(team.runde>=SG.runden-1)continue;
      const X=SG.linieS+(team.runde+1)*L;
      if(A.sg.sAbs>=X-SG.anlaufM){
        const B=team.naechster;
        if(B===A)continue;    // ein Laeufer allein: er geht selbst durch die Gasse (s. unten)
        team.anlauf=true; team.anlaufT=S.t;
        B.sg.st="anlauf"; B.sg.sAbs=sgWarteAbs(S,team).s; B.sg.vAct=0; B.sg.startSim=S.t/SG.simS; B.sg.lapS0=B.sg.sAbs; B.sg.stand="anlauf";
        B.sg.d=sgWarteAbs(S,team).d;
        B.gestolpert=0; B.stolper=0;
      }
    }
    // ---- Laeufer im Rennen: Tempo, Spur, Gedraenge, Kontakt, Puste
    const aktive=lauf.concat(anlauf);
    for(const u of lauf){
      const g=u.sg, team=S.teams[u.seite];
      const nb=sgNeben(S,u,lauf);
      const frac=sgKl((g.sAbs-g.lapS0)/L,0,1);
      u.pos=frac*SG.legAnteil; u.startT=g.startSim;
      const vpx=tempoVon(u);
      const sm=g.sAbs;
      const wendig=Math.max(0,1-(u.WENDIGKEIT||0)/100);
      const kurve=1-kurs.kurvenLast(sm)*KURVE_KOSTEN*wendig;
      let vZiel=sgGeschw(vpx)*kurve, gelZ=1;
      if(S.gel){ const w=sgGelWirkung(S,u,sm); vZiel*=w.v; gelZ=w.z; }
      if(S.gel){ if(g.sturzBis>S.t)vZiel=0; else if(g.benommenBis>S.t)vZiel*=SGG.benommenV; }
      // Verpasste Uebergabe: der Empfaenger steht hinter dem Gebenden, dieser bleibt stehen und wartet auf ihn
      if(team.anlauf&&team.naechster&&team.naechster.sg.st==="anlauf"&&team.naechster.sg.sAbs-g.sAbs<-0.9)vZiel=0;
      if(g.aufheben>0){ vZiel=0; g.aufheben-=dt; if(g.aufheben<=0){ g.aufheben=0; team.stab="hand"; sgEreignis(S,{art:"stab_aufgehoben", team:team.idx, laeufer:u.n, id:u.id}); } }
      { const z=S.vm.get(u.id); if(z){ if(S.t<z.liegtBis)vZiel=0; else if(z.raus)vZiel*=SG_VM.hinken; } }
      g.vZiel=vZiel;
      // Gedraenge: wer dicht hinter einem Langsameren laeuft, wird mitgebremst
      let vCap=Infinity;
      if(nb.vorn){ const f=nb.vorn.sg; vCap=Math.max(0,f.vAct+1.5*(nb.vornDl-1.0)); }
      // Spur: Wunschspur (Innenseite), bei Blockade freie Spur nur mit Platz
      let dz=sgWunschSpur(S,u,sm);
      const blockiert=nb.vorn&&nb.vornDl<2.2&&vZiel>nb.vorn.sg.vAct*1.02+0.05;
      if(blockiert){
        g.blockT+=dt;
        if(g.laneCd<=0){
          const hw=kurs.breiteBei(sm)-SG.rand;
          const kand=[g.d+1.0,g.d-1.0,g.d+1.8,g.d-1.8,g.d+2.6,g.d-2.6].filter(c=>Math.abs(c)<=hw).sort((a,b)=>Math.abs(a-dz)-Math.abs(b-dz));
          for(const c of kand)if(sgFrei(S,u,lauf,c)){ g.dZiel=c; g.laneCd=0.8; break; }
        }
        dz=g.dZiel;
      } else { g.blockT=0; g.dZiel=dz; }
      // Ueberrundete reagieren auf den Heranlaufenden (Platz machen oder breit machen), einmal je Begegnung
      if(nb.hinten){
        const h=nb.hinten, m=Math.round((S.teams[h.seite].P-team.P)/L);
        if(m>=1){
          const key=h.id+":"+u.id+":"+m;
          if(!S.platzMit)S.platzMit=new Map();
          if(!S.platzMit.has(key)){
            const pu=kontaktProfilBahn(u,K);
            const p=sgKl(0.5+(pu.aw-50)/100*0.8-(pu.kb-50)/100*0.4,0.1,0.9);
            const platz=S.zufall()<p;
            S.platzMit.set(key,{platz,t:S.t});
            g.platzBis=S.t+3; g.platzArt=platz?"platz":"breit";
          }
        }
      }
      if(g.platzBis>S.t&&g.platzArt==="platz"){ const hw=kurs.breiteBei(sm)-SG.rand; dz=sgKl((g.d>=0?1:-1)*hw,-hw,hw); g.dZiel=dz; }
      else if(g.platzBis>S.t&&g.platzArt==="breit"){ dz=g.d; g.dZiel=dz; }
      // Seitliche Bewegung (nicht in einen Nachbarn hinein)
      const vSeit=SG.seitV+(u.WENDIGKEIT||0)*SG.seitVWendig;
      let dd=sgKl(dz-g.d,-vSeit*dt,vSeit*dt);
      if(dd!==0&&!sgFrei(S,u,lauf.filter(o=>o!==u),g.d+dd)){ if(Math.abs(dz-g.d)>0.05)dd=0; }
      // Gelaende (84-06): ein Seitenstoss nach einem Ellbogen traegt den Laeufer auch ueber die Kante (Gelaende bis SGG.offBreit daneben); waehrenddessen gibt es keine Rueckkehr
      // Ohne Stoss bleibt jeder innerhalb der Kante (wird der Weg enger, schiebt sich das Feld zusammen); nur wer gestossen wurde, darf bis SGG.offBreit daneben, bis er zurueck ist.
      const lim0=kurs.breiteBei(sm)-SG.rand, lim=lim0+(S.gel&&(g.stossBis>S.t||g.abAus)?S.gel.offBreit(sm):0);
      if(S.gel&&g.stossBis>S.t)dd=g.stossV*dt;
      g.d=sgKl(g.d+dd,-lim,lim);
      if(S.gel)sgGelAufprall(S,u,sm,lim);
      if(S.gel){ if(Math.abs(g.d)<=lim0&&!(g.stossBis>S.t))g.abAus=false; sgGelNeben(S,u,sm); }
      // Tempo: Traegheit
      let vz=Math.min(vZiel,vCap);
      if(vz>g.vAct)g.vAct=Math.min(vz,g.vAct+SG.beschl*dt); else g.vAct=Math.max(vz,g.vAct-SG.bremse*dt);
      // Weg entlang der Mittellinie: Innenspur ist kuerzer (nur ein Teil der Geometrie wirkt, SG.linie)
      const kk=kurs.kruemmungBei(sm);
      const faktor=1/Math.max(0.6,1-kk*g.d*SG.linie);
      const vor=g.sAbs;
      g.sAbs+=g.vAct*dt*faktor;
      const ds=g.sAbs-vor;
      u.v=g.vAct;
      // ---- Windschatten und Puste (dieselbe Zehrformel wie stepSpurt)
      const imSog=!!nb.sogVm;
      if(imSog&&!g.sogLetzt){ if((S.sogEreignisT.get(u.id)||-99)<S.t-25){ S.sogEreignisT.set(u.id,S.t); sgEreignis(S,{art:"windschatten", team:u.seite, laeufer:u.n, id:u.id, hinter:nb.sogVm.n, hinterTeam:nb.sogVm.seite, abstandM:+nb.sogD.toFixed(2)}); } }
      g.sogLetzt=imSog; if(imSog)g.sog+=dt;
      const spar=imSog?1-(nb.reihe>=ZF_RF_SCHATTEN.reiheN?ZF_RF_SCHATTEN.feld:ZF_RF_SCHATTEN.hinterrad):1;
      const ueber=Math.max(0.4,(u.pos>=u.ab?1.0:u.tempo));
      const zehrTerm=Math.pow(ueber,A_.zehrExponent);
      let zehr=(0.55+zehrTerm*A_.zehrKoeff)*spar;
      if(!imSog)zehr*=Math.max(0.72,1.10-u.WUCHT*SPITZE_ZUG);
      if(u.kraft>0)zehr*=1.15;
      if(u.stolper>0)zehr*=1.4;
      if(u.leer&&A_.leerSchonung)zehr*=A_.leerSchonung;
      zehr*=A_.rundePuste.zehrFaktor;
      zehr*=gelZ;
      // Eine Runde = (k/12) eines alten Beins (s. Kopfkommentar); dtEq = Sim-Zeit des alten Beins fuer den gelaufenen Rundenanteil
      const anteil=ds/L, dtEq=(team.k/SG.runden)*anteil*((W-170)/6)/Math.max(40,vpx);
      u.reserve=Math.max(0,u.reserve-zehr*dtEq*10);
      if(A_.pusteRegen){
        const ruhe=u.leer?(A_.leerRegen??1):Math.max(0,1-ueber);
        if(ruhe>0)u.reserve=Math.min(u.reserveMax,u.reserve+A_.pusteRegen*(0.45+u.STEHEN*0.011)*ruhe*dtEq*10);
      }
      if(!u.leer&&u.reserve<=0)u.leer=true;
      else if(u.leer&&A_.pusteFangen&&u.reserve>=A_.pusteFangen*u.reserveMax)u.leer=false;
      // ---- Kontakt (Kontakt-Regler 20-02): nur bei echter Naehe, nur wer blockiert ist und schneller waere
      if(blockiert&&nb.vorn&&u.tackleCd<=0&&g.blockT>0.8&&team.P<S.maxLauf*0.95){
        const o=nb.vorn, dist=Math.hypot(nb.vornDl,o.sg.d-g.d);
        if(dist<=SG.kontaktM&&o.sg.st==="lauf"){
          const pr=kontaktProfilBahn(u,K), rate=(pr.kb/100)*0.012*(S.gel?1+(SGG.engKontakt-1)*S.gel.eng(sm):1);
          if(S.zufall()<rate*dt){ sgKontakt(S,u,o,dist); }
        }
      }
    }
    // ---- Anlaufende: laufen auf den Wechselpunkt zu, der Wechsel passiert bei Beruehrung
    for(const B of anlauf){
      const team=S.teams[B.seite], A=team.traeger, g=B.sg, ga=A.sg;
      const tSeit=S.t-team.anlaufT;
      B.pos=0; B.startT=g.startSim;
      const vpx=tempoVon(B), vz=sgGeschw(vpx);
      // B steht, bis der Ankommende nah ist (Luecke unter 2,2 m), laeuft dann mit hoechstens 80 % seines Tempos an: er holt ihn ein, nicht umgekehrt
      const luecke=g.sAbs-ga.sAbs;
      if(luecke<-0.9)g.vAct=Math.min(vz,g.vAct+SG.anlaufBeschl*dt,3.2);     // verpasst: der Gebende bremst (s. unten), der Empfaenger geht ihm entgegen
      else if(luecke<2.2)g.vAct=Math.min(vz,g.vAct+SG.anlaufBeschl*(1+((B.ANTRITT||50)-50)/150)*dt,Math.max(0.6,ga.vAct*0.8));
      else g.vAct=0;
      g.sAbs+=g.vAct*dt;
      // zur Spur des Ankommenden hin (er kommt von hinten)
      const dz=ga.d, vSeit=3.6;
      g.d+=sgKl(dz-g.d,-vSeit*dt,vSeit*dt);
      const dl=g.sAbs-ga.sAbs, nah=Math.hypot(dl,g.d-ga.d);
      // Uebergabe nur bei echter Naehe (Rechnung = Bild, Abstand einschliesslich Seitenversatz); Notbremse erst nach 30 s Anlauf
      if(dl<=SG.kontaktM*0.45&&nah<=SG.kontaktM*0.9||(dl<-0.9&&nah<=SG.kontaktM)||tSeit>30){ sgUebergabe(S,team,A,B,nah); }
    }
    // ---- alle anderen: gehen/traben an ihren Zielort (Auslauf, Rueckweg, Bank)
    for(const u of S.laeufer){
      const g=u.sg;
      if(g.st==="lauf"||g.st==="anlauf")continue;
      const team=S.teams[u.seite];
      if(g.st==="aus"){
        // auslaufen: erst vorwaerts zum Rand, dann zum Wartepunkt/zur Bank
        g.vAct=Math.max(0,g.vAct-SG.bremse*dt); g.sAbs+=g.vAct*dt;
        const hw=kurs.breiteBei(g.sAbs)-SG.rand-0.4, dz=(g.d>=0?1:-1)*hw;
        g.d+=sgKl(dz-g.d,-SG.auslaufV*dt,SG.auslaufV*dt);
        if(S.t>=g.ausBis){ g.st=team.naechster===u&&team.runde<SG.runden-1?"warte":(team.fertig?"ziel":"bank"); g.stand=g.st; }
        continue;
      }
      if(g.st==="ziel"){ g.vAct=Math.max(0,g.vAct-SG.bremse*dt*0.6); g.sAbs+=g.vAct*dt; continue; }
      // warte/bank: zum Ziel gehen (eigene Strecke s, Rundenversatz beachten)
      const z=g.ziel; let ts=z.s;
      // naechstes Aequivalent der Zielstrecke (Kurs ist geschlossen)
      ts=g.sAbs+sgWrapD(z.s,g.sAbs,L);
      const dS=ts-g.sAbs, dD=z.d-g.d, dist=Math.hypot(dS,dD), schritt=Math.min(dist,SG.auslaufV*dt);
      if(dist>1e-6){ g.sAbs+=dS/dist*schritt; g.d+=dD/dist*schritt; }
    }
    // ---- Team-Fortschritt, Ueberrundungen, Fuehrung, Ziel
    sgFortschritt(S);
    if(S.teams.every(t=>t.fertig)||S.t>=S.maxT){ S.fertig=true; sgAbschluss(S); }
  }

  // Wechsel zwischen A (aus) und B (ein): Zeitverlust aus dem Duell-Wechsel (64-03), Gedraenge der Gasse, Stab kann fallen.
  function sgUebergabe(S,team,A,B,nah){
    const L=S.L, ga=A.sg, gb=B.sg, X=SG.linieS+(team.runde+1)*L;
    // Gedraenge: andere Wechsel/Anlaeufe, die in den letzten 2,5 s liefen oder jetzt gerade im Gedraenge der Gasse sind
    S.wechselZeiten=S.wechselZeiten.filter(w=>S.t-w<2.5);
    // Die Obergrenze waechst mit der Teamzahl (bei 16 Teams 8, bei 20 Teams 10): im groesseren Feld wechseln mehr Teams gleichzeitig durch dieselbe Gasse
    const gMax=Math.max(4,Math.round(SG.gedraengeMax16*S.N/16));
    let gedraenge=S.wechselZeiten.length;
    for(const t2 of S.teams){ if(t2===team||!t2.anlauf)continue; if(Math.abs(sgWrapD(t2.naechster.sg.sAbs,gb.sAbs,L))<4)gedraenge++; }
    S.wechselZeiten.push(S.t);
    const koennen=(A.TECHNIK+B.TECHNIK)/2;
    let verlust=Math.max(WECHSEL_MIN,WECHSEL_MAX-koennen*WECHSEL_K);
    const streu=Math.max(WECHSEL_STREU_MIN,WECHSEL_STREU_MAX-koennen*WECHSEL_STREU_K);
    verlust=Math.max(WECHSEL_MIN,verlust+streu*((S.zufall()+S.zufall())-1));
    const verlaesslich=(A.ROBUST+B.ROBUST)/2;
    const patzerChance0=Math.max(WECHSEL_PATZER_MIN,WECHSEL_PATZER-koennen*WECHSEL_PATZER_K-verlaesslich*WECHSEL_ROBUST_K);
    const faellt=S.zufall()<patzerChance0*SG.dropAnteil*(1+0.25*Math.min(gMax,gedraenge));
    // echte Sekunden des Stehens bei 35 % Tempo (Sim-Verlust des Duells, auf elf Wechsel verteilt) plus Gedraenge
    let standS=verlust*SG.simS*SG.wechselGewicht*(1/0.65)*0.65+Math.min(gMax,gedraenge)*SG.gedraengeS;
    // FREUND UND RIVALE: die Uebergabe (beide in Griffweite) laeuft unter Freunden ein wenig flotter, unter Rivalen zaeher.
    let sozW=0;
    if(sozAn()&&sozNah(nah)){ sozW=sozWertVon(sgVmPlan.get(A),B.n)||sozWertVon(sgVmPlan.get(B),A.n); standS*=1-sozNeigung(sozW,"helfen"); }
    B.stolper=standS/SG.kontaktS;
    const wertSim=standS*0.65/SG.simS;     // so viel Sim-Zeit kostet das den Annehmenden (wie wechselVerlust im Duell)
    B.wechselVerlust+=wertSim; A.wechselKonto-=wertSim/2; B.wechselKonto-=wertSim/2; A.wechselN++; B.wechselN++;
    // A: Runde buchen
    const zeitA=S.t-(ga.runde0??0);
    A.sg.runden.push(+(S.t-ga.lapT0).toFixed(3)); A.sg.rundenN++;
    team.rundenZeiten.push(+(S.t-ga.lapT0).toFixed(3));
    const gasseDauer=ga.gasseT0!=null?+(S.t-ga.gasseT0).toFixed(2):null;
    // Stab uebergeben
    gb.sAbs=Math.max(gb.sAbs,ga.sAbs); gb.d=gb.d; gb.lapS0=gb.sAbs; gb.lapT0=S.t; gb.st="lauf"; gb.stand="lauf"; B.aktiv=true; gb.vAct=Math.max(gb.vAct,0);
    ga.st="aus"; ga.stand="aus"; ga.ausBis=S.t+2.2; A.aktiv=false; ga.gasseT0=null;
    team.traeger=B; team.anlauf=false; team.runde++;
    sgNaechsterBereit(S,team);
    B.sg.gasseT0=S.t-(S.t-team.anlaufT);
    sgPlanSetzen(S,B);
    if(faellt){
      B.sg.aufheben=SG.aufhebenS; team.stab="faellt"; team.stuerze++; S.stabStuerze++;
      sgEreignis(S,{art:"stab_faellt", team:team.idx, laeufer:B.n, id:B.id, geber:A.n, gedraenge, abstandM:+nah.toFixed(2), runde:team.runde});
    }
    S.wechselN++;
    { const paar=Math.min(A.id,B.id)+"|"+Math.max(A.id,B.id);
      if(Math.abs(sozW)>=SOZ.schwelle&&!S.sozGesehen.has(paar)){ S.sozGesehen.add(paar);
        S.soz.push({art:"hilfe", a:A.n, b:B.n, abstandM:+nah.toFixed(2)});
        sgEreignis(S,{art:"ruf", team:team.idx, laeufer:A.n, id:A.id, ziel:B.id, zielName:B.n, w:sozW}); } }
    sgEreignis(S,{art:"wechsel", team:team.idx, ein:B.n, einId:B.id, aus:A.n, ausId:A.id, runde:team.runde, gasseDauerS:gasseDauer, verlustS:+standS.toFixed(2), gedraenge, abstandM:+nah.toFixed(2)});
  }

  // Kontaktversuch ueber den Kontakt-Regler (20-02). Folge und Ereignis nur aus dem, was der Regler gerechnet hat.
  function sgKontakt(S,u,o,dist){
    const gu=u.sg, go=o.sg, vorU=u.stolper, vorO=o.stolper, vorHaengU=kontaktHaengerMap.get(u)??-1, vorHaengO=kontaktHaengerMap.get(o)??-1;
    const vorTr=o.getackelt;
    const rechnungM=Math.abs(sgWrapD(go.sAbs,gu.sAbs,S.L));
    kontaktHaengerJe=true;
    const z0=kontaktZaehlerVon(u);
    sgBannerAus=!!S.gel;
    try{ kontaktBahnVersuch(u,o,{tackleCd:1.8,tackleKosten:0.26},S.K); } finally { sgBannerAus=false; }
    // Haenger des Reglers laeuft in Sim-Uhr-Einheiten (rennT); auf die kurze Kontaktzeit umrechnen
    for(const x of [u,o]){ const b=kontaktHaengerMap.get(x); if(b!=null&&b>rennT)kontaktHaengerMap.set(x,rennT+(b-rennT)*SG.kontaktS/SG.simS); }
    const z1=kontaktZaehlerVon(u);
    const verhakt=(kontaktHaengerMap.get(u)??-1)!==vorHaengU||(kontaktHaengerMap.get(o)??-1)!==vorHaengO;
    if((z1.versucht||0)===(z0.versucht||0))return;     // verzichtet (Auswahl) oder kein Versuch
    S.kontakte++;
    let art="abprall";
    if(o.getackelt>vorTr)art="ellbogen";
    else if(verhakt)art="verhaken";
    else if(z1.foul>(z0.foul||0))art="foul";
    // ABDRAENGEN (84-06, nur mit Gelaende-Stempel): ein echter Ellbogen (Kontakt-Regler, hoechstens kontaktM) stoesst das Ziel seitlich weg vom Akteur, hin zum naeheren Rand und ueber ihn hinaus, wenn dort kein Platz ist
    let stossM=null;
    if(S.gel&&art==="ellbogen"){
      const dir=go.d>gu.d?1:(go.d<gu.d?-1:(go.d>=0?1:-1));
      stossM=+(SGG.stossMin+(SGG.stossMax-SGG.stossMin)*sgKl(0.5+((u.WUCHT||50)-(o.ROBUST||50))/120,0,1)).toFixed(2);
      go.abAus=true; go.stossV=dir*stossM/SGG.stossS; go.stossBis=S.t+SGG.stossS; go.stossVon={id:u.id,n:u.n,team:u.seite}; S.abgedraengt++;
    }
    sgEreignis(S,{art, team:u.seite, laeufer:u.n, id:u.id, akteur:u.id, ziel:o.id, zielName:o.n, zielTeam:o.seite, rechnungM:+rechnungM.toFixed(2), bodenM:+dist.toFixed(2),
      folge:art==="ellbogen"?(stossM!=null?"abgedraengt":"stolpern"):(art==="verhaken"?"gebremst":null), ...(stossM!=null?{abgedraengt:true, stossM}:{})});
  }

  function sgFortschritt(S){
    const L=S.L;
    // P = Stab-Strecke (unverpackt) des Teams
    for(const team of S.teams){
      if(team.fertig)continue;
      const u=team.traeger; team.P=u.sg.sAbs; team.v=team.v*0.98+u.sg.vAct*0.02;
    }
    // Ziel: Sieger bei 12 Runden; danach beendet jeder Rest seine laufende Runde an der Linie
    const ziel0=SG.linieS+SG.runden*L;
    for(const team of S.teams){
      if(team.fertig)continue;
      const fx=team.finishX==null?ziel0:team.finishX;
      if(team.P>=fx&&team.traeger.sg.st==="lauf"){
        const u=team.traeger, g=u.sg, back=(g.sAbs-fx)/Math.max(1,g.vAct);
        team.fertig=true; team.zielzeit=+(S.t-Math.max(0,back)).toFixed(3); team.laufRunden=Math.round((fx-SG.linieS)/L);
        u.fertig=S.t; g.st="ziel"; g.stand="ziel"; u.aktiv=false;
        team.rundenZeiten.push(+(team.zielzeit-g.lapT0).toFixed(3)); g.runden.push(+(team.zielzeit-g.lapT0).toFixed(3));
        if(S.sieger==null){
          S.sieger=team.idx; S.siegerT=team.zielzeit;
          // Rest: letzte Linie vor dem Zielstrich dieses Teams
          for(const t2 of S.teams){
            if(t2.fertig)continue;
            const n=Math.max(1,Math.ceil((t2.P-SG.linieS)/L-1e-9));
            t2.finishX=SG.linieS+Math.min(SG.runden,n)*L;
            if(t2.finishX<=t2.P)t2.finishX=SG.linieS+(Math.floor((t2.P-SG.linieS)/L)+1)*L;
            // wer schon im Anlauf des letzten Wechsels steckt, bricht ihn ab (kein Wechsel mehr, das Rennen ist entschieden)
            if(t2.anlauf){ const B=t2.naechster; t2.anlauf=false; B.sg.st="warte"; B.sg.stand="warte"; B.sg.vAct=0; B.sg.ziel=sgWarteAbs(S,t2); }
          }
        }
        S.platzFolge.push(team.idx);
        sgEreignis(S,{art:"ziel", team:team.idx, laeufer:u.n, id:u.id, platz:S.platzFolge.length, zielzeit:team.zielzeit, runden:team.laufRunden});
      }
    }
    // Fuehrungswechsel (2 s Sperre, wie im Pod)
    const reihe=S.teams.filter(t=>!t.fertig||t.P>0).slice().sort((a,b)=>(b.fertig?1e9-b.zielzeit:b.P)-(a.fertig?1e9-a.zielzeit:a.P));
    const vorn=S.sieger!=null?null:reihe[0];
    if(vorn){
      if(S.fuehrung==null){ S.fuehrung=vorn.idx; S.fuehrungSeit=S.t; }
      else if(vorn.idx!==S.fuehrung&&vorn.P-S.teams[S.fuehrung].P>0.6&&S.t-S.fuehrungSeit>2){
        sgEreignis(S,{art:"fuehrungswechsel", team:vorn.idx, vorher:S.fuehrung, runde:vorn.runde}); S.fuehrung=vorn.idx; S.fuehrungSeit=S.t; S.fuehrungswechsel++;
      }
    }
    S.maxLauf=SG.linieS+SG.runden*L;
    // Ueberrundungen: Vorsprung in vollen Runden waechst
    const N=S.N;
    for(let i=0;i<N;i++)for(let j=i+1;j<N;j++){
      const a=S.teams[i], b=S.teams[j]; if(a.fertig||b.fertig)continue;
      const dP=a.P-b.P, c=Math.floor(Math.abs(dP)/L)*(dP>=0?1:-1);
      const alt=S.lapDiff[i][j];
      if(Math.abs(c)>Math.abs(alt)){
        const wer=dP>=0?i:j, wen=dP>=0?j:i, ua=S.teams[wer].traeger, ub=S.teams[wen].traeger;
        const key=ua.id+":"+ub.id+":"+Math.abs(c), r=S.platzMit&&S.platzMit.get(key);
        S.ueberrundungen++;
        sgEreignis(S,{art:"ueberrundung", wer, wen, werName:ua.n, wenName:ub.n, runden:Math.abs(c), reaktion:r?r.platz?"platz":"breit":null,
          abstandM:+Math.hypot(sgWrapD(ua.sg.sAbs,ub.sg.sAbs,L),ua.sg.d-ub.sg.d).toFixed(2)});
      }
      S.lapDiff[i][j]=c;
    }
  }

  function sgAbschluss(S){
    S.fertig=true; S.dauerSieger=S.siegerT; S.dauerGesamt=+S.t.toFixed(3);
  }

  // ---- STAND UND ERGEBNIS ---------------------------------------------------------------------------------------------
  // Rangfolge fuer die ANZEIGE (Rangturm, Schilder, Einblendungen; 25.12., Chris' Staffel-Meldung): dieselbe Ordnung wie das Endergebnis,
  // erst die Rundenzahl im Ziel, dann wer die Linie frueher ueberquert. Ein schon fertiges ueberrundetes Team steht also HINTER den Teams,
  // die in der letzten Runde noch laufen. Nach dem Sieger steht in `finishX` fest, wie viele Runden jedes Team noch bekommt. Der Motor liest das nie.
  function sgAnzeigeReihe(S){
    const runden=(t)=>t.fertig?t.laufRunden:(t.finishX==null?SG.runden:Math.round((t.finishX-SG.linieS)/S.L));
    return S.teams.slice().sort((a,b)=>{
      if(S.sieger==null)return b.P-a.P;
      if(S.fertig&&a.fertig!==b.fertig)return a.fertig?-1:1;
      const d=runden(b)-runden(a); if(d)return d;
      if(a.fertig!==b.fertig)return a.fertig?-1:1;
      return a.fertig?a.zielzeit-b.zielzeit:b.P-a.P;
    });
  }
  function staffelGrossStand(S0){
    const S=S0||staffelGrossZustand; if(!S)return null;
    const L=S.L, kurs=S.kurs;
    const reihe=sgAnzeigeReihe(S);
    const vorn=reihe[0], vMit=Math.max(3,vorn?vorn.v:5);
    const teams=reihe.map((t,i)=>{
      const u=t.traeger, g=u.sg, ort=kurs.ortBei(g.sAbs,g.d), r=kurs.richtungBei(g.sAbs);
      const rueck=vorn&&vorn!==t?(vorn.fertig&&!t.fertig?(vorn.P-t.P):(vorn.P-t.P)):0;
      return {team:t.idx, name:t.name, platz:i+1, rang:i+1, runde:t.runde, rundenGelaufen:Math.max(0,Math.floor((t.P-SG.linieS)/L)),
        traeger:u.n, traegerId:u.id, x:+ort.x.toFixed(3), y:+ort.y.toFixed(3), s:+g.sAbs.toFixed(3), sKurs:+ort.s.toFixed(3), d:+g.d.toFixed(3), v:+g.vAct.toFixed(3),
        richtung:r.name, richtungIndex:r.index, stab:t.stab, anlauf:t.anlauf, fertig:t.fertig, zielzeit:t.zielzeit, P:+t.P.toFixed(3),
        ruecksSek:+(rueck/vMit).toFixed(2), ruecksRunden:Math.floor(rueck/L), ueberrundet:rueck>=L, puste:+(u.reserve/Math.max(1,u.reserveMax)).toFixed(3)};
    });
    const laeufer=S.laeufer.map(u=>{ const g=u.sg, ort=kurs.ortBei(g.sAbs,g.d);
      return {id:u.id, n:u.n, team:u.seite, bein:u.bein, st:g.st, x:+ort.x.toFixed(3), y:+ort.y.toFixed(3), s:+g.sAbs.toFixed(3), d:+g.d.toFixed(3), v:+g.vAct.toFixed(3),
        richtung:kurs.richtungBei(g.sAbs).name, runden:g.rundenN, puste:+(u.reserve/Math.max(1,u.reserveMax)).toFixed(3), leer:!!u.leer, stolpert:u.stolper>0, imSog:!!g.sogLetzt}; });
    return {t:+S.t.toFixed(3), fertig:S.fertig, sieger:S.sieger, teams, laeufer, anzahlWechsel:S.wechselN};
  }

  function staffelGrossErgebnis(S){
    const N=S.N;
    // Platz: mehr Runden vor weniger, bei gleichen Runden die fruehere Zielzeit; wer nicht ins Ziel kam, nach Strecke
    const schl=S.teams.map(t=>t.fertig?t.laufRunden*1000-t.zielzeit:(-1e6+t.P));
    const {platz}=verteilePlatzierungspunkte(schl,Array.from({length:N},(_,i)=>N-i));
    const teams=S.teams.map((t,i)=>({side:i, name:t.name, platz:platz[i], zielzeit:t.zielzeit, runden:t.fertig?t.laufRunden:Math.floor((t.P-SG.linieS)/S.L), ueberrundet:t.fertig&&t.laufRunden<SG.runden,
      ligaPunkte:staffelGrossPunkte(platz[i],N), bilanz:staffelGrossBilanz(platz[i],N), stabStuerze:t.stuerze, rundenZeiten:t.rundenZeiten.slice(), startPlatz:t.startPlatz}));
    // Laeuferwert wie bahnPodLauf/M.wert(): -(Etappenzeit in Sim-s) + Wechselkonto, je Laeufer ueber seine Runden; Punkte = Rang N..1 darin
    for(const u of S.laeufer){
      // Teilrunde (ueberrundetes Team beendet seine laufende Runde an der Linie): nicht in den Laeuferwert, sonst Schein-Rekord
      const tm=S.teams[u.seite]; let r=u.sg.runden; if(tm&&tm.fertig&&tm.laufRunden<SG.runden&&tm.traeger===u&&r.length>1)r=r.slice(0,-1);
      if(r.length)u.etappenZeit=(r.reduce((a,b)=>a+b,0)/r.length)/SG.simS;
    }
    const mitWert=S.laeufer.map(u=>({u, w:u.etappenZeit==null?-60/1:-(u.etappenZeit)+u.wechselKonto}));
    const rang=[...mitWert].sort((a,b)=>b.w-a.w);
    const punkteVon=new Map(rang.map((x,i)=>[x.u.id,rang.length-i]));
    const laeufer=S.laeufer.map(u=>({n:u.n, side:u.seite, eig:u.eigOhneMutator!=null?u.eigOhneMutator:u.eig, wert:u.etappenZeit==null?-60:-(u.etappenZeit)+u.wechselKonto,
      punkte:punkteVon.get(u.id)??0, fertig:u.fertig, raus:false, bein:u.bein??null, runden:u.sg.rundenN, rundenZeiten:u.sg.runden.slice(), puste:+(u.reserve/Math.max(1,u.reserveMax)).toFixed(3)}));
    const zaehle=(art)=>S.ereignisse.filter(e=>e.art===art).length;
    const statistik={wechsel:S.wechselN, stabStuerze:S.stabStuerze, ueberrundungen:S.ueberrundungen, fuehrungswechsel:S.fuehrungswechsel, kontakte:S.kontakte,
      ellbogen:zaehle("ellbogen"), verhaken:zaehle("verhaken"), windschatten:zaehle("windschatten"),
      ...(S.gel?{abgedraengt:S.abgedraengt, nebenStrecke:S.nebenStrecke, aufpralle:S.aufpralle, stuerze:S.stuerze, zurueck:zaehle("zurueck_auf_strecke")}:{}),
      maxKontaktM:Math.max(0,...S.ereignisse.filter(e=>e.bodenM!=null&&["ellbogen","verhaken","abprall","foul"].includes(e.art)).map(e=>e.bodenM))};
    return {disziplin:"staffel", format:"gross", ...(S.gel?{strecke:"gelaende"}:{}), saat:S.saat, runden:SG.runden, rundenLaengeM:+S.L.toFixed(2), dauerSieger:S.dauerSieger??null, dauerGesamt:S.dauerGesamt,
      teams, laeufer, ereignisse:S.ereignisse.slice(), statistik,
      ...(S.vmLog.length?{verletzungen:S.vmLog.map(v=>({...v}))}:{}), ...(sozNachlese(S.soz).length?{begegnungen:sozNachlese(S.soz)}:{})};
  }

  // ---- HEADLESS --------------------------------------------------------------------------------------------------------
  // Dieselbe Form wie spieleBahnPod/bahnPodLauf (84-01): stumm, setzt place/persOf/Formkarten und stellt sie wieder her.
  // `teamKader`: N Team-Kader (ArenaSpieler[]) in Startreihenfolge. opt: {platzJeTeam, formSaat, k (Kopfzahl je Team fuer Teams ohne Aufstellung), startFolge, maxT, beiSchritt(S) (Lesehaken je Schritt, nur Messung)}.
  function staffelGrossLauf(teamKader,saat,opt){
    const o=opt||{};
    if(!Array.isArray(teamKader)||teamKader.length<SG.minTeams||teamKader.length>SG.maxTeams)throw new Error("staffelGrossLauf: braucht "+SG.minTeams+" bis "+SG.maxTeams+" Team-Kader.");
    if(teamKader.some(k=>!Array.isArray(k)||!k.length))throw new Error("staffelGrossLauf: mindestens ein Team stellt keinen einzigen Laeufer.");
    const M=MOTOREN.staffel;
    const g=M.sichern(); M.vorher();
    const placeVorher={...place}, persVorher={...persOf}, stummVorher=stumm, formVorher=FORMKARTE, zustandVorher=staffelGrossZustand;
    const kader=teamKader.map(k=>mitKit(k));
    try{
      for(const k in place)delete place[k];
      for(const pl of (o.platzJeTeam||[]))if(pl)for(const name in pl)place[name]=pl[name];
      for(const k of kader)for(const p of k)persOf[p.n]=leitePers(p).key;
      FORMKARTE={...FORMKARTE};
      if(o.formSaat!=null)mdffaFormkartenFuer(kader,normalisiereSaat(o.formSaat));
      if(Number.isInteger(o.k)&&o.k>=1)bahnPodJeTeam=o.k;
      bahnPodKader=kader;
      stumm=true;
      const S=staffelGrossBauen(kader,saat,o);
      let n=0; while(!S.fertig&&n++<2e6){ sgTick(S); if(o.beiSchritt)o.beiSchritt(S); }
      return staffelGrossErgebnis(S);
    } finally {
      stumm=stummVorher; bahnPodKader=null; FORMKARTE=formVorher; staffelGrossZustand=zustandVorher;
      for(const k in place)delete place[k];
      Object.assign(place,placeVorher);
      for(const k in persOf)delete persOf[k];
      Object.assign(persOf,persVorher);
      M.zurueck(g);
    }
  }

  // ---- PRODUKTIONS-EINSTIEG (Anschluss A, 18.12.) ---------------------------------------------------------------------
  // `spieleBahnPod("staffel", teams, ...)` (84-01) ruft diese Funktion, sobald MEHR ALS VIER Kader kommen: das ist die Staffel im Format
  // „gross“ (lib/resolve/staffel-format.ts, ein Rennen je Liga mit allen 16 Teams). Mit vier Kadern bleibt alles das alte Vier-Team-Rennen,
  // Zeichen fuer Zeichen. Gleiche Form wie spieleBahnPod: `teams[s]` = {side, wert, zielzeit, eventPlatz, ligaPunkte}, `boxscore` = je Laeufer
  // {name, side, wert}. Gezeigt = gebucht: dieselbe Funktion (staffelGrossLauf) wie der Entwickler-Haken der Zeichnung, dieselbe Saat, dieselben
  // Kader, Aufstellungen und Formkarten (formSaat = Saat).
  //  - zielzeit/wert: Sim-Sekunden im Sinne der Buchung (gezeigte Zeit / 14,65, `STAFFEL_ZEIT_DEHNUNG` in lib/foundation/ergebnis-anzeige.ts):
  //    die Anzeige der gebuchten Zielzeit stimmt damit mit dem Motor-HUD (echte Sekunden) ueberein. null ohne Zieleinlauf.
  //  - eventPlatz: Platz 1 bis N (Runden vor Zeit, staffelGrossErgebnis); ligaPunkte nur bei 16 und 20 Teams (Leiter), sonst 0 (gebucht wird in der Liga).
  //  - Boxscore-wert: Rangpunkte unter ALLEN Laeufern des Rennens (16k Laeufer), auf die Skala eines Vierer-Pods (4k Laeufer) abgebildet
  //    (Quantil), weil die Spieler-PP-Referenz (`bahn-pod-referenz.json`) aus Vierer-Rennen stammt. Eigene Referenz fuer „gross“ ist noch nicht gezogen.
  function spieleStaffelGross(teams,saat,platzJeTeam,optionen){
    const opt=optionen||{};
    const r=staffelGrossLauf(teams,saat,{platzJeTeam:platzJeTeam||[], formSaat:opt.formSaat, k:opt.k});
    const N=r.teams.length, M=r.laeufer.length;
    const mPod=Math.max(2,Math.round(M*4/Math.max(1,N)));
    const aufPod=(p)=>M>1?+(1+(p-1)*(mPod-1)/(M-1)).toFixed(3):p;
    const dehnung=14.65;
    return {disziplin:"staffel", saat:r.saat,
      teams:r.teams.map(t=>{ const z=t.zielzeit==null?null:+(t.zielzeit/dehnung).toFixed(3);
        return {side:t.side, wert:z, zielzeit:z, eventPlatz:t.platz, ligaPunkte:t.ligaPunkte==null?0:t.ligaPunkte}; }),
      boxscore:r.laeufer.map(u=>({name:u.n, side:u.side, wert:aufPod(u.punkte)})),
      ...(r.verletzungen?{verletzungen:r.verletzungen}:{}), ...(r.begegnungen?{begegnungen:r.begegnungen}:{})};
  }

  // ---- ENTWICKLER-HAKEN (s. Kopfkommentar) ----------------------------------------------------------------------------
  (function staffelGrossHaken(){
    try{
      if(typeof window==="undefined")return;
      const haken=Object.freeze({kurs:staffelGrossKurs, bauen:staffelGrossBauen, schritt:staffelGrossSchritt, stand:staffelGrossStand, lauf:staffelGrossLauf,
        punkte:staffelGrossPunkte, bilanz:staffelGrossBilanz, ergebnis:staffelGrossErgebnis, konstanten:SG,
        // Gelaende-Rundkurs (84-06): Messhebel (true|false|null, null = Stempel des Umschlags) und Konstanten
        gelaende:(an)=>{ const v=sgGelHebel; sgGelHebel=an==null?null:!!an; return v; }, gelaendeKonstanten:()=>SGG});
      const anhaengen=(v)=>{ if(v&&typeof v==="object"&&!Object.prototype.hasOwnProperty.call(v,"staffelGross"))Object.defineProperty(v,"staffelGross",{value:haken,enumerable:false,writable:true,configurable:true}); };
      if(window.__arena){ anhaengen(window.__arena); return; }
      let wert;
      Object.defineProperty(window,"__arena",{configurable:true,enumerable:true,
        get(){ return wert; },
        set(v){ wert=v; anhaengen(v); Object.defineProperty(window,"__arena",{value:v,writable:true,enumerable:true,configurable:true}); }});
    }catch(e){}
  })();
