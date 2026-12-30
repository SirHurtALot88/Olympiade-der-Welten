  // ==================== DIRTY-SPORT-BAUSTEIN (27.12.): STOSSEN, RANGELN, DUELL, BESCHUETZEN ====================
  // Einmal gebaut, fuer alle Disziplinen. Anschluss (sechs Fragen): docs/regeln/dirty-sport.md. Zahlen und Woerter stehen NUR hier; das Bild dazu in 20-08.
  // SPIELER SUCHEN DIE KONFRONTATION SELBST (Chris 27.12.): jeder hat eine STREITLUST aus Persoenlichkeit und Eigenschaften (kein neuer Wert). Er sucht Streit und laeuft zum
  // Gegner, nimmt an, weicht aus oder fluechtet hinter einen Beschuetzer. Der Kern WUENSCHT nur "hin" oder "weg" (dsWunsch); LAUFEN muss die Disziplin, und wer laeuft, arbeitet
  // nicht. Er bewegt NIE selbst eine Figur und ein Stoss passiert nur, wenn beide in Rechnung UND Bild wirklich nebeneinander stehen. Kosten der Szenen sagt er der Disziplin.
  // Eigener Zufallsstrom (nie rr(), nie Math.random()); der Zustand lebt im Objekt `d` je Spiel, nichts an Laeufer-/Spielerobjekten; Pruegeln gibt nie Punkte.
  // KOENNEN ist getrennt von WOLLEN (Gesamtkonzept Teil 4, 4 und 5): vier DRECK-EIGNUNGEN aus den vorhandenen Attributen `p.a` entscheiden, wer gewinnt (Zuschlagen gegen
  // Einstecken, Tricksen gegen Beschuetzen); STREITLUST, SKRUPEL (Fairness) und BEHERRSCHUNG (Disziplin, Professionalitaet) entscheiden, was einer tut.
  // Liest nur vorhandene Werte: Attribute `p.a`, kontaktProfil (20-02), Beziehungen `p.bz` (20-05), Persoenlichkeit `p.cw` und Anweisungen (20-06). Kein neuer Wert zum Pflegen.
  // STEMPEL: aktiv nur unter `formatByDisciplineId.dirtySport==="neu"` (lib/resolve/dirty-sport.ts, vorerst aus, `OLY_DIRTY_SPORT`).
  const DS=Object.freeze({
    nahM:2.0,            // echte Naehe (Disziplin darf enger: Zeitfahren 1,4)
    rufM:6.0,            // so weit laeuft ein Beschuetzer los
    anlaufS:4,           // nach so vielen Sekunden gibt er auf
    wartenS:10,          // so lange schwelt ein Duell, das auf die freie Buehne wartet
    wahlS:1.0,           // so oft ueberlegt jeder neu, ob er Streit sucht oder ihm ausweicht
    jagdS:6,             // so lange verfolgt einer seinen Gegner, dann laesst er ab
    ausweichS:3,         // so lange dauert ein Ausweichen
    ausweichM:3.0, hinterM:1.2,
    sichtM:12,           // weiter weg sucht keiner Streit
    // STREITLUST, eine gemeinsame Antwort auf „ist er streitlustig?“ (Konzept 4c). Die Gewichte sind ein noch nicht erprobter STARTWERT, nur hier aendern.
    streitlust:Object.freeze({grund:50, kb:0.35, agg:0.6, aw:0.25, ner:0.1}),
    lust:Object.freeze({suchen:60, meidet:40, breite:5, jeWahl:0.4, leerlauf:12, leerlaufHalbwertS:60}),
    angeschlagenS:8,     // so lange nach einer Szene gilt einer als angeschlagen (Beute fuer Opportunisten)
    erholungS:8,         // nach einer Szene ist die Lust erst langsam wieder da
    spannung:Object.freeze({stoss:22, klau:26, freund:30, spott:15, knapp:12, foul:30, rivaleStart:0.5, halbwertS:25, nachSzene:0.25}),
    stufe:Object.freeze({rangelei:35, duell:68}),
    haeufigkeit:Object.freeze({normal:1, selten:0.35, "sehr-selten":0.12}),
    duellBremse:0.7,     // weiche Bremse: jedes schon geschlagene Duell macht das naechste unwahrscheinlicher
    tackling:Object.freeze({dauerS:1.3, benommenS:1.6, stolperS:0.9}),
    rangelei:Object.freeze({dauerS:Object.freeze([3,5]), benommenS:1.5}),
    // Jeder Schlag ist ein Takt: ausholen, treffen (nach `treffS`), zurueckweichen, Pause. Abwechselnd, der Anfaenger beginnt, gerade Anzahl (jeder gleich oft).
    duell:Object.freeze({dauerS:Object.freeze([8,15]), vorlaufS:0.6, schlagS:1.7, animS:1.15, treffS:0.55, verlust:Object.freeze([0.1,0.2]), benommenS:4, knapp:0.15, treffGrund:0.45, treffKoennen:0.5,
      ausholM:0.22, ausfallM:0.55, zurueckM:0.4}),
    fitGewicht:24, fitKraft:0.35,   // Haken `c.fit`: voll gegen leer = 24 Punkte Vorteil, ein Ausgelaugter startet das Duell bei 65 %
    buehneM:4.0,         // so viel Platz bleibt um ein Duell: dort beginnt nichts Neues, wer da steht, geht zur Seite und schaut zu
    // SCHIRI ALS FIGUR (nur Anzeige): so schnell laeuft er, so weit neben den Suender stellt er sich, so lange zeigt er, so lange schaut er weg.
    schiriFigur:Object.freeze({tempo:4.0, nebenM:1.2, anlaufS:6, zeigtS:1.6, wegS:2.2}),
    // DRECK-EIGNUNGEN (vier Balken im Profil). Die Eignungsmatrix der Disziplinen bleibt davon unberuehrt.
    eignung:Object.freeze({
      zuschlagen:Object.freeze({power:0.45, torment:0.35, dexterity:0.20}),
      einstecken:Object.freeze({health:0.45, will:0.30, stamina:0.25}),
      tricksen:Object.freeze({dexterity:0.40, intelligence:0.35, awareness:0.25}),
      beschuetzen:Object.freeze({awareness:0.35, health:0.35, determination:0.30})
    }),
    // SKRUPEL aus Fairness: bis `ohne` greift einer in die Trickkiste, ab `mit` spielt er sauber; dazwischen fliessend (Mitte, Breite). `bonus` = wie viel ein dreckiger Stoss besser sitzt.
    skrupel:Object.freeze({ohne:40, mit:60, mitte:35, breite:8, max:0.5, bonus:6, raubeinHilft:0.6}),
    // SCHIRI: er sieht gut die Haelfte; wen er schon ermahnt oder verwarnt hat, hat er im Blick.
    schiri:Object.freeze({sieht:0.55, imBlick:0.2}),
    trickS:1.2,
    // AUSWEICHEN (28.12., Chris: "er muss nicht alles wegtanken"): erst bemerken (Awareness, von hinten viel schwerer), dann je nach Koennen zur Seite oder davon. STARTWERTE.
    weich:Object.freeze({merkGrund:0.6, merkJeAw:1/80, merkMin:0.15, merkMax:0.9, hinten:0.35, angeschlagen:0.6,
      weichGrund:0.45, weichMin:0.1, weichMax:0.65, fluchtAb:18, fluchtGrund:0.5, fluchtMax:0.7, stolperS:1.2, szeneS:2.6, pusteAbS:0.6, pusteFehlgriff:0.15, pusteWeicht:0.05, pusteFlucht:0.07}),
    abschirmenS:2.4,
    schutzFrueh:0.7,         // wie oft ein Beschuetzer schon beim Anlauf des Gegners losgeht
    hilfeS:2.4,
    verliererAufschlag:1.2,  // der Verlierer zahlt nur ein wenig mehr
    abbruchFaktor:1.5,       // weiter als nahM mal so viel auseinander: die Szene bricht ab
    // FRUST (Gesamtkonzept Teil 4, Abschnitt 12): je Spieler, gegen den Lauf der Dinge. Waechst durch `dsFrustMelde`, kuehlt von allein. STARTWERTE.
    // `stufen`: ab so viel Frust 1 Abwinken, 2 Ausbruch, 3 Alleingang/Rempler (nur Vulkan), 4 Aufgeben (nur Vulkan, nur im letzten Fuenftel). `eigener`: ab so viel darf er gegen einen eigenen Mann.
    frust:Object.freeze({halbwertS:45, stufen:Object.freeze([25,55,75,95]), eigener:70, abwinkPauseS:10, ungepfiffen:35})
  });
  // Wie oft die Disziplin Streit zulaesst: ein Wort aus DS.haeufigkeit oder eine eigene Zahl (1 = normal).
  const dsHaeufig=(c)=>typeof c.haeufigkeit==="number"?c.haeufigkeit:(DS.haeufigkeit[c.haeufigkeit]??1);
  // STREIT KOSTET ZEIT (28.12., lib/resolve/streit-zeit.ts): neue Regel fuers Wettessen; ohne Feld bleibt alles wie vorher.
  let STZ_EXPLIZIT=null;   // Messhebel window.__arena.streitZeit(true|false|null)
  function stzAn(){ if(STZ_EXPLIZIT!=null)return STZ_EXPLIZIT; const f=(typeof echterKader!=="undefined")&&echterKader&&echterKader.formatByDisciplineId; return !!f&&f.streitZeit==="neu"; }
  function dsAn(){ const f=(typeof echterKader!=="undefined")&&echterKader&&echterKader.formatByDisciplineId; return !!f&&f.dirtySport==="neu"; }
  // NEUES SPIEL. `c` ist der Stecker der Disziplin:
  //   saat, ort(u) -> {x,y} in Metern (Rechnung), bild(u) -> {x,y} in Metern (gezeigt, Standard = ort), frei(u) -> darf er gerade handeln,
  //   nutzen(a,b) -> -1..1 (was es A bringt, B jetzt zu stoeren, abzueglich dessen, was A dabei verpasst), gegenwehr(b,a) -> -1..1 (optional), vorrang(a,b) -> bool (optional),
  //   kosten(u,{art,sek,verloren}), erlaubt(art,a,b) oder {tackling:false,...}, haeufigkeit, nahM, rufM, bonus(u,art) -> Lage-Vorteil auf eine Dreck-Eignung,
  //   duellKarten "anfaenger"|"beide"|"keine", sehChance(u,sorte) -> 0..1 (Schiri), melde(ereignis), schiri(vorfall), muede(u) -> 0..1, fit(u) -> 0..1 (1 = frisch; wer weniger hat, trifft schlechter und geht mit weniger Kraft ins Duell; fehlt der Haken, aendert sich nichts),
  //   angeschlagen(u), abgelenkt(u) -> bool, sichtM, ereignis(e) (s. dsEreignis),
  //   schiriOrt {x,y} = Stammplatz der Schiri-Figur (ohne ihn gibt es nur die Schildchen), blutig(u) -> true: seine "tod"-Bilder haben eingebackenes Blut
  //   (data/generated/figuren-eingebackenes-blut.json), er bekommt statt Liegen eine andere Bewegung,
  //   urteil({u,gegen,sorte,grund,gewirkt,abstandM}) -> "gelb"|"zeit"|"rot"|"ermahnung"|null: ersetzt den eigenen Schiri (vorhandener Schiri-Kern der Disziplin),
  //   foul(art,a,b,{dreckig}) -> null|"dreckig"|"heimlich"|"krass": was hier ein Foul ist, dauer {tackling,rangelei,duell,abschirmen,hilfe} in Sekunden (Zahl oder [von,bis]),
  //   rangeleiAb (ab so viel Spannung wird aus einem Stoss, gegen den sich einer wehrt, eine Rangelei), duellAb (ab so viel wird aus einer Rangelei ein Duell), duellLust (wie gern sie dann weitermachen), schutzFrueh (0..1),
  //   buehneM (Platz um ein Duell, Standard DS.buehneM), bleibt(u) -> true: er bleibt an seiner Sache und muss nicht weichen,
  //   strafeS(karte) -> Sekunden, die eine Strafe das eigene Team kostet, vomPlatz(u) -> bool, spielAnteil() -> 0..1 (fuer "Aufgeben"), ausbruch(e)
  //   (alles ausser saat, ort und frei ist optional). `dt` in dsTakt sind ZUSCHAUERSEKUNDEN.
  function dsNeu(c){
    let s=(normalisiereSaat(c.saat)^0x44535054)>>>0;
    const rr=()=>{ s=(s+0x6D2B79F5)>>>0; let z=s; z=Math.imul(z^(z>>>15),z|1); z^=z+Math.imul(z^(z>>>7),z|61); return ((z^(z>>>14))>>>0)/4294967296; };
    const so=c.schiriOrt;
    return dsLetzte={c, rr, t:0, frustAn:c.frust??dsFrustAn(), abwinks:0, aufbauSeiten:new Set(), patzer:new Map(), begegnungen:[], gesten:[], figuren:new Map(), spannung:new Map(), szenen:[], helfer:[], wuensche:new Map(), wartend:[], protokoll:[], ereignisse:[], zeichen:[], nachbild:null, nr:0, duelle:0, karten:[], verhindert:[], ausbrueche:[], ausbruchSeiten:new Set(),
      schiriF:so?{x:so.x, y:so.y, art:"frei", t:0, ziel:null, karte:null, offen:[], blick:null, geht:false}:null};
  }
  // Spieler anmelden: `p` = Rohdaten (tp/tn/cw/bz, Persoenlichkeit), `seite` = Teamkennung.
  function dsFigur(d,u,{name,seite,p,eig}){
    const roh=p||{};
    const nr=d.figuren.size, profil=kontaktProfil(roh), w=(k)=>chaWert(roh,k);
    const reizbar=50+0.4*(w("EHR")-50)-0.45*(profil.di-50)-0.3*(w("NER")-50)+0.25*(w("AGG")-50);
    const reaktion=w("TEA")>=60&&w("FUE")>=55&&w("NER")>=50?"antreiber":reizbar>=55&&w("TEA")<50?"vulkan":reizbar<50&&w("NER")<40?"stiller":"dazwischen";
    d.figuren.set(u,{u,nr,name,seite,p:roh,eig:eig??u.eig??0,aufgegeben:false,alleingang:false,wutBis:-1e9,profil,lust:dsStreitlust(roh,profil),leerlauf:0,frust:0,frustGrund:null,frustWegen:null,stufe:0,abwinkBis:0,wahl:(nr%5)*DS.wahlS/5,benommenBis:0,liegt:false,letzte:-1e9,gelb:0,zeit:0,raus:false,
      ermahnt:0, trickBis:-1e9, trickZu:null, reizbar, reaktion,
      z:{tackling:0,getackelt:0,dreckig:0,trick:0,rangelei:0,duell:0,duellSieg:0,geschuetzt:0,geholfen:0,ermahnt:0,gelb:0,zeitstrafe:0,rot:0,sek:0,gesucht:0,gewichen:0,anlaufS:0,ausweichS:0}});
  }
  // STREITLUST auf einer Skala um 50: Kontaktbereitschaft, Aggressivitaet (wie im Profil), Ausweichneigung, Nervenstaerke. Ohne `cw` zaehlt 50.
  function dsStreitlust(p,pr){
    const G=DS.streitlust, q=pr||kontaktProfil(p);
    return G.grund+G.kb*(q.kb-50)+G.agg*(chaWert(p,"AGG")-50)-G.aw*(q.aw-50)+G.ner*(chaWert(p,"NER")-50);
  }
  const dsOpportunist=(f)=>f.profil.pers==="opportunist";
  // DRECK-EIGNUNG "zuschlagen" | "einstecken" | "tricksen" | "beschuetzen", 1..100 aus den Attributen. Ohne Attribut-Bogen zaehlt 50.
  function dsEignung(p,art){
    const G=DS.eignung[art], a=p&&p.a;
    let summe=0, gewicht=0;
    for(const k in G){ const v=a?a[k]:null; if(typeof v==="number"&&isFinite(v)){ summe+=G[k]*v; gewicht+=G[k]; } }
    return gewicht>0?summe/gewicht:50;
  }
  // Dasselbe fuer eine angemeldete Figur, plus Lage-Vorteil der Disziplin (`c.bonus`, z. B. Stand am Hang).
  const dsWert=(d,u,art)=>dsEignung(dsVon(d,u).p,art)+(d.c.bonus?d.c.bonus(u,art):0);
  const dsSkrupel=(f)=>chaWert(f.p,"FAI");
  // Wie leicht einer in die Trickkiste greift (0..1), fliessend.
  const dsDreckLust=(f)=>1/(1+Math.exp((dsSkrupel(f)-DS.skrupel.mitte)/DS.skrupel.breite));
  const dsBeherrschung=(f)=>(f.profil.di+chaWert(f.p,"PRO"))/2;
  // Was gezeigte Karten und Ermahnungen bremsen: wer sich im Griff hat, haelt inne; wer nicht, legt nach.
  const dsStrafLast=(f)=>(f.gelb+f.zeit+0.5*f.ermahnt)*(dsBeherrschung(f)/50);
  // WAS FUER EINER (fuer Anzeige und Texte; im Spiel entscheidet fliessend die Zahl).
  function dsTyp(d,u){
    const f=dsVon(d,u);
    if(dsOpportunist(f))return "gelegenheit";
    const skrupel=dsSkrupel(f), ohne=skrupel<=DS.skrupel.ohne, mit=skrupel>=DS.skrupel.mit;
    if(f.lust>=DS.lust.suchen)return ohne?"dreckskerl":mit?"raubein":"streithahn";
    if(ohne)return "schlitzohr";
    if(f.lust<=DS.lust.meidet)return "ausweicher";
    return f.profil.schutz?"beschuetzer":mit?"sportsmann":"sportler";
  }
  // Angeschlagen oder abgelenkt: frisch aus einer Szene, oder die Disziplin sagt es.
  function dsAngeschlagen(d,u){
    const f=dsVon(d,u);
    return d.t-f.letzte<DS.angeschlagenS||!!(d.c.angeschlagen&&d.c.angeschlagen(u))||!!(d.c.abgelenkt&&d.c.abgelenkt(u));
  }
  // WEICHE BREMSE: jeder erfolglose Versuch nimmt Lust, sie kommt langsam wieder.
  const dsLeerlauf=(d,u)=>{ const f=dsVon(d,u); if(f)f.leerlauf+=1; };
  const dsVon=(d,u)=>d.figuren.get(u)||null;
  const dsAbstand=(o,a,b)=>{ const x=o(a), y=o(b); return Math.hypot(x.x-y.x,x.y-y.y); };
  // NAEHE: in Rechnung UND Bild. Ohne sie passiert nichts.
  function dsAbstandM(d,a,b){ return Math.max(dsAbstand(d.c.ort,a,b), d.c.bild?dsAbstand(d.c.bild,a,b):0); }
  function dsNah(d,a,b){ return dsAbstandM(d,a,b)<=(d.c.nahM??DS.nahM); }
  function dsErlaubt(d,art,a,b){
    const e=d.c.erlaubt;
    if(typeof e==="function")return e(art,a,b)!==false;
    return !e||e[art]!==false;
  }
  const dsSzeneVon=(d,u)=>d.szenen.find(s=>s.a===u||s.b===u)||null;
  const dsHelferVon=(d,u)=>d.helfer.find(h=>h.u===u)||null;
  const dsBenommen=(d,u)=>{ const f=dsVon(d,u); return f?(f.aufgegeben?99:Math.max(0,f.benommenBis-d.t)):0; };
  const dsRaus=(d,u)=>!!(dsVon(d,u)||{}).raus;
  // Gebunden = er kann gerade nichts Neues anfangen (Szene, unterwegs als Beschuetzer, benommen, vom Platz). Wer nur sucht oder ausweicht (dsWunsch), ist NICHT gebunden.
  function dsGebunden(d,u){ return !!(dsSzeneVon(d,u)||dsHelferVon(d,u)||dsBenommen(d,u)>0||dsRaus(d,u)); }
  // DIE BUEHNE: um ein laufendes Duell bleibt Platz (DS.buehneM). Wer dort steht und nicht mitmacht, faengt nichts an und wird nicht angegangen.
  function dsDuellMitte(d,s){ const a=d.c.ort(s.a), b=d.c.ort(s.b); return {x:(a.x+b.x)/2, y:(a.y+b.y)/2}; }
  const dsBuehneM=(d)=>d.c.buehneM??DS.buehneM;
  // Wer an seiner Sache bleibt (`c.bleibt`), muss nicht weichen und gafft nicht; Neues anfangen darf er am Duell trotzdem nicht.
  const dsBleibt=(d,u)=>!!(d.c.bleibt&&d.c.bleibt(u));
  function dsNaheBuehne(d,u){
    const g=dsGross(d); if(!g||g.a===u||g.b===u)return false;
    const m=dsDuellMitte(d,g), o=d.c.ort(u);
    return Math.hypot(o.x-m.x,o.y-m.y)<dsBuehneM(d);
  }
  const dsBereit=(d,u)=>!dsGebunden(d,u)&&d.c.frei(u)!==false&&!dsNaheBuehne(d,u);
  // Was die beiden voneinander halten (-100..+100, der schlechtere Blick zaehlt).
  function dsHaltung(A,B){ return Math.min(sozWertVon(A.p,B.name),sozWertVon(B.p,A.name)); }
  // SPANNUNG je Gegnerpaar: startet mit der Beziehung, steigt mit Anlaessen (weich Richtung 100), kuehlt zum Start zurueck.
  function dsPaar(d,a,b){
    const A=dsVon(d,a), B=dsVon(d,b), k=A.nr<B.nr?A.nr+":"+B.nr:B.nr+":"+A.nr;
    let e=d.spannung.get(k);
    if(!e){ const start=Math.max(0,-dsHaltung(A,B))*DS.spannung.rivaleStart; e={wert:start,start,jagden:0}; d.spannung.set(k,e); }
    return e;
  }
  const dsSpannung=(d,a,b)=>dsPaar(d,a,b).wert;
  // Anlass (auch von der Disziplin: "klau", "spott", "knapp", "foul"): `menge` 0..1 skaliert.
  function dsReiz(d,art,a,b,menge=1){
    if(!dsVon(d,a)||!dsVon(d,b))return 0;
    const e=dsPaar(d,a,b), plus=(DS.spannung[art]||0)*menge;
    e.wert+=plus*(1-e.wert/100);
    return e.wert;
  }
  // WER GEWINNT: Aussicht von A gegen B. Stoss: Zuschlagen gegen Einstecken. Trick: Tricksen gegen Beschuetzen. Rangelei und Duell: beide teilen aus und stecken ein.
  function dsChance(d,a,b,art){
    let diff;
    if(art==="trick")diff=dsWert(d,a,"tricksen")-dsWert(d,b,"beschuetzen");
    else if(art==="tackling")diff=dsWert(d,a,"zuschlagen")-dsWert(d,b,"einstecken");
    else diff=(dsWert(d,a,"zuschlagen")+dsWert(d,a,"einstecken")-dsWert(d,b,"zuschlagen")-dsWert(d,b,"einstecken"))/2;
    if(art!=="trick"&&d.c.fit)diff+=(d.c.fit(a)-d.c.fit(b))*DS.fitGewicht;
    return 1/(1+Math.exp(-diff/12));
  }
  // WILL ER? lage = "angriff" | "gegenwehr" | "schutz". Nutzen, Charakter, Beziehung, Anweisung, Risiko einer Karte; keine Verbote, nur Gewichte.
  function dsWille(d,a,b,lage){
    const A=dsVon(d,a), B=dsVon(d,b), pr=A.profil, c=d.c;
    const nutzen=lage==="angriff"?(c.nutzen?c.nutzen(a,b):0):lage==="gegenwehr"?(c.gegenwehr?c.gegenwehr(a,b):0.3):0.3;
    let z=-1.4+2.2*nutzen+dsSpannung(d,a,b)/28+3*sozNeigung(sozWertVon(A.p,B.name),"angreifen");
    if(chaVon(a))z+=2*Math.log(Math.max(0.1,chaNeig(a,lage==="schutz"?"schuetzen":"angreifen")));
    if(lage==="schutz"){
      // Freunde im Stich lassen? Teamgeist, Loyalitaet (Freundschaft steckt schon oben) und wie gut er aufpassen kann.
      z+=(chaWert(A.p,"TEA")-50)/30+(chaWert(A.p,"LOY")-50)/40+(dsWert(d,a,"beschuetzen")-50)/60+(pr.schutz?1.4:-0.4)+(A.lust-50)/60;
    } else {
      z+=(A.lust-50)/(lage==="angriff"?12:20)-(pr.di-50)/45-0.8*dsStrafLast(A)-0.5*A.leerlauf;
    }
    if(lage==="gegenwehr"&&pr.revanche)z+=0.8;
    if(lage==="angriff"){ const aus=dsChance(d,a,b,"tackling"); if(aus<pr.pMin)z-=4*(pr.pMin-aus); }
    let p=1/(1+Math.exp(-z));
    if(lage==="angriff")p*=dsHaeufig(c)*(1-Math.exp(-(d.t-A.letzte)/DS.erholungS));
    return p;
  }
  function dsMelde(d,art,a,b,text,extra){
    const A=a!=null?dsVon(d,a):null, B=b!=null?dsVon(d,b):null;
    const e={t:d.t, art, a:A&&A.name, b:B&&B.name, ua:a, ub:b, text, ...(extra||{})};
    d.protokoll.push(e);
    if(d.c.melde)d.c.melde(e);
    return e;
  }
  function dsKosten(d,u,art,sek,verloren){
    const f=dsVon(d,u); if(!f)return;
    const s=sek*(verloren?DS.verliererAufschlag:1);
    f.z.sek+=s;
    if(d.c.kosten)d.c.kosten(u,{art,sek:s,verloren:!!verloren});
  }
  // VERHINDERTE LEISTUNG (Impact-Rating, Teil 4, Abschnitt 11): je Vorgang ein Eintrag. Der Kern rechnet keine Punkte; die Disziplin bewertet `sek` mit dem erwartbaren
  // Ertrag des Opfers. art: "stoerung" (Opfer verlor Zeit), "schutz" (Stoerung abgewehrt), "strafe" (das eigene Team verlor Zeit).
  function dsVerhindert(d,art,taeter,opfer,sek,abgewehrtVon,folge){
    const n=(u)=>u!=null?dsVon(d,u).name:null;
    d.verhindert.push({t:+d.t.toFixed(2), art, taeter:n(taeter), opfer:n(opfer), sek:sek!=null?+sek.toFixed(2):null, abgewehrtVon:n(abgewehrtVon), folge:folge||null});
  }
  // EINSATZ-PP (29.12., lib/resolve/einsatz-pp.ts): wer im zuletzt gebauten Spiel wie oft gelungen gestoert, beschuetzt oder dazwischengegangen ist. Reine Nachlese fuer die
  // Runner (kein rr(), keine Wertung); die App entscheidet mit ihrem Stempel, ob daraus PP werden. Lesen VERBRAUCHT (dsLetzte=null), damit kein Spiel das naechste erbt.
  function dsEinsatzListe(d){
    const z=new Map(), plus=(n)=>{ if(n)z.set(n,(z.get(n)||0)+1); };
    if(d){
      for(const v of d.verhindert)if(v.art!=="strafe")plus(v.art==="schutz"?v.abgewehrtVon:v.taeter);
      // Speed-Schach bucht seine Szenen nur als Ereignis (ohne `verhindert`): gelungen zaehlt fuer den Stoerer, abgewehrt bzw. beruhigt fuer den Helfer.
      if(String(d.c&&d.c.saat).startsWith("schach-ds|"))for(const e of d.ereignisse){
        if(e.art==="trick"&&e.ausgang==="gelungen")plus(e.wer); else if(e.retter)plus(e.retter);
      }
    }
    return [...z].map(([name,n])=>({name,n}));
  }
  // Karten je Figur, aus den Zaehlern von `dsKarte` (gilt auch, wo die Disziplin ihren eigenen Schiri hat). VOR `__olyEinsatzLesen` lesen, verbraucht nichts.
  if(typeof window!=="undefined")window.__olyDsKartenLesen=()=>{ const l=[]; if(dsLetzte)for(const f of dsLetzte.figuren.values())if(f.z.gelb||f.z.zeitstrafe||f.z.rot)l.push({name:f.name, gelb:f.z.gelb, zeit:f.z.zeitstrafe, rot:f.z.rot}); if(dsLetzte&&dsLetzte.bstGemeldet)for(const n of dsLetzte.bstGemeldet)l.push({name:n, beutel:1}); return l; };
  if(typeof window!=="undefined")window.__olyEinsatzLesen=()=>{ const l=dsEinsatzListe(dsLetzte); dsLetzte=null; return l; };
  // EREIGNIS NACH AUSSEN: jede Szene meldet, wer gegen wen, wer wen gerettet hat und wie es ausging (Namen). Daraus werden SPAETER Beziehungen gebucht (besser oder
  // schlechter); der Kern bucht nichts und kennt dafuer keine Zahlen. Felder: art, wer (fing an), gegen, retter, gerettet, sieger, ausgang, fair, dreckig, nachgetreten.
  function dsEreignis(d,art,wer,gegen,e={}){
    const n=(u)=>u!=null?dsVon(d,u).name:null;
    const eintrag={t:+d.t.toFixed(2), art, wer:n(wer), gegen:n(gegen), retter:n(e.retter), gerettet:n(e.gerettet), sieger:n(e.sieger),
      ausgang:e.ausgang||null, fair:!!e.fair, dreckig:!!e.dreckig, nachgetreten:!!e.nachgetreten,
      abstandM:e.abstandM!=null?+e.abstandM.toFixed(2):wer!=null&&gegen!=null?+dsAbstandM(d,wer,gegen).toFixed(2):null,
      eigenes:wer!=null&&gegen!=null&&dsVon(d,wer).seite===dsVon(d,gegen).seite, grund:e.grund||null, stufe:e.stufe||null};
    d.ereignisse.push(eintrag);
    if(d.c.ereignis)d.c.ereignis(eintrag);
    return eintrag;
  }
  // SCHIRI. Vier Sorten Taten: HART (Schubser, Rempler, Rangelei um den Platz) gehoert zum Sport und wird nie gepfiffen; DRECKIG erst Ermahnung, dann Gelb; HEIMLICH Gelb, hat es
  // gewirkt Zeitstrafe; KRASS Rot und Sperre. Zweite Verwarnung = Zeitstrafe, zweite Zeitstrafe = Platzverweis. Rueckfrage der Disziplin: `c.schiri(vorfall)`.
  const DS_KARTE_WORT=Object.freeze({ermahnung:"Ermahnung", verwarnung:"Gelb", zeitstrafe:"Zeitstrafe", platzverweis:"Rot"});
  function dsZeichen(d,u,text,farbe){ d.zeichen=d.zeichen.filter(x=>x.u!==u&&x.bis>d.t); d.zeichen.push({u,text,farbe,bis:d.t+2.4}); }
  const DS_ZEICHEN=Object.freeze({ermahnung:["ERMAHNT","#e9dfc8",null], verwarnung:["GELB","#ffd21f","gelb"], zeitstrafe:["ZEITSTRAFE","#ff9a3d","gelb"], platzverweis:["ROT","#e5484d","rot"]});
  // Mit Schiri-Figur sieht man das Schildchen erst, wenn er bei ihm steht; ohne sie sofort. Die Wertung der Karte gilt immer sofort.
  function dsKarteZeigen(d,u,k){ if(d.schiriF)d.schiriF.offen.push({u,k}); else dsZeichen(d,u,DS_ZEICHEN[k][0],DS_ZEICHEN[k][1]); }
  // Die Schiri-Figur ist reine Anzeige (kein Zufall, keine Wirkung): sie geht zum Suender, zeigt, oder schaut sichtbar woandershin.
  function dsSchiriTakt(d,dt){
    const r=d.schiriF; if(!r)return;
    const F=DS.schiriFigur, heim=d.c.schiriOrt;
    const gehe=(z)=>{ const dx=z.x-r.x, dy=z.y-r.y, l=Math.hypot(dx,dy); if(l<=0.05){ r.geht=false; return true; } const k=Math.min(1,F.tempo*dt/l); r.x+=dx*k; r.y+=dy*k; r.geht=true; return false; };
    r.t+=dt;
    if((r.art==="frei"||r.art==="weg")&&r.offen.length){ const n=r.offen.shift(); r.art="hin"; r.t=0; r.ziel=n.u; r.karte=n.k; }
    if(r.art==="hin"||r.art==="zeigt"){
      // Er stellt sich daneben und bleibt dran, auch wenn der andere weiterlaeuft; gezeigt wird erst, wenn er wirklich bei ihm ist.
      const o=d.c.ort(r.ziel), seite=(r.x-r.y)>=(o.x-o.y)?1:-1, h=F.nebenM*0.707;
      r.blick={x:o.x,y:o.y};
      const da=gehe({x:o.x+seite*h, y:o.y-seite*h});
      if(r.art==="hin"){
        if(da||r.t>F.anlaufS){ r.art="zeigt"; r.t=0; r.geht=false; dsZeichen(d,r.ziel,DS_ZEICHEN[r.karte][0],DS_ZEICHEN[r.karte][1]); }
      } else if(r.t>F.zeigtS){ r.art="frei"; r.t=0; }
    } else if(r.art==="weg"){
      r.geht=false;
      if(r.t>F.wegS){ r.art="frei"; r.t=0; }
    } else {
      const g=dsGross(d), m=g?dsDuellMitte(d,g):null;
      let z=heim;
      // Beim Duell schaut er von der Seite zu (im Raute-Bild quer = Richtung (1,-1)), auf der Seite, auf der er schon ist.
      if(m){ const seite=(r.x-r.y)>=(m.x-m.y)?1:-1, h=Math.max(1.5,dsBuehneM(d)-0.6)*0.707; z={x:m.x+seite*h, y:m.y-seite*h}; }
      gehe(z);
      r.blick=m;
    }
  }
  // Was die Disziplin vom Schiri zeichnet (Figur `__schiri`): {x,y, pose:"walk"|"steh"|"pfiff"|"karte"|"wegschauen", prog, blick:{x,y}|null, karte:"gelb"|"rot"|null} oder null.
  function dsSchiri(d){
    const r=d.schiriF; if(!r)return null;
    const zeigt=r.art==="zeigt", karte=zeigt?DS_ZEICHEN[r.karte][2]:null;
    const pose=r.art==="weg"?"wegschauen":zeigt?(karte?"karte":"pfiff"):r.geht?"walk":"steh";
    // Bei der Ermahnung nur die Pfeife zum Mund, bei der Karte den Arm ganz hoch.
    const prog=zeigt?Math.min(karte?1:0.35,r.t/0.45):0;
    return {x:r.x, y:r.y, pose, prog, blick:r.blick, karte:karte&&prog>=0.85?karte:null};
  }
  const DS_KARTE_LISTE=Object.freeze({verwarnung:"gelb", zeitstrafe:"zeit", platzverweis:"rot"});
  const DS_KARTE_VON=Object.freeze({gelb:"verwarnung", zeit:"zeitstrafe", rot:"platzverweis", ermahnung:"ermahnung", verwarnung:"verwarnung", zeitstrafe:"zeitstrafe", platzverweis:"platzverweis"});
  // `fest`: die Karte steht so (Schiri der Disziplin, Streit im eigenen Team), sonst zaehlen wir selbst hoch: 2. Verwarnung = Zeitstrafe, 2. Zeitstrafe = Platzverweis.
  function dsKarte(d,u,karte,grund,gegen,extra,fest){
    const f=dsVon(d,u); if(!f||f.raus)return null;
    let k=karte;
    if(!fest){
      if(k==="ermahnung"&&(f.ermahnt>=1||f.gelb>=1||f.zeit>=1))k="verwarnung";
      if(k==="verwarnung"&&f.gelb>=1)k="zeitstrafe";
      if(k==="zeitstrafe"&&f.zeit>=1)k="platzverweis";
    }
    const vorfall={t:d.t, art:grund, karte:k, wer:u, gegen, name:f.name, ...(extra||{})};
    // Die Disziplin darf eine Strafe verweigern (`c.schiri` -> false, z. B. zu wenige Spieler): dann bleibt es bei der Ermahnung.
    if(d.c.schiri&&d.c.schiri(vorfall)===false&&k!=="ermahnung")k="ermahnung";
    if(k==="ermahnung"){ f.ermahnt++; f.z.ermahnt++; }
    else if(k==="verwarnung"){ f.gelb++; f.z.gelb++; }
    else if(k==="zeitstrafe"){ f.zeit++; f.z.zeitstrafe++; }
    else { f.raus=true; f.z.rot++; }
    if(k!=="ermahnung"){
      if(!d.c.urteil)d.karten.push({art:DS_KARTE_LISTE[k], a:f.name, b:gegen!=null?dsVon(d,gegen).name:null, vorfall:grund});
      if(k!=="verwarnung")dsVerhindert(d,"strafe",u,null,d.c.strafeS?d.c.strafeS(k):null,null,k);
    }
    dsKarteZeigen(d,u,k);
    return k;
  }
  // Der Schiri der Disziplin, wenn sie einen hat: null = keine Karte.
  function dsFremdUrteil(d,u,sorte,gegen,grund,gewirkt){
    return DS_KARTE_VON[d.c.urteil({u,gegen,sorte,grund,gewirkt:!!gewirkt,abstandM:dsAbstandM(d,u,gegen)})]||null;
  }
  // BESTECHUNG (lib/resolve/bestechung-spieltag.ts): `formatByDisciplineId.bestechung.faelle` = [{d,n,a,w}]. Nur Faelle der laufenden Disziplin; ohne Umschlag null
  // und alles rechnet Zeichen fuer Zeichen wie vorher (kein rr(), eigener Wurf). Gilt auch fuer TDM, Zeitfahren, Climbing-Mauersturm und die Buehnen-Note.
  const BESTECH=Object.freeze({
    uebersehen:0.6,   // so oft schaut der gekaufte Schiri bei einem Pfiff gegen die bestochene Seite doch weg
    sicht:0.4,        // Faktor auf die Sehschaerfe der namentlichen Schiris (TDM, Zeitfahren)
    note:1.03,        // Showcase und Eiskunstlauf: Punktrichter, hoechstens 3 % auf die Leistung
    nachladen:0.75,   // Mauersturm: der eigene Werfer greift frueher zum naechsten Stein
    // So oft pfeift der gekaufte Schiri den ersten Grenzfall des Gegners sicher; ohne Eintrag immer. In TDM, Zeitfahren und Speed-Schach brachte "immer" weit mehr Gegnerkarten als in Hockey und Football.
    grenz:Object.freeze({tdm:0.1,"time-trial":0.15,"speed-schach":0.1})
  });
  const BESTECH_NOTE=new Set(["showcase","eiskunstlauf"]);
  function bestechFaelle(){
    if(typeof echterKader==="undefined")return [];   // Kern allein (Uebungsszene, Tests): ohne Motor keine Bestechung
    const b=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.bestechung;
    return b&&b.faelle?b.faelle.filter(f=>f.d===disc):[];
  }
  // Seite -> Fall, aus Figuren mit `name`/`n` und `seite`/`side`. `aktiv` = schon vor dem Anpfiff gekauft, `grenz` = der erste Grenzfall des Gegners steht noch aus.
  function bestechSeiten(leute,saat){
    const faelle=bestechFaelle(), aus=new Map();
    if(!faelle.length)return aus;
    const p=BESTECH.grenz[disc];
    for(const u of leute){
      const n=u.name??u.n, f=faelle.find(x=>x.n===n);
      if(f)aus.set(u.seite??u.side,{n, a:f.a, aktiv:f.w!=="im-spiel", grenz:f.a==="wirkt"&&(p===undefined||tdmSchWurf(saat,"bestechung-grenz|"+n)<p)});
    }
    return aus;
  }
  const DS_HAERTER=Object.freeze({ermahnung:"verwarnung", verwarnung:"zeitstrafe", zeitstrafe:"platzverweis", platzverweis:"platzverweis"});
  // Was der gekaufte Schiri aus dem Urteil macht. `karte` = sein ehrliches Urteil (oder null).
  function dsBestochen(d,u,sorte,gewirkt,karte){
    if(!d.bst){ d.bst=bestechSeiten(d.figuren.values(),d.c.saat); d.bstGemeldet=new Set(); }
    if(!d.bst.size||BESTECH_NOTE.has(disc))return karte;
    const f=dsVon(d,u), eigen=d.bst.get(f.seite);
    if(eigen&&!eigen.aktiv){
      // IM SPIEL: der Beutel wandert erst, wenn der Schiri gegen ihn pfeift (er steht dann bei ihm). Ohne Pfiff verfaellt der Fall.
      if(karte&&eigen.n===f.name){
        eigen.aktiv=true; d.bstGemeldet.add(eigen.n);
        return eigen.a==="wirkt"?"ermahnung":eigen.a==="auffliegt"?DS_HAERTER[karte]:karte;
      }
    } else if(eigen&&eigen.a==="wirkt"){
      return karte&&tdmSchWurf(d.c.saat,"bestechung|"+d.t.toFixed(2)+"|"+f.name)<BESTECH.uebersehen?null:karte;
    }
    for(const [seite,b] of d.bst){
      if(seite===f.seite||!b.aktiv||!b.grenz)continue;
      b.grenz=false;
      return karte||(sorte==="krass"?"platzverweis":sorte==="heimlich"?(gewirkt?"zeitstrafe":"verwarnung"):"ermahnung");
    }
    return karte;
  }
  // Hat er es gesehen, und was folgt? sorte "dreckig" | "heimlich" | "krass". Uebersehen heisst nicht vergessen: Spannung und Frust steigen so oder so.
  function dsUrteil(d,u,sorte,gegen,{grund,gewirkt}={}){
    const f=dsVon(d,u), G=dsVon(d,gegen);
    dsReiz(d,"foul",u,gegen);
    let karte=null;
    if(d.c.urteil)karte=dsFremdUrteil(d,u,sorte,gegen,grund||sorte,gewirkt);
    else {
      const sieht=Math.min(1,(d.c.sehChance?d.c.sehChance(u,sorte):DS.schiri.sieht)+(f.ermahnt||f.gelb?DS.schiri.imBlick:0));
      if(d.rr()<sieht)karte=sorte==="krass"?"platzverweis":sorte==="heimlich"?(gewirkt?"zeitstrafe":"verwarnung"):"ermahnung";
    }
    karte=dsBestochen(d,u,sorte,gewirkt,karte);
    if(!karte){
      const r=d.schiriF;
      if(r&&r.art==="frei"&&!r.offen.length){ const o=d.c.ort(u); r.art="weg"; r.t=0; r.geht=false; r.blick={x:2*r.x-o.x, y:2*r.y-o.y}; }
      dsFrustMelde(d,gegen,DS.frust.ungepfiffen,"nicht-gepfiffen",u);
      dsMelde(d,"uebersehen",u,gegen,"Der Schiri hat nichts gesehen."+(sorte==="heimlich"?"":" "+G.name+" schon."));
      return null;
    }
    const k=dsKarte(d,u,karte,grund||sorte,gegen,sorte==="krass"?{sperre:true}:null,!!d.c.urteil);
    if(k)dsMelde(d,"karte",u,gegen,(k==="ermahnung"?"Der Schiri ermahnt "+f.name:DS_KARTE_WORT[k]+" für "+f.name)+".",{karte:k,nachDuell:grund==="nachtreten"});
    return k;
  }
  // FRUST MELDEN (jede Disziplin, `menge` rund 10..40): `grund` z. B. "allein", "nicht-gepfiffen", "patzer", "selbst", "knapp"; `wegen` = wer ihn ausgeloest hat (darf ein Mitspieler sein).
  function dsFrustMelde(d,u,menge,grund,wegen){
    const f=dsVon(d,u); if(!f||f.raus)return 0;
    f.frust+=Math.max(0,menge)*Math.max(0.2,f.reizbar/50)*(d.frustAn?dsFrustFaktor(d,f,wegen)*(d.c.frustFaktor??1):1)*(1-f.frust/100);
    f.frustGrund=grund||null; f.frustWegen=wegen!=null?wegen:null;
    return f.frust;
  }
  // Wann der Frust sichtbar wird. Der Kern schreibt mit (`d.ausbrueche`, Ereignis "ausbruch"); was einer dann tut, steht in 20-09 (nur mit der Frust-Regel).
  function dsFrustTakt(d,dt){
    const G=DS.frust, kuehl=Math.pow(0.5,dt/G.halbwertS);
    for(const f of d.figuren.values()){
      f.frust*=kuehl;
      if(f.frust<G.stufen[0]){ f.stufe=0; continue; }
      if(f.raus)continue;
      let stufe=f.frust>=G.stufen[1]?2:1;
      if(f.reaktion==="vulkan"&&f.frust>=G.stufen[2])stufe=3;
      if(f.reaktion==="vulkan"&&f.frust>=G.stufen[3]&&d.c.spielAnteil&&d.c.spielAnteil()>=0.8)stufe=4;
      if(f.reaktion==="dazwischen"&&f.frust<G.stufen[2])stufe=1;
      if(stufe<=f.stufe)continue;
      // Stufe 1 hoechstens alle paar Sekunden; ab Stufe 2 wartet er, bis die grosse Buehne frei ist, und je Team gibt es nur einen Ausbruch.
      if(stufe===1&&d.t<f.abwinkBis)continue;
      if(stufe>=2&&(dsGross(d)||d.ausbruchSeiten.has(f.seite)))continue;
      if(d.frustAn&&stufe>=2&&(dsZoff(d)||!dsBereit(d,f.u)))continue;
      f.stufe=stufe; f.abwinkBis=d.t+G.abwinkPauseS;
      let reaktion=stufe===1?"abwinken":f.reaktion==="antreiber"?"aufbauen":f.reaktion==="stiller"?"rueckzug":stufe===2?"ausbruch":stufe===3?"alleingang":"aufgeben";
      // SELTEN (`c.ausbruchChance`, je Disziplin): sonst reisst er sich zusammen und winkt nur ab.
      if(d.frustAn&&(reaktion==="ausbruch"||reaktion==="alleingang")&&d.rr()>=(d.c.ausbruchChance??1))reaktion="abwinken";
      // Der eine Ausbruch je Team: wer nur abwinkt, still wird oder antreibt, verbraucht ihn nicht.
      if(stufe>=2&&!(d.frustAn&&(reaktion==="abwinken"||f.reaktion==="antreiber"||f.reaktion==="stiller")))d.ausbruchSeiten.add(f.seite);
      const w=f.frustWegen;
      const e={t:+d.t.toFixed(2), wer:f.name, gegen:w!=null?dsVon(d,w).name:null, grund:f.frustGrund, stufe, reaktion, abstandM:w!=null?+dsAbstandM(d,f.u,w).toFixed(2):null, ende:"offen"};
      d.ausbrueche.push(e);
      if(d.c.ausbruch)d.c.ausbruch(e);
      dsEreignis(d,"ausbruch",f.u,w,{ausgang:reaktion, grund:f.frustGrund, stufe, abstandM:e.abstandM});
      if(d.frustAn)dsFrustHandeln(d,f,e);
    }
  }
  const dsZug=(d,[von,bis])=>von+d.rr()*(bis-von);
  // Dauer einer Szenenart: die Disziplin (`c.dauer[art]`, Zahl oder [von,bis]) vor dem Startwert.
  function dsDauer(d,art,start){ const v=d.c.dauer&&d.c.dauer[art]; const w=v!=null?v:start; return Array.isArray(w)?dsZug(d,w):w; }
  function dsSzene(d,art,a,b,dauer,extra){
    const s={nr:++d.nr, art, a, b, t:0, dauer, abstandM:dsAbstandM(d,a,b), ...(extra||{})};
    d.szenen.push(s);
    return s;
  }
  const dsGross=(d)=>d.szenen.find(s=>s.art==="duell")||null;
  const dsBuehnenLust=(d)=>d.rr()<1/(1+DS.duellBremse*d.duelle);
  // GELEGENHEIT: die Disziplin meldet, dass A den Gegner B gerade stoeren koennte. Rueckgabe: die Szene oder null.
  // EIGENER MANN ALS ZIEL: Standard ZU. Nur wenn die Disziplin `erlaubt("eigener",a,b)` ausdruecklich mit true beantwortet UND der Frust hoch genug ist.
  function dsEigener(d,a,b){
    const e=d.c.erlaubt, ja=typeof e==="function"?e("eigener",a,b)===true:!!e&&e.eigener===true;
    return ja&&dsVon(d,a).frust>=DS.frust.eigener;
  }
  const dsZielOk=(d,a,b)=>a!==b&&(dsVon(d,a).seite!==dsVon(d,b).seite||dsEigener(d,a,b));
  function dsGelegenheit(d,a,b){
    const A=dsVon(d,a), B=dsVon(d,b);
    if(!A||!B||!dsZielOk(d,a,b))return null;
    if(!dsBereit(d,a)||dsGebunden(d,b)||dsNaheBuehne(d,b))return null;
    if(!dsErlaubt(d,"tackling",a,b)||!dsNah(d,a,b))return null;
    if(d.rr()>=dsWille(d,a,b,"angriff"))return null;
    return dsAnstoss(d,a,b);
  }
  // Der erste Stoss, und wie weit es geht. Wer gezielt hingelaufen ist, hat sich schon entschieden (dsTakt).
  function dsAnstoss(d,a,b){
    const A=dsVon(d,a), B=dsVon(d,b);
    d.wuensche.delete(a); d.wuensche.delete(b);
    const spannung=dsReiz(d,"stoss",a,b);
    const wehrt=d.c.frei(b)!==false&&d.rr()<dsWille(d,b,a,"gegenwehr");
    A.letzte=d.t;
    // TREPPE: Stoss, ab `rangelei` zerren beide (wenn er sich wehrt); erst am Ende der Rangelei kann daraus ein Duell werden (dsEnde).
    const s=wehrt&&spannung>=(d.c.rangeleiAb??DS.stufe.rangelei)&&dsErlaubt(d,"rangelei",a,b)?dsRangelei(d,a,b):dsTackling(d,a,b);
    dsSchutzSuchen(d,s);
    return s;
  }
  // AUSWEICHEN UND DAVONLAUFEN (nur mit `c.ausweichen`): null = er bekommt es nicht mit oder schafft es nicht, sonst "weicht" | "flucht".
  // Davonlaufen ist der Weg der Schnellen, die gerade keinen Streit wollen; alle anderen koennen nur zur Seite.
  function dsAusweichArt(d,a,b,vonHinten){
    const A=dsVon(d,a), B=dsVon(d,b), W=DS.weich, wert=(f,k)=>{ const v=f.p&&f.p.a?f.p.a[k]:null; return typeof v==="number"&&isFinite(v)?v:50; };
    const kl=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
    let merkt=kl(W.merkGrund+(wert(B,"awareness")-40)*W.merkJeAw,W.merkMin,W.merkMax);
    if(vonHinten)merkt*=W.hinten;
    if(dsAngeschlagen(d,b))merkt*=W.angeschlagen;
    if(d.rr()>=merkt)return null;
    const tempo=wert(B,"speed")-wert(A,"speed");
    if(B.lust<DS.lust.suchen&&tempo>=W.fluchtAb)return d.rr()<kl(W.fluchtGrund+tempo/80,0,W.fluchtMax)?"flucht":null;
    const flink=0.55*wert(B,"dexterity")+0.45*wert(B,"speed"), dran=0.5*wert(A,"dexterity")+0.5*wert(A,"speed");
    return d.rr()<kl(W.weichGrund+(flink-dran)/100,W.weichMin,W.weichMax)?"weicht":null;
  }
  // TACKLING: ein Stoss im Vorbeigehen. Sitzt er, ist B kurz benommen; sonst kommt A aus dem Tritt.
  function dsTackling(d,a,b){
    const A=dsVon(d,a), B=dsVon(d,b), T=DS.tackling, eigen=A.seite===B.seite;
    // Ohne Skrupel kommt der Stoss auch mal in den Ruecken: er sitzt besser, ist aber nicht mehr "nur hart". Gegen den eigenen Mann nie.
    const dreckig=!eigen&&dsErlaubt(d,"dreckig",a,b)&&d.rr()<DS.skrupel.max*dsDreckLust(A);
    const art=d.c.ausweichen&&d.c.frei(b)!==false?dsAusweichArt(d,a,b,dreckig):null;
    const bonus=dreckig?DS.skrupel.bonus/12:0, p=dsChance(d,a,b,"tackling"), q=p/(p+(1-p)*Math.exp(-bonus)), sitzt=!art&&d.rr()<q;
    A.z.tackling++; if(dreckig)A.z.dreckig++;
    // Wer zu B unterwegs ist, kommt jetzt zu spaet fuer eine Rettung.
    for(const h of d.helfer)if(h.opfer===b&&h.gegen===a)h.getroffen=true;
    const s=dsSzene(d,"tackling",a,b,art?Math.max(DS.weich.szeneS,dsDauer(d,"tackling",T.dauerS)):dsDauer(d,"tackling",T.dauerS),art?{sitzt,dreckig,weicht:art}:{sitzt,dreckig});
    if(sitzt){
      B.z.getackelt++; B.benommenBis=d.t+T.benommenS; B.liegt=true;
      dsKosten(d,a,"tackling",s.dauer,false); dsKosten(d,b,"tackling",T.benommenS,true);
      dsVerhindert(d,"stoerung",a,b,T.benommenS,null,"benommen");
      dsMelde(d,"tackling",a,b,dreckig?A.name+" rammt "+B.name+" von hinten um.":A.name+" rammt "+B.name+" weg.",{sitzt,dreckig});
    } else if(art){
      // INS LEERE: der Angreifer faengt sich erst wieder, der andere hat nichts verloren.
      dsLeerlauf(d,a); A.benommenBis=d.t+s.dauer+DS.weich.stolperS; A.liegt=false; B.z.entwischt=(B.z.entwischt||0)+1;
      dsKosten(d,a,"tackling",DS.weich.stolperS,true);
      dsMelde(d,"tackling",a,b,art==="flucht"?B.name+" sieht "+A.name+" kommen und ist schon weg.":B.name+" weicht aus, "+A.name+" läuft ins Leere.",{sitzt,dreckig,weicht:art});
    } else {
      dsLeerlauf(d,a);
      dsKosten(d,a,"tackling",T.stolperS,true);
      dsMelde(d,"tackling",a,b,B.name+" steht wie eine Wand, "+A.name+" prallt ab.",{sitzt,dreckig});
    }
    dsEreignis(d,"tackling",a,b,{ausgang:sitzt?"sitzt":art==="flucht"?"entwischt":art?"ausgewichen":"abgeprallt",sieger:sitzt?a:b,dreckig,abstandM:s.abstandM});
    dsFoul(d,"tackling",a,b,{dreckig,grund:dreckig?"stoss-von-hinten":"stoss",gewirkt:sitzt});
    return s;
  }
  // WAS IST EIN FOUL? `c.foul` entscheidet, wenn die Disziplin ihn hat; sonst wie im Kern: hart nie, dreckig schon. Im eigenen Team hoechstens eine Ermahnung.
  function dsFoul(d,art,a,b,{dreckig,grund,gewirkt}){
    if(dsVon(d,a).seite===dsVon(d,b).seite){ if(gewirkt&&dsKarte(d,a,"ermahnung","eigener-mann",b,null,true))dsMelde(d,"karte",a,b,"Der Schiri ermahnt "+dsVon(d,a).name+".",{karte:"ermahnung"}); return; }
    const sorte=d.c.foul?d.c.foul(art,a,b,{dreckig}):dreckig?"dreckig":null;
    if(sorte)dsUrteil(d,a,sorte,b,{grund,gewirkt});
  }
  // RANGELEI: beide zerren. Kosten fuer beide gleich, der Verlierer etwas mehr.
  function dsRangelei(d,a,b){
    const A=dsVon(d,a), B=dsVon(d,b);
    A.z.rangelei++; B.z.rangelei++;
    const s=dsSzene(d,"rangelei",a,b,dsDauer(d,"rangelei",DS.rangelei.dauerS),{sieger:d.rr()<dsChance(d,a,b,"rangelei")?a:b});
    dsMelde(d,"rangelei",a,b,A.name+" und "+B.name+" zerren aneinander, keiner lässt los.");
    if(d.c.foul&&A.seite!==B.seite)dsFoul(d,"rangelei",a,b,{dreckig:false,grund:"rangelei",gewirkt:true});
    return s;
  }
  // DUELL: die eine grosse Szene. Schlagabtausch um Schlagabtausch; die Kraft-Anzeige IST die Rechnung.
  function dsDuell(d,a,b,schuetzt,anfaenger){
    const A=dsVon(d,a), B=dsVon(d,b);
    d.duelle++; A.z.duell++; B.z.duell++; A.letzte=B.letzte=d.t; A.benommenBis=B.benommenBis=d.t; A.liegt=B.liegt=false;
    const T=DS.duell; let anzahl=Math.max(2,2*Math.round((dsDauer(d,"duell",T.dauerS)-T.vorlaufS)/(2*T.schlagS)));
    // `c.duellRestS` (Disziplinen mit Runden): so viel Zeit bleibt bis zum Rundenwechsel. Das Duell wird kuerzer, statt ohne Sieger zu verschwinden.
    if(d.c.duellRestS)anzahl=Math.min(anzahl,Math.max(2,2*Math.floor((d.c.duellRestS()-T.vorlaufS-0.4)/(2*T.schlagS))));
    const s=dsSzene(d,"duell",a,b,T.vorlaufS+anzahl*T.schlagS+0.4,{kraft:new Map([[a,dsStartKraft(d,a)],[b,dsStartKraft(d,b)]]), schlaege:[], anzahl, naechster:T.vorlaufS+T.treffS, schuetzt, anfaenger:anfaenger??a});
    d.nachbild=null;
    // Was nebenan noch laeuft, ist damit vorbei (Ausgang wie gerechnet, aber kein Aufhelfen mitten im Bild).
    const m=dsDuellMitte(d,s), nah=(u)=>{ const o=d.c.ort(u); return Math.hypot(o.x-m.x,o.y-m.y)<dsBuehneM(d); };
    for(const x of d.szenen.slice()){
      if(x===s||!(nah(x.a)||nah(x.b)))continue;
      d.szenen=d.szenen.filter(y=>y!==x);
      x.abgebrochen=true; x.dauer=Math.max(0.1,x.t); dsEnde(d,x);
    }
    for(const [u,w] of [...d.wuensche])if(w.art==="hin"&&(nah(u)||nah(w.gegner)))d.wuensche.delete(u);
    d.helfer=d.helfer.filter(h=>!nah(h.u)&&!nah(h.gegen));
    dsMelde(d,"duell",a,b,"Duell! "+A.name+" gegen "+B.name+(schuetzt!=null?", "+A.name+" beschützt "+dsVon(d,schuetzt).name:"")+".",{gross:true});
    return s;
  }
  const dsDuellMinS=()=>DS.duell.vorlaufS+2*DS.duell.schlagS+0.4;   // zwei Schlaege: das kuerzeste Duell
  // Wer im Takt k schlaegt: abwechselnd, der Anfaenger zuerst. Ob der Schlag sitzt, entscheidet das Koennen; nur ein Treffer kostet Kraft.
  const dsStartKraft=(d,u)=>d.c.fit?1-DS.fitKraft*(1-d.c.fit(u)):1;
  const dsSchlaeger=(s,k)=>k%2===0?s.anfaenger:(s.anfaenger===s.a?s.b:s.a);
  function dsSchlag(d,s){
    const von=dsSchlaeger(s,s.schlaege.length), an=von===s.a?s.b:s.a, trifft=d.rr()<DS.duell.treffGrund+DS.duell.treffKoennen*dsChance(d,von,an,"duell");
    if(trifft)s.kraft.set(an,Math.max(0.02,s.kraft.get(an)-dsZug(d,DS.duell.verlust)));
    s.schlaege.push({t:s.naechster, von, an, trifft});
  }
  // BESCHUETZER: hoechstens einer je Bedrohtem. Er wird nur ausgesucht; LAUFEN muss ihn die Disziplin (dsWunsch "schutz"), sonst kommt er nie an.
  function dsSchutzSuchen(d,s){
    if(!s)return null;
    const h=dsBeschuetzerRufen(d,s.b,s.a,s.art==="duell"?1:s.art==="rangelei"?0.85:0.55);
    // Erst beim Stoss gerufen: er kommt nach dem Treffer, das ist Hilfe und keine Rettung.
    if(h&&s.art==="tackling")h.getroffen=true;
    return h;
  }
  // Droht dem Schuetzling noch etwas? Der Gegner laeuft auf ihn zu, haengt mit ihm in einer Szene, oder es schwelt noch.
  function dsBedroht(d,h){
    const w=d.wuensche.get(h.gegen), paar=(x)=>(x.a===h.gegen&&x.b===h.opfer)||(x.a===h.opfer&&x.b===h.gegen);
    return !!(w&&w.art==="hin"&&w.gegner===h.opfer)||d.szenen.some(paar)||d.wartend.some(paar);
  }
  function dsKandidaten(d,opfer,gegen){
    const O=dsVon(d,opfer), liste=[];
    for(const f of d.figuren.values()){
      if(f.seite!==O.seite||f.u===opfer||f.u===gegen||!dsBereit(d,f.u)||!dsErlaubt(d,"schutz",f.u,gegen))continue;
      const weg=dsAbstand(d.c.ort,f.u,opfer);
      if(weg>(d.c.rufM??DS.rufM))continue;
      liste.push({f,weg,rang:sozWertVon(f.p,O.name)/30+(f.profil.schutz?2:0)+(chaWert(f.p,"TEA")-50)/25+(chaWert(f.p,"LOY")-50)/35+(dsWert(d,f.u,"beschuetzen")-50)/25+(f.lust-50)/40-weg/4});
    }
    return liste.sort((x,y)=>y.rang-x.rang||x.f.nr-y.f.nr);
  }
  function dsBeschuetzerRufen(d,opfer,gegen,gewicht){
    if(d.helfer.some(h=>h.opfer===opfer))return null;
    const O=dsVon(d,opfer);
    for(const {f} of dsKandidaten(d,opfer,gegen)){
      const freund=3*sozNeigung(sozWertVon(f.p,O.name),"schuetzen");
      if(d.rr()>=gewicht*Math.min(1,dsWille(d,f.u,gegen,"schutz")*Math.exp(freund)))continue;
      const h={u:f.u, opfer, gegen, t:0, getroffen:false};
      d.helfer.push(h); d.wuensche.delete(f.u);
      dsReiz(d,"freund",f.u,gegen);
      dsMelde(d,"schutz",f.u,opfer,f.name+" stürmt los, um "+O.name+" zu beschützen.");
      return h;
    }
    return null;
  }
  // STREITSUCHE. Wie gern er jetzt auf diesen Gegner losgeht: Streitlust, verschoben durch Lage, Feindschaft, Muedigkeit, Anweisung und gezeigte Karten.
  function dsLust(d,u,gegen){
    const f=dsVon(d,u);
    let l=f.lust-10*dsStrafLast(f)-25*(d.c.muede?d.c.muede(u):0)-DS.lust.leerlauf*f.leerlauf;
    if(chaVon(u))l+=25*Math.log(Math.max(0.1,chaNeig(u,"angreifen")));
    if(gegen!=null){
      const G=dsVon(d,gegen);
      l+=dsSpannung(d,u,gegen)/4+30*sozNeigung(sozWertVon(f.p,G.name),"angreifen")+12*(d.c.nutzen?d.c.nutzen(u,gegen):0);
    }
    return l;
  }
  function dsZielWahl(d,u){
    const f=dsVon(d,u), e=chaVon(u);
    // `anlass(a,b)` (Disziplin, Faktor, normal 1): wie sehr gerade DIESES Ziel jemanden loslaufen laesst (dsWahl).
    // `vorrang(a,b)` (Disziplin): steht so einer in Sicht, wird nur unter diesen gewaehlt. Es entstehen keine Gaenge dazu.
    let best=null, bv=-1e9, vorn=false;
    for(const g of d.figuren.values()){
      if(!dsZielOk(d,u,g.u)||g.raus||dsSzeneVon(d,g.u)||!dsErlaubt(d,"tackling",u,g.u))continue;
      // Der Opportunist geht nur auf Angeschlagene oder Abgelenkte los, und nie auf einen Staerkeren.
      if(dsOpportunist(f)&&(!dsAngeschlagen(d,g.u)||dsChance(d,u,g.u,"duell")<0.5))continue;
      const weg=dsAbstand(d.c.ort,u,g.u);
      if(weg>(d.c.sichtM??DS.sichtM))continue;
      let v=-dsPaar(d,u,g.u).jagden+dsSpannung(d,u,g.u)/25+4*sozNeigung(sozWertVon(f.p,g.name),"angreifen")+2*(d.c.nutzen?d.c.nutzen(u,g.u):0)-weg/4;
      if(f.profil.neigung==="staerkster")v+=((dsWert(d,g.u,"zuschlagen")+dsWert(d,g.u,"einstecken"))/2-50)/30;
      if(e&&e.folgt&&e.an==="jagd"&&e.beute===g.u)v+=2;
      const erst=!!(d.c.vorrang&&d.c.vorrang(u,g.u));
      if((erst&&!vorn)||(erst===vorn&&v>bv)){ bv=v; best=g.u; vorn=erst; }
    }
    return best;
  }
  function dsWunschSetzen(d,u,art,gegner,hinter){
    d.wuensche.set(u,{art, gegner, hinter:hinter??null, t:0});
    const f=dsVon(d,u), G=dsVon(d,gegner);
    if(art==="hin"){
      f.z.gesucht++; dsPaar(d,u,gegner).jagden+=1; dsMelde(d,"sucht",u,gegner,f.name+" hat es auf "+G.name+" abgesehen.");
      // Die Beschuetzer warten nicht auf den Stoss: sie laufen los, sobald einer auf ihren Mann zulaeuft.
      if(f.seite!==G.seite&&dsErlaubt(d,"schutz",gegner,u))dsBeschuetzerRufen(d,gegner,u,d.c.schutzFrueh??DS.schutzFrueh);
    }
    else { f.z.gewichen++; dsMelde(d,art==="weg"?"weicht":"hinter",u,gegner,art==="weg"?f.name+" geht "+G.name+" aus dem Weg.":f.name+" geht hinter "+dsVon(d,hinter).name+" in Deckung."); }
  }
  // Einmal je Sekunde und freier Figur: werde ich gesucht (annehmen, ausweichen, Deckung), sonst: suche ich selbst?
  function dsWahl(d,u){
    const f=dsVon(d,u), L=DS.lust;
    let jaeger=null, nah=1e9;
    for(const [v,w] of d.wuensche){
      if(w.art!=="hin"||w.gegner!==u||w.frust)continue;
      const m=dsAbstand(d.c.ort,u,v);
      if(m<nah){ nah=m; jaeger=v; }
    }
    if(jaeger!=null&&nah<=(d.c.rufM??DS.rufM)+2){
      const l=dsLust(d,u,jaeger);
      // Der Opportunist kneift vor Staerkeren, egal wie gross die Lust ist.
      const kneift=dsOpportunist(f)&&dsChance(d,u,jaeger,"duell")<0.5;
      if(kneift||d.rr()<1/(1+Math.exp(-(L.meidet-l)/L.breite))){
        const deckung=dsKandidaten(d,u,jaeger).find(k=>k.f.profil.schutz||sozWertVon(k.f.p,f.name)>=SOZ.schwelle||k.f.lust>=L.suchen||dsWert(d,k.f.u,"beschuetzen")>=65);
        if(deckung){ dsWunschSetzen(d,u,"hinter",jaeger,deckung.f.u); dsBeschuetzerRufen(d,u,jaeger,1); }
        else dsWunschSetzen(d,u,"weg",jaeger);
      } else if(d.rr()<1/(1+Math.exp(-(l-L.suchen-10)/L.breite)))dsWunschSetzen(d,u,"hin",jaeger);
      return;
    }
    const g=dsZielWahl(d,u);
    if(g==null)return;
    // Fuer den Opportunisten ist das Angebot selbst der Anlass: auf Beute geht er auch mit mittlerer Lust los.
    const schwelle=dsOpportunist(f)?L.meidet+5:L.suchen;
    const p=L.jeWahl*(1/(1+Math.exp(-(dsLust(d,u,g)-DS.lust.leerlauf*dsPaar(d,u,g).jagden*0.6-schwelle)/L.breite)))*dsHaeufig(d.c)*(d.c.anlass?d.c.anlass(u,g):1)*(1-Math.exp(-(d.t-f.letzte)/DS.erholungS));
    if(d.rr()<p)dsWunschSetzen(d,u,"hin",g);
  }
  // DER WUNSCH an die Bewegung der Disziplin: null (sie macht ihr Eigenes) oder {art:"hin"|"weg"|"hinter"|"schutz", gegner, hinter, punkt:{x,y}} in Metern.
  // Die Disziplin laeuft zum Punkt, so weit ihr Platz es erlaubt; "hin" und "schutz" sind erfuellt, sobald beide wirklich nebeneinander stehen.
  function dsWunsch(d,u){
    if(dsNaheBuehne(d,u)&&!dsBleibt(d,u)&&!dsSzeneVon(d,u)&&!(dsBenommen(d,u)>0)&&!dsRaus(d,u)){
      // Platz machen: vom Duell weg bis an den Rand der Buehne. Wohin genau er kann, weiss die Disziplin.
      const g=dsGross(d), m=dsDuellMitte(d,g), o=d.c.ort(u), dx=o.x-m.x, dy=o.y-m.y, l=Math.hypot(dx,dy), r=dsBuehneM(d)+0.2;
      return {art:"abstand", gegner:g.a, hinter:null, punkt:l>0.05?{x:m.x+dx/l*r, y:m.y+dy/l*r}:{x:m.x+r*0.7, y:m.y+r*0.7}};
    }
    const h=dsHelferVon(d,u), w=h?{art:"schutz",gegner:h.gegen,hinter:h.opfer}:d.wuensche.get(u);
    if(!w||dsSzeneVon(d,u)||dsBenommen(d,u)>0||dsRaus(d,u))return null;
    const o=d.c.ort(u), g=d.c.ort(w.gegner);
    let punkt={x:g.x,y:g.y};
    if(w.art==="weg"||w.art==="hinter"){
      const von=w.art==="weg"?o:d.c.ort(w.hinter), dx=von.x-g.x, dy=von.y-g.y, l=Math.hypot(dx,dy)||1, m=w.art==="weg"?DS.ausweichM:DS.hinterM;
      punkt={x:von.x+dx/l*m, y:von.y+dy/l*m};
    }
    return {art:w.art, gegner:w.gegner, hinter:w.hinter, punkt};
  }
  function dsStreitTakt(d,dt){
    for(const [u,w] of [...d.wuensche]){
      if(d.wuensche.get(u)!==w)continue;
      const f=dsVon(d,u);
      if(dsSzeneVon(d,u)||dsHelferVon(d,u)||f.raus){ d.wuensche.delete(u); continue; }
      // Ein Frust-Wunsch endet, wenn einer vom Platz muss, und altert auch, solange der Wuetende nicht kann (sonst wartet sein Ziel ewig).
      if(w.frust&&(dsVomPlatz(d,u)||dsVomPlatz(d,w.gegner)||w.t>DS.jagdS)){ dsFrustVerpufft(d,u,w); continue; }
      if(dsBenommen(d,u)>0||d.c.frei(u)===false){ if(w.frust)w.t+=dt; continue; }
      w.t+=dt;
      if(w.art==="hin"){
        f.z.anlaufS+=dt;
        const G=dsVon(d,w.gegner);
        if(w.frust){
          if(G.raus||G.aufgegeben||w.t>DS.jagdS)dsFrustVerpufft(d,u,w);
          // Nur eine grosse Szene zur Zeit: laeuft schon ein Duell oder ein Streit, wartet er (und laesst es irgendwann).
          else if((w.frust.typ==="zoff"||w.frust.typ==="eigenrempler")&&(dsGross(d)||dsZoff(d)))continue;
          else if(!dsGebunden(d,w.gegner)&&!dsNaheBuehne(d,u)&&!dsNaheBuehne(d,w.gegner)&&dsNah(d,u,w.gegner))dsFrustAnkunft(d,u,w);
        } else if(G.raus||w.t>DS.jagdS){
          d.wuensche.delete(u); f.letzte=d.t; dsLeerlauf(d,u);
          dsMelde(d,"ablassen",u,w.gegner,f.name+" lässt von "+G.name+" ab.");
        } else if(!dsGebunden(d,w.gegner)&&!dsNaheBuehne(d,u)&&!dsNaheBuehne(d,w.gegner)&&dsNah(d,u,w.gegner))dsAnstoss(d,u,w.gegner);
      } else {
        f.z.ausweichS+=dt;
        if(w.t>DS.ausweichS)d.wuensche.delete(u);
      }
    }
    for(const f of d.figuren.values()){
      f.wahl-=dt;
      if(f.wahl>0)continue;
      f.wahl+=DS.wahlS;
      if(!d.wuensche.has(f.u)&&dsBereit(d,f.u))dsWahl(d,f.u);
    }
  }
  // Wohin ein Beschuetzer unterwegs ist (die Figur, vor die er sich stellt), sonst null.
  function dsZiel(d,u){ const h=dsHelferVon(d,u); return h?h.gegen:null; }
  function dsBeschuetzerAngekommen(d,h){
    const H=dsVon(d,h.u), G=dsVon(d,h.gegen), O=dsVon(d,h.opfer);
    // Vor dem Treffer ist es eine RETTUNG (verhindert), danach nur noch HILFE.
    const spaet=h.getroffen, art=spaet?"hilfe":"rettung";
    // Hilfe zaehlt nur, wenn er auch wirklich bei seinem Mann steht.
    const melde=(ausgang,abstandM)=>spaet?dsNah(d,h.u,h.opfer)&&dsEreignis(d,art,h.u,h.opfer,{retter:h.u,gerettet:h.opfer,ausgang})
      :dsEreignis(d,art,h.gegen,h.opfer,{retter:h.u,gerettet:h.opfer,ausgang,abstandM});
    if(!spaet)d.szenen=d.szenen.filter(s=>!((s.a===h.gegen&&s.b===h.opfer)&&s.art!=="duell"));
    d.helfer=d.helfer.filter(x=>x!==h);
    d.wuensche.delete(h.gegen);
    // KEINE FESTE ROLLE: ob er nur dazwischensteht oder selbst draufgeht, entscheidet er jetzt, aus Charakter und Lage (vor `letzte`, sonst fehlt ihm die Lust).
    const eigen=H.seite===G.seite;
    const drauf=!eigen&&dsErlaubt(d,"tackling",h.u,h.gegen)&&d.rr()<dsWille(d,h.u,h.gegen,"angriff");
    H.z.geschuetzt++; H.letzte=d.t;
    if(!G.raus&&!dsSzeneVon(d,h.gegen)&&dsBenommen(d,h.gegen)<=0){
      // Ein Duell braucht schon Spannung zwischen den beiden UND den Willen des Angreifers, sonst dreht er ab.
      if(!eigen&&dsSpannung(d,h.u,h.gegen)>=DS.stufe.rangelei&&dsErlaubt(d,"duell",h.u,h.gegen)&&!dsGross(d)&&!dsZoff(d)&&dsBuehnenLust(d)&&d.rr()<dsWille(d,h.gegen,h.u,"gegenwehr")){ dsDuell(d,h.u,h.gegen,h.opfer,h.gegen); return; }
      if(drauf){
        dsMelde(d,"gegenstoss",h.u,h.gegen,H.name+" geht selbst auf "+G.name+" los, für "+O.name+".");
        const s=dsTackling(d,h.u,h.gegen);
        if(!spaet)dsVerhindert(d,"schutz",h.gegen,h.opfer,DS.tackling.benommenS,h.u,"weggestossen");
        melde(s.sitzt?"weggestossen":"abgeprallt",s.abstandM);
        return;
      }
      G.letzte=d.t; dsLeerlauf(d,h.gegen);
      const x=dsSzene(d,"abschirmen",h.u,h.gegen,dsDauer(d,"abschirmen",DS.abschirmenS),{schuetzt:h.opfer});
      dsKosten(d,h.u,"schutz",x.dauer,false); dsKosten(d,h.gegen,"schutz",x.dauer,true);
      if(!spaet)dsVerhindert(d,"schutz",h.gegen,h.opfer,DS.tackling.benommenS,h.u,"abgedreht");
      dsMelde(d,"abschirmen",h.u,h.gegen,spaet?H.name+" kommt "+O.name+" zu Hilfe. "+G.name+" dreht ab.":H.name+" stellt sich vor "+O.name+". "+G.name+" dreht ab.");
      melde("abgedreht",x.abstandM);
    }
  }
  // AUFHELFEN: ein Teamkollege, der schon danebensteht (nie ein Weg, nie neue Naehe).
  function dsHilfeSuchen(d,u){
    const U=dsVon(d,u);
    for(const f of d.figuren.values()){
      if(f.seite!==U.seite||f.u===u||!dsBereit(d,f.u)||!dsErlaubt(d,"hilfe",f.u,u)||!dsNah(d,f.u,u))continue;
      const z=-1.2+(chaWert(f.p,"TEA")-50)/25+4*sozNeigung(sozWertVon(f.p,U.name),"helfen")+(f.profil.schutz?1:0);
      if(d.rr()>=1/(1+Math.exp(-z)))continue;
      U.benommenBis=d.t+dsBenommen(d,u)/2; f.z.geholfen++;
      dsSzene(d,"hilfe",f.u,u,Math.min(dsDauer(d,"hilfe",DS.hilfeS),Math.max(1,dsBenommen(d,u))));
      dsKosten(d,f.u,"hilfe",DS.hilfeS,false);
      dsEreignis(d,"hilfe",f.u,u,{retter:f.u,gerettet:u,ausgang:"aufgeholfen"});
      dsMelde(d,"hilfe",f.u,u,f.name+" hilft "+U.name+" wieder auf.");
      return;
    }
  }
  // RAUBEIN: hart, offen, und danach hilft er auf. Nur wer Skrupel hat und gern streitet, und nur wenn er ohnehin danebensteht.
  function dsRaubeinHilft(d,w,v){
    const W=dsVon(d,w), V=dsVon(d,v);
    if(!dsBereit(d,w)||dsBenommen(d,v)<=0||dsSkrupel(W)<DS.skrupel.mit||W.lust<DS.lust.suchen||!dsNah(d,w,v)||!dsErlaubt(d,"hilfe",w,v))return false;
    if(d.rr()>=DS.skrupel.raubeinHilft)return false;
    V.benommenBis=d.t+dsBenommen(d,v)/2; W.z.geholfen++;
    dsSzene(d,"hilfe",w,v,Math.max(1,Math.min(dsDauer(d,"hilfe",DS.hilfeS),dsBenommen(d,v))));
    dsKosten(d,w,"hilfe",DS.hilfeS,false);
    dsEreignis(d,"aufhelfen",w,v,{ausgang:"aufgeholfen",fair:true});
    dsPaar(d,w,v).wert*=DS.spannung.nachSzene;
    dsMelde(d,"aufhelfen",w,v,W.name+" hilft "+V.name+" selbst wieder hoch.");
    return true;
  }
  // Mitten im Zerren ist man heisser als beim ersten Stoss: `c.duellLust` (Exponent, 1 = wie bei der Gegenwehr) hebt den Willen weiterzumachen.
  const dsWillWeiter=(d,a,b)=>d.rr()<1-Math.pow(1-dsWille(d,a,b,"gegenwehr"),d.c.duellLust??1);
  function dsEnde(d,s){
    const A=dsVon(d,s.a), B=dsVon(d,s.b), paar=()=>{ dsPaar(d,s.a,s.b).wert*=DS.spannung.nachSzene; A.letzte=B.letzte=d.t; };
    if(s.art==="tackling"){ if(s.weicht==="flucht"&&!s.abgebrochen&&!dsRaus(d,s.b))d.wuensche.set(s.b,{art:"weg",gegner:s.a,hinter:null,t:0,still:true}); if(!s.abgebrochen&&s.sitzt&&!dsSzeneVon(d,s.b)&&(s.dreckig||!dsRaubeinHilft(d,s.a,s.b)))dsHilfeSuchen(d,s.b); return; }
    if(s.art==="rangelei"){
      // WOLLEN BEIDE WEITER, wird daraus ein Duell (ist die Buehne besetzt, schwelt es). Kein Duell im eigenen Team.
      // Das Zerren selbst heizt auf: die Spannung des Stosses kommt noch einmal dazu, ehe gefragt wird.
      if(!s.abgebrochen&&A.seite!==B.seite)dsReiz(d,"stoss",s.a,s.b);
      if(!s.abgebrochen&&A.seite!==B.seite&&dsSpannung(d,s.a,s.b)>=(d.c.duellAb??DS.stufe.duell)&&dsErlaubt(d,"duell",s.a,s.b)
        &&dsWillWeiter(d,s.a,s.b)&&dsWillWeiter(d,s.b,s.a)&&dsBuehnenLust(d)){
        dsKosten(d,s.a,"rangelei",s.dauer,false); dsKosten(d,s.b,"rangelei",s.dauer,false);
        dsVerhindert(d,"stoerung",s.a,s.b,s.dauer,null,"gebunden"); dsVerhindert(d,"stoerung",s.b,s.a,s.dauer,null,"gebunden");
        dsEreignis(d,"rangelei",s.a,s.b,{ausgang:"eskaliert",abstandM:s.abstandM});
        if(!dsGross(d)&&!dsZoff(d))dsDuell(d,s.a,s.b,null);
        else { d.wartend.push({a:s.a,b:s.b,bis:d.t+DS.wartenS}); dsMelde(d,"schwelt",s.a,s.b,A.name+" und "+B.name+" haben noch eine Rechnung offen."); }
        return;
      }
      const w=dsVon(d,s.sieger), v=s.sieger===s.a?B:A;
      v.benommenBis=d.t+DS.rangelei.benommenS; v.liegt=false; dsLeerlauf(d,v.u);
      dsKosten(d,w.u,"rangelei",s.dauer,false); dsKosten(d,v.u,"rangelei",s.dauer,true);
      dsVerhindert(d,"stoerung",s.a,s.b,s.dauer+(s.sieger===s.a?DS.rangelei.benommenS:0),null,"gebunden");
      dsVerhindert(d,"stoerung",s.b,s.a,s.dauer+(s.sieger===s.b?DS.rangelei.benommenS:0),null,"gebunden");
      dsEreignis(d,"rangelei",s.a,s.b,{sieger:s.sieger,ausgang:"durchgesetzt",abstandM:s.abstandM});
      dsMelde(d,"rangelei-ende",w.u,v.u,w.name+" setzt sich gegen "+v.name+" durch.");
      paar(); return;
    }
    if(s.art!=="duell")return;
    const ka=s.kraft.get(s.a), kb=s.kraft.get(s.b);
    const sieger=ka===kb?(d.rr()<0.5?s.a:s.b):ka>kb?s.a:s.b, verlierer=sieger===s.a?s.b:s.a, W=dsVon(d,sieger), V=dsVon(d,verlierer);
    W.z.duellSieg++; dsLeerlauf(d,verlierer);
    V.benommenBis=d.t+DS.duell.benommenS; V.liegt=true;
    dsKosten(d,sieger,"duell",s.dauer,false); dsKosten(d,verlierer,"duell",s.dauer,true);
    dsMelde(d,"duell-ende",sieger,verlierer,W.name+" gewinnt das Duell gegen "+V.name+".",{gross:true,nachDuell:true});
    // KARTEN (`c.duellKarten`): "anfaenger" (Standard) = Gelb fuer den, der angefangen hat, der andere wird ermahnt; "beide" (Hockey) = Gelb fuer beide; "keine" (Kampf-Sport) = nichts.
    const regel=d.c.duellKarten||"anfaenger";
    let zeile="";
    const gelb=[];
    if(regel!=="keine"){
      const erster=s.anfaenger, zweiter=erster===s.a?s.b:s.a;
      const karte=(u,vorschlag,g)=>{
        // Auch die Karte fuers Duell ist ein Pfiff: der gekaufte Schiri (dsBestochen) kann sie fallen lassen.
        const k=dsBestochen(d,u,"duell",true,d.c.urteil?dsFremdUrteil(d,u,"duell",g,"duell",true):vorschlag);
        return k&&dsKarte(d,u,k,"duell",g,null,!!d.c.urteil);
      };
      const ge=karte(erster,"verwarnung",zweiter), gz=karte(zweiter,regel==="beide"?"verwarnung":"ermahnung",erster);
      if(ge&&ge!=="ermahnung")gelb.push(erster);
      if(gz&&gz!=="ermahnung")gelb.push(zweiter);
      zeile=ge&&ge===gz?DS_KARTE_WORT[ge]+" für beide":[ge&&DS_KARTE_WORT[ge]+" für "+dsVon(d,erster).name, gz&&(gz==="ermahnung"?dsVon(d,zweiter).name+" wird ermahnt":DS_KARTE_WORT[gz]+" für "+dsVon(d,zweiter).name)].filter(Boolean).join(", ");
    }
    // NACHTRETEN (krass): nur ohne Skrupel, ohne Beherrschung und mit Haerte.
    const tritt=!W.raus&&dsErlaubt(d,"dreckig",sieger,verlierer)&&d.rr()<dsDreckLust(W)*Math.max(0,(55-dsBeherrschung(W))/100)*(W.profil.ha/60);
    if(tritt){
      dsMelde(d,"nachtreten",sieger,verlierer,W.name+" tritt nach.",{gross:true,nachDuell:true});
      const sorte=d.c.foul?d.c.foul("nachtreten",sieger,verlierer,{dreckig:true}):"krass";
      const k=sorte?dsUrteil(d,sieger,sorte,verlierer,{grund:"nachtreten"}):null;
      zeile=W.name+" tritt nach"+(k?": "+DS_KARTE_WORT[k]:", der Schiri sieht nichts");
    }
    if(zeile&&!tritt)dsMelde(d,"karte",s.a,s.b,zeile+".",{nachDuell:true});
    // Knapp und sauber ausgetragen = fair (Respekt statt Groll); das Ereignis traegt es nach aussen.
    const fair=!tritt&&Math.abs(ka-kb)<=DS.duell.knapp&&(A.profil.di+B.profil.di)/2>=50;
    const beschuetzt=s.schuetzt!=null;
    dsVerhindert(d,"stoerung",s.a,s.b,s.dauer+(sieger===s.a?DS.duell.benommenS:0),null,"duell");
    dsVerhindert(d,"stoerung",s.b,s.a,s.dauer+(sieger===s.b?DS.duell.benommenS:0),null,"duell");
    dsEreignis(d,"duell",s.anfaenger,s.anfaenger===s.a?s.b:s.a,{abstandM:s.abstandM,retter:beschuetzt?s.a:null,gerettet:s.schuetzt,sieger,ausgang:"ausgekaempft",fair,nachgetreten:tritt});
    d.nachbild={bis:d.t+2.6, text:zeile, sieger, gelb, a:s.a, b:s.b, kraft:s.kraft, schuetzt:s.schuetzt};
    paar();
    if(tritt||!dsRaubeinHilft(d,sieger,verlierer))dsHilfeSuchen(d,verlierer);
  }
  // TRICK (Schlitzohr): klauen, sabotieren, ansaegen. Die Disziplin meldet die Gelegenheit: A ist an B (oder mit `amZiel` an dessen Sache). Der beste Aufpasser auf B's Seite in
  // Sichtweite kann es merken; der Schiri urteilt davon unabhaengig. Rueckgabe: null (kein Versuch) oder {gelungen, aufpasser, karte}; die WIRKUNG setzt die Disziplin.
  function dsTrick(d,a,b,{amZiel}={}){
    const A=dsVon(d,a), B=dsVon(d,b);
    if(!A||!B||A.seite===B.seite||!dsBereit(d,a)||dsNaheBuehne(d,b)||!dsErlaubt(d,"trick",a,b)||(!amZiel&&!dsNah(d,a,b)))return null;
    const z=-2+4*(dsDreckLust(A)-0.3)+2*(d.c.nutzen?d.c.nutzen(a,b):0)+dsSpannung(d,a,b)/40-0.8*dsStrafLast(A)-0.5*A.leerlauf;
    if(d.rr()>=(1/(1+Math.exp(-z)))*dsHaeufig(d.c)*(1-Math.exp(-(d.t-A.letzte)/DS.erholungS)))return null;
    A.letzte=d.t; A.z.trick++; A.trickBis=d.t+DS.trickS; A.trickZu=b; d.wuensche.delete(a);
    let wacht=null, bester=-1;
    for(const f of d.figuren.values()){
      if(f.seite!==B.seite||dsGebunden(d,f.u)||dsAbstand(d.c.ort,f.u,a)>(d.c.sichtM??DS.sichtM)/2)continue;
      const w=dsWert(d,f.u,"beschuetzen"); if(w>bester){ bester=w; wacht=f; }
    }
    const gelungen=!wacht||d.rr()<dsChance(d,a,wacht.u,"trick");
    dsKosten(d,a,"trick",DS.trickS,false);
    if(gelungen)dsMelde(d,"trick",a,b,A.name+" bedient sich heimlich bei "+B.name+".",{gelungen});
    else { dsLeerlauf(d,a); dsReiz(d,"freund",wacht.u,a); dsMelde(d,"trick",a,b,wacht.name+" passt auf und erwischt "+A.name+".",{gelungen}); }
    if(gelungen)dsVerhindert(d,"stoerung",a,b,DS.trickS,null,"trick");
    else dsVerhindert(d,"schutz",a,b,DS.trickS,wacht.u,"erwischt");
    dsEreignis(d,"trick",a,b,{retter:gelungen?null:wacht.u,gerettet:gelungen?null:b,ausgang:gelungen?"gelungen":"erwischt",dreckig:true});
    const sorte=d.c.foul?d.c.foul("trick",a,b,{dreckig:true}):"heimlich";
    const karte=sorte?dsUrteil(d,a,sorte,b,{grund:"trick",gewirkt:gelungen}):null;
    return {gelungen, aufpasser:wacht&&wacht.u, karte};
  }
  // SZENE OHNE NAEHE: sind die beiden auseinander (weiter als nahM mal abbruchFaktor) oder ist einer vom Platz, endet sie ohne Sieger und ohne Karte aus dem Ausgang.
  function dsVerloren(d,s){
    if(s.weicht)return false;   // ausgewichen: dass die beiden auseinandergeraten, ist der Sinn der Sache
    const weg=(u)=>!!(d.c.vomPlatz&&d.c.vomPlatz(u));
    return weg(s.a)||weg(s.b)||dsAbstandM(d,s.a,s.b)>(d.c.nahM??DS.nahM)*DS.abbruchFaktor;
  }
  function dsAbbrechen(d,s){
    d.szenen=d.szenen.filter(x=>x!==s);
    if(s.art!=="duell"&&s.art!=="rangelei")return;
    dsKosten(d,s.a,s.art,s.t,false); dsKosten(d,s.b,s.art,s.t,false);
    dsMelde(d,"abgebrochen",s.a,s.b,dsVon(d,s.a).name+" und "+dsVon(d,s.b).name+" kommen auseinander.");
    dsEreignis(d,s.art,s.anfaenger??s.a,(s.anfaenger??s.a)===s.a?s.b:s.a,{ausgang:"abgebrochen",abstandM:s.abstandM});
  }
  // DIE UHR. Die Disziplin ruft das jeden Takt mit ihren Sekunden.
  function dsTakt(d,dt){
    d.t+=dt;
    const kuehl=Math.pow(0.5,dt/DS.spannung.halbwertS);
    const ruhiger=Math.pow(0.5,dt/DS.lust.leerlaufHalbwertS);
    for(const e of d.spannung.values()){ e.wert=e.start+(e.wert-e.start)*kuehl; e.jagden*=ruhiger; }
    for(const f of d.figuren.values())f.leerlauf*=ruhiger;
    for(const h of d.helfer.slice()){
      h.t+=dt;
      if(dsRaus(d,h.u)||h.t>DS.anlaufS||(!h.getroffen&&!dsBedroht(d,h))){ d.helfer=d.helfer.filter(x=>x!==h); continue; }
      if(dsNah(d,h.u,h.gegen))dsBeschuetzerAngekommen(d,h);
    }
    dsStreitTakt(d,dt);
    dsSchiriTakt(d,dt);
    dsFrustTakt(d,dt);
    for(const s of d.szenen.slice()){
      if(!d.szenen.includes(s))continue;
      if(dsVerloren(d,s)){ dsAbbrechen(d,s); continue; }
      s.t+=dt;
      // PUSTE (nur Disziplinen mit `c.puste(u,anteil)`, Anteil vom Vorrat): kurz nach dem Sprung, ins Leere kostet mehr als wegkommen.
      if(s.weicht&&!s.pusteGebucht&&s.t>=DS.weich.pusteAbS&&d.c.puste){ s.pusteGebucht=true; d.c.puste(s.a,DS.weich.pusteFehlgriff); d.c.puste(s.b,s.weicht==="flucht"?DS.weich.pusteFlucht:DS.weich.pusteWeicht); }
      if(s.art==="duell")while(s.schlaege.length<s.anzahl&&s.naechster<=s.t){ dsSchlag(d,s); s.naechster+=DS.duell.schlagS; }
      if(s.t>=s.dauer){ d.szenen=d.szenen.filter(x=>x!==s); dsEnde(d,s); }
    }
    if(!dsGross(d)&&!dsZoff(d))for(const w of d.wartend.slice()){
      if(d.t>w.bis){ d.wartend=d.wartend.filter(x=>x!==w); continue; }
      if(!dsBereit(d,w.a)||!dsBereit(d,w.b)||!dsNah(d,w.a,w.b))continue;
      if(d.c.duellRestS&&d.c.duellRestS()<dsDuellMinS())continue;   // passt nicht mehr in die Runde
      d.wartend=d.wartend.filter(x=>x!==w);
      dsDuell(d,w.a,w.b,null); break;
    }
  }
  // POSE fuer die Disziplin (vorhandene Bewegungen: walk, angriff, treffer, tod, steh): {pose, seit, zu, zittern, prog?, vor?} oder null = sie macht ihr Eigenes.
  // `prog` (0..1) = so weit ist die Bewegung; `vor` = nur gezeigt: so viele Meter Richtung Gegner (negativ = zurueck). Die Rechnung bewegt niemanden.
  const dsStufe=(x,a,b)=>Math.max(0,Math.min(1,(x-a)/(b-a)));
  function dsDuellPose(d,s,u,zu){
    const T=DS.duell, k=Math.floor((s.t-T.vorlaufS)/T.schlagS), x=s.t-T.vorlaufS-k*T.schlagS;
    const steh={pose:"steh", seit:0, zu, zittern:0, vor:0};
    if(k<0||k>=s.anzahl)return steh;
    if(dsSchlaeger(s,k)===u){
      if(x>=T.animS)return steh;
      // Ausholen (zurueck), Zustossen (vor), kurz stehen, zurueck in den Stand.
      const vor=x<0.35?-T.ausholM*dsStufe(x,0,0.35):x<T.treffS?-T.ausholM+(T.ausholM+T.ausfallM)*dsStufe(x,0.35,T.treffS):T.ausfallM*(1-dsStufe(x,0.8,T.animS));
      return {pose:"angriff", seit:x, prog:x/T.animS, zu, zittern:0, vor};
    }
    const q=x-T.treffS, l=s.schlaege[k];
    if(q<0||!l)return steh;
    const zurueck=T.zurueckM*dsStufe(q,0,0.15)*(1-dsStufe(q,0.55,1.0));
    // Getroffen: zuckt und weicht zurueck. Daneben: nur ein Schritt nach hinten.
    if(l.trifft&&q<0.8)return {pose:"treffer", seit:q, prog:q/0.8, zu, zittern:q<0.3?1.6:0, vor:-zurueck};
    return {...steh, vor:l.trifft?0:-zurueck};
  }
  function dsPose(d,u){
    const P=dsPoseRoh(d,u);
    // Eingebackenes Blut: nie die Liege-Bilder, sondern benommen zusammengesackt.
    if(P&&P.pose==="tod"&&d.c.blutig&&d.c.blutig(u))return {...P, pose:"treffer", prog:0.45, zittern:0.4};
    return P;
  }
  function dsPoseRoh(d,u){
    const s=dsSzeneVon(d,u), w=dsWunsch(d,u);
    if(w)return {pose:"walk", seit:d.t, zu:w.art==="hin"||w.art==="schutz"?w.gegner:null, zittern:0};
    if(s){
      const zu=s.a===u?s.b:s.a;
      if(DS_FRUST_SZENEN.includes(s.art))return dsFrustPose(s,u,zu);
      if(s.art==="duell")return dsDuellPose(d,s,u,zu);
      if(s.art==="rangelei"){ const k=Math.floor(s.t/0.55); return {pose:(k%2===0)===(s.a===u)?"angriff":"treffer", seit:s.t-k*0.55, zu, zittern:1}; }
      if(s.art==="tackling"){
        // Ausgewichen: der Angreifer schlaegt ins Leere und stolpert, der andere laeuft.
        if(s.weicht)return s.a===u?{pose:s.t<0.6?"angriff":"treffer", seit:s.t<0.6?s.t:s.t-0.6, zu, zittern:0}:{pose:"walk", seit:d.t, zu:null, zittern:0};
        if(s.a===u)return {pose:s.sitzt?"angriff":"treffer", seit:s.t, zu, zittern:0};
        return {pose:s.sitzt?"tod":"angriff", seit:s.t, zu, zittern:0};
      }
      if(s.art==="abschirmen")return {pose:s.a===u?"angriff":"treffer", seit:Math.min(s.t,0.6), zu, zittern:0};
      if(s.art==="hilfe"&&s.a===u)return {pose:"angriff", seit:0.2, zu, zittern:0};
    }
    const G=dsGesteVon(d,u);
    if(G)return dsGestePose(G,d.t);
    const f=dsVon(d,u);
    if(f&&d.t<f.trickBis)return {pose:"angriff", seit:DS.trickS-(f.trickBis-d.t), zu:f.trickZu, zittern:0};
    if(f&&f.aufgegeben)return {pose:"tod", seit:1, zu:null, zittern:0};
    if(f&&d.t<f.wutBis)return {pose:"angriff", seit:DSF.wutS-(f.wutBis-d.t), zu:null, zittern:1.2};
    if(f&&dsBenommen(d,u)>0)return {pose:f.liegt?"tod":"treffer", seit:1, zu:null, zittern:f.liegt?0:0.5};
    // Zuschauen: wer am Rand der Buehne steht, schaut zum Duell.
    const g=dsGross(d);
    if(g&&f&&!f.raus&&!dsBleibt(d,u)&&dsAbstand(d.c.ort,u,g.a)<dsBuehneM(d)+2)return {pose:"steh", seit:0, zu:g.a, zittern:0};
    return null;
  }
  // Zaehlung je Spieler (Name -> Zaehler), fuer Zusammenfassung und spaeter den Verletzungswurf.
  function dsBilanz(d){ const aus={}; for(const f of d.figuren.values())aus[f.name]={...f.z, seite:f.seite}; return aus; }
