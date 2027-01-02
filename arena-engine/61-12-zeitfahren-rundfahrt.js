  // ==================== ZEITFAHREN: RUNDFAHRT AUS DREI ETAPPEN (R1, 14.12.): Satz, Etappen nacheinander, Gesamtzeit ====================
  // Konzept: docs/design/zeitfahren-rundfahrt-14-12.md. Chris 14.12.: die Disziplin hat IMMER drei Etappen, genau EINE ist ein Zeitfahren (an Stelle 1, 2 oder 3),
  // zwei sind keins (Feld-Etappen); Etappen koennen Rundkurse sein, muessen nicht; keine Bonussekunden; den Kapitaen bestimmt das Spiel selbst.
  //
  // WAS R1 TUT: der Satz (drei Etappen mit Art, Streckentyp, Gebiet) kommt aus dem Kader-Umschlag `formatByDisciplineId.zeitfahrenRundfahrt` (Stempel
  // `seasonState.zeitfahrenRundfahrt`, je Spiel aus Saison und Spieltag gezogen: lib/resolve/zeitfahren-rundfahrt.ts), nie aus dem Zufall des Rennens. Das erste
  // Rennen baut bauSpurt() wie immer; ist es im Ziel (stepSpurt, Rennende), baut zfRfEtappenEnde() das naechste Rennen mit demselben Kader, einem abgeleiteten
  // Saatwert und dem Streckentyp der naechsten Etappe -- OHNE `done` zu melden: kein Sprung zur naechsten Disziplin, der Endstand kommt erst nach der dritten
  // Etappe. Die Zeiten der abgeschlossenen Etappen summiert zfRfVorher (u.seite|u.n -> Sim-s); bahnZeit() addiert sie, damit bahnRangliste() (80 % Rangpunkte,
  // 20 % Zeitabstand), Team-Summe und Wertung auf der GESAMTZEIT laufen. Keine Bonussekunden, keine Zusatzpunkte.
  // Feld-Etappen laufen in R1 noch im heutigen Intervallstart; Massenstart, Windschatten, Angriffe und Fahrertypen sind R5 bis R7.
  //
  // FINGERABDRUCK: ohne Umschlagfeld bleibt zfRfSatz null, bahnZeit() liefert exakt den alten Wert und es entsteht keine Zufallszahl. Neue Zustaende stehen modulweit
  // (Map/Array), nie am Laeufer- oder Spielerobjekt. Kein rr(), kein Math.random(). Messhebel: window.__arena.zeitfahrenRundfahrt([{art,typ,gebiet}x3]|null) vor dem Bau.
  const ZF_RF_ETAPPEN_N=3;
  let ZF_RF_QA=null;                       // nur Messhebel/Test: erzwungener Satz (Array aus drei Etappen) oder null
  let zfRfSatz=null, zfRfIdx=0, zfRfSaat0=0, zfRfUebergang=false;
  let ZF_KA_QA=null, zfKaFlag=false;   // ECHTE KARTE (Stempel zeitfahrenEchteKarte, 22.12.): Messhebel null|true|false und das Umschlag-Feld des laufenden Spiels (nur mit Rundfahrt)
  let ZF_KN_QA=null, zfKnFlag=false;   // KONTAKT-NAEHE (Stempel zeitfahrenKontaktNaehe, 20.12.): Messhebel null|true|false und das Umschlag-Feld des laufenden Spiels (nur mit Rundfahrt)
  let ZF_EP_QA=null, zfEpFlag=false;   // ETAPPEN-PROFIL (Stempel zeitfahrenEtappenProfil, 19.12.): Messhebel null|true|false und das Umschlag-Feld des laufenden Spiels (nur mit Rundfahrt)
  let ZF_EL_QA=null, zfElFlag=false;       // 20.12. (Stempel zeitfahrenEtappenLaenge): Messhebel null|true|false und das Umschlag-Feld des laufenden Spiels (nur mit Rundfahrt UND Abschnitten, s. zfElAn)
  let ZF_AB_QA=null, zfAbFlag=false;       // S1 (Stempel streckenAbschnitte): Messhebel null|true|false und das Umschlag-Feld des laufenden Spiels (nur mit Rundfahrt, s. unten)
  const zfRfSoloPunkte=new Map();          // R5 (Solo): Schluessel -> Summe der Punkte aller abgeschlossenen Etappen
  const zfRfVorher=new Map();              // Schluessel -> Summe der Zeiten aller abgeschlossenen Etappen (Sim-s)
  const zfRfDauer=[];                      // R3: je abgeschlossener Etappe die Rennuhr (Sim-s) beim Zieleinlauf des Letzten -- nur Messung und Sonde, nie zurueck in die Rechnung
  const zfRfEtappenZeit=[];                // je abgeschlossener Etappe: Map Schluessel -> Zeit dieser Etappe (Sim-s), fuer die Anzeige (R2)
  let zfRfLadePruefen=false, zfRfLadeSeit=null, zfRfVorgeladen=null;   // LADER (18.12.): wartet der Etappenwechsel auf die Welt der naechsten Etappe (nur Anzeige und Wanduhr)
  // NACHLESE UEBER ALLE ETAPPEN (23.12.): Kontakt-Protokoll (64-06) und Schiri-Karten (61-14) legt jeder Bau neu an; hier stehen die der schon gefahrenen Etappen.
  // Gelesen nur von spieleBahnMitSupport (90-03), das immer ein frisches Rennen faehrt -- NICHT in zfRfSichern/zfRfZurueck: M.zurueck() laeuft VOR diesem Lesen und wuerfe sie sonst weg.
  const zfRfKontakteFrueher=[], zfRfKartenFrueher=[];
  let zfRfTafel=null;                      // R2: Etappentafel zwischen zwei Etappen {bis:Wanduhr-s, daten} -- nur Anzeige im Live-Rennen, nie in Mess- oder Endstand-Laeufen (stumm)
  const zfRfSchluessel=(u)=>u.seite+"|"+u.n;
  const ZF_RF_TYPEN=Object.freeze({klassisch:1,flach:1,bergig:1,kopfstein:1,dirt:1});
  function zfRfPruefen(a){
    if(!Array.isArray(a)||a.length!==ZF_RF_ETAPPEN_N)return null;
    let zf=0;
    for(const e of a){
      if(!e||(e.art!=="zeitfahren"&&e.art!=="feld")||!ZF_RF_TYPEN[e.typ])return null;
      if(e.art==="zeitfahren")zf++;
    }
    if(zf!==1)return null;                 // genau ein Zeitfahren, zwei Feld-Etappen (Chris, 14.12.)
    return a.map(e=>({art:e.art,typ:e.typ,gebiet:String(e.gebiet||""),modus:e.modus==="solo"?"solo":"team"}));   // R5: Wertungsmodus (ohne Angabe Team = Gesamtzeit)
  }
  function zfRfSatzLesen(){
    if(ZF_RF_QA)return zfRfPruefen(ZF_RF_QA);
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.zeitfahrenRundfahrt;
    return zfRfPruefen(f);
  }
  const zfRfAn=()=>!!zfRfSatz&&bahnDisc==="time-trial";
  const zfRfEtappenN=()=>zfRfAn()?ZF_RF_ETAPPEN_N:1;
  const zfRfVorherVon=(u)=>zfRfAn()?(zfRfVorher.get(zfRfSchluessel(u))||0):0;
  // Aufruf in bauSpurt() fuer das Zeitfahren, VOR der Wahl des Streckentyps. Ein Uebergang (zfRfEtappenEnde) behaelt den Stand, jeder andere Bau startet neu.
  function zfRfBeiBau(saat){
    if(zfRfUebergang){ zfRfUebergang=false; return; }
    zfRfSatz=zfRfSatzLesen(); zfRfIdx=0; zfRfSaat0=normalisiereSaat(saat); zfRfVorher.clear(); zfRfSoloPunkte.clear(); zfRfEtappenZeit.length=0; zfRfDauer.length=0; zfRfTafel=null; zfRfLadePruefen=false; zfRfLadeSeit=null;
    zfRfKontakteFrueher.length=0; zfRfKartenFrueher.length=0; zrNeu(); zfZsNeu(); zfRoNeu();
    zfAbFlag=ZF_AB_QA!=null?!!ZF_AB_QA:!!(echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.streckenAbschnitte==="abschnitte");
    zfEpFlag=ZF_EP_QA!=null?!!ZF_EP_QA:!!(echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.zeitfahrenEtappenProfil==="neu");
    zfElFlag=ZF_EL_QA!=null?!!ZF_EL_QA:!!(echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.zeitfahrenEtappenLaenge==="neu");
    zfKaFlag=ZF_KA_QA!=null?!!ZF_KA_QA:!!(echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.zeitfahrenKarte==="echt");
    zfKnFlag=ZF_KN_QA!=null?!!ZF_KN_QA:zfKaFlag||!!(echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.zeitfahrenKontaktNaehe==="neu");   // die echte Karte schliesst die echte Naehe ein (Kontakte in Metern derselben Karte)
  }
  // Aufruf in bauSpurt() fuer jede andere Bahn: kein Rundfahrt-Zustand ausserhalb des Zeitfahrens.
  function zfRfAus(){ zfAbsListe=null; zfRoNeu(); zfRfSatz=null; zfAbFlag=false; zfEpFlag=false; zfElFlag=false; zfKnFlag=false; zfKaFlag=false; zfRfIdx=0; zfRfUebergang=false; zfRfVorher.clear(); zfRfSoloPunkte.clear(); zfRfEtappenZeit.length=0; zfRfDauer.length=0; zfRfTafel=null; zfRfLadePruefen=false; zfRfLadeSeit=null; zfRfVorgeladen=null; zfRfKontakteFrueher.length=0; zfRfKartenFrueher.length=0; }
  // Streckentyp der laufenden Etappe (zfTypWaehlen in 61-11 fragt zuerst hier).
  // S1 STRECKEN-ABSCHNITTE (Stempel streckenAbschnitte, Konzept docs/design/strecken-abschnitte-14-12.md): NUR in einer Rundfahrt UND mit Umschlag-Feld. Ohne beides liefert zfAbAn() falsch und jede Stelle,
  // die danach fragt, bleibt bit-gleich (Fingerabdruck). Wirkung: Karte 104 x 72 (61-09), Weg als Spuren (Start/Ziel 6, danach 3), Massenstart 6 x 2 nach Slots (hier), Einzelstart des Zeitfahrens von Slot 6 bis Slot 1.
  const zfAbAn=()=>zfRfAn()&&zfAbFlag;
  // ZEITFAHREN-ETAPPEN-LAENGE (20.12., Stempel zeitfahrenEtappenLaenge, docs/design/zeitfahren-etappen-laenge-20-12.md): NUR in der Rundfahrt MIT Abschnitten UND Umschlag-Feld. Sonst liefert zfElAn() falsch und jede
  // Stelle, die danach fragt, bleibt bit-gleich (Fingerabdruck). Chris 19.12.: Siegerzeit Zeitfahren 1 bis 1,5 min, Feld-Etappen 1,5 bis 2 min (HUD-Zeit), Boden und Berge sollen spuerbar wirken.
  // Vier Dinge: (1) Streckenfaktor je Etappenart (zfRfStrecke), (2) schaerfere Kosten je Streckentyp (zfElTypScharf, Haken in zfTypSetzen 61-11), (3) Tempo und Kraft im tiefen Belag (zfAbsTempo/zfAbsZehr 61-13),
  // (4) ein Profil "gipfel" mit Start oben (zfRfProfilNameFuer, Starthoehe `startH` in zfHoehe 61-06), und (5) NACHLAUF: ist die Spitze einer Feld-Etappe im Ziel, rechnet zfElNachlauf() den Rest des Felds mit denselben
  // Schritten zu Ende (kein Eingriff in die Wertung, nur kein Warten auf die Letzten, die 2,3-mal so lang brauchen wie der Sieger).
  const zfElAn=()=>zfAbAn()&&zfElFlag;
  const ZF_EL_FAKTOR=Object.freeze({zeitfahren:3.0,feld:1.52});   // mal ZF_RF_STRECKE.faktor mal ZF_AB_DAUER_F: Sieger Zeitfahren ca. 63 s, Feld ca. 105 s (HUD-Zeit)
  const ZF_EL_NACHLAUF_S=8, ZF_EL_NACHLAUF_TT_S=3, ZF_EL_TT_REST=4;   // Nachlauf der Feld-Etappe nach dem Sieger; Zeitfahren: nach dem Zieleinlauf des (N-4)-ten                                     // Anzeige-Sekunden, die das Feld nach dem Sieger noch im Bild laeuft, dann wird der Rest im Hintergrund zu Ende gerechnet
  const ZF_EL_TYP=Object.freeze({
    bergig:Object.freeze({bergKosten:0.80,bergZehr:1.8,abfahrtBonus:0.28}),   // Bergfahrer (ENDTEMPO/WUCHT) am Anstieg, Wendige in der Abfahrt: etwa 2,2-fach (heute 9 bis 13 % Vorteil des besten Kletterers)
    kopfstein:Object.freeze({pflasterKosten:0.34}),
    dirt:Object.freeze({dirtKosten:0.30,dirtZehr:2.3})
  });
  const ZF_EL_BELAG=Object.freeze({tempo:0.22,zehr:1.35});       // tiefer Belag (Schnee, Sand, Matsch, Asche): Tempo bis -22 %, Kraft x 1,35 (heute 14 % und 1,2)
  const zfElTypScharf=(typ)=>zfElAn()?(ZF_EL_TYP[typ]||null):null;
  const zfRfTyp=()=>zfRfSatz&&zfRfSatz[zfRfIdx]?zfRfSatz[zfRfIdx].typ:null;
  // Saatwert der Etappe idx: abgeleitet vom Saatwert des Spiels, damit jede Etappe ihren eigenen Rennverlauf hat und das Spiel trotzdem deterministisch bleibt.
  const zfRfSaatEtappe=(idx)=>((zfRfSaat0^Math.imul(idx+1,0x9E3779B1))>>>0)||1;
  // Rennende (stepSpurt): ist noch eine Etappe offen, die Zeiten sichern und das naechste Rennen bauen. Gibt true zurueck, wenn weitergefahren wird.
  function zfRfEtappenEnde(){
    if(!zfRfAn()||zfRfIdx>=ZF_RF_ETAPPEN_N-1)return false;
    const z=new Map();
    for(const u of LAEUFER){
      const k=zfRfSchluessel(u), alt=zfRfVorher.get(k)||0, gesamt=bahnZeit(u);
      const neu=gesamt==null?alt:gesamt;
      z.set(k,neu-alt); zfRfVorher.set(k,neu);
    }
    if(zfRfSolo()){ const N=LAEUFER.length; LAEUFER.filter(u=>!u.raus&&z.get(zfRfSchluessel(u))!=null).sort((a,b)=>z.get(zfRfSchluessel(a))-z.get(zfRfSchluessel(b))||a.id-b.id).forEach((u,i)=>{ const k=zfRfSchluessel(u); zfRfSoloPunkte.set(k,(zfRfSoloPunkte.get(k)||0)+N-i); (z.pkt||(z.pkt=new Map())).set(k,N-i); }); }   // R5: Platz 1 = N Punkte (12) bis Platz N = 1
    zfRoEtappeBuchen();   // Rollen (61-12c): Etappenpunkte, solange Rennuhr und Zieleinlauf dieser Etappe stehen
    zfRfEtappenZeit.push(z); zfRfDauer.push(rennT);
    const tafel=stumm?null:zfRfTafelDaten(z,zfRfIdx);   // R2: Daten der gelaufenen Etappe, solange LAEUFER noch das alte Rennen ist
    zfRfKontakteFrueher.push(...zfKontaktStand().log); zfRfKartenFrueher.push(...zfSchiriKartenLesen());   // vor dem Bau: danach sind beide Listen leer
    zfRfIdx++; zfRfUebergang=true;
    bauSpurt(zfRfSaatEtappe(zfRfIdx));
    if(tafel){ tafel.naechste=zfRfEtappenInfo(zfRfIdx); zfRfTafel={bis:zfRfJetzt()+ZF_RF_TAFEL_S,daten:tafel}; zfRfLadePruefen=true; zfRfLadeSeit=null; }   // LADER: nach der Tafel haelt der Start, bis die Welt der naechsten Etappe steht (zfRfLadeHalt)
    return true;
  }
  // ECHTE BERGE (14.12., Chris: "dass die Berge richtig krasse Berge sind, dass man unterscheiden kann, wo ein Berg ist und wo ein Huegel; ein Berg darf auch mal
  // 30 Sekunden den Berg hochgehen, es koennen auch zwei sein"). NUR in der Rundfahrt und nur fuer Etappen vom Typ "bergig": eigene Hoehenprofile mit Huegeln (kurz,
  // 2,5 m) und Bergen (bis 30 % der Etappe lang, 5,5 bis 11 m). Jede Zone traegt ihre Hoehe (`h` in Hoehenpunkten, 1 Punkt = ZF_ISO_HM = 0,08 m, siehe zfHoehe in 61-06);
  // ohne `h` gelten die festen 50/25 der Klassik, die anderen Typen und jede Nicht-Rundfahrt bleiben also bit-gleich. Die Bruecke liegt weiter in der Kurvenzone
  // 0,42 bis 0,55 (ZF_KO.bruecke), dort ist es eben, die Berge liegen davor und danach. Prozent im Profil rechnet 71-06/61-10 aus Hoehe und Laenge, nie aus der Zone.
  // Zwei Profile, je Etappe deterministisch aus dem Satz-Saatwert gewaehlt (kein rr()): "zwei" (zwei Berge, Bergankunft) und "abfahrt" (ein Berg, lange Abfahrt ins Ziel).
  const ZF_RF_PROFILE=Object.freeze({
    zwei:Object.freeze([                                                                           // zwei Berge, Bergankunft
      {von:0.02,bis:0.06,art:"kurve"},
      {von:0.08,bis:0.24,art:"steigung",h:70},{von:0.24,bis:0.40,art:"abfahrt",h:70},               // Berg 1: 5,6 m, runter bis zur Bruecke
      {von:0.42,bis:0.55,art:"kurve"},
      {von:0.58,bis:0.64,art:"steigung",h:30},{von:0.64,bis:0.68,art:"abfahrt",h:30},               // Huegel (2,4 m)
      {von:0.70,bis:0.98,art:"steigung",h:140}                                                     // Bergankunft: 28 % der Etappe bergauf, 11 m
    ]),
    gipfel:Object.freeze([                                                                         // 20.12.: Start OBEN (Starthoehe 8,3 m, ZF_RF_START_H), lange Abfahrt, ein Huegel vor der Bruecke und danach noch eine Abfahrt (nur mit zeitfahrenEtappenLaenge)
      {von:0.02,bis:0.05,art:"kurve"},
      {von:0.06,bis:0.30,art:"abfahrt",h:70},                                                      // erste lange Abfahrt: 5,6 m runter
      {von:0.42,bis:0.55,art:"kurve"},
      {von:0.58,bis:0.64,art:"steigung",h:18},{von:0.64,bis:0.90,art:"abfahrt",h:34}               // Gegenanstieg (1,4 m) und zweite Abfahrt
    ]),
    abfahrt:Object.freeze([                                                                        // ein langer Berg, steile Abfahrt ins Ziel
      {von:0.02,bis:0.06,art:"kurve"},
      {von:0.08,bis:0.15,art:"steigung",h:32},{von:0.15,bis:0.19,art:"abfahrt",h:32},               // Huegel (2,6 m)
      {von:0.42,bis:0.55,art:"kurve"},
      {von:0.56,bis:0.82,art:"steigung",h:105},{von:0.82,bis:0.98,art:"abfahrt",h:105}              // ein langer Berg (26 %, 8,4 m), danach steil ins Ziel
    ])
  });
  // Berg-Requisiten (PixelLab, scripts/pixellab-zeitfahren-berge-14-12.py, public/sprites/welten/zf-berge/): Bergwertungs-Bogen, Gipfelmarke, Felsnadeln je Gebiet.
  const ZF_RF_BERGKUERZEL=Object.freeze({hoellenschlund:"h",frostpass:"f",wuestenpfad:"w",moorwald:"m"});
  function zfRfBergBilder(wid){
    const k=ZF_RF_BERGKUERZEL[wid]; if(!k)return {};
    const d="welten/zf-berge/"+k+"_";
    return {b_bergwertung:d+"bergwertung.png",b_gipfel:d+"gipfel.png",b_fels:d+"fels.png"};
  }
  const ZF_RF_START_H=Object.freeze({gipfel:104});               // Starthoehe in Hoehenpunkten (1 Punkt = 0,08 m): Profile, die oben starten
  let ZF_RF_PROFIL_QA=null;
  function zfRfProfilNameFuer(i){
    if(ZF_RF_PROFIL_QA&&ZF_RF_PROFILE[ZF_RF_PROFIL_QA])return ZF_RF_PROFIL_QA;
    const q=ZF_RF_QA&&ZF_RF_QA[i]&&ZF_RF_QA[i].profil;
    if(q&&ZF_RF_PROFILE[q])return q;
    if(zfElAn()){ const h=zfRfSaatEtappe(i)>>>5; return h%3===0?"gipfel":h%3===1?"zwei":"abfahrt"; }   // 20.12.: drei Berg-Etappen: Bergankunft, ein Berg mit Abfahrt, Start oben
    return (zfRfSaatEtappe(i)>>>5)&1?"zwei":"abfahrt";
  }
  // Starthoehe der laufenden Etappe (0 ausser im Profil "gipfel"); zfTypSetzen (61-11) legt sie als Strecken-Feld `startH` ab, zfHoehe (61-06) liest sie.
  const zfRfStartH=(typ)=>zfRfAn()&&typ==="bergig"?(ZF_RF_START_H[zfRfProfilName()]||0):0;
  const zfRfProfilName=()=>zfRfProfilNameFuer(zfRfIdx);
  // Zonenliste fuer die laufende Etappe, wenn die Rundfahrt an ist und die Etappe "bergig" heisst; sonst null (Typ-Tabelle gilt).
  function zfRfProfil(typ){
    if(!zfRfAn()||typ!=="bergig")return null;
    return ZF_RF_PROFILE[zfRfProfilName()];
  }
  // Stufe einer Steigung fuer Anzeige (Profil-Beschriftung): ab 5 m Berg, darunter Huegel (die festen 4 m der Klassik bleiben Huegel). Reine Anzeige, liest nur die Zone.
  const zfRfBergStufe=(z)=>z&&z.art==="steigung"?((z.h??50)*0.08>=5?"berg":"huegel"):null;
  // Sichern/Zurueck fuer MOTOREN["time-trial"] (83-02): ein Mess- oder Endstand-Lauf mitten in einem Live-Rennen darf dessen Stand nicht zerstoeren.
  function zfRfSichern(){ return {satz:zfRfSatz,idx:zfRfIdx,saat0:zfRfSaat0,uebergang:zfRfUebergang,vorher:new Map(zfRfVorher),solo:new Map(zfRfSoloPunkte),zeit:zfRfEtappenZeit.slice(),dauer:zfRfDauer.slice(),qa:ZF_RF_QA,tafel:zfRfTafel,lade:zfRfLadePruefen,ab:zfAbFlag,abQa:ZF_AB_QA,pf:zfEpFlag,el:zfElFlag,kn:zfKnFlag,ka:zfKaFlag,abs:zfAbsSichern(),zr:zrSichern(),zs:zfZsSichern(),ro:zfRoSichern()}; }
  function zfRfZurueck(a){
    if(!a){ zfRfAus(); return; }
    zfAbsZurueck(a.abs); zrZurueck(a.zr); zfZsZurueck(a.zs); zfRoZurueck(a.ro);
    zfRfSatz=a.satz; zfRfIdx=a.idx; zfRfSaat0=a.saat0; zfRfUebergang=a.uebergang; zfAbFlag=!!a.ab; zfEpFlag=!!a.pf; zfElFlag=!!a.el; zfKnFlag=!!a.kn; zfKaFlag=!!a.ka;
    zfRfVorher.clear(); for(const [k,v] of a.vorher)zfRfVorher.set(k,v);
    zfRfSoloPunkte.clear(); for(const [k,v] of (a.solo||[]))zfRfSoloPunkte.set(k,v);
    zfRfEtappenZeit.length=0; for(const m of a.zeit)zfRfEtappenZeit.push(m);
    zfRfDauer.length=0; for(const d of (a.dauer||[]))zfRfDauer.push(d);
    zfRfTafel=a.tafel||null; zfRfLadePruefen=!!a.lade; zfRfLadeSeit=null;
  }
  // Stand fuer Anzeige und Sonde: laufende Etappe (1 bis 3), der Satz und die Etappenzeiten je Laeufer. Reiner Lesezugriff.
  function zfRfStand(){
    if(!zfRfAn())return null;
    return {etappe:zfRfIdx+1, von:ZF_RF_ETAPPEN_N, satz:zfRfSatz.map(e=>({...e})),
      etappenZeiten:zfRfEtappenZeit.map(m=>Object.fromEntries(m)), vorher:Object.fromEntries(zfRfVorher),
      dauer:zfRfDauer.concat(done&&zfRfIdx>=ZF_RF_ETAPPEN_N-1?[rennT]:[]).map(d=>+d.toFixed(2)), strecke:zfRfStrecke(), ...(zfAbAn()?{abschnitte:true}:{})};   // S1: Schluessel nur MIT Stempel (Schutzsumme der Rundfahrt ohne ihn unveraendert)
  }

  // ==================== R3: WELT UND DAUER JE ETAPPE (14.12.): jede Etappe in ihrem Gebiet, je etwa 80 bis 90 Zuschauersekunden ====================
  // NUR MIT RUNDFAHRT (zfRfAn): ohne Satz liefern beide Funktionen null und die Strecke bleibt bit-gleich (Fingerabdruck). Zwei Dinge, beide ohne rr() und ohne neues Feld am Laeufer:
  //  1. GEBIET: die Welt der Etappe ist das Gebiet aus dem Satz (zfIsoWeltId in 61-09 fragt zfRfGebiet() vor der Kulisse), also Frostpass, Wuestenpfad, Moorwald oder Hoellenschlund;
  //     der Satz zieht drei verschiedene. Der Strecken-Seed (zfIsoStreckeSetzen) bekommt die Etappe dazu, damit jede Etappe einen eigenen Wegverlauf hat.
  //  2. DAUER: bahnZfStrecke (Faktor und Startabstand, 62-09) wird je Etappe gewaehlt statt der Vorgabe "lang". Ziel (Chris 14.12.): jede Feld-Etappe etwa 80 bis 90 Sekunden Zuschauzeit,
  //     das Zeitfahren mit 2,0 s Einzelstart knapp 2 Minuten (zwoelf Starts allein 96 s), die Rundfahrt mit zwei Tafeln also etwa 4:55 -- innerhalb der Disziplin-Vorgabe 3 bis 5 Minuten, ohne Zeitlupe (kuerzere Strecke statt langsamerer Abspielung).
  //     Zeitfahr-Etappe: EINZELSTART im festen Abstand 2,0 Sim-s (nicht paarweise, Chris 14.12.). Feld-Etappe: MASSENSTART, alle gleichzeitig ohne Abstand (Chris 14.12.: "beim Zeitfahren gibts Abstand, bei allen anderen Modi starten ALLE gleichzeitig im Peloton"); Windschatten und Taktik kommen mit R5.
  // Zahlen stehen hier an einer Stelle; der Messhebel zeitfahrenRundfahrtStrecke({zeitfahren:{faktor,startAbstand},feld:{...}}|null) ueberschreibt sie nur zum Kalibrieren.
  const ZF_RF_STRECKE=Object.freeze({
    zeitfahren:Object.freeze({regel:"etappe-zeitfahren", faktor:0.32, startAbstand:2.0}),
    feld:Object.freeze({regel:"etappe-feld", faktor:0.9, startAbstand:0})
  });
  let ZF_RF_STRECKE_QA=null;
  const zfRfGebiet=()=>zfRfAn()&&zfRfSatz[zfRfIdx]?(zfRfSatz[zfRfIdx].gebiet||null):null;
  function zfRfStrecke(){
    if(!zfRfAn()||!zfRfSatz[zfRfIdx])return null;
    const art=zfRfSatz[zfRfIdx].art==="zeitfahren"?"zeitfahren":"feld", t=(ZF_RF_STRECKE_QA||ZF_RF_STRECKE)[art], ab=zfAbAn();
    // S1: der Weg ist etwa 2-mal so lang wie die alte Strecke (280 bis 300 m statt 126 bis 164 m): der Faktor mal ZF_AB_DAUER_F[art] haelt das Bildtempo (Ausdauer je Meter bleibt, 64-02) und
    // die Rundfahrt bei etwa 6:22 (Chris' Wahl B: Feld 2:30 und 2:40, Zeitfahren 1:00, zwei Tafeln); Einzelstart im Zeitfahren 2,0 s ANZEIGE-Zeit (ZF_AB_START_S) statt 2,0 Sim-s
    return t?{regel:t.regel||"etappe",faktor:t.faktor*(ab?ZF_AB_DAUER_F[art]:1)*(zfElAn()?ZF_EL_FAKTOR[art]:1),startAbstand:ab&&art==="zeitfahren"?ZF_AB_START_S:t.startAbstand}:null;
  }
  // MASSENSTART ALS RASTER NACH SLOTS (Chris 14.12.: "bei allen anderen Modi starten ALLE gleichzeitig im Peloton"; "beide Teams haben 3 Leute in der ersten Reihe und 3 in der zweiten ... je nachdem,
  // wie man seine Aufstellung markiert"). Nur in Feld-Etappen der Rundfahrt (zfRfGridAn). Alle starten zur selben Zeit (nach 1,0 Sim-s Aufstellung im Bild, ZF_RF_AUFSTELLUNG_S; startT ist fuer alle gleich, die Wertung zaehlt ab dort), die zweite Reihe steht HINTER der Startlinie: ihr Fortschritt `pos`
  // beginnt leicht unter 0 (2,0 m, bei etwa 126 m Strecke), Rechnung und Bild sehen dieselbe Aufstellung und das Rennen kostet die hintere Reihe den Weg bis zur Linie.
  // Je Team stehen die Slots 1 bis 3 vorn (Slot 1 in der Mitte und vorn, Slot 2 und 3 nach aussen und je 0,7 m weiter hinten: gestaffelt, damit sich Koerper und Namen im Bild nicht decken), die Slots 4 bis 6 dahinter, das Heim-Team links, das Gast-Team rechts: sechs Fahrer nebeneinander, zwei Reihen.
  // Der Slot-Rang kommt aus der Aufstellung (63-02 meldet ihn mit zfRfSlotMerken), nie aus der Eignung. Zustand nur in WeakMaps (nie am Laeufer, Fingerabdruck).
  // Kontakte (zfKontaktSchritt, 64-06) beginnen im Raster erst ab 10 % der Strecke statt 3 %: bis dahin hat sich das Feld auseinandergezogen und die Reihen stehen nicht mehr aufeinander.
  const ZF_RF_AUFSTELLUNG_S=1.0, ZF_RF_REIHE_M=2.6, ZF_RF_VERSATZ_M=0.7, ZF_RF_WELT_L=126, ZF_RF_SPUR_M=1.25, ZF_RF_REIHE_N=3, ZF_RF_KONTAKT_AB_RASTER=0.10;
  const ZF_AB_WELT_L=310, ZF_AB_DAUER_F=Object.freeze({feld:1.956,zeitfahren:1.64}), ZF_AB_START_S=2.0/4.38, ZF_AB_SPUR_M=2.0, ZF_AB_REIHE_M=3.0, ZF_AB_VORN_M=0.8, ZF_AB_SPUR_VON_RANG=Object.freeze([1,2,0]);   // S1: Nennlaenge fuer die Meter-Abstaende der Aufstellung (die groessere Karte, 61-09); Rang in der Reihe -> Spur (0 innen, 1 Mitte, 2 aussen): Slot 1 Mitte, Slot 2 aussen, Slot 3 innen
  const zfRfRaster=new WeakMap(), zfRfSlot=new WeakMap();
  const zfRfGridAn=()=>zfRfAn()&&!!zfRfSatz[zfRfIdx]&&zfRfSatz[zfRfIdx].art==="feld";
  const zfRfRasterVon=(u)=>zfRfRaster.get(u)||null;
  const zfRfKontaktAb=()=>zfRfGridAn()?ZF_RF_KONTAKT_AB_RASTER:0.03;
  // Aufruf aus 63-02 (setz): Platz des Fahrers in der Aufstellung seines Teams (0 = Slot 1). Nur Merker, kein Feld am Laeufer.
  function zfRfSlotMerken(u,rang){ zfRfSlot.set(u,rang); }
  // Fahrer je Team in Slot-Reihenfolge (Slot 1 zuerst); gleicher Slot-Rang bleibt in Bahn-Reihenfolge.
  function zfRfNachSlot(laeufer){
    const jeTeam=new Map();
    for(const u of laeufer){ if(!jeTeam.has(u.seite))jeTeam.set(u.seite,[]); jeTeam.get(u.seite).push(u); }
    for(const l of jeTeam.values())l.sort((a,b)=>(zfRfSlot.get(a)??99)-(zfRfSlot.get(b)??99)||a.bahn-b.bahn);
    return jeTeam;
  }
  // Startfolge im Zeitfahren der Rundfahrt: Slot 1 des Heim-Teams, Slot 1 des Gast-Teams, Slot 2 ... (Einzelstart, Teams im Wechsel).
  // S1 (zfAbAn): umgekehrt, der hoechste Slot startet zuerst und Slot 1 (Kapitaen) zuletzt, wie im echten Zeitfahren der Beste (Konzept Abschnitt 8).
  function zfRfSlotFolge(laeufer){
    const jeTeam=zfRfNachSlot(laeufer), teams=[...jeTeam.keys()].sort((a,b)=>a-b), folge=[];
    if(zfAbAn()){
      let mx=0; for(const l of jeTeam.values())mx=Math.max(mx,l.length);
      for(let r=mx-1;r>=0;r--)for(const t of teams)if(jeTeam.get(t)[r])folge.push(jeTeam.get(t)[r]);
      return folge;
    }
    for(let r=0;folge.length<laeufer.length;r++)for(const t of teams)if(jeTeam.get(t)[r])folge.push(jeTeam.get(t)[r]);
    return folge;
  }
  function zfRfRasterSetzen(laeufer){
    if(!zfRfGridAn())return;
    const jeTeam=zfRfNachSlot(laeufer), teams=[...jeTeam.keys()].sort((a,b)=>a-b);
    const ab=zfAbAn();
    teams.forEach((t,ti)=>jeTeam.get(t).forEach((u,i)=>{
      const reihe=Math.floor(i/ZF_RF_REIHE_N), k=i%ZF_RF_REIHE_N, vz=ti===0?-1:1;
      // S1: Slot 1 steht vorn Mitte (Spur 1 von aussen = Mitte), Slot 2 aussen, Slot 3 innen neben dem Gegner; hinten ebenso (4 hinter dem Kapitaen, 5 aussen, 6 innen). Der Versatz nach hinten bleibt je Platz in der Reihe.
      const spur=ZF_AB_SPUR_VON_RANG[k];     // 0 = innen (neben dem Gegner), 2 = aussen
      if((u.sucht||0)<ZF_RF_SCHATTEN.sucht)u.sucht=ZF_RF_SCHATTEN.sucht;   // R5: im Feld sucht jeder das Hinterrad (Plan-Wert bleibt, wenn er hoeher ist)
      u.startT=ZF_RF_AUFSTELLUNG_S; u.pos=-((ab?ZF_AB_VORN_M:0)+reihe*(ab?ZF_AB_REIHE_M:ZF_RF_REIHE_M)+k*ZF_RF_VERSATZ_M)/(ab?ZF_AB_WELT_L:ZF_RF_WELT_L);
      zfRfRaster.set(u,{reihe,quer:vz*(ab?1.0+spur*ZF_AB_SPUR_M:0.6+k*ZF_RF_SPUR_M)});
    }));
  }
  // Der Gebiets-Teil des Strecken-Seeds (zfIsoStreckeSetzen): "" ausserhalb der Rundfahrt, sonst die Etappe.
  const zfRfSeedTeil=()=>zfRfAn()?"|etappe"+(zfRfIdx+1)+(zfAbAn()?"|ab":""):"";

  // ==================== R2: ANZEIGE DER RUNDFAHRT (14.12.): Etappe x von 3, Etappentafel, Gesamtzeit-Stand, Endstand ====================
  // NUR ANZEIGE (Fingerabdruck): gelesen werden Zeiten, Satz und die Etappenzeiten aus R1; geschrieben wird nur der modulweite Tafel-Zustand `zfRfTafel` (kein Feld am
  // Laeufer, kein rr()). Die Tafel steht nur im Live-Rennen (stumm=false): sie haelt das naechste Rennen kurz an (`zfRfTafelHalt` in stepSpurt, rennT laeuft nicht weiter),
  // Mess- und Endstand-Laeufe (stumm) kennen keine Tafel und rechnen exakt wie ohne R2. Zeiten fuer Zuschauer in Zuschauzeit (bahnRealSek).
  // Chris 14.12.: keine Bonussekunden, der Etappensieg ist nur eine Ehrung; vor der ersten Zeit keine hochgerechneten Plaetze ("offen").
  const ZF_RF_TAFEL_S=6;                    // Zuschauersekunden (Uhr der Wand, nicht das Spieltempo), die die Tafel steht (Konzept Abschnitt 3.2: zwei Tafeln a 6 s)
  // Schritt der Tafel (Aufruf am Anfang von stepSpurt): true, solange das Rennen angehalten ist. Die Tafel laeuft nach der Wanduhr, damit sie auch bei 4x oder 8x lesbar bleibt.
  const zfRfJetzt=()=>(typeof performance!=="undefined"&&performance.now?performance.now():Date.now())/1000;
  // QUICK-SIM (19.12.): schnellDurch() spult ohne Wanduhr; eine Tafel, die nach der Wanduhr haelt, verbrannte dort tausende leere Ticks (der Notzaehler lief ab, das Vorspulen endete mitten im Rennen).
  const zfRfOhneWarten=()=>typeof schnelldurchAktiv!=="undefined"&&schnelldurchAktiv;
  function zfRfTafelHalt(){
    if(!zfRfTafel)return false;
    if(zfRfOhneWarten()){ zfRfTafel=null; return false; }
    if(zfRfJetzt()>=zfRfTafel.bis){ zfRfTafel=null; return false; }
    return true;
  }
  // LADER (18.12.): die Gebiete ALLER Etappen des Satzes laden im Hintergrund vor, sobald die Welt der ersten Etappe steht und das Rennen laeuft (Aufruf aus zfHBoden, 61-09);
  // so sind sie beim Etappenwechsel da. Einmal je Satz (zfHBilderStart merkt sich je Welt, dass es gestartet ist). Nur Bilder, keine Rechnung.
  function zfRfVorladenRest(){
    if(!zfRfAn()||zfRfVorgeladen===zfRfSatz)return;
    zfRfVorgeladen=zfRfSatz;
    try{ for(const e of zfRfSatz){ const g=e&&e.gebiet; if(g&&ZFH_GEBIET[g])zfHBilderStart(g); } }catch(err){ try{ console.warn("Rundfahrt Vorladen: "+(err&&err.message||err)); }catch{} }
  }
  // LADER (18.12.): nach der Etappentafel wartet der Start der naechsten Etappe (rennT steht), bis deren Atlas gebacken oder endgueltig fehlgeschlagen ist, hoechstens
  // ZF_RF_LADE_S Wanduhr-Sekunden; die Ansicht zeigt dazu "Strecke wird geladen" (zfHBoden). Nur im Live-Rennen (nur dort gibt es eine Tafel), nie in Mess- oder Endstand-Laeufen.
  const ZF_RF_LADE_S=20;
  function zfRfLadeHalt(){
    if(!zfRfLadePruefen)return false;
    if(zfRfOhneWarten()){ zfRfLadePruefen=false; zfRfLadeSeit=null; return false; }   // Quick-Sim wartet nie auf Bilder (nur Anzeige)
    const s=zfLadeStand(false,true), j=zfRfJetzt();
    if(!s||s.bereit){ zfRfLadePruefen=false; zfRfLadeSeit=null; return false; }
    if(zfRfLadeSeit==null)zfRfLadeSeit=j;
    if(j-zfRfLadeSeit>=ZF_RF_LADE_S){ zfRfLadePruefen=false; zfRfLadeSeit=null; return false; }
    return true;
  }
  // STANDBILD AM ETAPPENWECHSEL (22.12.): die Welt der naechsten Etappe braucht beim ersten Zeichnen Sekunden (Wegsuche, Boden), der Browser steht so lange. Darum erst
  // die Tafel erscheinen lassen (0,6 s nicht zeichnen), dann bauen; die Bauzeit zaehlt nicht auf die Tafel. Nur Anzeige (Wanduhr), rennT steht waehrend der Tafel ohnehin.
  function zfRfTafelZeichnen(zeichnen){
    const t=zfRfTafel;
    if(!t||t.gebaut){ zeichnen(); return; }
    const a=zfRfJetzt(); if(t.seit==null)t.seit=a;
    if(a-t.seit<0.6)return;
    zeichnen(); t.gebaut=true; t.bis+=zfRfJetzt()-a;
  }
  // Weiter-Knopf der Tafel (HUD) und Messhebel.
  function zfRfTafelWeiter(){ const war=!!zfRfTafel; zfRfTafel=null; return war; }
  // Beschreibung einer Etappe fuer die Anzeige: Art, Typ, Gebiet und bei Berg-Etappen das Profil (Berge, Huegel, Bergankunft, Hoehenlinie in Metern).
  function zfRfEtappenInfo(i){
    const e=zfRfSatz&&zfRfSatz[i]; if(!e)return null;
    const r={nr:i+1,art:e.art,typ:e.typ,gebiet:e.gebiet,profil:null,berge:0,huegel:0,bergankunft:false,abfahrtZiel:false};
    if(e.typ==="bergig"){
      const zonen=ZF_RF_PROFILE[zfRfProfilNameFuer(i)]; let hoehe=0; const linie=[[0,0]];
      for(const z of zonen){
        if(z.art==="steigung"){ if(zfRfBergStufe(z)==="berg")r.berge++; else r.huegel++; }
        if(z.art==="steigung"||z.art==="abfahrt"){
          linie.push([z.von,+hoehe.toFixed(2)]);
          hoehe+=(z.art==="steigung"?1:-1)*(z.h??50)*0.08; linie.push([z.bis,+hoehe.toFixed(2)]);
        }
      }
      linie.push([1,+hoehe.toFixed(2)]);
      const letzte=zonen[zonen.length-1];
      r.bergankunft=letzte.art==="steigung"&&letzte.bis>=0.95; r.abfahrtZiel=letzte.art==="abfahrt"&&letzte.bis>=0.95;
      r.profil=linie;
    }
    return r;
  }
  // Daten der Tafel nach einer gelaufenen Etappe (idx = deren Nummer minus 1): Etappenzeiten, Gesamtwertung mit Veraenderung gegen vorher. `z` = Etappenzeiten (Sim-s).
  function zfRfTafelDaten(z,idx){
    const zeile=(u)=>({n:u.n,seite:u.seite});
    const lauf=LAEUFER.filter(u=>!u.raus);
    const etappe=lauf.map(u=>({...zeile(u),sim:z.get(zfRfSchluessel(u))??null,id:u.id})).filter(x=>x.sim!=null).sort((a,b)=>a.sim-b.sim||a.id-b.id);
    const gesamt=lauf.map(u=>({...zeile(u),sim:zfRfVorher.get(zfRfSchluessel(u))||0,alt:(zfRfVorher.get(zfRfSchluessel(u))||0)-(z.get(zfRfSchluessel(u))||0),id:u.id})).sort((a,b)=>a.sim-b.sim||a.id-b.id);
    const altRang=idx>0?new Map([...gesamt].sort((a,b)=>a.alt-b.alt||a.id-b.id).map((x,k)=>[x.id,k+1])):null;
    const bestE=etappe.length?etappe[0].sim:0, bestG=gesamt.length?gesamt[0].sim:0;
    const e=zfRfSatz&&zfRfSatz[idx]||{};
    return {nr:idx+1,von:ZF_RF_ETAPPEN_N,art:e.art||"",typ:e.typ||"",gebiet:e.gebiet||"",letzte:idx>=ZF_RF_ETAPPEN_N-1,
      etappe:etappe.map((x,k)=>({n:x.n,seite:x.seite,platz:k+1,zeit:bahnRealSek(x.sim),ab:bahnRealSek(x.sim-bestE)})),
      gesamt:gesamt.map((x,k)=>({n:x.n,seite:x.seite,platz:k+1,zeit:bahnRealSek(x.sim),ab:bahnRealSek(x.sim-bestG),vorher:altRang?altRang.get(x.id)||null:null})),
      modus:zfRfModus(),
      ...(zfRfSolo()?{punkte:lauf.map(u=>({n:u.n,seite:u.seite,punkte:zfRfSoloPunkte.get(zfRfSchluessel(u))||0,id:u.id,ges:zfSrAn()?zfRfVorher.get(zfRfSchluessel(u))||0:0})).sort((a,b)=>b.punkte-a.punkte||a.ges-b.ges||a.id-b.id).map((x,k)=>({n:x.n,seite:x.seite,platz:k+1,punkte:x.punkte}))}:{}),
      ...(zfRoAn()&&!zfRfSolo()?{punkte:lauf.map(u=>({n:u.n,seite:u.seite,punkte:zfRoZ.punkte.get(zfRfSchluessel(u))||0,id:u.id,ges:zfRfVorher.get(zfRfSchluessel(u))||0})).sort((a,b)=>b.punkte-a.punkte||a.ges-b.ges||a.id-b.id).map((x,k)=>({n:x.n,seite:x.seite,platz:k+1,punkte:x.punkte}))}:{}),
      naechste:null};
  }
  // Der Block `rundfahrt` im Anzeige-Stand (zfAnzeigeStand in 64-06): Etappe x von 3, die drei Etappen, "offen" vor der ersten Zeit, Etappensieger, die laufende Tafel.
  // `eintraege` sind die schon fertigen Rangband-Eintraege (Gesamtzeit live); hier kommen nur die Etappenzeiten je Fahrer dazu (`etappen`).
  function zfRfAnzeige(eintraege){
    const idx=zfRfIdx, N=ZF_RF_ETAPPEN_N, fertigAlle=LAEUFER.length>0&&LAEUFER.every(u=>u.fertig!=null);
    const siegerVon=(map)=>{ let b=null; for(const u of LAEUFER){ if(u.raus)continue; const v=map(u); if(v==null)continue; if(!b||v<b.v||(v===b.v&&u.id<b.u.id))b={u,v}; } return b?{n:b.u.n,seite:b.u.seite,zeit:bahnRealSek(b.v)}:null; };
    const sieger=[];
    for(let k=0;k<idx;k++)sieger.push(siegerVon(u=>{ const v=zfRfEtappenZeit[k]&&zfRfEtappenZeit[k].get(zfRfSchluessel(u)); return v==null?null:v; }));
    if(fertigAlle)sieger.push(siegerVon(u=>bahnZeit(u)-zfRfVorherVon(u)));
    for(const e of eintraege){
      const u=LAEUFER.find(x=>x.id===e.id); const vor=u?zfRfVorherVon(u):0;
      const feld=[];
      for(let k=0;k<N;k++){
        let v=null;
        if(u&&k<idx){ const m=zfRfEtappenZeit[k]&&zfRfEtappenZeit[k].get(zfRfSchluessel(u)); v=m==null?null:bahnRealSek(m); }
        else if(u&&k===idx&&e.zeit!=null&&(e.art==="ziel"||e.art==="faehrt"))v=+(e.zeit-bahnRealSek(vor)).toFixed(3);
        feld.push(v);
      }
      e.etappen=feld;
    }
    const keinePlaetze=!eintraege.some(e=>e.platz!=null);
    const solo=zfRfSolo();
    // Am Ende stehen ueberall die Punkte, nach denen zfRfWertZeit sortiert (ohne SOLO-RANG: letzte Etappe nach Zieleinlauf) -- nicht die Live-Hochrechnung nach Zeit.
    if(solo){ const Nn=LAEUFER.length; for(const e of eintraege){ const u=LAEUFER.find(x=>x.id===e.id); if(!u||(e.rfPunkte!=null&&!fertigAlle&&!done))continue; const pl=zfRfEtappenPlatz(u); e.rfPunkte=(zfRfSoloPunkte.get(zfRfSchluessel(u))||0)+(pl>0?Nn+1-pl:0); } }
    // ETAPPENPUNKTE-SPALTE (02.01., nur Anzeige): Punkte je Etappe, aus denen die Summe rfPunkte besteht (laufende Etappe: Rest zur Summe; null = noch keine).
    if(solo){ for(const e of eintraege){ const u=LAEUFER.find(x=>x.id===e.id); if(!u)continue; const k=zfRfSchluessel(u), jetzt=e.rfPunkte!=null&&e.art!=="wartet"?e.rfPunkte-(zfRfSoloPunkte.get(k)||0):null;
      e.etPunkte=[0,1,2].map(i=>i<idx?((zfRfEtappenZeit[i]&&zfRfEtappenZeit[i].pkt&&zfRfEtappenZeit[i].pkt.get(k))||0):i===idx?jetzt:null); } }
    if(zfRoAn()){ for(const e of eintraege){ const u=LAEUFER.find(x=>x.id===e.id); if(!u)continue; const k=zfRfSchluessel(u); e.rfPunkte=zfRoPunkte(u); const jetzt=e.art!=="wartet"?e.rfPunkte-(zfRoZ.punkte.get(k)||0):null; e.etPunkte=[0,1,2].map(i=>i<idx?((zfRoZ.etappen[i]&&zfRoZ.etappen[i][k])||0):i===idx?jetzt:null); } }
    return {etappe:idx+1,von:N,modus:zfRfModus(),...(zfRoAn()?{etappenpunkte:zfRoTeam(),gleichNachZeit:true}:{}),...(solo&&zfSrAn()?{gleichNachZeit:true}:{}),...(solo&&!zfSrAn()&&zfRfSatz[N-1].art==="zeitfahren"?{punkteNachZieleinlauf:true}:{}),
      satz:zfRfSatz.map((e,i)=>({...zfRfEtappenInfo(i),stufe:i<idx?"fertig":i===idx?(fertigAlle?"fertig":"laeuft"):"offen"})),
      offen:keinePlaetze, sieger,
      tafel:zfRfTafelHalt()?{rest:+Math.max(0,zfRfTafel.bis-zfRfJetzt()).toFixed(2),...zfRfTafel.daten}:null};
  }

  // ==================== R5: FELD-ETAPPEN (15.12.): Windschatten spart Kraft, Zeitgleichheit im Feld, Solo-Punkte ====================
  // Konzept docs/design/zeitfahren-rundfahrt-14-12.md Abschnitt 5 und 5a. NUR in Feld-Etappen der Rundfahrt (zfRfGridAn); im Zeitfahren und ohne Rundfahrt liefern alle Funktionen hier null/falsch/1, und
  // jede Stelle, die sie fragt, bleibt bit-gleich (Fingerabdruck). Neue Zustaende nur in WeakMap/Map (nie am Laeufer), kein Math.random().
  // WINDSCHATTEN (Chris 15.12.: "zu Fuss, nicht auf dem Fahrrad, nicht super krass, dezent, direkt hinter dem anderen"): spart nur KRAFT, schenkt kein Tempo (63-07 liest im Feld *1 statt SCHATTEN_TEMPO).
  // Ersparnis am Hinterrad 15 %, mitten im Feld (drei oder mehr davor) 22,5 % (das 1,5-Fache); Gelaende und Belag lassen davon etwas uebrig (Faktoren unten). NAEHE wie bei Kontakten
  // "Rechnung UND Bild": der Abstand wird aus den Fuessen im Bild gemessen (zfIsoFuss, dieselben Meter wie die Figuren), hoechstens 1,5 m hinter dem Vordermann, hoechstens 0,5 m seitlich versetzt und mindestens 0,6 m davor (nur 'direkt dahinter' zaehlt, nicht nebeneinander),
  // naeher als 0,3 m ist Kontakt und kein Windschatten. Ohne Iso-Welt (Seitenansicht) gelten die Bahnabstaende. Die Messung bei 15 % / 22,5 % bringt etwa 0,5 s je Etappe (Chris 15.12., Karte).
  // ZEITGLEICHHEIT (nur Team-Modus): wer im Ziel weniger als 1,0 s (Anzeige, wie im Radsport) hinter dem Laeufer direkt vor sich ankommt, bekommt dessen Zeit, die Kette setzt sich fort. Platz und Etappensieg bleiben echt.
  // SOLO-MODUS: Punkte je Etappe nach Platz (N, N-1 ... 1), Summe der drei Etappen, bei Gleichstand zaehlt der Platz der letzten Etappe; die Rangordnung der Wertung (bahnRangliste) liest dafuer
  // zfRfWertZeit(), eine Pseudo-Zeit aus Punkten, waehrend alle Zeiten in der Anzeige echt bleiben.
  const ZF_RF_SCHATTEN=Object.freeze({hinterrad:0.15, feld:0.225, hinterM:1.5, seitM:0.5, minM:0.3, laengsM:0.6, reiheM:4.5, reiheSeitM:1.6, reiheN:3,
    steigung:0.3, abfahrt:0.6, kopfstein:0.7, dirt:0.8, schnee:0.8, sucht:0.6});
  const ZF_RF_GLEICH_S=1.0;
  let ZF_RF_GLEICH_QA=null;
  const zfRfModus=()=>zfRfSatz&&zfRfSatz[0]&&zfRfSatz[0].modus==="solo"?"solo":"team";
  const zfRfSolo=()=>zfRfAn()&&zfRfModus()==="solo";
  const zfRfSchattenAn=()=>zfRfGridAn();
  const zfRfGleichAn=()=>zfRfGridAn()&&zfRfModus()==="team";
  const zfRfSog=new WeakMap(), zfRfGleichW=new WeakMap();
  // EINE KARTE FUER RECHNUNG, BUCHUNG UND BILD (Stempel zeitfahrenEchteKarte, 22.12.): Laenge und Fuesse kommen aus der Karte des Rennens (zfSimWelt, 61-09),
  // auch ohne Browser und in jeder Ansicht. Ohne Stempel wie vorher: die Buchung (ohne Kulisse) rechnet auf ZF_RF_WELT_L und flach, die Iso-Ansicht auf ihrer Karte.
  const zfRfEcht=()=>zfRfAn()&&zfKaFlag;
  const zfRfL=()=>zfRfEcht()?zfSimWelt().L:zfIso()?zfIsoWelt().L:ZF_RF_WELT_L;
  function zfRfFuss(u){
    if(zfRfEcht()){ const f=zfIsoFuss(u,-1,zfSimWelt()); return [f.gx,f.gy]; }
    if(zfIso()){ const f=zfIsoFuss(u,-1); return [f.gx,f.gy]; }
    return [u.pos*ZF_RF_WELT_L,((u.bahnZ+0.5)/BAHNEN_N()-0.5)*1.9];
  }
  // Wieviel vom Windschatten uebrig bleibt: bergauf 30 %, bergab 60 %, Kopfstein 70 %, Dirt 80 %, Schnee 80 % (die Beläge in 61-13 nennen denselben Wert).
  function zfRfSchattenWirkung(pos){
    const S=ZF_RF_SCHATTEN, z=gelaendeAn(pos), typ=zfRfTyp(); let f=1;
    if(z&&z.art==="steigung")f*=S.steigung; else if(z&&z.art==="abfahrt")f*=S.abfahrt;
    if(typ==="kopfstein")f*=S.kopfstein; else if(typ==="dirt")f*=S.dirt;
    if(zfAbsListe){ const b=zfAbsBelagAn(pos); if(b&&b.art==="schnee")f*=S.schnee; }
    return f;
  }
  // Der Vordermann im Windschatten-Sinn (aus vordermann() in 63-02) oder null; merkt sich Abstand und Staerke fuer Verbrauch und Bild.
  function zfRfVordermann(u){
    if(u.fertig!=null||(u.startT||0)>rennT||u.pos<0.01){ zfRfSog.delete(u); return null; }
    const S=ZF_RF_SCHATTEN, L=zfRfL(); let fu=null, best=null, bestD=99, bestL=0, reihe=0;
    for(const o of LAEUFER){
      if(o===u||o.fertig!=null||(o.startT||0)>rennT||o.pos<0.01)continue;
      const dl=(o.pos-u.pos)*L;
      if(dl<=0||dl>S.reiheM)continue;
      if(!fu)fu=zfRfFuss(u);
      const fo=zfRfFuss(o), dx=fo[0]-fu[0], dy=fo[1]-fu[1], dist=Math.hypot(dx,dy), lat=Math.sqrt(Math.max(0,dist*dist-dl*dl));
      if(lat<=S.reiheSeitM)reihe++;
      if(dist>=S.minM&&dl>=S.laengsM&&dist<=S.hinterM&&lat<=S.seitM&&dist<bestD){ bestD=dist; bestL=lat; best=o; }
    }
    const sch=zfZsVordermann(u);   // SCHUTZ (02.01., 61-12b): ein zugeteilter Helfer in Windschatten-Lage spart mehr als ein zufaelliges Hinterrad
    if(sch){ zfRfSog.set(u,sch); return sch.vm; }
    if(!best){ zfRfSog.delete(u); return null; }
    const feld=reihe>=S.reiheN;
    zfRfSog.set(u,{vm:best,abstand:bestD,seit:bestL,feld,spar:1-(feld?S.feld:S.hinterrad)*zfRfSchattenWirkung(u.pos)});
    return best;
  }
  const zfRfSparen=(u)=>{ const s=zfRfSog.get(u); return s?s.spar:SCHATTEN_SPAREN; };   // Faktor auf den Kraftverbrauch (64-02)
  const zfRfSuchAbstand=()=>zfRfSchattenAn()?ZF_RF_SCHATTEN.hinterM/zfRfL():SCHATTEN_ABSTAND;   // Bruchteil der Strecke, in dem ein Laeufer nach einem Hinterrad sucht (64-02)
  // Zeit dieser Etappe mit Zeitgleichheit (Aufruf aus bahnZeit in 52-02, nur im Team-Modus einer Feld-Etappe): die Kette hinter dem Letzten, der mehr als 0,5 s Luecke gelassen hat.
  function zfRfGleichZeit(u){
    const roh=u.fertig-(u.startT||0), bekannt=zfRfGleichW.get(u);
    if(bekannt!==undefined)return bekannt;
    const g=(ZF_RF_GLEICH_QA!=null?ZF_RF_GLEICH_QA:ZF_RF_GLEICH_S)/zfKoDS();
    const fert=LAEUFER.filter(o=>o.fertig!=null&&!o.raus).sort((a,b)=>(a.fertig-(a.startT||0))-(b.fertig-(b.startT||0))||a.id-b.id);
    let vorRoh=null, vorAdj=null, aus=roh;
    for(const o of fert){
      const r=o.fertig-(o.startT||0);
      let adj=zfRfGleichW.get(o);
      if(adj===undefined){ adj=(vorRoh!=null&&r-vorRoh<g)?vorAdj:r; zfRfGleichW.set(o,adj); }
      vorRoh=r; vorAdj=adj;
      if(o===u){ aus=adj; break; }
    }
    return aus;
  }
  // SOLO-RANG (02.01., Stempel zeitfahrenSoloRang, lib/resolve/zeitfahren-solo-rang.ts): die laufende Etappe zaehlt nach ETAPPENZEIT wie die gelaufenen, Gleichstand nach Punkten nach GESAMTZEIT.
  // Ohne Feld im Umschlag die alte Regel: Reihenfolge beim Ueberfahren der Linie (bei versetztem Start nicht die Etappenzeit), Gleichstand nach diesem Platz.
  let ZF_SR_QA=null;                       // nur Messhebel/Test: true|false, null = Umschlag
  const zfSrAn=()=>ZF_SR_QA!=null?ZF_SR_QA:!!(echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.zeitfahrenSoloRang==="neu");
  // 1 + Anzahl der im Ziel stehenden Fahrer, deren Wert `t` kleiner ist (Gleichstand: Laeufer-id, wie beim Buchen der Etappenpunkte in zfRfEtappenEnde).
  function zfSrRang(u,t){
    const mein=t(u);
    return 1+LAEUFER.filter(o=>o!==u&&!o.raus&&o.fertig!=null&&(t(o)<mein||(t(o)===mein&&o.id<u.id))).length;
  }
  // Platz der laufenden Etappe (0 = noch nicht im Ziel bzw. vom Platz gestellt)
  function zfRfEtappenPlatz(u){
    if(!zfSrAn())return rennFertig.indexOf(u)+1;
    if(u.fertig==null||u.raus)return 0;
    return zfSrRang(u,o=>bahnZeit(o)-zfRfVorherVon(o));
  }
  // Pseudo-Zeit fuer die Rangordnung im Solo-Modus (kleiner = besser): fehlende Punkte zur Hoechstzahl, dazu ein Hundertstel je Platz als Gleichstandsregel.
  function zfRfWertZeit(u){
    const z=bahnZeit(u);
    if(z!=null&&zfRoAn())return zfRoWertZeit(u,zfSrRang(u,bahnZeit));   // Rollen (61-12c): Etappenpunkte statt Gesamtzeit, Gleichstand wie Solo nach Gesamtzeit
    if(z==null||!zfRfSolo())return z;
    const N=LAEUFER.length, pl=zfRfEtappenPlatz(u), p=(zfRfSoloPunkte.get(zfRfSchluessel(u))||0)+(pl>0?N+1-pl:0);
    return (3*N-p)+0.01*(zfSrAn()?zfSrRang(u,bahnZeit):pl);
  }
  // BILD (nur Anzeige, Chris 15.12.: "dezent, leichte Windschatten-Animation am Laeufer, der ihn nutzt"): feine weisse Luftstriche neben dem Nutzer und seinem Vordermann, die
  // langsam nach vorn wandern und ausblenden (vier Striche neben den beiden Figuren, weiss bis 0,8 bzw. 1,0 im Feld, ein Pixelblock dick, mit kuehlem Schatten darunter, damit sie auf Schnee zu sehen sind). Sie liegen auf der Linie zum Vordermann und reichen nie ueber ihn hinaus.
  const zfRfStreifen=[];   // je Bild: Laeufer im Windschatten samt Bildort, gezeichnet nach dem Gelaende (siehe zfRfSchattenAlle)
  function zfRfSchattenMerken(u,x,y,sk,arg){ zfRfStreifen.push([u,x,y,sk,arg]); }
  function zfRfSchattenAlle(){ const l=zfRfStreifen.splice(0,zfRfStreifen.length); if(zfRfSchattenAn()){ zfRfR6Geister(l); for(const e of l)zfRfSchattenZeichnen(e[0],e[1],e[2],e[3],e[4]); } zfBzZeichnen(l); zfKoMarkeZeichnen(l); zfPaarMarkeZeichnen(l); zfZrZeichnen(l); zfSchiriZeichnen(); }   // B3b: danach die Faeden der Beziehungen (nur Anzeige)
  function zfRfSchattenZeichnen(u,x,y,sk,arg){
    zfRfR6Zeichnen(u,x,y,sk,arg);   // R6: Ring, Staub und Etikett beim Angriff
    const s=zfRfSog.get(u); if(!s||u.fertig!=null)return;
    const p=laeuferXY(u), q=laeuferXY(s.vm); let dx=q.x-p.x, dy=q.y-p.y; const l=Math.hypot(dx,dy); if(l<2)return;
    dx/=l; dy/=l; const nx=-dy, ny=dx, g=Math.max(2,Math.round(zfIsoStufe()/18));   // g: Pixelblock der Iso-Welt, wie bei den Kontakt-Effekten (64-06)
    // PM-Sichtung 15.12. (zweite Runde): dezent. Drei duenne, halbtransparente Wind-Linien (2 px, hoechstens halb so lang wie die Figur, ohne dunklen Rand, leicht bluelich damit sie auch auf
    // Schnee lesbar sind) fliessen vom Vordermann an den Seiten des Laeufers vorbei nach hinten, entlang der Laufrichtung.
    const le=Math.min(7*g,Math.max(12,0.4*Math.min(l,70))), br=4*g, amax=s.schutz?1:s.feld?0.85:0.75;
    ctx.save(); ctx.lineCap="round"; ctx.lineWidth=s.schutz?3:2;
    const nl=s.schutz?6:3;   // kraeftigere Windlinien nur beim Schutz
    for(let i=0;i<nl;i++){
      const ph=((rennT*0.55+i/nl)%1), a=amax*Math.min(1,3*Math.sin(Math.PI*ph)), seite=(i%2===1)?1:-1, hoch=[6,4,2,8,5,3][i];
      const an=l*0.45-ph*(l*0.45+10*g);               // von der Hoehe des Vordermanns bis hinter den Laeufer
      const bx=x+nx*seite*br+dx*an, by=y-hoch*g+ny*seite*br+dy*an;
      ctx.strokeStyle="rgba(214,232,255,"+a.toFixed(3)+")";
      ctx.beginPath(); ctx.moveTo(bx,by); ctx.lineTo(bx-dx*le,by-dy*le); ctx.stroke();
    }
    ctx.restore();
  }
  // Lesesonde (nur Anzeige und Abnahme): je Laeufer im Windschatten der Vordermann, der Abstand der Fuesse in Metern (wie im Bild), ob er im Feld (drei oder mehr davor) laeuft und der Verbrauchsfaktor.
  function zfRfWindschattenStand(){
    return LAEUFER.map(u=>{ const s=zfRfSog.get(u); return s&&u.fertig==null?{id:u.id,n:u.n,seite:u.seite,vm:s.vm.id,vmN:s.vm.n,abstandM:+s.abstand.toFixed(2),seitM:+s.seit.toFixed(2),feld:s.feld,verbrauch:+s.spar.toFixed(3),pos:+u.pos.toFixed(4),vmPos:+s.vm.pos.toFixed(4)}:null; }).filter(Boolean);
  }
  // ==================== R6 (15.12.): ANGRIFFE, MITGEHEN, NACHJAGEN, SCHLUSSSPRINT, FAHRERTYPEN ====================
  // Konzept docs/design/zeitfahren-rundfahrt-14-12.md Abschnitt 5.4 bis 6 und 19. NUR in Feld-Etappen (zfRfGridAn) und nur in der Rundfahrt (Stempel zeitfahrenRundfahrt); sonst liefern alle Funktionen hier 1/null/falsch und jede
  // Stelle, die sie fragt, bleibt bit-gleich. Zustaende nur in WeakMap (je Laeufer, je Rennen), kein Math.random(): jede Entscheidung ist ein fester Hash aus Saat, Laeufer und Lage.
  // ENTSCHEIDUNG JE LAGE, KEINE FESTEN QUOTEN: eine Lage ist ein Fenster auf der Strecke (vor einem Anstieg, vor einem Pflaster- oder Dirt-Abschnitt, frueh auf dem Flachen). Wer ins Fenster laeuft, entscheidet EINMAL ueber
  // Angriff: Neigung (aus der Persoenlichkeit, Regler kb der Kontakt-Schicht samt Traits) mal Passung (wie gut er fuer DIESE Lage ist: Bergfahrer am Berg, Spezialist auf Pflaster, Auszeithaelter frueh) mal Kraft mal Lage
  // im Gesamtklassement (wer zurueckliegt, probiert mehr; wer klar fuehrt, laesst arbeiten). Ein Hash entscheidet, nicht ein Soll: wie viele es werden, ergibt sich aus dem Feld. Nur zwei Angriffe gleichzeitig (Lesbarkeit).
  // ANGRIFF: 6 Anzeige-s lang 14 % mehr Tempo, kostet die dritte Potenz davon an Kraft (wie der Zehr-Exponent der Strecke); endet, wenn die Zeit um ist oder die Kraft unter ein Fuenftel faellt.
  // MITGEHEN: wer beim Antritt hoechstens 2,5 m (entlang des Wegs, aus den Fuessen im Bild) hinter dem Angreifer und hoechstens 1,2 m seitlich versetzt ist, entscheidet (Neigung, Passung, Kraft), ob er dranbleibt: gleiches Tempo, dieselbe Dauer.
  // NACHJAGEN: nach 1,5 s schaut die Gegenseite (Team-Modus: nur ein Team ohne Mann in der Spitzengruppe; Solo: jeder), wer bis 14 m dahinter noch Kraft hat; hoechstens zwei Jaeger, 7 % mehr Tempo, bis gestellt (unter 1,2 m) oder 8 s.
  // SCHLUSSSPRINT: ab 88 % der Strecke zieht jeder mit Rest-Kraft an: bis 10 % mehr Tempo, mehr bei guter ANTRITT-Wertung, weniger bei leerem Tank (dritte Potenz Kraft).
  // FAHRERTYPEN sind das Etikett aus den Sub-Skills (wie die Rahmen aus 61-13): Bergfahrer (ENDTEMPO), Sprinter (ANTRITT), Spezialist (ROBUST), Ausreisser (STEHEN); wer in keinem klar ueber dem Feld liegt, hat keinen Typ.
  const ZF_RF_R6=Object.freeze({boost:1.14, jagd:1.07, dauerS:6, jagdS:8, abkuehlS:12, jeLaeufer:2, gleichzeitig:2, kraftEnde:0.2, kraftMin:0.35, mitgehM:2.5, mitgehSeitM:1.2, jagdM:14, jagdPruefS:1.5, gestelltM:1.2,
    frueh0:0.12, sprintAb:0.88, sprintMax:0.10, fensterVor:0.05, fensterNach:0.03, fruehVon:0.14, fruehBis:0.36, typZ:0.6});
  const ZF_RF_R6_NAME=Object.freeze({berg:"Bergfahrer",sprint:"Sprinter",spez:"Spezialist",aus:"Ausreißer"});
  const ZF_RF_R6_SKILL=Object.freeze({berg:"ENDTEMPO",sprint:"ANTRITT",spez:"ROBUST",aus:"STEHEN"});
  let ZF_RF_R6_QA=null;   // Messhebel zeitfahrenRundfahrtTaktik({aus:true}) schaltet nur diese Scheibe ab (Vergleich), null = an
  const zfRfR6An=()=>zfRfGridAn()&&!(ZF_RF_R6_QA&&ZF_RF_R6_QA.aus);
  const zfRfR6W=new WeakMap(), zfRfR6Rn=new WeakMap(), zfRfR6Kopf=new WeakMap();
  const zfRfR6Rf=(u)=>u.reserve/Math.max(1,u.reserveMax);
  const zfRfR6Klemme=(x,a,b)=>Math.max(a,Math.min(b,x));
  function zfRfR6Rennen(){
    let R=zfRfR6Rn.get(LAEUFER); if(R)return R;
    const lagen=[];
    (BA().gelaende||[]).forEach((z,i)=>{ if(z.art==="steigung"&&z.bis-z.von>=0.06)lagen.push({id:"b"+i,typ:"berg",von:Math.max(ZF_RF_R6.frueh0,z.von-ZF_RF_R6.fensterVor),bis:z.von+ZF_RF_R6.fensterNach,ort:"vor dem Anstieg"}); });
    (BA().belag||[]).forEach((z,i)=>lagen.push({id:"s"+i,typ:"spez",von:Math.max(ZF_RF_R6.frueh0,z.von-0.03),bis:z.von+0.02,ort:"vor dem "+(z.art==="dirt"?"Dirt-":"Pflaster-")+"Abschnitt"}));
    lagen.push({id:"f",typ:"aus",von:ZF_RF_R6.fruehVon,bis:ZF_RF_R6.fruehBis,ort:"früh auf dem Flachen"});
    const stat={}; for(const k in ZF_RF_R6_SKILL){ const w=LAEUFER.map(o=>skillLesen(o,ZF_RF_R6_SKILL[k])), m=w.reduce((p,q)=>p+q,0)/w.length; stat[k]={m,sd:Math.sqrt(w.reduce((p,q)=>p+(q-m)*(q-m),0)/w.length)||1}; }
    R={saat:zfRfSaatEtappe(zfRfIdx),lagen,stat,ereignisse:[],nr:0,sprintGemeldet:false,z:{angriff:0,mitgehen:0,jagd:0,sprint:0}};
    zfRfR6Rn.set(LAEUFER,R); return R;
  }
  function zfRfR6Von(u){
    let s=zfRfR6W.get(u); if(s)return s;
    const R=zfRfR6Rennen(), z={}; let typ=null, best=ZF_RF_R6.typZ;
    for(const k in ZF_RF_R6_SKILL){ z[k]=(skillLesen(u,ZF_RF_R6_SKILL[k])-R.stat[k].m)/R.stat[k].sd; if(z[k]>best){ best=z[k]; typ=k; } }
    let kb=50; try{ kb=kontaktProfilEinheit(u).kb; }catch(err){}
    s={z,typ,nei:zfRfR6Klemme(kb/100,0.1,0.95),atk:null,n:0,cd:0,ent:new Set(),sprintF:1,sprintDa:false};
    zfRfR6W.set(u,s); return s;
  }
  // Passung eines Laeufers zu einer Lage (0,04 bis 1): bei durchschnittlicher Eignung 0,3, ein Standardabweichung besser 0,6.
  const zfRfR6Passung=(s,typ)=>zfRfR6Klemme(0.3+0.3*s.z[typ],0.04,1);
  // Lage im Gesamtklassement (nur ab Etappe 2): wer hinten liegt, probiert mehr (bis 1,2), wer vorn liegt, weniger (bis 0,8)
  function zfRfR6Klassement(u){
    if(zfRfIdx<1)return 1;
    const l=LAEUFER.slice().sort((a,b)=>zfRfVorherVon(a)-zfRfVorherVon(b)||a.id-b.id), r=l.indexOf(u);
    return 0.8+0.4*r/Math.max(1,l.length-1);
  }
  const zfRfR6Abstand=(a,u)=>{   // a vor u: [laengs in m, quer in m] aus den Fuessen im Bild (wie der Windschatten)
    const L=zfRfL(), fa=zfRfFuss(a), fu=zfRfFuss(u), dist=Math.hypot(fa[0]-fu[0],fa[1]-fu[1]), dl=(a.pos-u.pos)*L;
    return [dl,Math.sqrt(Math.max(0,dist*dist-dl*dl)),dist];
  };
  function zfRfR6Ereignis(R,art,u,kopf,titel,zeilen,marke){ if(stumm)return; if(R.ereignisse.length>=6)R.ereignisse.shift(); R.ereignisse.push({art,id:"r6|"+(R.nr++)+"|"+u.id,seite:u.seite,n:u.n,kopf,titel,zeilen,markePaar:marke?[marke.p[0].id,marke.p[1].id]:undefined,markeWort:marke?marke.w:undefined}); }   // marke={p:[Akteur,Ziel],w:Wort}: nur fuer die Paar-Marke im Bild (zfPaarMarkeZeichnen), nicht fuer die Kamera
  function zfRfR6Schritt(dt){
    if(!zfRfR6An())return;
    const R=zfRfR6Rennen(), K=ZF_RF_R6, D=zfSimVon(K.dauerS), aktiv=LAEUFER.filter(u=>u.fertig==null&&!u.raus&&(u.startT||0)<=rennT&&u.pos>0.01);
    for(const u of aktiv)zfRfR6Von(u);
    zfChaEinrichten(R); zfChaRufe(aktiv);
    // 1. Enden
    for(const u of aktiv){
      const s=zfRfR6W.get(u), a=s.atk; if(!a)continue;
      let aus=rennT>=a.bis||u.leer||zfRfR6Rf(u)<K.kraftEnde;
      if(!aus&&a.art==="jagd"&&a.mit&&a.mit.fertig==null){ const d=zfRfR6Abstand(a.mit,u); if(d[0]<K.gestelltM&&d[0]>-K.gestelltM){ aus=true; if(!stumm)schwebe({...laeuferSchwebeXY(u,-20),txt:"gestellt",life:1.1,_laeufer:u.id}); } }
      if(aus){ s.atk=null; s.cd=rennT+zfSimVon(K.abkuehlS); }
    }
    // 2. Neue Angriffe: Lage fuer Lage, jeder entscheidet einmal
    let aktivA=aktiv.filter(u=>{ const a=zfRfR6W.get(u).atk; return a&&a.art==="angriff"; }).length;
    const spitze=aktiv.slice().sort((p,q)=>q.pos-p.pos)[0], zweit=aktiv.slice().sort((p,q)=>q.pos-p.pos)[1];
    R.lagen.forEach((lage,li)=>{
      for(const u of aktiv){
        const s=zfRfR6W.get(u);
        if(s.atk||zfZrBleibt(u)||rennT<s.cd||s.n>=K.jeLaeufer||s.ent.has(lage.id)||u.pos<lage.von||u.pos>lage.bis)continue;
        if(aktivA>=K.gleichzeitig)continue;
        const rf=zfRfR6Rf(u); s.ent.add(lage.id);
        if(rf<K.kraftMin)continue;
        const fuehrt=u===spitze&&zweit&&(u.pos-zweit.pos)*zfRfL()>1.5?0.5:1;
        const p=s.nei*zfRfR6Passung(s,lage.typ)*zfRfR6Klemme(rf/0.7,0,1)*zfRfR6Klassement(u)*fuehrt*zfRoNeig(u,lage.typ)*zfChaNeig(u,"angriff")*(zfZrHaltung(u.seite)==="frei"?ZF_ZR.freiAngriff:1);
        if(kernHash(R.saat,u.id*131+li,0xA77A)>=p)continue;
        s.atk={art:"angriff",t0:rennT,bis:rennT+D,lage,mit:null,gruppe:[u],jagdGeprueft:false}; s.n++; aktivA++; R.z.angriff++;
        if(!stumm)schwebe({...laeuferSchwebeXY(u,-20),txt:"Angriff!",life:1.3,crit:true,_laeufer:u.id});
        zfRfR6Ereignis(R,"angriff",u,"Angriff",zfBzPers(u).wort+" "+u.n+" greift an",[["Typ",s.typ?ZF_RF_R6_NAME[s.typ]:"Allrounder"],["Lage",lage.ort],["Kraft",Math.round(rf*100)+" %"]]);
        // 3. Mitgehen: wer jetzt direkt am Angreifer dran ist, entscheidet sofort
        let mit=0;
        for(const o of aktiv){
          const so=zfRfR6W.get(o); if(o===u||so.atk||zfZrBleibt(o)||rennT<so.cd||so.n>=K.jeLaeufer||mit>=2)continue;
          const d=zfRfR6Abstand(u,o); if(d[0]<0.3||d[0]>K.mitgehM||d[1]>K.mitgehSeitM||zfRfR6Rf(o)<K.kraftMin)continue;
          const pm=(so.nei*(0.5+0.5*zfRfR6Passung(so,lage.typ))*zfRfR6Klemme(zfRfR6Rf(o)/0.7,0,1)+zfBzMitPosten(o,u))*zfChaNeig(o,"mitgehen");   // B3b: Freund oder Rivale vorn zieht ein wenig mit (<= 0,3)
          if(!zfRoGehtMit(o,u)&&kernHash(R.saat,o.id*131+li,0x3175)>=pm)continue;
          so.atk={art:"mitgehen",t0:rennT,bis:s.atk.bis,lage,mit:u}; so.n++; mit++; R.z.mitgehen++; s.atk.gruppe.push(o);
          if(!stumm)schwebe({...laeuferSchwebeXY(o,-20),txt:"geht mit",life:1.2,_laeufer:o.id});
          const bzz=zfBzMelde(o,u,"mit"); zfRfR6Ereignis(R,"angriff",o,"Mitgegangen",zfBzPers(o).wort+" "+o.n+" bleibt am Hinterrad von "+u.n,[["Abstand",zfRfR6Abstand(u,o)[0].toFixed(1).replace(".",",")+" m"],["Kraft",Math.round(zfRfR6Rf(o)*100)+" %"]].concat(bzz?[bzz]:[]),{p:[o,u],w:"im Windschatten"});
        }
        if(s.atk)s.atk.mitN=mit;
      }
    });
    // 4. Nachjagen: kurz nach dem Antritt prueft die Gegenseite
    for(const u of aktiv){
      const s=zfRfR6W.get(u), a=s.atk; if(!a||a.art!=="angriff"||a.jagdGeprueft||rennT<a.t0+zfSimVon(K.jagdPruefS))continue;
      a.jagdGeprueft=true;
      const solo=zfRfSolo(), vorn=new Set(a.gruppe.map(o=>o.seite));
      for(const seite of [0,1]){
        if(!solo&&vorn.has(seite)&&!aktiv.some(o=>o.seite===seite&&zfRoGehtMit(o,u)))continue;
        const kand=aktiv.filter(o=>{ const so=zfRfR6W.get(o); return o.seite===seite&&!so.atk&&!zfZrBleibt(o)&&rennT>=so.cd&&zfRfR6Rf(o)>=0.45&&!a.gruppe.includes(o)&&(!vorn.has(seite)||solo||zfRoGehtMit(o,u))&&(u.pos-o.pos)*zfRfL()>0&&(u.pos-o.pos)*zfRfL()<=(solo?8:K.jagdM); })
          .sort((p,q)=>(zfRoGehtMit(q,u)?1:0)-(zfRoGehtMit(p,u)?1:0)||(zfChaJagt(q,u)?1:0)-(zfChaJagt(p,u)?1:0)||q.pos-p.pos);   // wer genau diesen Angreifer jagen soll (und hoert), geht zuerst
        let n=0;
        for(const o of kand){
          if(n>=2)break; const so=zfRfR6W.get(o);
          if(solo&&!zfChaJagt(o,u)&&kernHash(R.saat,o.id*131+7,0x6A6D)>=so.nei*0.8)continue;
          so.atk={art:"jagd",t0:rennT,bis:rennT+zfSimVon(K.jagdS),lage:a.lage,mit:u}; n++; R.z.jagd++;
          if(!stumm)schwebe({...laeuferSchwebeXY(o,-20),txt:"jagt",life:1.2,_laeufer:o.id});
          if(n===1)zfRfR6Ereignis(R,"angriff",o,"Nachjagen",zfBzPers(o).wort+" "+o.n+" jagt "+u.n,[["Rückstand",((u.pos-o.pos)*zfRfL()).toFixed(1).replace(".",",")+" m"],["Seite",VEREIN[o.seite]?VEREIN[o.seite].kurz:""]],{p:[o,u],w:"jagt"});
        }
      }
    }
    // 5. Schlusssprint: jeder zieht einmal an, sobald er die Marke ueberlaeuft
    for(const u of aktiv){
      const s=zfRfR6W.get(u); if(s.sprintDa||u.pos<K.sprintAb)continue; s.sprintDa=true;
      const rf=zfRfR6Rf(u);
      R.z.sprint++; s.sprintF=1+zfRfR6Klemme(0.035+0.03*s.z.sprint,0,K.sprintMax)*zfRoSprint(u)*(0.35+0.65*zfRfR6Klemme(rf/0.3,0,1));
      if(!R.sprintGemeldet){ R.sprintGemeldet=true; zfRfR6Ereignis(R,"angriff",u,"Schlusssprint",u.n+" zieht an",[["Typ",s.typ?ZF_RF_R6_NAME[s.typ]:"Allrounder"],["Kraft",Math.round(rf*100)+" %"]]); if(!stumm)schwebe({...laeuferSchwebeXY(u,-20),txt:"Sprint!",life:1.3,crit:true,_laeufer:u.id}); }
    }
  }
  // Tempo und Verbrauch (Aufruf aus tempoVon in 63-07 und stepSpurt in 64-02): ohne Feld-Etappe exakt 1
  function zfRfR6Tempo(u){
    if(!zfRfR6An())return 1;
    const s=zfRfR6W.get(u); if(!s)return 1;
    let f=1; if(s.atk)f*=s.atk.art==="jagd"?ZF_RF_R6.jagd:(ZF_RF_R6_QA&&ZF_RF_R6_QA.boost)||ZF_RF_R6.boost;
    if(s.sprintF>1&&u.pos>=ZF_RF_R6.sprintAb&&!u.leer)f*=s.sprintF;
    return f;
  }
  const zfRfR6Zehr=(u)=>{ const f=zfRfR6Tempo(u); return f===1?1:f*f*f; };
  // Einblender fuer die Regie (64-06): einmal abgeholt, dann leer
  function zfRfR6Ereignisse(){ const R=zfRfR6Rn.get(LAEUFER); return R?R.ereignisse.splice(0,R.ereignisse.length):[]; }
  // Regie: aktiver Angriff = Zweier-Einstellung Angreifer und der naechste Laeufer (Mitgeher, sonst der Vordere der Verfolger); sonst null
  function zfRfR6Regie(fahrende){
    if(!zfRfR6An())return null;
    let wahl=null;
    for(const u of fahrende){ const s=zfRfR6W.get(u); if(s&&s.atk&&s.atk.art==="angriff"&&(!wahl||s.atk.t0>zfRfR6W.get(wahl).atk.t0))wahl=u; }
    if(!wahl)return null;
    const a=zfRfR6W.get(wahl).atk; let par=a.gruppe.find(o=>o!==wahl&&o.fertig==null)||null, dmin=1e9;
    if(!par)for(const o of fahrende){ if(o===wahl)continue; const d=Math.abs(o.pos-wahl.pos); if(d<dmin){ dmin=d; par=o; } }
    return {id:wahl.id,duell:par?par.id:null,regel:5,angriff:true,grund:"Angriff · "+wahl.n+(a.mitN?" mit "+(par?par.n:"Begleiter"):" setzt sich ab")};
  }
  // Verdeckt ein Vordergrund-Requisit (Torpfosten, Banner, Baum) den Angreifer oder Mitgeher, zeichnet das Bild ihn ein zweites Mal halbtransparent darueber (Chris-PM 15.12.: der Akteur muss zu sehen sein).
  // Nicht, wenn eine andere Figur naeher an der Kamera knapp vor ihm steht (sie wuerde sonst ueberdeckt). Nur Anzeige.
  function zfRfR6Geister(liste){
    if(!zfRfR6An())return;
    for(const e of liste){
      const u=e[0], s=zfRfR6W.get(u), arg=e[4];
      if(!s||!s.atk||u.fertig!=null||!arg||(s.atk.art!=="angriff"&&s.atk.art!=="mitgehen"))continue;
      const x=e[1], y=e[2], sk=e[3], fh=52.5*sk;
      if(liste.some(o=>o[0]!==u&&o[0].fertig==null&&o[2]>y&&o[2]-y<0.9*fh&&Math.abs(o[1]-x)<0.35*fh))continue;
      ctx.save(); ctx.globalAlpha=0.6; ctx.imageSmoothingEnabled=false;
      ctx.translate(x,y+16); ctx.scale(sk,sk); ctx.translate(-x,-(y+16));
      zeichneSprite(ctx,arg,x,y);
      ctx.restore();
    }
  }
  // Bild (nur Anzeige): Ring am Boden (gross und pulsierend beim Angreifer, ein ruhiger feiner Ring bei Mitgeher und Jaeger), ein Hauch Staub hinter dem Angreifer und ein kleines Etikett ueber dem Kopf
  // (ANGRIFF orange, MIT gelb, JAGD hellblau). Groessen als Anteil der Figurhoehe (52,5 mal sk), damit es in jedem Zoom gleich aussieht.
  function zfRfR6Zeichnen(u,x,y,sk,arg){
    if(!zfRfR6An()||u.fertig!=null||zfSchiriStill(u))return;   // 61-14: im Urteil des Schiris tragen nur Akteur und Ziel ein Etikett
    const s=zfRfR6W.get(u); if(!s)return;
    const sprint=!s.atk&&s.sprintF>=1.03&&u.pos>=ZF_RF_R6.sprintAb&&!u.leer; if(!s.atk&&!sprint){ zfRfR7Zeichnen(u,x,y,sk,arg); return; }
    const a=s.atk||{art:"sprint"}, stark=a.art==="angriff", fh=52.5*sk, p=((rennT*0.9)%1);
    const farbe=stark?"255,140,30":(a.art==="mitgehen"?"255,214,70":(sprint?"110,225,130":"140,200,255")), hex=stark?"#ff8c1e":(a.art==="mitgehen"?"#ffd646":(sprint?"#6ee182":"#8cc8ff")), txt=stark?"ANGRIFF":(a.art==="mitgehen"?"MIT":(sprint?"SPRINT":"JAGD"));
    ctx.save(); ctx.lineCap="round";
    const rx=(stark?0.26+0.16*p:0.22)*fh, ry=rx*0.5, fy=y+0.02*fh;
    ctx.strokeStyle="rgba("+farbe+","+(stark?0.95:0.8)+")"; ctx.lineWidth=Math.max(2,0.035*fh);
    ctx.beginPath(); ctx.ellipse(x,fy,stark?0.2*fh:rx,stark?0.1*fh:ry,0,0,Math.PI*2); ctx.stroke();
    if(stark){ ctx.strokeStyle="rgba("+farbe+","+(0.75*(1-p)).toFixed(3)+")"; ctx.lineWidth=Math.max(2,0.025*fh); ctx.beginPath(); ctx.ellipse(x,fy,rx,ry,0,0,Math.PI*2); ctx.stroke();
      ctx.fillStyle="rgba(222,200,160,"+(0.55*(1-p)).toFixed(3)+")"; const d=Math.max(3,Math.round(0.035*fh));
      for(let i=0;i<4;i++){ const q=((rennT*1.4+i/4)%1); ctx.fillRect(Math.round(x-(0.2+q*0.45)*fh),Math.round(fy-q*0.12*fh-i*0.02*fh),d,d); } }
    if(!zfIsoImBlick(u)||zfEtikVerdraengt(u)||!zfFreiImBild(x,y,fh)){ ctx.restore(); return; }   // 29.12.: Wort-Etiketten nur bei Akteur und Partner der laufenden Einstellung; Ring und Staub bleiben
    // Etikett genau ueber dem Kopf: die gemessene Oberkante der Figur (zfSpezOben, wie das Dreieck der Spezialisten), alle 0,25 Rechensekunden neu; liegt dort gerade das Dreieck, ein Stueck hoeher
    let st=zfRfR6Kopf.get(u); if(!st||rennT-st.t>0.25||rennT<st.t){ let oben=y+16-(16+36.5)*sk; try{ if(arg)oben=zfSpezOben(arg,y,sk); }catch(err){} st={t:rennT,off:y-oben}; zfRfR6Kopf.set(u,st); }
    let fs=Math.max(11,Math.round(0.16*fh)), dreieck=zfAbAn()&&zfSpezAktiv().includes(u.n), ty=y-st.off-0.06*fh-fs*0.62-(dreieck?0.3*fh:0)-Math.max(12,zfIsoStufe()*0.2)-8;   // ueber dem Namensschild
    ctx.font="700 "+fs+"px 'Barlow Condensed',sans-serif"; ctx.textAlign="center"; ctx.textBaseline="middle";
    const pw=sprint||fh<ZF_BZ.wortMinFh?"":zfBzPers(u).wort.toUpperCase();   // B3b: darueber klein die Persoenlichkeit (nicht beim Schlusssprint)
    const w=Math.max(ctx.measureText(txt).width,pw?ctx.measureText(pw).width*0.78:0)+fs*0.9, extra=pw?fs*0.9:0;
    // 16.12.: das Etikett bleibt ganz im Bild (am Bildrand wurde es abgeschnitten, z. B. „RINT“); Ring und Figur bleiben, wo sie sind
    // HUD-Runde 1 (18.12., Punkt 6): Etiketten liegen nie uebereinander; wer spaeter zeichnet, weicht den schon gemeldeten Rechtecken (zfEtik, 61-06) nach oben oder zur Seite aus (nur Bild)
    const pl=zfEtikPlatz(Math.max(w/2+2,Math.min(W-w/2-2,x)),w,Math.round(ty-fs*0.62-extra),Math.round(fs*1.24+extra)), xe=Math.max(w/2+2,Math.min(W-w/2-2,x))+pl.dx;
    ty+=pl.dy; if(ty-fs*0.62-extra<3)ty=3+fs*0.62+extra;   // nie ueber den oberen Bildrand hinaus (sonst abgeschnitten)
    ctx.fillStyle="rgba(12,14,20,0.78)"; ctx.fillRect(Math.round(xe-w/2),Math.round(ty-fs*0.62-extra),Math.round(w),Math.round(fs*1.24+extra));
    ctx.strokeStyle=hex; ctx.lineWidth=1.5; ctx.strokeRect(Math.round(xe-w/2)+0.5,Math.round(ty-fs*0.62-extra)+0.5,Math.round(w),Math.round(fs*1.24+extra));
    ctx.fillStyle=hex; ctx.fillText(txt,xe,ty+1);
    if(pw){ ctx.font="700 "+Math.round(fs*0.78)+"px 'Barlow Condensed',sans-serif"; ctx.fillStyle="#d9dee8"; ctx.fillText(pw,xe,ty-fs*0.62-extra+fs*0.55+1); }
    ctx.restore();
  }
  // Lesesonde: Typ, Neigung und laufender Angriff je Laeufer (nur Messung und Abnahme)
  function zfRfR6Stand(){
    const R=zfRfR6Rn.get(LAEUFER);
    return {zaehler:R?{...R.z}:null, laeufer:LAEUFER.map(u=>{ const s=zfRfR6W.get(u); return s?{id:u.id,n:u.n,seite:u.seite,typ:s.typ,nei:+s.nei.toFixed(2),n_angriffe:s.n,art:s.atk?s.atk.art:null,leer:!!u.leer,kraft:+zfRfR6Rf(u).toFixed(2),mit:s.atk&&s.atk.mit?s.atk.mit.n:null,mitId:s.atk&&s.atk.mit?s.atk.mit.id:null,naechster:(s.atk&&s.atk.art==="angriff"&&u.fertig==null)?(()=>{ let b=null,bd=1e9; for(const o of LAEUFER){ if(o===u||o.fertig!=null||o.raus||(o.startT||0)>rennT)continue; const d=zfRfR6Abstand(o.pos>=u.pos?o:u,o.pos>=u.pos?u:o); const e=Math.hypot(d[0],d[1]); if(e<bd){ bd=e; b={n:o.n,id:o.id,laengs:+Math.abs(d[0]).toFixed(2),quer:+d[1].toFixed(2),voraus:o.pos>u.pos}; } } return b; })():null,abstandM:s.atk&&s.atk.mit&&u.fertig==null&&s.atk.mit.fertig==null?(()=>{ const d=zfRfR6Abstand(s.atk.mit,u); return {laengs:+d[0].toFixed(2),quer:+d[1].toFixed(2)}; })():null,sprintF:+s.sprintF.toFixed(3),pos:+u.pos.toFixed(4)}:{id:u.id,n:u.n,seite:u.seite,typ:null}; })};
  }

  // ==================== R7 (15.12.): HAUPTFELD, FUEHRUNGSARBEIT, GRUPPENLEISTE, FELD-REGIE ====================
  // Konzept docs/design/zeitfahren-rundfahrt-14-12.md Abschnitt 5.1 (Gruppen), 5.3 (Fuehrungsarbeit) und 20. NUR in Feld-Etappen der Rundfahrt (zfRfGridAn, Stempel zeitfahrenRundfahrt); sonst liefern alle Funktionen 1/0/null und jede Stelle, die sie fragt, bleibt bit-gleich.
  // Zustaende nur in WeakMap (je Laeufer und je Rennen), kein Math.random(), kein Feld an Laeufer-Objekten (Fingerabdruck).
  // GRUPPEN: wer hoechstens 3,5 m (entlang des Wegs) hinter dem Vordermann laeuft, gehoert zu dessen Gruppe (einmal verbunden, haelt die Kette bis 5,0 m, damit die Leiste nicht flackert).
  // TEMPO-ANGLEICHUNG (macht das Feld erst zum Feld): wer in einer Gruppe laeuft und nicht angreift, nicht jagt, nicht leer ist und noch nicht im Schlusssprint (ab 88 %), laeuft zu drei Vierteln auf das mittlere Tempo der Gruppe zu:
  // der Schnellere haelt sich zurueck (spart Kraft, dritte Potenz), der Langsamere wird mitgezogen (zahlt Kraft, dritte Potenz; nur mit mindestens 30 % Reserve, sonst reisst er ab und faellt aus der Gruppe).
  // Kein Gummiband: die Angleichung gilt nur innerhalb einer Gruppe und wirkt nur auf das Tempo, das jeder ohnehin hat (Klemme 0,92 bis 1,06). Wer eine Luecke aufreisst, ist weg.
  // FUEHRUNGSARBEIT: der Vorderste einer Gruppe von mindestens drei laeuft voll im Wind (kein Windschatten, R5). Nach 4 Anzeige-s (oder sofort bei unter 27 % Reserve) schert er seitlich aus (bis 0,9 m, auf dem Weg gehalten),
  // nimmt 3,2 s lang 10 % Tempo raus, die anderen ziehen vorbei, der naechste ist vorn. Wer gerade abgeloest hat, loest erst nach weiteren 12 s wieder ab. Nur Bild und Tempo, keine Quote.
  const ZF_RF_R7=Object.freeze({gruppeM:3.5, haltM:5.0, zug:0.9, freiAb:0.88, kraftZug:0.30, kraftFuehr:0.27, fuehrS:4, loeseS:6.5, loeseM:0.9, loeseTempo:0.82, loeseNah:2.0, einS:0.8, ausS:1.2, sperreS:12, glaettS:0.8, unten:0.9, oben:1.08, ab0:0.14, einbS:15, breitMin:1.7, feldMin:4, nachM:14, sepAb:0.12, sepLaengs:0.7, sepQuer:0.6, sepMax:0.9, sepS:0.5});
  let ZF_RF_R7_QA=null;   // Messhebel zeitfahrenRundfahrtFeld({aus:true}) schaltet nur R7 ab (Vergleich mit R6), null = an
  const zfRfR7An=()=>zfRfGridAn()&&!(ZF_RF_R7_QA&&ZF_RF_R7_QA.aus);
  const zfRfR7W=new WeakMap(), zfRfR7Rn=new WeakMap();
  let zfRfR7Roh=false;   // true, solange das Rohtempo (ohne R7) gerechnet wird
  const zfRfR7Rf=(u)=>u.reserve/Math.max(1,u.reserveMax);
  const zfRfR7Von=(u)=>{ let s=zfRfR7W.get(u); if(!s){ s={f:1,fuehrt:null,aus:null,sperre:0,sep:0}; zfRfR7W.set(u,s); } return s; };
  function zfRfR7Tempo(u){ if(zfRfR7Roh||!zfRfR7An())return 1; const s=zfRfR7W.get(u); return s?s.f:1; }
  const zfRfR7Zehr=(u)=>{ const f=zfRfR7Tempo(u); return f===1?1:f*f*f; };
  // Querversatz in Metern (Bild und Rechnung der Fuesse, 61-09 zfIsoFuss): glatte Glocke ueber die Dauer der Abloesung
  function zfRfR7Quer(u){
    if(!zfRfR7An())return 0;
    const hq=zfZsQuer(u); if(hq!=null)return hq;   // SCHUTZ (61-12b): der Helfer faehrt auf der Linie des Kapitaens
    const s=zfRfR7W.get(u); if(!s)return 0;
    let q=s.sep||0;   // Mindest-Seitenabstand (siehe zfRfR7Schritt): nur solange zwei Figuren fast uebereinander stehen
    const K=ZF_RF_R7, a=s.aus;
    if(a&&rennT>=a.t0&&rennT<a.bis){
      const ein=Math.min(1,(rennT-a.t0)/zfSimVon(K.einS)), aus=Math.min(1,(a.bis-rennT)/zfSimVon(K.ausS));
      const p=Math.min(ein,aus), w=p*p*(3-2*p);
      q+=a.seite*K.loeseM*w;
    }
    return q;
  }
  function zfRfR7Breit(u){ try{ const w=zfRfEcht()?zfSimWelt():zfIsoWelt(); return !w.gemalt||zfHHalbBreite(w.EXT+u.pos*w.L)>=ZF_RF_R7.breitMin; }catch(err){ return true; } }
  function zfRfR7Rennen(){ let R=zfRfR7Rn.get(LAEUFER); if(!R){ R={gruppen:[],vor:new Map(),lastEinb:-99,nAbl:0,nUeber:0,nFuehr:0,maxGruppe:0}; zfRfR7Rn.set(LAEUFER,R); } return R; }
  function zfRfR7Schritt(dt){
    if(!zfRfR7An())return;
    const K=ZF_RF_R7, L=zfRfL(), R=zfRfR7Rennen(), R6=zfRfR6Rennen();
    const aktiv=LAEUFER.filter(u=>u.fertig==null&&!u.raus&&(u.startT||0)<=rennT&&u.pos>0.01).sort((a,b)=>b.pos-a.pos||a.id-b.id);
    const roh=new Map(); zfRfR7Roh=true; try{ for(const u of aktiv)roh.set(u,tempoVon(u)); } finally { zfRfR7Roh=false; }
    // Gruppen (Kette von vorn nach hinten)
    const gr=[], vorNeu=new Map(); let akt=null;
    for(const u of aktiv){
      const v=akt?akt[akt.length-1]:null;
      if(v&&(v.pos-u.pos)*L<=(R.vor.get(u)===v?K.haltM:K.gruppeM)){ akt.push(u); vorNeu.set(u,v); } else { akt=[u]; gr.push(akt); }
    }
    R.vor=vorNeu; R.gruppen=gr; for(const g of gr)if(g.length>R.maxGruppe)R.maxGruppe=g.length;
    // Mindest-Seitenabstand: stehen zwei Figuren laengs fast uebereinander (unter 0,7 m) und seitlich unter 0,6 m, weicht die hintere (bzw. die der hoeheren Spur) seitlich aus, damit jede erkennbar bleibt.
    // Nur Bild und Rechnung der Fuesse; in der Windschatten-Lage (0,6 bis 1,5 m dahinter, hoechstens 0,5 m seitlich) wirkt er so gut wie nie, weil er nur bei Ueberdeckung arbeitet und danach in 0,5 s abklingt.
    { const dtS=Math.min(1,dt/zfSimVon(K.sepS)), n=BAHNEN_N();
      for(const g of gr)for(let i=0;i<g.length;i++){
        const u=g[i], s=zfRfR7Von(u); let want=null;
        if(u.pos>=K.sepAb){
          for(let j=Math.max(0,i-3);j<i;j++){
            const o=g[j]; if((o.pos-u.pos)*L>=K.sepLaengs)continue;
            const d=zfRfR6Abstand(o,u); if(d[1]>=K.sepQuer)continue;
            const nu=(u.bahnZ+0.5)/n-0.5, no=(o.bahnZ+0.5)/n-0.5, sg=nu!==no?(nu>no?1:-1):(u.id>o.id?1:-1);
            want=(want==null?s.sep:want)+sg*(K.sepQuer-d[1]);
          }
        }
        s.sep+=((want==null?0:Math.max(-K.sepMax,Math.min(K.sepMax,want)))-s.sep)*dtS;
      } }
    const a=Math.min(1,dt/zfSimVon(K.glaettS));
    for(const g of gr){
      const taugt=(u)=>{ const s6=zfRfR6W.get(u); return !(s6&&s6.atk)&&!u.leer&&u.pos<K.freiAb&&!zfZwAktiv(u)&&!zfZsHelfer(u)&&!zfZsFrei(u.seite)&&zfRoAbriss(u)===1; };   // Rollen: wer abreisst, wird nicht von der Gruppe mitgezogen
      const E=g.filter(u=>taugt(u)&&!(zfRfR7Von(u).aus));
      let M=0; for(const u of E)M+=roh.get(u); if(E.length)M/=E.length;
      for(const u of g){
        const s=zfRfR7Von(u); let ziel=1;
        if(s.aus&&rennT<s.aus.bis&&s.aus.ueber==null)ziel=K.loeseTempo;
        else if(E.length>=2&&E.includes(u)){
          ziel=1+K.zug*(M/roh.get(u)-1); ziel=Math.max(K.unten,Math.min(K.oben,ziel));
          if(ziel>1&&zfRfR7Rf(u)<K.kraftZug)ziel=1;
          if(ziel<1&&zfZsKap(u))ziel=1;   // SCHUTZ: der Kapitaen behaelt sein Tempo
        }
        s.f+=(ziel-s.f)*a;
      }
      // Fuehrungsarbeit: der Vorderste einer Gruppe von mindestens drei. Er schert erst aus, wenn der Naechste dicht (hoechstens 2 m) hinter ihm ist, nimmt Tempo raus, bis der Naechste vorbei ist, und schert dann wieder ein.
      const front=g[0], sf=zfRfR7Von(front);
      for(const u of g){ const s=zfRfR7Von(u); if(u!==front&&!s.aus)s.fuehrt=null; }
      g.forEach((u,k)=>{
        const s=zfRfR7W.get(u); if(!s||!s.aus)return;
        if(s.aus.ueber==null&&k>0&&g.slice(0,k).some(o=>{ const so=zfRfR7W.get(o); return !(so&&so.aus); })){ s.aus.ueber=rennT; s.aus.bis=Math.min(s.aus.bis,rennT+zfSimVon(K.ausS)); R.nUeber++; }
        if(rennT>=s.aus.bis){ s.aus=null; s.fuehrt=null; s.sperre=rennT+zfSimVon(K.sperreS); }
      });
      const nah=g.length>=2&&(front.pos-g[1].pos)*L<=K.loeseNah&&taugt(g[1])&&!zfRfR7Von(g[1]).aus;
      if(g.length>=3&&!sf.aus&&taugt(front)&&front.pos>=K.ab0){
        if(sf.fuehrt==null)sf.fuehrt=rennT;
        const leer=zfRfR7Rf(front)<K.kraftFuehr, reif=rennT-sf.fuehrt>=zfSimVon(K.fuehrS)*zfBzFuehrFaktor(front,g[1]);   // B3b: Persoenlichkeit und Beziehung zum Naechsten verschieben die Fuehrungszeit leicht
        if((reif||leer||zfZrHaelt(front)||zfZrHaltung(front.seite)==="frei")&&!zfZrOpfert(front)&&!zfZsDabei(front)&&nah&&rennT>=sf.sperre&&zfRfR7Breit(front)){
          const n=BAHNEN_N(), seite=((front.bahnZ+0.5)/n-0.5)<0?-1:1;
          sf.aus={t0:rennT,bis:rennT+zfSimVon(K.loeseS),seite,ueber:null,mit:g[1]}; R.nAbl++;
          const naechst=g[1];
          const bza=zfBzMelde(front,naechst,"abloesung");   // B3b: Faden zum Naechsten (Freund oder Rivale), auch wenn der Einblender gerade pausiert
          if(!stumm&&rennT-R.lastEinb>=zfSimVon(K.einbS)){ R.lastEinb=rennT; zfRfR6Ereignis(R6,"angriff",front,"Ablösung",zfBzPers(front).wort+" "+front.n+" geht aus dem Wind",[["Gruppe",(g.length>=K.feldMin?"Hauptfeld":"Gruppe")],["Übernimmt",naechst?naechst.n:"–"],["Führte",bahnRealSek(rennT-sf.fuehrt).toFixed(1).replace(".",",")+" s"]].concat(bza?[bza]:[]),naechst?{p:[front,naechst],w:"löst ab"}:null); }
          R.nFuehr++;
        }
      } else if(g.length<3&&!sf.aus)sf.fuehrt=null;
    }
    for(const u of LAEUFER)if(!aktiv.includes(u)){ const s=zfRfR7W.get(u); if(s){ s.f+=(1-s.f)*a; s.sep*=1-a; if(s.aus&&rennT>=s.aus.bis)s.aus=null; } }
  }
  // Gruppen fuer die Anzeige (Gruppenleiste) und die Regie: von vorn nach hinten, mit Name, Abstand zur Gruppe davor in Anzeige-Sekunden, Mitgliedern.
  function zfRfR7Feld(){
    if(!zfRfR7An())return null;
    const R=zfRfR7Rn.get(LAEUFER); if(!R||!R.gruppen.length)return null;
    const L=zfRfL(), gr=R.gruppen, K=ZF_RF_R7;
    let gross=0; gr.forEach((g,i)=>{ if(g.length>gr[gross].length)gross=i; });
    const name=(g,i)=>{
      if(gr.length===1)return g.length>=K.feldMin?"Hauptfeld":"Gruppe";
      if(i===gross)return i===0&&g.length>=K.feldMin?"Hauptfeld":"Feld";
      if(i===0)return g.length<=2?"Spitze":"Spitzengruppe";
      if(i<gross)return "Verfolger";
      const vv=gr[i-1], ab=(vv[vv.length-1].pos-g[0].pos)*L;   // hinter dem Feld: dicht dran = Nachzuegler, sonst abgehaengt
      return ab<K.nachM?"Nachzügler":"Abgehängt";
    };
    const v=(g)=>{ let sm=0; for(const u of g)sm+=u.pos*L/Math.max(0.5,bahnRealSek(rennT-(u.startT||0))); return Math.max(0.5,sm/g.length); };
    return gr.map((g,i)=>{
      const vor=i>0?gr[i-1][gr[i-1].length-1]:null, ab=vor?Math.max(0,(vor.pos-g[0].pos)*L/v(g)):0;
      return {name:name(g,i),n:g.length,ab:+ab.toFixed(1),abM:vor?+Math.max(0,(vor.pos-g[0].pos)*L).toFixed(1):0,
        mitglieder:g.map((u,k)=>{ const s=zfRfR7W.get(u), s6=zfRfR6W.get(u); return {id:u.id,n:u.n,seite:u.seite,fuehrt:k===0&&g.length>=3,aus:!!(s&&s.aus&&rennT<s.aus.bis),angriff:!!(s6&&s6.atk),kraft:Math.round(zfRfR7Rf(u)*100),
          pers:zfBzPers(u).wort, bz:zfBzInGruppe(u,g)}; })};
    });
  }
  // Regie fuer das Feld (nur Bild). 29.12.: kein Takt mehr. Die Spitze ist das Grundbild; eine Abloesung ist eine kurze Notiz (darfAbl, hoechstens alle 15 Anzeige-s), Verfolger bzw. Feldende nur,
  // wenn die Regie ausdruecklich eine Nebenszene verlangt (neben: hoechstens jeder vierte Wechsel). Die Reihenfolge der Momente entscheidet zfRegieWahl (64-06).
  function zfRfR7Abloesung(fahrende){
    if(!zfRfR7An())return null;
    const R=zfRfR7Rn.get(LAEUFER); if(!R||!R.gruppen.length)return null;
    for(const g of R.gruppen){
      for(let k=0;k<g.length;k++){
        const u=g[k], s=zfRfR7W.get(u);
        if(!(s&&s.aus&&rennT<s.aus.bis&&u.pos<0.85&&g.length>=3&&fahrende.includes(u)))continue;
        const p=s.aus.ueber!=null?g[k-1]:g[k+1]; if(!p||!fahrende.includes(p))continue;
        return {id:u.id,duell:p.id,regel:5,abl:true,art:"abl",grund:"Ablösung · "+u.n+" geht aus dem Wind, "+p.n+" übernimmt"};
      }
    }
    return null;
  }
  // Klartext zum Ersten einer Verfolgergruppe mit nur einem Fahrer: "allein" nur mit 8 m Luft nach vorn UND hinten (Meter der Strecke, `alle` = wer gestartet ist).
  function zfRfVerfolgerText(u,alle,L){
    let vor=Infinity, hinten=Infinity;
    for(const o of alle){ if(o===u||o.fertig!=null||o.raus)continue; const d=(o.pos-u.pos)*L; if(d>=0){ if(d<vor)vor=d; } else if(-d<hinten)hinten=-d; }
    return vor>=8&&hinten>=8?" jagt allein hinterher":hinten<8?" führt die Verfolger":" jagt hinterher";
  }
  // Etikett ueber dem Ersten einer Gruppe: "FÜHRT" nur fuer Platz 1 des Rennens.
  function zfRfFuehrtWort(u,alle){
    return alle.some(o=>o!==u&&!o.raus&&(o.fertig!=null||o.pos>u.pos))?"FÜHRT DIE VERFOLGER":"FÜHRT";
  }
  // Ein neues Ereignis (Anschieben, Hilfe) verdraengt Etikett und Paar-Schild beider Beteiligter.
  function zfEtikVerdraengt(u){
    if(!u)return false;
    const z=zfKoAn?zfKoU.get(u):null; if(z&&z.rest>0&&(z.art==="schiebt"||z.art==="geschoben"||z.art==="hilft"))return true;
    const K=zfSupK; return !!(K&&(K.a===u||K.b===u)&&rennT<(K.eintrag?K.bis:K.warteBis));
  }
  function zfRfR7Regie(fahrende,neben){
    if(!zfRfR7An())return null;
    const R=zfRfR7Rn.get(LAEUFER); if(!R||!R.gruppen.length)return null;
    const gr=R.gruppen.filter(g=>g.some(u=>fahrende.includes(u)));
    if(!gr.length)return null;
    let gross=0; gr.forEach((g,i)=>{ if(g.length>gr[gross].length)gross=i; });
    if(neben){
      if(gr.length>1){ const g=gr[1], u=g[0]; return {id:u.id,regel:6,feld:true,art:"verfolger",grund:"Verfolger · "+u.n+(g.length>1?" führt eine Gruppe von "+g.length:zfRfVerfolgerText(u,LAEUFER.filter(o=>(o.startT||0)<=rennT),zfRfL()))}; }
      const g=gr[gross], u=g[g.length-1]; if(g.length>=3)return {id:u.id,regel:6,feld:true,art:"ende",grund:"Feld · "+u.n+" am Ende der Gruppe"};
    }
    const u=gr[0][0], imZiel=LAEUFER.filter(o=>o.fertig!=null).length;   // sind schon Fahrer im Ziel, fuehrt auf der Strecke niemand mehr: es geht um den naechsten Platz
    return {id:u.id,regel:6,feld:true,art:"spitze",grund:imZiel?"Noch unterwegs · "+u.n+" läuft um Platz "+(imZiel+1):"Spitze · "+u.n+" führt"+(gr[0].length>1?" eine Gruppe von "+gr[0].length:"")};
  }
  // Kamera (61-09): bei einer Feld-Einstellung die Gruppe des Gefilmten, so gross wie moeglich (Stufe mittel bis nah). Passt die ganze Gruppe nicht auf mittel, nimmt sie lieber zwei bis vier Fahrer gross als alle klein
  // (voll=false, die Einstellung heisst dann "Ausschnitt"). null, wenn niemand in Bildweite ist: die Kamera folgt dem Gefilmten wie sonst.
  function zfRfR7Feldbild(ak){
    const R=zfRfR7Rn.get(LAEUFER); if(!R)return null;
    const g=R.gruppen.find(q=>q.includes(ak)); if(!g||g.length<2)return null;
    const alle=g.filter(o=>o.fertig==null).map(o=>({o,q:zfKamPunkt(o)}));
    if(alle.length<2)return null;
    const min=ZF_ISO_STUFEN.mittel-4, ganz=zfKamPasst(alle.map(p=>p.q),ZF_ISO_STUFEN.nah,min);
    if(ganz)return {T:ganz.T,cx:ganz.cx,cy:ganz.cy,n:alle.length,voll:true};
    const za=zfKamPunkt(ak), rest=alle.filter(p=>p.o!==ak).sort((p,q)=>Math.hypot(p.q[0]-za[0],p.q[1]-za[1])-Math.hypot(q.q[0]-za[0],q.q[1]-za[1])||p.o.id-q.o.id), pkte=[za];
    let f=null;
    for(const p of rest){
      if(pkte.length>=4)break;
      const q=zfKamPasst(pkte.concat([p.q]),ZF_ISO_STUFEN.nah,min);
      if(q){ pkte.push(p.q); f=q; }
    }
    return f?{T:f.T,cx:f.cx,cy:f.cy,n:pkte.length,voll:false}:null;
  }
  // Bild: kleines Etikett ueber dem Kopf (ABLOESUNG blau beim Ausscherenden, FUEHRT weiss beim Vordersten des Hauptfelds); sonst nichts
  function zfRfR7Zeichnen(u,x,y,sk,arg){
    if(!zfRfR7An()||u.fertig!=null||zfSchiriStill(u))return;
    const s=zfRfR7W.get(u), R=zfRfR7Rn.get(LAEUFER); if(!s||!R)return;
    let loest=s.aus&&rennT<s.aus.bis;
    if(zfEtikVerdraengt(u)||(loest&&(zfEtikVerdraengt(s.aus.mit)||LAEUFER.some(o=>{ const t=zfRfR6W.get(o); return !!(t&&t.atk&&t.atk.mit===u&&t.atk.t0>s.aus.t0); }))))return;
    let fuehrt=false; if(!loest&&s.fuehrt!=null){ const g=R.gruppen.find(q=>q[0]===u); fuehrt=!!g&&g.length>=ZF_RF_R7.feldMin; }
    if(!loest&&!fuehrt||!zfIsoImBlick(u)||!zfFreiImBild(x,y,52.5*sk))return;
    const fh=52.5*sk, txt=loest?"ABLÖSUNG":zfRfFuehrtWort(u,LAEUFER.filter(o=>(o.startT||0)<=rennT)), hex=loest?"#9ad0ff":"#e9eef5";
    let st=zfRfR6Kopf.get(u); if(!st||rennT-st.t>0.25||rennT<st.t){ let oben=y+16-(16+36.5)*sk; try{ if(arg)oben=zfSpezOben(arg,y,sk); }catch(err){} st={t:rennT,off:y-oben}; zfRfR6Kopf.set(u,st); }
    let fs=Math.max(10,Math.round(0.14*fh)), dreieck=zfAbAn()&&zfSpezAktiv().includes(u.n), ty=y-st.off-0.06*fh-fs*0.62-(dreieck?0.3*fh:0)-Math.max(12,zfIsoStufe()*0.2)-8;
    ctx.save(); ctx.font="700 "+fs+"px 'Barlow Condensed',sans-serif"; ctx.textAlign="center"; ctx.textBaseline="middle";
    const pw=loest&&fh>=ZF_BZ.wortMinFh?zfBzPers(u).wort.toUpperCase():"";   // B3b: bei der Abloesung darueber klein die Persoenlichkeit
    const w=Math.max(ctx.measureText(txt).width,pw?ctx.measureText(pw).width*0.78:0)+fs*0.9, extra=pw?fs*0.9:0;
    // HUD-Runde 1 (18.12., Punkt 6): wie beim Etikett des Angriffs (zfRfR6Zeichnen) weicht auch dieses gemeldeten Rechtecken aus (zfEtik)
    const pl=zfEtikPlatz(Math.max(w/2+2,Math.min(W-w/2-2,x)),w,Math.round(ty-fs*0.62-extra),Math.round(fs*1.24+extra)), xe=Math.max(w/2+2,Math.min(W-w/2-2,x))+pl.dx;
    ty+=pl.dy; if(ty-fs*0.62-extra<3)ty=3+fs*0.62+extra;   // nie ueber den oberen Bildrand hinaus (sonst abgeschnitten)
    ctx.globalAlpha=loest?1:0.8; ctx.fillStyle="rgba(12,14,20,0.72)"; ctx.fillRect(Math.round(xe-w/2),Math.round(ty-fs*0.62-extra),Math.round(w),Math.round(fs*1.24+extra));
    ctx.strokeStyle=hex; ctx.lineWidth=1.5; ctx.strokeRect(Math.round(xe-w/2)+0.5,Math.round(ty-fs*0.62-extra)+0.5,Math.round(w),Math.round(fs*1.24+extra));
    ctx.fillStyle=hex; ctx.fillText(txt,xe,ty+1);
    if(pw){ ctx.font="700 "+Math.round(fs*0.78)+"px 'Barlow Condensed',sans-serif"; ctx.fillStyle="#d9dee8"; ctx.fillText(pw,xe,ty-fs*0.62-extra+fs*0.55+1); }
    ctx.restore();
  }
  // Lesesonde (nur Messung und Abnahme): Gruppen, Abstaende, wer fuehrt, wer ablost, Tempofaktoren; schreibt nichts
  function zfRfR7Stand(){
    const R=zfRfR7Rn.get(LAEUFER), f=zfRfR7Feld();
    return {gruppen:f,zaehler:R?{abloesungen:R.nAbl,ueberholt:R.nUeber,maxGruppe:R.maxGruppe}:null,faktor:LAEUFER.map(u=>{ const s=zfRfR7W.get(u); return {id:u.id,n:u.n,f:s?+s.f.toFixed(3):1,aus:!!(s&&s.aus&&rennT<s.aus.bis),pos:+u.pos.toFixed(4)}; })};
  }
  // Solo-Modus, Live-Rangband (R7): Punkte jetzt = Summe der gelaufenen Etappen plus (N + 1 - Platz in DIESER Etappe nach Zeit bzw. Hochrechnung); Gleichstand entscheidet der Platz dieser Etappe (wie am Ende). Ordnet `mit` um und schreibt r.rfp.
  function zfRfR7SoloLive(mit){
    const N=LAEUFER.length;
    const et=mit.map(r=>({r,e:r.sim-zfRfVorherVon(r.u)})).sort((a,b)=>a.e-b.e||a.r.u.id-b.r.u.id);
    et.forEach((q,i)=>{ q.r.etPlatz=i+1; q.r.rfp=(zfRfSoloPunkte.get(zfRfSchluessel(q.r.u))||0)+N-i; });
    const gleich=zfSrAn()?(a,b)=>a.sim-b.sim:(a,b)=>a.etPlatz-b.etPlatz;   // Gleichstand: Gesamtzeit (SOLO-RANG), sonst Platz dieser Etappe
    mit.sort((a,b)=>b.rfp-a.rfp||gleich(a,b)||a.u.id-b.u.id);
  }
  // NACHLAUF (20.12.): Aufruf am Anfang von stepSpurt (64-02). Hat die Spitze einer Feld-Etappe das Ziel erreicht und ist der Nachlauf (ZF_EL_NACHLAUF_S Anzeige-Sekunden) um, rechnet diese Funktion den Rest
  // der Etappe mit EXAKT denselben Schritten (stepSpurt(dt)) im Hintergrund zu Ende, mit dem Ton aus wie beim Quick-Sim (schnelldurchAktiv). Dasselbe Ergebnis wie ohne: derselbe Schritt, dieselbe Reihenfolge, nur ohne
  // Zeichnen und ohne Wanduhr. Halt, sobald die Etappe zu Ende ist (naechste Etappe gebaut oder `done`); die Etappentafel entsteht dabei wie sonst und haelt danach nach der Wanduhr. Gibt true zurueck, wenn sie gerechnet hat
  // (dann kehrt der aeussere stepSpurt sofort zurueck).
  let zfElInnen=false;
  function zfElNachlauf(dt){
    if(zfElInnen||done||stumm||!zfElAn()||!zfRfSatz[zfRfIdx]||zfRfOhneWarten())return false;
    // Feld-Etappe: die Spitze im Ziel, dann ZF_EL_NACHLAUF_S Anzeige-Sekunden Nachlauf. Zeitfahr-Etappe (der Sieger steht erst am Ende fest): sind alle bis auf die letzten vier im Ziel, ZF_EL_NACHLAUF_TT_S danach.
    const feld=zfRfSatz[zfRfIdx].art==="feld", fertige=[];
    for(const u of LAEUFER)if(u.fertig!=null)fertige.push(u.fertig);
    const k=feld?1:LAEUFER.length-ZF_EL_TT_REST;
    if(fertige.length<k||fertige.length>=LAEUFER.length)return false;
    fertige.sort((a,b)=>a-b);
    if(rennT<fertige[k-1]+(feld?ZF_EL_NACHLAUF_S:ZF_EL_NACHLAUF_TT_S)/ZEIT_DEHNUNG["time-trial"])return false;
    const idx0=zfRfIdx, vor=schnelldurchAktiv;
    zfElInnen=true; schnelldurchAktiv=true;
    try{ let n=0; while(!done&&zfRfIdx===idx0&&n<600000){ stepSpurt(dt); n++; } }
    finally{ schnelldurchAktiv=vor; zfElInnen=false; }
    return true;
  }
  // FELD-SPUR (Kamera-Waechter, nur Lesen): faehrt die erste Etappe der gesetzten Rundfahrt (Messhebel zeitfahrenRundfahrt, Feld-Etappe zuerst) stumm Schritt fuer Schritt, ruft wie das Spiel die Regie
  // (zfRegieSchritt) und zeichnet alle `schritt` Schritte; schreibt je Messbild, wo jeder Laeufer auf dem Schirm steht, in welcher Gruppe er laeuft und was die Kamera zeigt. Aendert nichts am Ergebnis, stellt alle Schalter zurueck.
  function zfFeldLauf(saat,opt){
    opt=opt||{};
    const M=MOTOREN["time-trial"], g0=M.sichern(), koV=ZF_KO_EXPLIZIT, ansV=zfAnsichtQa, weltV=zfIsoWeltQa, schritt=Math.max(1,opt.schritt||6);
    ZF_KO_EXPLIZIT=opt.kontakt===undefined?"neu":opt.kontakt; zfAnsichtQa=null; if(opt.welt!==undefined)zfIsoWeltQa=opt.welt||null;
    zfPaarLog=[]; stumm=!opt.laut;   // opt.laut (B3b, nur Test/Aufnahme): nicht stumm, damit Faeden und Einblender entstehen; die Rechnung bleibt dieselbe
    const gesehen=new Set(), einblender=[];
    const aus={einblender,saat:saat||1337,iso:false,welt:null,feld:false,bildB:W,bildH:H,zeichenFehler:0,fenster:{bruecke:null,trichter:null},bilder:[]};
    let feldBest=null, feldBestN=0;
    try{
      if(M.vorher)M.vorher(); M.bau(saat||1337);
      const w=zfIsoWelt(); aus.iso=zfIso(); aus.welt=w.welt; aus.feld=zfRfGridAn(); aus.weltM=w.L;
      if(w.welt==="hoellenschlund")aus.fenster.bruecke=ZF_KO.bruecke.slice();   // die Bruecke der Rechnung (nur dort gezeichnet)
      if(zfAbAn())aus.fenster.trichter=[0.02,ZF_ABS.fs];   // der Trichter am Start (von sechs auf drei Spuren)
      let g=0,k=0,maxG=0,nAbl=0,nUeb=0,nNah=0,nEng=0;
      while(!done&&g<bahnMaxT()&&zfRfGridAn()){
        stepSpurt(1/60); g+=1/60; k++;
        if(k%schritt)continue;
        try{ zfRegieSchritt(); draw(); }catch(err){ aus.zeichenFehler++; }
        if(opt.laut&&zfRegZ&&zfRegZ.einb&&!gesehen.has(zfRegZ.einb.id)){ gesehen.add(zfRegZ.einb.id); einblender.push({t:+rennT.toFixed(2),art:zfRegZ.einb.art,id:zfRegZ.einb.id,kopf:zfRegZ.einb.kopf,titel:zfRegZ.einb.titel,zeilen:zfRegZ.einb.zeilen}); }
        const kam=zfIsoK, fig=64*zfIsoFigur(), R=zfRfR7Rn.get(LAEUFER), gid=new Map();
        if(R)R.gruppen.forEach((gr,i)=>gr.forEach(u=>gid.set(u,i)));
        const jede=LAEUFER.map(u=>{ const xy=laeuferXY(u), s=zfRfR7W.get(u); return {id:u.id,x:+xy.x.toFixed(1),y:+(xy.y+16).toFixed(1),pos:+u.pos.toFixed(5),st:u.fertig!=null?"ziel":((u.startT||0)>rennT?"warte":"lauf"),g:gid.has(u)?gid.get(u):-1,aus:!!(s&&s.aus&&rennT<s.aus.bis),f:s?+s.f.toFixed(3):1}; });
        aus.bilder.push({t:+rennT.toFixed(3),fig:+fig.toFixed(1),kamera:[+kam.x.toFixed(2),+kam.y.toFixed(2)],einstellung:kam.einstellung,stufe:kam.stufe,kamId:kam.id,ansage:!!kam.ansage,halt:!!zfKontaktHalt(),frei:!!kam.frei,fokus:bahnFokus,regel:zfRegZ?zfRegZ.regel:0,grund:zfRegZ?zfRegZ.grund:"",gruppen:R?R.gruppen.map(q=>q.length):[],laeufer:jede});
        if(R){ for(const q of R.gruppen)maxG=Math.max(maxG,q.length); nAbl=R.nAbl; nUeb=R.nUeber; }
        if(opt.laut){ aus.beziehung=zfBzStand(); if(R&&R.gruppen.length&&Math.max(...R.gruppen.map(q=>q.length))>feldBestN){ feldBestN=Math.max(...R.gruppen.map(q=>q.length)); feldBest=zfRfR7Feld()||null; } } aus.schiri=zfSchiriStand();   // feld: Gruppenleiste der Anzeige (Typ und Beziehung je Fahrer, 20.12.)   // B3b: letzter Stand im laufenden Rennen (nach dem Ziel baut die Rundfahrt schon die naechste Etappe)
        if(R&&rennT>2){ const Lm=zfRfL(); for(const q of R.gruppen)for(let i=0;i<q.length;i++)for(let j=Math.max(0,i-3);j<i;j++){ if(q[i].pos<ZF_RF_R7.sepAb||(q[j].pos-q[i].pos)*Lm>=ZF_RF_R7.sepLaengs)continue; nNah++; if(zfRfR6Abstand(q[j],q[i])[1]<0.48)nEng++; } }
      }
      aus.zaehler={abloesungen:nAbl,ueberholt:nUeb,maxGruppe:maxG,nahePaare:nNah,engePaare:nEng};
      if(!aus.beziehung)aus.beziehung=zfBzStand();
      aus.beziehung.feld=feldBest;   // Gruppenleiste der Anzeige im Bild mit der groessten Gruppe (Typ und Beziehung je Fahrer, 20.12.)
      if(!aus.schiri)aus.schiri=zfSchiriStand();
      aus.marken=zfPaarLog.slice();   // Paar-Marken dieses Laufs (Paar, Abstaende, wie oft gezeichnet)
    } finally { stumm=false; ZF_KO_EXPLIZIT=koV; zfAnsichtQa=ansV; zfIsoWeltQa=weltV; M.zurueck(g0); }
    return aus;
  }

  // ==================== B3b (15.12.): PERSOENLICHKEIT UND BEZIEHUNGEN IM ZEITFAHREN ====================
  // Konzept docs/design/beziehungen-15-12.md Abschnitte 5 (Wirkung) und 6 (Arena), Bau docs/design/beziehungen-b3b-zeitfahren-15-12.md.
  // DATEN: `p.bz` am Spielerobjekt (arena-kader-adapter.ts, nur wenn die Regel spielerBeziehungenRegel gilt): Name -> Wert (-100..+100, gerichtet, nur ab Rivale/Freund). Ohne p.bz (Server-Standard) ist hier ALLES null und
  // jede Stelle, die zfBz* fragt, bleibt bit-gleich. Zustaende nur in WeakMap (je Rennen), kein Math.random(), nichts an Laeufer-Objekten (Fingerabdruck).
  // WIRKUNG (nur Rundfahrt, Feld-Etappe, also hinter dem Stempel zeitfahrenRundfahrt, und nur bei echter Naehe, die die Entscheidung ohnehin pruefte): ein Posten von hoechstens +-0,3 (Rivale/Freund 0,1 bis Erzfeind/Bund 0,3, gleitend)
  //   Mitgehen (hoechstens 2,5 m hinter ihm): Freund und Rivale vorn ziehen eher mit (+Posten);  Abloesung (Naechster hoechstens 2,0 m dahinter): ein Freund hinter mir bekommt die Spitze frueher, ein Rivale spaeter (nie verweigert, Kraft leer gibt ab).
  // PERSOENLICHKEIT (Fuehrungszeit, +-15 %): Beschuetzer und Bollwerk arbeiten laenger vorn, Opportunist und Schleicher geben frueher ab. Nur Feld-Etappe der Rundfahrt.
  // BILD (ueberall im Iso-Zeitfahren, nur Anzeige): Faden zwischen den beiden Figuren (Freund/Bund hellblau #4da3ff, Rivale/Erzfeind rot), Einblender, Persoenlichkeitswort ueber dem Kopf.
  const ZF_BZ=Object.freeze({schwelle:SOZ.schwelle, fadenS:2.6, blendeS:0.45, pause:7, einbPause:5, kontaktMax:2.0, wortMinFh:48});   // wortMinFh: unter dieser Figurhoehe (Totale) kein Persoenlichkeitswort im Etikett und kein Wort im Faden, die Einblender tragen es
  const ZF_BZ_PERS_WORT=Object.freeze({draufgaenger:"Draufgänger",duellant:"Duellant",schleicher:"Schleicher",beschuetzer:"Beschützer",bollwerk:"Bollwerk",opportunist:"Opportunist"});
  const ZF_BZ_FUEHR=Object.freeze({beschuetzer:1.15,bollwerk:1.10,duellant:1.0,draufgaenger:1.0,opportunist:0.9,schleicher:0.85});
  const ZF_BZ_FARBE=SOZ.farbe;   // Sozial-Baustein (20-05)
  let ZF_BZ_QA=null;   // Messhebel beziehungenQa({karte:{Name:{Anderer:Wert}}}|{dicht:true}|{aus:true}|null): setzt die Beziehungen ohne Spielstand (Aufnahme, Test), null = Daten der Spieler
  const zfBzRn=new WeakMap(), zfBzPersW=new WeakMap();
  function zfBzRennen(){ let R=zfBzRn.get(LAEUFER); if(!R){ R={faden:[],ereignisse:[],nr:0,zuletzt:new Map(),letzteEinb:-99,z:{faeden:0,einblender:0}}; zfBzRn.set(LAEUFER,R); } return R; }
  // was a von b haelt (-100..+100, 0 = nichts bekannt); gerichtet
  function zfBzWert(a,b){
    if(ZF_BZ_QA&&ZF_BZ_QA.aus)return 0;
    if(ZF_BZ_QA&&ZF_BZ_QA.dicht)return a===b?0:[45,-45,70,-70][(a.id+2*b.id)%4];   // Aufnahme: jeder haelt von jedem etwas (Freund, Rivale, Bund, Erzfeind im Wechsel nach Startnummer)
    let t=null;
    if(ZF_BZ_QA&&ZF_BZ_QA.karte)t=ZF_BZ_QA.karte[a.n]; else { const p=kontaktSpielerMap.get(a); t=p&&p.bz; }
    const w=t?t[b.n]:0; return typeof w==="number"&&isFinite(w)?w:0;
  }
  // HUD (nur Anzeige, 20.12.): wen aus der eigenen Gruppe haelt u fuer Freund oder Rivale (|Wert| >= Schwelle, in beide Richtungen gelesen wie zfBzMelde)? Leere Liste ohne Beziehungen im Feld.
  function zfBzInGruppe(u,g){
    if(!zfBzDa())return [];
    const l=[];
    for(const o of g){ if(o===u)continue; let w=zfBzWert(u,o); if(Math.abs(w)<ZF_BZ.schwelle)w=zfBzWert(o,u); if(Math.abs(w)<ZF_BZ.schwelle)continue; const st=zfBzStufe(w); l.push({n:o.n,art:st.art,wort:st.wort}); }
    return l;
  }
  // gibt es im Feld ueberhaupt Beziehungen? (einmal je Rennen gerechnet; ohne: jede Funktion hier ist ein Nichts)
  function zfBzDa(){
    const R=zfBzRennen(); if(R.da!==undefined&&R.qa===ZF_BZ_QA)return R.da;
    R.qa=ZF_BZ_QA; R.da=false;
    if(!(ZF_BZ_QA&&ZF_BZ_QA.aus))for(const u of LAEUFER)for(const o of LAEUFER)if(u!==o&&Math.abs(zfBzWert(u,o))>=ZF_BZ.schwelle){ R.da=true; break; }
    return R.da;
  }
  const zfBzWirkt=()=>zfRfGridAn()&&zfBzDa();
  // Posten der Beziehung von a zu b: +0,1..+0,3 (Freund bis Bund), -0,1..-0,3 (Rivale bis Erzfeind), 0 darunter
  const zfBzPosten=(a,b)=>sozPosten(zfBzWert(a,b));   // Sozial-Baustein (20-05)
  const zfBzPostenWirkt=(a,b)=>zfBzWirkt()?zfBzPosten(a,b):0;
  const zfBzMitPosten=(o,u)=>Math.abs(zfBzPostenWirkt(o,u));
  const zfBzStufe=(w)=>sozStufe(w);
  // Posten fuer eine Kontakt-Entscheidung (64-06, 61-13), nur unter dem Stempel sozialBaustein; `absicht` "helfen" | "angreifen". Ohne Stempel 0.
  const zfSoz=(a,b,absicht)=>sozAn()?sozNeigung(zfBzWert(a,b),absicht):0;
  // CHARAKTER UND ANWEISUNGEN (23.12., 20-06): Anweisung des Laeufers (Wahl des Managers aus der Aufstellung, sonst Standard aus der Persoenlichkeit) und ob er hoert. Einmal je Laeufer gesetzt,
  // gewuerfelt aus der Spielsaat (zfRfSaat0, ueber alle Etappen gleich), kein rr(). Ohne Stempel null, dann ist jeder Faktor 1.
  function zfCha(u){
    if(!chaAn())return null;
    let e=chaVon(u); if(e)return e;
    const auf=typeof place!=="undefined"?place[u.n]:null;
    return chaSetzen(u,kontaktSpielerMap.get(u),auf&&auf.d==="time-trial"?auf.anweisung:null,null,zfBzPers(u).key,kernHash(zfRfSaat0,chaNamenZahl(u.n),CHA_ZWECK));
  }
  const zfChaNeig=(u,was)=>{ zfCha(u); return chaNeig(u,was); };
  const zfChaHilfe=(u)=>{ zfCha(u); return chaHilfe(u); };
  const zfChaStoss=(u,ziel)=>{ zfCha(u); return chaStoss(u,ziel); };
  // ist `o` in der Jagd-Anweisung auf `u` und hoert darauf?
  const zfChaJagt=(o,u)=>{ const e=zfCha(o); return !!e&&chaFolgt(o,"jagd")&&e.beute===u; };
  // Vor dem ersten Angriff der Feld-Etappe: Anweisungen setzen und jedem Jaeger seine Beute geben.
  function zfChaEinrichten(R){
    if(R.chaFertig||!chaAn())return; R.chaFertig=true;
    for(const u of LAEUFER)zfCha(u);
    chaBeute(LAEUFER,(u)=>u.seite,(u)=>{ const p=kontaktSpielerMap.get(u); return (p&&p.d&&p.d["time-trial"])||0; },(a,b)=>zfBzWert(a,b));
  }
  // Wer nicht hoert, ruft es einmal je Etappe (nur Anzeige, gestaffelt, damit die Rufe nicht uebereinander stehen).
  function zfChaRufe(aktiv){
    if(!chaAn()||stumm)return;
    for(const u of aktiv){
      const e=chaVon(u); if(!e||e.folgt||e.gerufen||rennT<(u.startT||0)+zfSimVon(1.2+0.7*(u.id%8)))continue;
      if(zfIso()&&!zfSwRuf(u,null,"eigen"))continue;                        // Iso-Welt: Sprechblase an der Figur (64-11), eine zur Zeit; sonst spaeter
      e.gerufen=true;
      schwebe({...laeuferSchwebeXY(u,-34),txt:CHA.ruf,life:2.2,crit:true,_laeufer:u.id});   // Seitenansicht: Schwebetext
      feedEreignis(u.seite,u.n+" ignoriert die Anweisung „"+CHA.wort[e.an]+"“.");
    }
  }
  // Persoenlichkeit des Laeufers (Schluessel und Wort), einmal je Laeufer
  function zfBzPers(u){
    let q=zfBzPersW.get(u); if(q)return q;
    let key="duellant"; try{ key=kontaktProfilEinheit(u).pers||"duellant"; }catch(err){}
    q={key,wort:ZF_BZ_PERS_WORT[key]||"Duellant"}; zfBzPersW.set(u,q); return q;
  }
  // Fuehrungszeit vorn (Faktor auf ZF_RF_R7.fuehrS): Persoenlichkeit des Fuehrenden und seine Beziehung zum Naechsten hinter ihm. Nur Feld-Etappe der Rundfahrt (der Aufrufer steht in zfRfR7Schritt).
  function zfBzFuehrFaktor(front,naechst){
    let f=ZF_BZ_FUEHR[zfBzPers(front).key]||1;
    if(naechst&&zfBzWirkt())f*=1-zfBzPosten(front,naechst);   // Freund hinter ihm (positiv): frueher abgeben; Rivale (negativ): spaeter
    return f;
  }
  // Meldung einer Beziehung im Bild: a handelt gegenueber b (art: mit, jagd, abloesung, hilfe, anschieben, raus, sturz, abprall). Wirkt nur, wenn a von b oder b von a Rivale/Freund haelt.
  // Faden (2,6 Anzeige-s) plus Einblender; je Paar hoechstens alle 7 s, Einblender hoechstens alle 5 s. Nur Anzeige (stumm: nichts).
  // Texte geschlechtsneutral; die Beziehung steht in Klammern dahinter (Sozial-Baustein 20-05).
  const ZF_BZ_TEXT=Object.freeze({
    mit:{freund:(a,b)=>a+" bleibt bei "+b,rivale:(a,b)=>a+" bleibt an "+b+" dran"},
    abloesung:{freund:(a,b)=>a+" gibt früh an "+b+" ab",rivale:(a,b)=>a+" lässt "+b+" warten"},
    hilfe:{freund:(a,b)=>a+" hilft "+b,rivale:(a,b)=>a+" hilft "+b+" trotzdem"},
    anschieben:{freund:(a,b)=>a+" schiebt "+b+" an",rivale:(a,b)=>a+" schiebt "+b+" an"},
    raus:{freund:(a,b)=>a+" tackelt "+b,rivale:(a,b)=>a+" tackelt "+b},
    sturz:{freund:(a,b)=>a+" rempelt "+b+" in die Tiefe",rivale:(a,b)=>a+" rempelt "+b+" in die Tiefe"},
    abprall:{freund:(a,b)=>a+" prallt an "+b+" ab",rivale:(a,b)=>a+" prallt an "+b+" ab"}
  });
  // Was a von b haelt, sonst b von a (wie zfBzMelde); 0 = keine Beziehung ab der Schwelle.
  function zfBzPaarWert(a,b){
    if(!zfBzDa())return 0;
    let w=zfBzWert(a,b); if(Math.abs(w)<ZF_BZ.schwelle)w=zfBzWert(b,a);
    return Math.abs(w)<ZF_BZ.schwelle?0:w;
  }
  // Zusatz fuer die grosse Meldung: " (Freunde)", " (Rivalen)" ... oder leer. Nur Anzeige.
  const zfBzZusatz=(a,b)=>sozZusatz(zfBzPaarWert(a,b));
  function zfBzMelde(a,b,art,mitEinb){
    if(stumm||!a||!b||a===b)return null;
    let w=zfBzWert(a,b); if(Math.abs(w)<ZF_BZ.schwelle)w=zfBzWert(b,a);
    if(Math.abs(w)<ZF_BZ.schwelle)return null;
    const R=zfBzRennen(), st=zfBzStufe(w), key=Math.min(a.id,b.id)*64+Math.max(a.id,b.id), last=R.zuletzt.get(key);
    const frisch=!(last!=null&&rennT-last<zfSimVon(ZF_BZ.pause)&&rennT>=last);
    if(frisch){
      R.zuletzt.set(key,rennT);
      const f={key,a,b,t0:rennT,bis:rennT+zfSimVon(ZF_BZ.fadenS),art:st.art,wort:st.wort,gruppe:sozGruppe(w),stark:Math.abs(w)>=60}, alt=R.faden.findIndex(q=>q.key===key);
      if(alt>=0)R.faden[alt]=f; else R.faden.push(f);
      R.z.faeden++;
      zfSwBeziehung(a,b,art,w);   // 64-11: Freunde rufen, Rivalen spotten (Sprechblase)
    }
    // eigener Einblender nur fuer Kontakte; Angriff, Mitgehen, Nachjagen und Abloesung haben schon einen und bekommen nur die Zeile "Beziehung"
    if(mitEinb&&frisch&&(rennT-R.letzteEinb>=zfSimVon(ZF_BZ.einbPause)||rennT<R.letzteEinb)){
      R.letzteEinb=rennT; R.z.einblender++;
      const tx=ZF_BZ_TEXT[art]||ZF_BZ_TEXT.mit, abstand=Math.abs(a.pos-b.pos)*zfRfL();
      R.ereignisse.push({art:st.art,paar:[a.id,b.id],id:"bz|"+(R.nr++)+"|"+a.id+"|"+b.id,seite:a.seite,n:a.n,kopf:sozGruppe(w),titel:tx[st.art](a.n,b.n)+sozZusatz(w),
        zeilen:[["Typ",zfBzPers(a).wort],["Abstand",abstand.toFixed(1).replace(".",",")+" m"]]});
    }
    return ["Beziehung",sozGruppe(w)];
  }
  // Einblender des Helfens ohne Beziehung (Persoenlichkeit lesbar): art hilfe/anschieben aus 64-06
  function zfBzHilfeEinblender(a,b,art){
    if(stumm||!a||!b)return;
    const R=zfBzRennen();
    if(rennT-R.letzteEinb<zfSimVon(ZF_BZ.einbPause)&&rennT>=R.letzteEinb)return;
    R.letzteEinb=rennT; R.z.einblender++;
    R.ereignisse.push({art:"zz",paar:[a.id,b.id],id:"bz|"+(R.nr++)+"|"+a.id+"|"+b.id,seite:a.seite,n:a.n,kopf:art==="anschieben"?"Anschieben":"Hilfe",titel:a.n+(art==="anschieben"?" schiebt ":" zieht ")+b.n+(art==="anschieben"?" an":" hoch"),
      zeilen:[["Typ",zfBzPers(a).wort],["Abstand",(Math.abs(a.pos-b.pos)*zfRfL()).toFixed(1).replace(".",",")+" m"]]});
  }
  // Kontakt-Meldung aus 64-06 (nur Anzeige): zuerst die Beziehung (Faden, Einblender), sonst bei Hilfe das Persoenlichkeitswort allein.
  function zfBzKontakt(a,b,art){
    if(stumm)return;
    const h=zfKontaktHalt(); if(h&&!((h.a===a&&h.b===b)||(h.a===b&&h.b===a)))return;   // die Kamera zeigt gerade ein anderes Paar: keine Meldung, die Figuren waeren nicht im Bild
    const naeheM=Math.abs(a.pos-b.pos)*zfRfL();
    if(zfBzDa()&&naeheM<=ZF_BZ.kontaktMax&&zfBzMelde(a,b,art,true))return;
    if(art==="hilfe"||art==="anschieben")zfBzHilfeEinblender(a,b,art);
  }
  function zfBzEreignisse(){ const R=zfBzRn.get(LAEUFER); return R?R.ereignisse.splice(0,R.ereignisse.length):[]; }
  // gibt es gerade einen Faden zu zeichnen? (65-02 fragt das, damit die Figuren-Liste auch im einzelnen Zeitfahren gefuehrt wird)
  function zfBzFadenAn(){ const R=zfBzRn.get(LAEUFER); return !!R&&R.faden.length>0; }
  // Faden zeichnen: als duenner Bogen von Brust zu Brust, gestrichelt, wandernd, mit kleinem Wort unter der Mitte. Beide Figuren muessen im Bild sein (Liste l = [Laeufer,x,y,sk,arg]).
  function zfBzZeichnen(l){
    const R=zfBzRn.get(LAEUFER); if(!R||!R.faden.length)return;
    R.faden=R.faden.filter(f=>rennT<f.bis&&rennT>=f.t0-0.001&&f.a.fertig==null&&f.b.fertig==null||false);
    // eine Meldung je Moment: im Kontakt-Halt nur der Faden dieses Paars, sonst nur der neueste Faden
    const kh=zfKontaktHalt(); let liste=R.faden;
    const sp=zfSchiriPaar();   // 61-14: im Urteil des Schiris nur der Faden des Foul-Paars
    if(sp)liste=liste.filter(f=>(f.a===sp.a&&f.b===sp.b)||(f.a===sp.b&&f.b===sp.a));
    else if(kh)liste=liste.filter(f=>(f.a===kh.a&&f.b===kh.b)||(f.a===kh.b&&f.b===kh.a));
    else if(liste.length>1){ const m=Math.max(...liste.map(f=>f.t0)); liste=liste.filter(f=>f.t0===m); }
    for(const f of liste){
      const ea=l.find(e=>e[0]===f.a), eb=l.find(e=>e[0]===f.b); if(!ea||!eb)continue;
      const fh=52.5*ea[3], ax=ea[1], ay=ea[2]-0.5*fh, bx=eb[1], by=eb[2]-0.5*52.5*eb[3];
      const d=Math.hypot(bx-ax,by-ay); if(d>W*0.8)continue;
      if(!zfFreiImBild(ax,ea[2]+0.1*fh,fh)||!zfFreiImBild(bx,eb[2]+0.1*52.5*eb[3],52.5*eb[3]))continue;   // nur wenn beide Figuren frei im Bild stehen (kein Faden ins Leere oder hinter die Rangliste)
      const dt=rennT-f.t0, rest=f.bis-rennT, blende=zfSimVon(ZF_BZ.blendeS), alpha=Math.max(0,Math.min(1,Math.min(dt/blende,rest/blende))), hex=ZF_BZ_FARBE[f.art];
      const lw=Math.max(2,Math.round((f.stark?0.055:0.04)*fh*2)/2), dash=Math.max(4,Math.round(0.1*fh));
      let mx=(ax+bx)/2; const my=(ay+by)/2, hub=0.28*fh+0.15*d, cx=mx, cy=my-hub;   // Bogen ueber die Mitte, auch wenn die Figuren fast aufeinander stehen
      ctx.save(); ctx.globalAlpha=alpha*0.95; ctx.lineCap="round";
      ctx.strokeStyle="rgba(8,10,16,0.6)"; ctx.lineWidth=lw+1.5; ctx.setLineDash([dash,dash*0.8]); ctx.lineDashOffset=-(rennT*zfBzTempoPx(fh));
      ctx.beginPath(); ctx.moveTo(ax,ay); ctx.quadraticCurveTo(cx,cy,bx,by); ctx.stroke();
      ctx.strokeStyle=hex; ctx.lineWidth=lw; ctx.beginPath(); ctx.moveTo(ax,ay); ctx.quadraticCurveTo(cx,cy,bx,by); ctx.stroke(); ctx.setLineDash([]);
      for(const q of [[ax,ay],[bx,by]]){ ctx.fillStyle=hex; ctx.beginPath(); ctx.arc(q[0],q[1],lw*1.4,0,Math.PI*2); ctx.fill(); }
      ctx.restore();
      if(fh<ZF_BZ.wortMinFh)continue;   // Totale: nur der Faden, das Wort steht im Einblender
      ctx.save(); ctx.globalAlpha=alpha*0.95;
      const fs=Math.max(10,Math.round(0.13*fh)), txt=f.gruppe.toUpperCase();
      let ty=my-0.5*hub+fs*0.2;
      if(sp){ const zA=f.a===sp.b; mx=zA?ax:bx; ty=(zA?ay:by)-0.62*fh-fs*0.5; }   // 61-14: im Urteil sitzt das Wort ueber dem Kopf des Ziels (der Betroffene), nicht mitten im Bogen   // Scheitel des Bogens liegt bei my-0.5*hub; das Wort sitzt knapp darunter
      ctx.font="700 "+fs+"px 'Barlow Condensed',sans-serif"; ctx.textAlign="center"; ctx.textBaseline="middle";
      const w=ctx.measureText(txt).width+fs*0.9;
      ctx.fillStyle="rgba(12,14,20,0.82)"; ctx.fillRect(Math.round(mx-w/2),Math.round(ty-fs*0.62),Math.round(w),Math.round(fs*1.24));
      ctx.strokeStyle=hex; ctx.lineWidth=1.5; ctx.strokeRect(Math.round(mx-w/2)+0.5,Math.round(ty-fs*0.62)+0.5,Math.round(w),Math.round(fs*1.24));
      ctx.fillStyle=hex; ctx.fillText(txt,mx,ty+1);
      ctx.restore();
    }
  }
  // KONTAKT-MARKE (Stempel zeitfahrenKontaktNaehe, 20.12., PM-Sichtung: im Pulk war nicht zu erkennen, WER wen trifft): solange die Kamera einen Kontakt haelt, steht unter den beiden Figuren je ein Ring
  // (Akteur warm orange, Ziel weiss) und zwischen ihnen eine duenne Linie am Boden. Nur Anzeige: liest den Halt (zfKontaktHalt), schreibt nur auf die Leinwand. Beide Figuren muessen im Bild stehen.
  const ZF_KO_MARKE_MAX_FIG=1.5, zfKoMarkeAus=new WeakSet();
  function zfKoMarkeZeichnen(l){
    if(!zfKnAn())return;
    const kh=zfKontaktHalt(); if(!kh)return;
    const ea=l.find(e=>e[0]===kh.a), eb=l.find(e=>e[0]===kh.b); if(!ea||!eb)return;
    const fh=52.5*ea[3], ax=ea[1], ay=ea[2]+0.1*fh, bx=eb[1], by=eb[2]+0.1*fh;   // y der Liste liegt etwas ueber dem Standring der Figur: +0,1 Figurenhoehe auf den Boden
    if(!zfFreiImBild(ax,ay,fh)||!zfFreiImBild(bx,by,fh))return;
    // Nur solange die beiden nebeneinander stehen: faellt der Getroffene zurueck, verschwinden Ringe, Linie und Schild (und kommen fuer diesen Kontakt nicht wieder).
    if(zfKoMarkeAus.has(kh))return;
    if(Math.hypot(bx-ax,by-ay)>ZF_KO_MARKE_MAX_FIG*fh){ zfKoMarkeAus.add(kh); return; }
    const rest=kh.bis-rennT, dt=rennT-kh.t0, blende=Math.max(1e-3,zfSimVon(0.25)), alpha=Math.max(0,Math.min(1,Math.min(dt/blende+0.5,rest/blende))), rx=Math.max(14,0.3*fh), ry=rx*0.38, lw=Math.max(2,Math.round(0.05*fh));
    ctx.save(); ctx.globalAlpha=alpha*0.95; ctx.lineCap="round";
    ctx.strokeStyle="rgba(8,10,16,0.55)"; ctx.lineWidth=lw+1.5; ctx.setLineDash([Math.max(3,0.08*fh),Math.max(3,0.08*fh)]); ctx.beginPath(); ctx.moveTo(ax,ay); ctx.lineTo(bx,by); ctx.stroke();
    ctx.strokeStyle="#ffb347"; ctx.lineWidth=lw; ctx.beginPath(); ctx.moveTo(ax,ay); ctx.lineTo(bx,by); ctx.stroke(); ctx.setLineDash([]);
    for(const q of [[ax,ay,"#ffb347"],[bx,by,"#f4f8ff"]]){
      ctx.strokeStyle="rgba(8,10,16,0.6)"; ctx.lineWidth=lw+1.5; ctx.beginPath(); ctx.ellipse(q[0],q[1],rx,ry,0,0,Math.PI*2); ctx.stroke();
      ctx.strokeStyle=q[2]; ctx.lineWidth=lw; ctx.beginPath(); ctx.ellipse(q[0],q[1],rx,ry,0,0,Math.PI*2); ctx.stroke();
    }
    if(kh.a!==kh.b){   // kleines Schild "AKTEUR > ZIEL" ueber der Mitte (die Kuerzel wie an den Namensschildern), auch in der Totale (dort mit Mindestschrift)
      const fs=Math.max(11,Math.round(0.13*fh)), txt=(kernKuerzel(kh.a)+" > "+kernKuerzel(kh.b)).toUpperCase(), mx=(ax+bx)/2, ty=Math.min(ay,by)-0.95*fh;
      ctx.font="700 "+fs+"px 'Barlow Condensed',sans-serif"; ctx.textAlign="center"; ctx.textBaseline="middle";
      const w=ctx.measureText(txt).width+fs*0.9;
      ctx.fillStyle="rgba(12,14,20,0.82)"; ctx.fillRect(Math.round(mx-w/2),Math.round(ty-fs*0.62),Math.round(w),Math.round(fs*1.24));
      ctx.strokeStyle="#ffb347"; ctx.lineWidth=1.5; ctx.strokeRect(Math.round(mx-w/2)+0.5,Math.round(ty-fs*0.62)+0.5,Math.round(w),Math.round(fs*1.24));
      ctx.fillStyle="#f4f8ff"; ctx.fillText(txt,mx,ty+1);
    }
    ctx.restore();
  }
  // PAAR-MARKE (20.12., Chris-Regel "Akteur und Ziel zusammen im Bild"): solange eine Paar-Karte steht (Support: Anschieben/Hilfe; Regie-Einblender: Abloesung, Windschatten am Hinterrad, Nachjagen, Beziehung/Hilfe mit Paar),
  // liegt ein Ring um die Fuesse der beiden gemeinten Figuren, ein Band verbindet sie, und ein Schild nennt "AKTEUR > ZIEL" und das Wort der Karte. Das Schild sucht sich einen freien Platz (zuerst unter den Fuessen, dann tiefer oder seitlich, zuletzt ueber den Koepfen), damit es keinem Namensschild, keinem Kopf und der Karte in die Quere kommt.
  // Nur Anzeige: liest Karte und Laeuferorte, schreibt nichts in Laeufer oder Rechnung (Fingerabdruck gleich). Im Kontakt-Halt mit Stempel zeichnet schon zfKoMarkeZeichnen dasselbe Paar: dann keine zweite Marke.
  // Rueckweg-Hebel: Messhebel zfPaarMarke(false) (Sonde in 64-06); ohne Hebel immer an.
  let zfPaarMarkeQa=null, zfPaarLog=[];
  const ZF_PAAR_FARBE=Object.freeze({hilfe:"#7ee2a8",anschieben:"#7ee2a8",abloesung:"#8ec5ff",wind:"#8ec5ff",jagd:"#ff9a7a",zz:"#7ee2a8"});
  const ZF_PAAR=Object.freeze({maxFig:2.0, blendeS:0.25});
  function zfPaarKarten(){
    if(zfPaarMarkeQa===false)return [];
    const r=[], find=(id)=>LAEUFER.find(u=>u.id===id);
    const K=typeof zfSupK!=="undefined"?zfSupK:null;
    if(K&&K.eintrag&&K.eintrag.bis==null&&rennT<K.bis&&LAEUFER.includes(K.a)&&LAEUFER.includes(K.b))
      r.push({key:"sup|"+K.eintrag.t+"|"+K.a.id+"|"+K.b.id,a:K.a,b:K.b,t0:K.eintrag.t,bis:K.bis,art:K.art,farbe:ZF_PAAR_FARBE[K.art],wort:K.art==="hilfe"?"hilft":"schiebt an"});
    const E=zfRegZ&&zfRegZ.einb;
    const meldung=typeof document!=="undefined"&&!!document.querySelector("[data-zf-meldung]");   // die HUD blendet den Regie-Einblender aus, solange eine Meldung der Engine steht (ArenaHudErlebnis): dann auch keine Marke
    if(E&&!meldung&&rennT<E.bis&&(E.markePaar||E.paar)){
      const ids=E.markePaar||E.paar, a=find(ids[0]), b=find(ids[1]);
      // Ablösung, Windschatten und Jagd weichen einem neueren Anschieben oder Helfen derselben Läufer
      if(a&&b&&a!==b&&!r.some(q=>(q.a===a&&q.b===b)||(q.a===b&&q.b===a))&&!(E.markeWort&&(zfEtikVerdraengt(a)||zfEtikVerdraengt(b)))){   // ein Schild je Paar
        if(E.pmT0==null)E.pmT0=rennT;
        const wind=E.markeWort==="im Windschatten", abl=E.markeWort==="löst ab", jagd=E.markeWort==="jagt";
        r.push({key:"reg|"+E.id,a,b,t0:E.pmT0,bis:E.bis,art:abl?"abloesung":wind?"wind":jagd?"jagd":E.art,farbe:abl?ZF_PAAR_FARBE.abloesung:wind?ZF_PAAR_FARBE.wind:jagd?ZF_PAAR_FARBE.jagd:(ZF_BZ_FARBE[E.art]||ZF_PAAR_FARBE.zz),
          text:E.markeText||null,wort:E.markeWort||(E.kopf==="Anschieben"?"schiebt an":E.kopf==="Hilfe"?"zieht hoch":(E.kopf||"").toLowerCase())});
      }
    }
    return r;
  }
  const zfPaarMarkeSteht=()=>zfPaarKarten().length>0;
  function zfPaarMarkeZeichnen(l){
    const kh=zfKnAn()?zfKontaktHalt():null;
    for(const k of zfPaarKarten()){
      if(kh&&((kh.a===k.a&&kh.b===k.b)||(kh.a===k.b&&kh.b===k.a)))continue;   // Kontakt-Marke zeichnet dasselbe schon
      if(zfZrNahFrisch(k.a)||zfZrNahFrisch(k.b))continue;   // der Zuruf hat Vorrang
      const ea=l.find(e=>e[0]===k.a), eb=l.find(e=>e[0]===k.b);
      const fh0=ea?52.5*ea[3]:0;
      let eintrag=zfPaarLog.find(q=>q.key===k.key);
      if(!eintrag){ eintrag={key:k.key,art:k.art,akteur:k.a.n,ziel:k.b.n,t:+rennT.toFixed(3),bis:null,gezeichnet:0,nie:0,maxBildFig:0,maxBodenM:0,maxRechnungM:0}; zfPaarLog.push(eintrag); }
      eintrag.bis=+k.bis.toFixed(3);
      const fa=zfRfAn()?zfRfFuss(k.a):null, fb=zfRfAn()?zfRfFuss(k.b):null;
      if(fa&&fb)eintrag.maxBodenM=Math.max(eintrag.maxBodenM,+Math.hypot(fa[0]-fb[0],fa[1]-fb[1]).toFixed(2));
      eintrag.maxRechnungM=Math.max(eintrag.maxRechnungM,+(Math.abs(k.a.pos-k.b.pos)*zfRfL()).toFixed(2));
      if(!ea||!eb){ eintrag.nie++; continue; }
      const fh=fh0, ax=ea[1], ay=ea[2]+0.1*fh, bx=eb[1], by=eb[2]+0.1*fh;
      if(!zfFreiImBild(ax,ay,fh)||!zfFreiImBild(bx,by,fh)){ eintrag.nie++; continue; }   // nur wenn beide frei im Bild stehen (nicht hinter Rangliste oder Karten)
      const d=Math.hypot(bx-ax,by-ay)/fh; eintrag.maxBildFig=Math.max(eintrag.maxBildFig,+d.toFixed(2));
      if(d>ZF_PAAR.maxFig){ eintrag.nie++; continue; }   // zu weit auseinander: kein Band ueber das halbe Bild
      eintrag.gezeichnet++;
      const rest=k.bis-rennT, dt=rennT-k.t0, blende=Math.max(1e-3,zfSimVon(ZF_PAAR.blendeS)), alpha=Math.max(0,Math.min(1,Math.min(dt/blende+0.5,rest/blende)));
      const rx=Math.max(18,0.4*fh), ry=rx*0.4, lw=Math.max(3,Math.round(0.06*fh)), hex=k.farbe||"#cfe3ff";   // groesser und dicker als der Teamring unter der Figur, damit die Marke sich davon abhebt
      ctx.save(); ctx.globalAlpha=alpha*0.95; ctx.lineCap="round";
      ctx.strokeStyle="rgba(8,10,16,0.55)"; ctx.lineWidth=lw+1.5; ctx.setLineDash([Math.max(3,0.08*fh),Math.max(3,0.08*fh)]); ctx.beginPath(); ctx.moveTo(ax,ay); ctx.lineTo(bx,by); ctx.stroke();
      ctx.strokeStyle=hex; ctx.lineWidth=lw; ctx.beginPath(); ctx.moveTo(ax,ay); ctx.lineTo(bx,by); ctx.stroke(); ctx.setLineDash([]);
      for(const q of [[ax,ay,hex],[bx,by,"#f4f8ff"]]){
        ctx.strokeStyle="rgba(8,10,16,0.6)"; ctx.lineWidth=lw+1.5; ctx.beginPath(); ctx.ellipse(q[0],q[1],rx,ry,0,0,Math.PI*2); ctx.stroke();
        ctx.strokeStyle=q[2]; ctx.lineWidth=lw; ctx.beginPath(); ctx.ellipse(q[0],q[1],rx,ry,0,0,Math.PI*2); ctx.stroke();
      }
      {   // Schild (Kuerzel wie an den Namensschildern, dazu das Wort der Karte): Platzsuche, damit es keinem Namensschild in die Quere kommt
        const fs=Math.max(11,Math.round(0.13*fh)), txt=k.text||((kernKuerzel(k.a)+" > "+kernKuerzel(k.b)).toUpperCase()+" · "+k.wort), mx=(ax+bx)/2;
        ctx.font="700 "+fs+"px 'Barlow Condensed',sans-serif"; ctx.textAlign="center"; ctx.textBaseline="middle";
        const w=Math.round(ctx.measureText(txt).width+fs*0.9), h=Math.round(fs*1.24), unten=Math.max(ay,by), oben=Math.min(ay,by);
        // Namensschilder aller Figuren im Bild (geschaetzt: mittig unter dem Fuss, etwa 0,08 bis 0,42 Figurenhoehen tief, 0,3 breit je Seite)
        const namen=l.map(e=>{ const f=52.5*e[3]; return {l:e[1]-0.3*f,r:e[1]+0.3*f,o:e[2]+0.08*f,u:e[2]+0.42*f}; });
        const treffer=(cx,cy)=>{ let n=0; for(const r of namen)if(cx+w/2>r.l&&cx-w/2<r.r&&cy+h/2>r.o&&cy-h/2<r.u)n++; return n; };
        const kand=[]; for(const dy of [0.5,0.78,1.06,1.34])for(const dx of [0,-1,1]) kand.push([mx+dx*(0.35*fh+w/2),unten+dy*fh]);
        for(const dy of [1.2,1.5])for(const dx of [0,-1,1]) kand.push([mx+dx*(0.35*fh+w/2),oben-dy*fh]);   // zuletzt ueber den Koepfen
        let best=null;
        for(const c of kand){
          if(c[0]-w/2<2||c[0]+w/2>W-2||c[1]-h/2<2||c[1]+h/2>H-2)continue;
          const n=treffer(c[0],c[1]); if(!best||n<best.n){ best={x:c[0],y:c[1],n}; if(n===0)break; }
        }
        if(!best)best={x:Math.min(W-w/2-2,Math.max(w/2+2,mx)),y:Math.min(H-h/2-2,unten+0.5*fh),n:9};
        const tx=best.x, ty=best.y;
        if(Math.abs(ty-unten)>0.62*fh||Math.abs(tx-mx)>w*0.2){   // weit vom Paar weg: duenne Haltelinie zur Bandmitte
          ctx.strokeStyle=hex; ctx.lineWidth=1.5; ctx.globalAlpha*=0.8; ctx.beginPath(); ctx.moveTo(tx,ty+(ty<unten?h/2:-h/2)); ctx.lineTo(mx,(ay+by)/2); ctx.stroke(); ctx.globalAlpha/=0.8;
        }
        ctx.fillStyle="rgba(12,14,20,0.96)"; ctx.fillRect(Math.round(tx-w/2),Math.round(ty-h/2),w,h);
        ctx.strokeStyle=hex; ctx.lineWidth=1.5; ctx.strokeRect(Math.round(tx-w/2)+0.5,Math.round(ty-h/2)+0.5,w,h);
        ctx.fillStyle="#f4f8ff"; ctx.fillText(txt,tx,ty+1);
      }
      ctx.restore();
    }
  }
  const zfBzTempoPx=(fh)=>fh*0.9;
  // Lesesonde (Abnahme und Test): Beziehungen im Feld je Paar mit Wert, Posten und Stufe, laufende Faeden, Zaehler; schreibt nichts
  function zfBzStand(){
    const R=zfBzRn.get(LAEUFER), paare=[];
    for(const u of LAEUFER)for(const o of LAEUFER){ if(u===o)continue; const w=zfBzWert(u,o); if(Math.abs(w)<ZF_BZ.schwelle)continue; paare.push({von:u.n,zu:o.n,wert:w,stufe:zfBzStufe(w).wort,posten:+zfBzPosten(u,o).toFixed(3)}); }
    return {da:zfBzDa(),wirkt:zfBzWirkt(),paare,faden:R?R.faden.map(f=>({a:f.a.n,b:f.b.n,art:f.art,wort:f.wort,t0:+f.t0.toFixed(2),bis:+f.bis.toFixed(2)})):[],zaehler:R?{...R.z}:null,
      pers:LAEUFER.map(u=>({id:u.id,n:u.n,pers:zfBzPers(u).key,fuehrFaktor:ZF_BZ_FUEHR[zfBzPers(u).key]||1}))};
  }

  // ==================== ETAPPEN-PROFIL (19.12.): jede Etappe der Rundfahrt belohnt andere Faehigkeiten ====================
  // Anlass (Chris 19.12.): in allen drei Rennen enden die Platzierungen exakt gleich, obwohl die Etappen von der Beschaffenheit her verschieden sein sollen. Befund (PR #2580): alle Etappen lesen
  // dasselbe Rezept (BAHN_ART["time-trial"].rezept), der Streckentyp (61-11) verschiebt nur Kosten; rho Etappe 1 zu 2 = 0,95, Top 3 gleich. NUR in der Rundfahrt UND mit Umschlag-Feld
  // `formatByDisciplineId.zeitfahrenEtappenProfil` ("neu", Stempel zeitfahrenEtappenProfil, lib/resolve/zeitfahren-etappen-profil.ts); ohne beides ist zfEpAn() falsch, spurtWerte (62-07) liest das
  // Basisrezept und jede Zahl bleibt bit-gleich (Fingerabdruck). Kein rr(), kein neues Feld am Laeufer: die Wirkung geht allein ueber die acht Subskill-Mischungen (u.ANTRITT, u.ENDTEMPO, ...).
  // TABELLE: je Streckentyp und Subskill, wie viele Gewichtspunkte von einem Attribut zum anderen wandern (ZF_EP_ROH, Summe je Subskill und Typ 0). Danach wird der Mittelwert ueber die 9 Etappen
  // der drei Saetze (ZF_EP_ZAEHLER: flach 3, Kopfstein 2, bergig 2, Dirt 1, Klassik 1) abgezogen: im Durchschnitt vieler Spiele bleibt jedes Attribut so schwer wie in der Matrix (Pflicht aus CLAUDE.md,
  // "die Matrixgewichte muessen in der Mechanik ankommen"), nur die einzelne Etappe kippt. Health hat im Zeitfahren Matrixgewicht 0 und kommt darum nicht vor; es werden nur Attribute verschoben, die im Basisrezept des Subskills schon stehen (sonst waere der Mittelwert-Abgleich nur mit negativen Gewichten moeglich).
  const ZF_EP_ZAEHLER=Object.freeze({flach:3,kopfstein:2,bergig:2,dirt:1,klassisch:1});
  const ZF_EP_ROH=Object.freeze({
    // flach: Tempo und Sprint (Speed, Power) tragen, Linie und Gespuer zaehlen weniger
    flach:Object.freeze({
      ANTRITT:{speed:9,power:-4,dexterity:-3,awareness:-2}, ENDTEMPO:{speed:8,stamina:-4,intelligence:-3,dexterity:-1},
      TECHNIK:{intelligence:6,dexterity:-2,awareness:-4}, WENDIGKEIT:{speed:6,dexterity:-3,awareness:-3},
      STEHEN:{stamina:0,intelligence:2,awareness:-1,dexterity:-1}, WUCHT:{torment:-4,dexterity:2,awareness:2},
      ROBUST:{awareness:-2,dexterity:-2,stamina:2,intelligence:2}, GESPUER:{dexterity:-4,awareness:4}}),
    // bergig: Ausdauer und Kraft (Stamina, Power), Tempo allein hilft am Berg wenig
    bergig:Object.freeze({
      ANTRITT:{speed:-14,power:12,dexterity:4,awareness:-2}, ENDTEMPO:{speed:-14,stamina:18,intelligence:-6,dexterity:2},
      TECHNIK:{intelligence:-8,dexterity:4,awareness:4}, WENDIGKEIT:{speed:4,dexterity:-2,awareness:-2},
      STEHEN:{stamina:5,intelligence:-3,awareness:-3,dexterity:-2,torment:3}, WUCHT:{torment:8,dexterity:-4,awareness:-4},
      ROBUST:{stamina:6,intelligence:-6,awareness:2,dexterity:-2}, GESPUER:{dexterity:2,awareness:-2}}),
    // Kopfstein: Fahrsicherheit und Linie (Dexterity, Awareness), Speed kostet auf den Steinen
    kopfstein:Object.freeze({
      ANTRITT:{speed:-10,power:-2,dexterity:10,awareness:2}, ENDTEMPO:{speed:-6,stamina:-2,intelligence:0,dexterity:8},
      TECHNIK:{intelligence:-6,dexterity:8,awareness:-2}, WENDIGKEIT:{speed:-4,dexterity:6,awareness:-2},
      STEHEN:{stamina:0,intelligence:-4,awareness:3,dexterity:2,torment:-1}, WUCHT:{torment:-2,dexterity:4,awareness:-2},
      ROBUST:{dexterity:12,awareness:2,stamina:-6,intelligence:-8}, GESPUER:{dexterity:4,awareness:-4}}),
    // Dirt: Gespuer und Wille (Dexterity, Torment) und Puste (Stamina), der lockere Pfad zehrt
    dirt:Object.freeze({
      ANTRITT:{speed:-6,power:8,dexterity:0,awareness:-2}, ENDTEMPO:{speed:-6,stamina:8,intelligence:-6,dexterity:4},
      TECHNIK:{intelligence:-4,dexterity:2,awareness:2}, WENDIGKEIT:{speed:-4,dexterity:0,awareness:4},
      STEHEN:{stamina:3,intelligence:-3,awareness:-1,dexterity:-1,torment:2}, WUCHT:{torment:8,dexterity:-4,awareness:-4},
      ROBUST:{awareness:2,dexterity:-2,stamina:4,intelligence:-4}, GESPUER:{dexterity:2,awareness:-2}}),
    klassisch:Object.freeze({})
  });
  const ZF_EP_TYPFAKTOR=Object.freeze({flach:2.4,kopfstein:2.4,bergig:1.7,dirt:2.6,klassisch:1});   // Wie stark die Tabellenzeilen des Typs wirken (gemessen, s. Doku); die Mittelwert-Abgleichung kommt danach
  // ART der Etappe (zweite Achse): das Zeitfahren (allein gegen die Uhr, Einteilung und Kopf) und die Feld-Etappen (Massenstart, Position, Antritt) lesen die Subskills anders; so enden auch zwei Etappen
  // desselben Streckentyps (z. B. Zeitfahren flach und Feld flach im Satz "Klassiker") nicht gleich. Gleiche Abgleichung: 3 von 9 Etappen sind Zeitfahren, 6 Feld.
  const ZF_EP_ART_ZAEHLER=Object.freeze({zeitfahren:3,feld:6});
  const ZF_EP_ART_ROH=Object.freeze({
    zeitfahren:Object.freeze({
      ANTRITT:{speed:-4,power:-3,dexterity:5,awareness:2}, ENDTEMPO:{speed:-2,stamina:3,intelligence:2,dexterity:-3},
      STEHEN:{stamina:2,intelligence:6,awareness:-4,dexterity:-4}, GESPUER:{dexterity:4,awareness:-4}}),
    feld:Object.freeze({})
  });
  const ZF_EP_ART_FAKTOR=Object.freeze({zeitfahren:3,feld:1});
  const ZF_EP_STAERKE=1.3;   // Faktor auf alle Delta-Zahlen (1 = Tabellen wie geschrieben); Messhebel ZF_EP_STAERKE_QA
  let ZF_EP_STAERKE_QA=null, ZF_EP_DELTA=null, ZF_EP_DELTA_ST=null;
  // Abgleichung: Delta[schluessel][subskill][attribut] = faktor*roh - Mittelwert ueber die Etappen der Saetze (gewichtet mit zaehler). Im Mittel vieler Spiele ist jedes Delta 0.
  function zfEpAbgleich(roh,zaehler,faktor,st){
    const ks=Object.keys(zaehler), summeN=ks.reduce((a,k)=>a+zaehler[k],0), mittel={}, d={};
    for(const k of ks)for(const sk of Object.keys(roh[k]))for(const at of Object.keys(roh[k][sk])){
      mittel[sk]=mittel[sk]||{}; mittel[sk][at]=(mittel[sk][at]||0)+zaehler[k]*faktor[k]*roh[k][sk][at]/summeN;
    }
    for(const k of ks){
      d[k]={};
      for(const sk of Object.keys(mittel)){
        d[k][sk]={};
        for(const at of Object.keys(mittel[sk]))d[k][sk][at]=st*(faktor[k]*((roh[k][sk]||{})[at]||0)-mittel[sk][at]);
      }
    }
    return d;
  }
  // Ergebnis {typ:{...}, art:{...}}; einmal gerechnet, bei geaenderter Staerke (Messhebel) neu.
  function zfEpDelta(){
    const st=ZF_EP_STAERKE_QA!=null?ZF_EP_STAERKE_QA:ZF_EP_STAERKE;
    if(ZF_EP_DELTA&&ZF_EP_DELTA_ST===st)return ZF_EP_DELTA;
    ZF_EP_DELTA_ST=st;
    return (ZF_EP_DELTA={typ:zfEpAbgleich(ZF_EP_ROH,ZF_EP_ZAEHLER,ZF_EP_TYPFAKTOR,st),art:zfEpAbgleich(ZF_EP_ART_ROH,ZF_EP_ART_ZAEHLER,ZF_EP_ART_FAKTOR,st)});
  }
  const zfEpAn=()=>zfRfAn()&&zfEpFlag;
  // Das Rezept der laufenden Etappe: Basis + Delta des Streckentyps + Delta der Art (nie unter 0); Subskills ohne Delta bleiben das Basisobjekt. Aufruf nur aus spurtWerte (62-07).
  function zfEpRezept(R){
    const e=zfRfSatz&&zfRfSatz[zfRfIdx]; if(!e)return R;
    const D=zfEpDelta(), teile=[D.typ[e.typ],D.art[e.art]];
    const o={...R};
    for(const dt of teile){
      if(!dt)continue;
      for(const sk of Object.keys(dt)){
        if(!R[sk])continue;
        const m={...o[sk]};
        for(const at of Object.keys(dt[sk]))m[at]=(m[at]||0)+dt[sk][at];
        o[sk]=m;
      }
    }
    for(const sk of Object.keys(o))if(o[sk]!==R[sk])for(const at of Object.keys(o[sk]))if(o[sk][at]<0)o[sk][at]=0;
    return o;
  }
