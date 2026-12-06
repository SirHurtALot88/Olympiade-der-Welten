  // ===================================================================================
  // MINI-DM ALS 4-TEAM-FREE-FOR-ALL — Chris' Sonderregel (06.09.), recherchiert in
  // docs/design/mini-dm-4-team-ffa-recherche-06-09.md: vier Teams, je ein Kaempfer, vier
  // Runden (eine je Rolle), ein Leben, Rundenpunkte 4-3-2-1, Liga 2-1-0-0.
  //
  // DIE RUNDE IST SEIT 13.10. EIN SCHLAGWECHSEL, KEIN GERANGEL AUF DEM SANDPLATZ MEHR.
  // Bis hierher lief jede FFA-Runde ueber denselben stepSimStumm-Takt wie das 4-gegen-4
  // (Laufwege, Ecken, Rueckstoss, Kit-Skills, Mana). Gemessen (docs/design/
  // mini-dm-nachtkonzept-03-10.md Abschnitt 1.3/1.5, und neu in scripts/miss-mini-dm-ffa-
  // abnahme.mjs): rho je Runde 0,40, der Eignungsbeste gewinnt seine Runde in der Haelfte der
  // Faelle. Die Ursache sitzt im Aufbau, nicht in einem Rezeptgewicht:
  //   1. PROFIL STATT SUMME. Der Nahkampf traf Profile aufeinander (mein ANG gegen dein VER),
  //      nicht die gewichtete Summe, die die Matrix verlangt; aufEignung() normiert nur LP,
  //      ANG und VER, Tempo/Ausdauer/Mana liegen ausserhalb (Fechten/TDM/Battlefield-Befund).
  //   2. GEOMETRIE ALS LOTTERIE. Ecke, Rueckzugsrichtung (`u.side===0`, s. Spiegeltest) und
  //      Laufwege entschieden mit, wer wen zuerst trifft — Varianz ohne Bezug zur Eignung.
  //   3. EIN EIGENES SYSTEM NEBEN DER MATRIX. Chris am 13.10., woertlich: „auch das FFA soll
  //      nach den gewichtungen geschehen die vorgegeben sind! weil du schreibst eigenes
  //      system, nirgendwo soll ein 'EIGENES' system genutzt werden sondern die vorgegebene
  //      Verteilung! Intelligenz kann dabei ja auch für schwachstellen genutzt werden oder
  //      positionierung, spirit für kurzfristiges zusammenarbeiten mit anderen kontrahenten
  //      um ggf. zu gewinnen".
  //
  // DER NEUE KERN (Nachtkonzept „Der letzte Stand", Abschnitt 3, plus Chris' zwei neue Wege):
  // jede Runde sind hoechstens MDFFA.takte Takte; in jedem Takt waehlt jeder Stehende ein
  // Ziel und schlaegt einmal zu. JEDES der acht Gewichte aus BASIS_JE_DISC["mini-dm"] (das ist
  // lib/player-generator/spiel-eignung-overrides.ts, nicht von Hand) hat GENAU EINEN benannten
  // Kanal, und seine Staerke ist sein Gewicht (s. mdffaKanaele unten) — es gibt keine zweite
  // Gewichtung neben der vorgegebenen:
  //
  //   torment 21  Wucht je Treffer, Primaerweg beim Finisher setzen
  //   health  18  Stand (wie viel einer einstecken kann), Nebenweg beim Finisher ueberstehen
  //   power   14  Wucht je Treffer, Nebenweg beim Finisher setzen
  //   stamina 14  Ausdauer: wie wenig die Wucht ab Takt 5 nachlaesst, wie wenig der Ring frisst
  //   will    12  Standhalten: Primaerweg beim Finisher ueberstehen
  //   dexterity 9 Treffer landen
  //   intelligence 6  SCHWACHSTELLE (liest, wer wackelt, und schlaegt dorthin) und
  //                   POSITIONIERUNG (stellt sich so, dass von zwei Angreifern nur einer ankommt)
  //   spirit  6   ZWECKBUENDNIS: zwei Nicht-Fuehrende tun sich fuer zwei Takte gegen den
  //               Fuehrenden zusammen (greifen sich nicht an, nehmen ihn in die Zange)
  //
  // MENGE AUS DER EIGNUNG, FORM AUS DEM PROFIL — dasselbe Prinzip wie aufEignung(), hier aber
  // fuer ALLE Kanaele: jeder Kanal liest `E + kappa·(a − E)`, E ist die Mini-DM-Eignung des
  // Kaempfers (mit Slot-Aufschlag, Formkarte, Mutator, genau wie in baueEinheit()), a das
  // effektive Attribut. Ein Golem bleibt zaeh, ein Peiniger bleibt hart — WIE VIEL einer
  // insgesamt ist, sagt die vorgegebene Verteilung.
  //
  // BEWUSST NICHT ANGEFASST: das 4-gegen-4-Chassis (build()/stepSim(), MOTOREN["mini-dm"],
  // TDM, Battlefield) — das FFA hat jetzt eine eigene Runden-Funktion daneben, kein geteilter
  // Code wird umgebaut. Rollen, Rundenpunkte, Ligapunkte und Event-Tiebreak unveraendert.

  // Die vier festen Rollen dieser Disziplin, in der Reihenfolge aus SLOTS_JE_DISC["mini-dm"]
  // (Frontliner, Finisher, Trick Fighter, Iron Guard) — das IST N=4 aus Chris' Auftrag,
  // s. Recherche Abschnitt 4.1 ("N=4, eine Runde je bestehender Rolle", empfohlen statt
  // eines neuen variablen Mini-DM-Kaders).
  const MINI_DM_FFA_ROLLEN=Object.freeze(SLOTS_JE_DISC["mini-dm"].map(s2=>s2.id));

  // SECHS ROLLEN JE KADERGROESSE (PR 2 des 6-PR-Plans, 21.10.): die UI-Rollen-Infrastruktur
  // (lib/lineups/matchday-slot-roles.ts) fuehrt fuer Mini-DM seit je SECHS Rollen-Themen
  // (frontliner/finisher/trickfighter/ironguard/chaosdriver/lasthit) — der FFA-Kampfmotor
  // kannte bis hierher nur die ersten vier (MINI_DM_FFA_ROLLEN oben, aus dem unveraenderten
  // SLOTS_JE_DISC["mini-dm"]). MINI_DM_FFA_ROLLEN6 ist die VOLLE Liste (k=6), aus
  // MINI_DM_FFA_SLOTS_JE_K[6] (s. Kopfkommentar dort) — dieselben sechs Rollen-Ids, die die
  // Aufstellungs-UI fuer eine 6er-Kadergroesse zeigt. Reine Erweiterung: NICHTS wird dadurch
  // gebucht, kein bestehender Aufrufer liest diese Konstante ohne es ausdruecklich zu wollen.
  const MINI_DM_FFA_ROLLEN6=Object.freeze(MINI_DM_FFA_SLOTS_JE_K[6].map(s2=>s2.id));

  // ROLLEN(-DEFINITIONEN) FUER EINE GEGEBENE KADERGROESSE k. Ohne k (null/undefined) EXAKT
  // der alte Vierer-Pfad: `rollen`=MINI_DM_FFA_ROLLEN, `rollenDefs`=null (kein Slot-Profil
  // durchgereicht -- mdffaKaempfer() faellt dann auf den alten SLOTVON-Nachschlag zurueck,
  // s. slotAufschlagMit()/betroffeneAttributeMit()). MIT k (2..6) die k-spezifischen
  // Profile aus MINI_DM_FFA_SLOTS_JE_K -- fuer k=4 sind das, aus derselben Quelle gebaut,
  // dieselben Profile wie der Altpfad (Property-Test "mit {k:4} wie ganz ohne Optionen").
  function mdffaRollenFuerK(k){
    if(k==null)return {rollen:MINI_DM_FFA_ROLLEN, rollenDefs:null};
    const defs=MINI_DM_FFA_SLOTS_JE_K[k];
    if(!defs)throw new Error("mdffaRollenFuerK: unbekannte Mini-DM-Kadergroesse k="+k+" -- erwartet 2..6.");
    return {rollen:defs.map(s2=>s2.id), rollenDefs:defs};
  }

  // RUNDENPUNKTE, unveraendert aus der Recherche (Abschnitt 4.3) — Chris hat NUR die
  // Liga-Punkte-Frage ueberstimmt ("mini dm 2-1-0-0 will ich dann"), nicht diese hier.
  const MINI_DM_FFA_RUNDENPUNKTE=Object.freeze([4,3,2,1]);

  // LIGA-PUNKTE FUER DIE EVENT-ENDPLATZIERUNG — Chris' AUSDRUECKLICHE UEBERSTEUERUNG der
  // recherchierten Empfehlung. Die Recherche (Abschnitt 3, Option A) empfahl "Sieger nimmt
  // alles", 2/0/0/0, weil das als einzige der drei Optionen eins zu eins Chris' eigene
  // Formulierung spiegelt ("das darf nicht so viel zaehlen wie zwei Disziplinen") UND weil
  // die Summe dabei IMMER exakt 2 bleibt — genau das Budget, das ein normales Arena-Duell
  // zahlt (ARENA_TEAM_POINTS in battle-mode-arena-team-points.ts: Sieg 2, Unentschieden
  // 1, Niederlage 0, macht in Summe immer 2).
  //
  // Chris hat das, nach Vorlage dieser Empfehlung, AUSDRUECKLICH ANDERS ENTSCHIEDEN:
  // woertlich "mini dm 2-1-0-0 will ich dann". Das wird hier eins zu eins umgesetzt, NICHT
  // die Forschungsempfehlung. Ehrlich benannt, weil es die Recherche selbst so verlangt
  // (Abschnitt 3 nennt die Budget-Rechnung als Grund fuer Option A): 2+1+0+0 = 3, nicht 2 —
  // ein Mini-DM-Event zahlt damit anderthalbmal so viel Liga-Punkte-Summe wie jedes andere
  // Arena-Duell an jedem anderen Spieltag, das Doppel-Sieger-Risiko, vor dem Chris selbst
  // gewarnt hatte ("2 Sieger-Teams mit 2 Punkten waere wie zwei Diszis"), aber knapper.
  // Das ist keine offene Frage mehr, sondern eine getroffene, hier dokumentierte
  // Entscheidung — nicht in einer naechsten Runde durch die Forschungsempfehlung ersetzen.
  const MINI_DM_FFA_LIGAPUNKTE=Object.freeze([2,1,0,0]);

  // PLATZIERUNGSPUNKTE MIT GLEICHSTAND-TEILUNG — dieselbe Sport-Standard-Regel, die schon
  // an den ligaweiten Rang-zu-Punkte-Tabellen und in der Recherche (Abschnitt 3/4.3) steht:
  // wer gleichauf liegt, teilt die Punkte der belegten Plaetze untereinander auf. Nimmt
  // WERTE (absteigend besser) und eine Punktetabelle je Platz, liefert Punkte in der
  // Reihenfolge der uebergebenen Werte zurueck (nicht sortiert) plus den 1-basierten
  // Platz je Eintrag (bei Gleichstand der BESTE der geteilten Plaetze, wie ueblich in
  // Ranglisten — "gleichauf Erster" statt "gleichauf Zweiter").
  function verteilePlatzierungspunkte(werte,punkteJePlatz){
    const idxSortiert=werte.map((w,i)=>i).sort((a,b)=>werte[b]-werte[a]);
    const punkte=new Array(werte.length).fill(0), platz=new Array(werte.length).fill(0);
    let i=0;
    while(i<idxSortiert.length){
      let j=i;
      while(j+1<idxSortiert.length&&werte[idxSortiert[j+1]]===werte[idxSortiert[i]])j++;
      const geteilt=punkteJePlatz.slice(i,j+1).reduce((a,b)=>a+b,0)/(j-i+1);
      for(let k=i;k<=j;k++){punkte[idxSortiert[k]]=geteilt; platz[idxSortiert[k]]=i+1;}
      i=j+1;
    }
    return {punkte,platz};
  }

  // PARAMETER DES SCHLAGWECHSELS: Grundwerte in ARENA_ART["mini-dm"].ffa (EINE Quelle, s.
  // dort). MDFFA ist die laufende Kopie — umstellen darf sie nur eine Mess-Sonde
  // (window.__arena.miniDmFfaParameter), im Spielbetrieb ist sie immer gleich dem Grundwert.
  const mdffaGrund=()=>JSON.parse(JSON.stringify(ARENA_ART["mini-dm"].ffa));
  let MDFFA=mdffaGrund();
  // DAUER-REGEL "neu2" (01.12., docs/design/dauer-minidm-01-12.md): lange Rollenrunden und ein Finale. `MDFFA_LANG` ist die laufende Kopie von
  // ARENA_ART["mini-dm"].ffaLang (umstellen darf sie nur eine Mess-Sonde, `window.__arena.miniDmFfaLang`); `mdffaLangVon(basis,finale)` legt sie ueber die
  // Basis-Parameter (tief gemischt, ohne `basis` zu veraendern). Gewertet wird nur bei kampfZwNeu() (Laufwege, Orte) UND Dauer-Regel "neu2".
  const mdffaLangGrund=()=>JSON.parse(JSON.stringify(ARENA_ART["mini-dm"].ffaLang));
  let MDFFA_LANG=mdffaLangGrund();
  function mdffaMischTief(ziel,q){
    for(const k in q){ if(q[k]&&typeof q[k]==="object"&&!Array.isArray(q[k])){ ziel[k]=ziel[k]||{}; mdffaMischTief(ziel[k],q[k]); } else ziel[k]=Array.isArray(q[k])?q[k].slice():q[k]; }
  }
  function mdffaLangVon(basis,mitFinale){
    const l=JSON.parse(JSON.stringify(MDFFA_LANG)), f=l.finale||{}; delete l.finale;
    const r=JSON.parse(JSON.stringify(basis)); mdffaMischTief(r,l); if(mitFinale)mdffaMischTief(r,f);
    return r;
  }
  // Gilt fuer dieses Event die lange Form? `opt.dauer` (vom Runner aus dem Saison-Stempel, s. `lib/resolve/dauer-nach-kadergroesse.ts`) vor Messhebel/Umschlag/Vorgabe.
  function mdffaDauerNeu2(opt,kampfNeu){
    if(!kampfNeu)return false;
    const d=opt&&opt.dauer!=null?opt.dauer:dauerRegel();
    return d==="neu2";
  }

  // ZUFALL JE (SAAT, KAEMPFER, TAKT, ZWECK) aus einem Hash statt aus der laufenden rr()-Kette.
  // Jede Entscheidung bekommt IHRE Zahl, egal was davor passiert ist: hebt die Pp-Messung bei
  // einem Kaempfer ein Attribut, sehen alle uebrigen Wuerfe derselben Runde dieselben Zahlen —
  // der Vergleich bleibt gepaart, statt dass ein einziger zusaetzlicher Wurf die ganze Kette
  // verschiebt (dieselbe Methode wie im Konzeptmodell, Nachtkonzept Anhang A Punkt 4).
  // `wer` ist der Team-Index (side 0..3), nicht die Ecke — ohne Geometrie gibt es keine Ecke,
  // die bevorzugt sein koennte, und vier gleiche Kaempfer bleiben vollkommen symmetrisch.
  const mdffaMisch=(h)=>{h^=h>>>16;h=Math.imul(h,0x85ebca6b);h^=h>>>13;h=Math.imul(h,0xc2b2ae35);h^=h>>>16;return h>>>0;};
  function mdffaZufall(saat,wer,takt,zweck){
    let h=mdffaMisch((saat>>>0)^0x9e3779b9);
    h=mdffaMisch(h^Math.imul(wer+1,0x27d4eb2f));
    h=mdffaMisch(h^Math.imul(takt+1,0x165667b1));
    h=mdffaMisch(h^Math.imul(zweck+1,0x61c88647));
    return h/4294967296;
  }
  // Zwecke — feste Nummern, damit ein neuer Wurf nie die Zahl eines alten verschiebt.
  const MDFFA_ZWECK={buendnis:1, schwachstelle:2, vergeltung:3, ziel:4, position:5, positionWahl:6,
    treffer:7, finisher:8, reihenfolge:9};

  // DIE KANAELE EINES KAEMPFERS. Eignung und effektive Attribute entstehen Zeile fuer Zeile wie
  // in baueEinheit() (Slot-Aufschlag haengt an der Rolle, Formkarte/Stufe trifft jeden gleich,
  // Mutator ueber gehoben()/eigMutator(), Messhebel ueber hebungRoh()/eigHebung()) — dieselbe
  // Eignung, die auch die 4-gegen-4-Abnahme und `disziplinProbe` als `eig` melden.
  //
  // Jeder Kanal liest `c = E + kappa·(a − E)` (Menge aus der Eignung, Form aus dem Profil) und
  // daraus die Abweichung `dv = (c − R)/R` von der Mitte R. Ein Kanal wirkt mit
  //     1 + spreizung · hebel_kanal · Σ (gewicht_X/100) · dv_X     (ueber seine Attribute X)
  // — die Gewichte sind die aus BASIS_JE_DISC, also die vorgegebene Verteilung. `hebel` gleicht
  // nur aus, wie stark eine Mechanik ueberhaupt auf die Wertung durchschlaegt (ein Treffer-
  // prozent wirkt anders als ein Lebenspunkt); kalibriert per Budget-Methode, s.
  // ARENA_ART["mini-dm"].ffa.
  //
  // ZWEI BYTE-IDENTISCHE WRAPPER (PR 2 des 6-PR-Plans, 21.10.): `slotAufschlagMit`/
  // `betroffeneAttributeMit` erweitern `slotAufschlag`/`betroffeneAttribute` um ein
  // optionales `slotDef` (ein Eintrag aus MINI_DM_FFA_SLOTS_JE_K) — OHNE `slotDef` exakt
  // das alte Verhalten (SLOTVON-Nachschlag ueber `slotId`), byte-identisch. Gebraucht fuer
  // Chaos Driver/Last Hit (k=5/6): die stehen in SLOTVON gar nicht (das kennt nur die vier
  // Rollen aus SLOTS_JE_DISC["mini-dm"]), brauchen also ihr Profil direkt uebergeben.
  function slotAufschlagMit(p,slotId,d,slotDef){
    if(!slotDef)return slotAufschlag(p,slotId,d);
    const basis=BASIS_JE_DISC[d]; if(!basis)return 0;
    const roh=(gewichtet(p.a,slotDef.profil)-gewichtet(p.a,basis))*2.2;
    return Math.max(-8.5,Math.min(8.5,Math.round(roh*10)/10));
  }
  function betroffeneAttributeMit(slotId,dId,eng,slotDef){
    if(!slotDef)return betroffeneAttribute(slotId,dId,eng);
    const W=BASIS_JE_DISC[dId]||{};
    const breit=Object.keys(W).filter(k=>W[k]>0);
    if(!eng)return breit;
    // FOKUS-REGEL FUER DEN NEUEN PFAD: im FFA speist JEDES Matrix-Attribut einen benannten
    // Kanal (s. Kopfkommentar oben) — die Rezept-Pruefung des 4-gegen-4-Chassis
    // (betroffeneAttribute() oben, "speist dieses Attribut einen Kampfwert?") kennt diese
    // FFA-Kanaele gar nicht und passt hier nicht. Fokus ist deshalb einfach [gross,klein],
    // soweit die Matrix das ueberhaupt gewichtet — betrifft praktisch nur Last Hit
    // (intelligence/spirit), deren Fokus die Rezept-Pruefung sonst als "speist nichts"
    // verworfen und auf "breit" zurueckgefallen waere.
    const fokus=[slotDef.gross,slotDef.klein].filter(k=>W[k]>0);
    return fokus.length?fokus:breit;
  }
  function mdffaKaempfer(p,side,slotId,slotDef){
    const d="mini-dm";
    const engPunkte=slotId?slotAufschlagMit(p,slotId,d,slotDef):0;
    const breitPunkte=breitPunkteVon(p,d);
    const eigOhneMutator=(p.d&&p.d[d]!=null?p.d[d]:gewichtet(p.a,BASIS_JE_DISC[d]||{}))
                  +engPunkte+breitPunkte+eigHebung(p,d);
    const E=eigOhneMutator+eigMutator(p,d);
    let attr=mitAufschlag(gehoben(p),engPunkte,betroffeneAttributeMit(slotId,d,true,slotDef),d);
    attr=mitAufschlag(attr,breitPunkte,betroffeneAttributeMit(slotId,d,false,slotDef),d);
    const P=MDFFA, R=P.mitte, W=BASIS_JE_DISC[d]||{};
    // Zwei Formanteile: `kappa` fuer die Grundkanaele (Stand, Wucht, Treffer, Ausdauer), wo
    // jedes Profil-Zuviel die Rangtreue kostet, und `kappaWege` fuer die WEGE (Finisher setzen/
    // halten, Schwachstelle, Positionierung, Zweckbuendnis) — dort soll das Profil sichtbar
    // entscheiden, wer welchen Weg geht (Chris' Mehrwege-Leitlinie, CLAUDE.md).
    const dvK=(kp)=>(at)=>(E+kp*((attr[at]||0)-E)-R)/R;
    const dvGrund=dvK(P.kappa), dvWeg=dvK(P.kappaWege!=null?P.kappaWege:P.kappa);
    const g=(at)=>(W[at]||0)/100;
    const S=P.spreizung, H=P.hebel;
    const kanalMit=(dv)=>(hebel,atts)=>S*hebel*atts.reduce((s,at)=>s+g(at)*dv(at),0);
    const kanal=kanalMit(dvGrund), weg=kanalMit(dvWeg);
    const klemme=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
    const stand0=P.stand*klemme(1+kanal(H.stand,["health"]),0.25,3);
    return {
      side, n:p.n, slot:slotId||null, eig:E, eigOhneMutator, mutatorTreffer:mutatorTreffer(p),
      // Kanalwerte (fertig gerechnet, damit die Runde nur noch wuerfelt)
      stand0, stand:stand0,
      wucht:P.wucht*klemme(1+kanal(H.wucht,["torment","power"]),0.2,3),
      treffer:klemme(P.treffer+kanal(H.treffer,["dexterity"]),0.15,0.97),
      // Ausdauer: 1 = Durchschnitt, kleiner = ermuedet langsamer (Wuchtverlust ab Takt 5, Ring)
      ermuedung:klemme(1-kanal(H.ausdauer,["stamina"]),0.2,1.8),
      // Finisher: Primaerweg und Nebenweg (Chris' Mehrwege-Leitlinie): wer setzt, nimmt den
      // besseren seiner zwei Wege, Torment voll oder Power gedaempft; wer steht, Will voll
      // oder Health gedaempft.
      setzen:Math.max(weg(H.finisher,["torment"]),P.nebenweg*weg(H.finisher,["power"])),
      halten:Math.max(weg(H.finisher,["will"]),P.nebenweg*weg(H.finisher,["health"])),
      // Intelligence: Schwachstelle lesen (Zielwahl) und Positionierung (Ausweichen vor dem
      // Doppelangriff) — zwei Wege desselben Kopfes.
      schwach:klemme(P.schwachstelle.basis+weg(H.schwachstelle,["intelligence"]),0,0.95),
      position:klemme(P.position.basis+weg(H.position,["intelligence"]),0,0.95),
      // Spirit: Bereitschaft zum kurzfristigen Zweckbuendnis.
      geist:weg(H.buendnis,["spirit"]),
      // KAMPF-ZIELWAHL (28.11., s. KZW_KONSTANTE): Klugheit aus Dexterity/Will (die Mini-DM-Matrix fuehrt kein Kopf-Attribut),
      // Neigung aus der Persoenlichkeit. Nur die neue Regel liest beides.
      klug:kzwKlugheit("mini-dm",E,attr,P.kappaWege!=null?P.kappaWege:P.kappa,W,S), pers:leitePers(p).key, kzwI:side, kzwZiel:null,
      // Laufzustand
      raus:false, rausTakt:null, rausArt:null, angeschlagen:false, wert:0, letzterAngreifer:null,
      st:{treffer:0, schlaege:0, wucht:0, finishes:0, kos:0, ueberstanden:0, schwachstellen:0,
          ausgewichen:0, buendnisse:0, beute:0, bruch:null}
    };
  }

  // Wie viel einer aus einem Zweckbuendnis macht: 1 = Mitte, 0 = gar nichts, hoechstens 2.
  const mdffaGeistFaktor=(k)=>Math.max(0,Math.min(2,1+k.geist));

  // EINE RUNDE ALS SCHLAGWECHSEL. `kaempfer` sind vier mdffaKaempfer() (Index = side), `saat`
  // die Rundensaat. Rueckgabe: die Kaempfer (mit Wertung `wert`) und das Takt-Protokoll fuer
  // Ticker und Anzeige (`takte[i].ereignisse`, `takte[i].stand`). Kein rr(), kein Zustand
  // ausserhalb der Argumente — dieselben Eingaben liefern bitgleich dieselbe Runde.
  function mdffaSchlagwechsel(kaempfer,saat,neu,duell){
    const P=MDFFA, Z=MDFFA_ZWECK, wurf=(wer,takt,zweck)=>mdffaZufall(saat,wer,takt,zweck);
    const takte=[];
    // NEUE REGEL (KZW, 28.11.): Plaetze auf dem Kreis, Laufwege und Zielwahl wie im TDM-Gefecht (s. KZW_KONSTANTE).
    if(neu)kzwStartMiniDm(kaempfer,duell);
    let pakt=null; // {a,b,gegen,bis}
    let gespielt=0;
    const stehend=()=>kaempfer.filter(k=>!k.raus);
    for(let t=1;t<=P.takte;t++){
      const ereignisse=[];
      const vorn=stehend();
      if(vorn.length<=1)break;
      gespielt=t;
      // 1) ZWECKBUENDNIS (Spirit). Ein laufender Pakt endet nach seiner Dauer, sobald der
      // Gejagte oder ein Partner faellt — „kurzfristig", wie Chris es sagt.
      if(pakt&&(t>pakt.bis||kaempfer[pakt.gegen].raus||kaempfer[pakt.a].raus||kaempfer[pakt.b].raus)){
        ereignisse.push({typ:"buendnis-ende",a:pakt.a,b:pakt.b,gegen:pakt.gegen});
        pakt=null;
      }
      if(!pakt&&t>=2&&vorn.length>=3){
        // Der Fuehrende ist, wer nach Kampfrichterwertung vorn liegt (Gleichstand: mehr Stand,
        // dann Team-Index) — das Ziel, gegen das sich zwei andere zusammentun koennen.
        const fuehrer=vorn.slice().sort((x,y)=>y.wert-x.wert||y.stand-x.stand||x.side-y.side)[0];
        const rest=vorn.filter(k=>k!==fuehrer).sort((x,y)=>y.geist-x.geist||x.side-y.side);
        if(rest.length>=2&&fuehrer.wert>0){
          const [a,b]=rest;
          const chance=Math.max(0,Math.min(0.9,P.buendnis.basis+(a.geist+b.geist)/2));
          if(wurf(a.side*4+b.side,t,Z.buendnis)<chance){
            pakt={a:a.side,b:b.side,gegen:fuehrer.side,bis:t+P.buendnis.dauer-1};
            a.st.buendnisse++; b.st.buendnisse++;
            ereignisse.push({typ:"buendnis",a:a.side,b:b.side,gegen:fuehrer.side});
          }
        }
      }
      const partnerVon=(k)=>!pakt?null:(k.side===pakt.a?pakt.b:k.side===pakt.b?pakt.a:null);
      // 2) ZIELWAHL — Bindung an den Pakt, sonst Schwachstelle (Intelligence), sonst
      // Vergeltung, sonst Zufall. Alle Wuerfe auf dem Stand vom Taktbeginn.
      const angriffe=[];
      for(const A of vorn){
        const partner=partnerVon(A);
        let ziel=null, schwach=false, zange=false;
        if(partner!=null&&!kaempfer[pakt.gegen].raus){ ziel=kaempfer[pakt.gegen]; zange=true; }
        else{
          const feinde=vorn.filter(k=>k!==A&&k.side!==partner);
          if(!feinde.length)continue;
          if(neu){
            // Vergeltung bleibt (wer zuletzt getroffen hat, wird mit P.vergeltung zurueckgenommen -- wenn er in der Naehe steht),
            // sonst die Abwaegung (Schwachstelle nur auf wirklich Angeschlagene).
            const rache=A.letzterAngreifer!=null&&feinde.includes(kaempfer[A.letzterAngreifer])?kaempfer[A.letzterAngreifer]:null;
            if(rache&&kzwDist(A,rache)<=KZW["mini-dm"].naehe*0.6&&wurf(A.side,t,Z.vergeltung)<P.vergeltung)ziel=rache;
            else{ ({ziel,schwach}=kzwWahl("mini-dm",A,feinde,kaempfer,t,wurf,A.schwach)); if(schwach)A.st.schwachstellen++; }
          }else if(wurf(A.side,t,Z.schwachstelle)<A.schwach){
            ziel=feinde.slice().sort((x,y)=>x.stand/x.stand0-y.stand/y.stand0||x.stand-y.stand||x.side-y.side)[0];
            schwach=true; A.st.schwachstellen++;
          }else if(A.letzterAngreifer!=null&&feinde.includes(kaempfer[A.letzterAngreifer])
                   &&wurf(A.side,t,Z.vergeltung)<P.vergeltung){
            ziel=kaempfer[A.letzterAngreifer];
          }else{
            ziel=feinde[Math.min(feinde.length-1,Math.floor(wurf(A.side,t,Z.ziel)*feinde.length))];
          }
        }
        angriffe.push({A,ziel,schwach,zange,aktiv:true});
      }
      // NEUE REGEL: hinlaufen; wer danach nicht in Reichweite steht, laeuft an statt zu schlagen.
      if(neu){
        kzwBewegen("mini-dm",angriffe,kaempfer);
        for(const x of angriffe)x.A.kzwZiel=x.ziel.kzwI;
      }
      // 3) POSITIONIERUNG (Intelligence): wer von mindestens zwei zugleich angegangen wird,
      // stellt sich mit seiner Positionierungs-Chance so, dass nur EINER ankommt.
      for(const Zk of vorn){
        const auf=angriffe.filter(x=>x.ziel===Zk);
        if(auf.length<2)continue;
        if(wurf(Zk.side,t,Z.position)<Zk.position){
          const bleibt=Math.min(auf.length-1,Math.floor(wurf(Zk.side,t,Z.positionWahl)*auf.length));
          auf.forEach((x,i)=>{ if(i!==bleibt)x.aktiv=false; });
          Zk.st.ausgewichen++;
          ereignisse.push({typ:"position",wer:Zk.side,gegen:auf.filter((x,i)=>i!==bleibt).map(x=>x.A.side)});
        }
      }
      // 4) SCHLAEGE, gleichzeitig auf dem Stand vom Taktbeginn. Reihenfolge nur fuer die
      // Gutschrift, falls zwei Finisher denselben Gegner im selben Takt treffen.
      const schadenJe=new Map(), aufgegebenVon=new Map();
      const wuchtFaktor=(k)=>t>=5?Math.max(0.3,1-P.muedigkeit*(t-4)*k.ermuedung):1;
      const reihe=angriffe.map(x=>({x,r:wurf(x.A.side,t,Z.reihenfolge)})).sort((u,v)=>u.r-v.r).map(u=>u.x);
      for(const x of reihe){
        const {A,ziel}=x;
        if(neu&&!x.reicht){ ereignisse.push({typ:"anlauf",wer:A.side,ziel:ziel.side}); continue; }
        A.st.schlaege++;
        if(!x.aktiv){ ereignisse.push({typ:"leer",wer:A.side,ziel:ziel.side}); continue; }
        // Zange: die Verbuendeten treffen den Gejagten leichter. Deckung: der Gejagte trifft
        // einen der beiden schwerer, solange der andere ihm im Ruecken steht. Beides umso mehr,
        // je besser der Verbuendete zusammenarbeiten kann (sein Spirit-Kanal `geist`).
        const gedeckt=pakt&&A.side===pakt.gegen&&(ziel.side===pakt.a||ziel.side===pakt.b);
        const p=Math.max(0.05,Math.min(0.98,A.treffer
          +(x.zange?P.buendnis.zange*mdffaGeistFaktor(A):0)
          -(gedeckt?P.buendnis.deckung*mdffaGeistFaktor(ziel):0)));
        if(wurf(A.side,t,Z.treffer)>=p){ ereignisse.push({typ:"daneben",wer:A.side,ziel:ziel.side}); continue; }
        A.st.treffer++;
        ziel.letzterAngreifer=A.side;
        if(ziel.angeschlagen&&!aufgegebenVon.has(ziel)){
          // FINISHER-DUELL: setzt der Angreifer nach (Torment/Power) oder beisst sich der
          // Angeschlagene durch (Will/Health)?
          const logit=P.finisher.basis+A.setzen-ziel.halten;
          const chance=1/(1+Math.exp(-logit));
          if(wurf(A.side*4+ziel.side,t,Z.finisher)<chance){
            aufgegebenVon.set(ziel,A);
            ereignisse.push({typ:"finisher",wer:A.side,ziel:ziel.side});
            continue;
          }
          ziel.st.ueberstanden++; ziel.wert+=P.wertung.ueberstanden;
          ereignisse.push({typ:"uebersteht",wer:ziel.side,von:A.side});
        }
        const dmg=A.wucht*wuchtFaktor(A)*(x.schwach?1+P.schwachstelle.bonus:1);
        ziel.stand-=dmg; A.wert+=dmg; A.st.wucht+=dmg;
        const m=schadenJe.get(ziel)||new Map(); m.set(A,(m.get(A)||0)+dmg); schadenJe.set(ziel,m);
        ereignisse.push({typ:x.schwach?"schwachstelle":x.zange?"zange":"treffer",wer:A.side,ziel:ziel.side,wucht:+dmg.toFixed(1)});
      }
      // 5) DER RING (Fables M-4, Nachtkonzept K5): ab Takt `ring.ab` frisst er Stand, gedaempft
      // durch Ausdauer — erzwingt ein Ende in fester Sendezeit.
      const ringI=t-P.ring.ab;
      if(ringI>=0){
        const roh=P.ring.stufen[Math.min(P.ring.stufen.length-1,ringI)];
        for(const k of vorn){ k.stand-=roh*k.ermuedung; }
        ereignisse.push({typ:"ring",schaden:roh});
      }
      // 6) WER GEHT? Aufgabe nach Finisher, Aufgabe durch Schaden (Gutschrift an den, der in
      // diesem Takt am meisten Schaden an ihm gemacht hat), Bruchpunkt.
      for(const k of vorn){
        // GETEILTE BEUTE: faellt der Gejagte, solange das Zweckbuendnis steht, schreiben die
        // Kampfrichter den Bonus BEIDEN Verbuendeten gut — der Grund, ueberhaupt ein Buendnis
        // einzugehen („um ggf. zu gewinnen").
        const beute=(A,bonus)=>{
          if(pakt&&k.side===pakt.gegen&&(A.side===pakt.a||A.side===pakt.b)){
            const B=kaempfer[A.side===pakt.a?pakt.b:pakt.a];
            if(!B.raus||B.rausTakt===t){ B.wert+=bonus*P.buendnis.beute*mdffaGeistFaktor(B); B.st.beute++; }
          }
        };
        if(aufgegebenVon.has(k)){
          const A=aufgegebenVon.get(k);
          k.raus=true; k.rausTakt=t; k.rausArt="finisher";
          A.wert+=P.wertung.finish; A.st.finishes++; beute(A,P.wertung.finish);
        }else if(k.stand<=0){
          k.raus=true; k.rausTakt=t; k.rausArt="schaden";
          const m=schadenJe.get(k);
          if(m){
            let bester=null,bw=-1;
            for(const [A,w] of m)if(w>bw||(w===bw&&A.side<bester.side)){bester=A;bw=w;}
            bester.wert+=P.wertung.schaden; bester.st.kos++; beute(bester,P.wertung.schaden);
            ereignisse.push({typ:"ko",wer:bester.side,ziel:k.side});
          }else{
            k.rausArt="ring";
            ereignisse.push({typ:"ring-aus",ziel:k.side});
          }
        }else if(!k.angeschlagen&&k.stand<P.bruchpunkt*k.stand0){
          k.angeschlagen=true; k.st.bruch=t;
          ereignisse.push({typ:"bruchpunkt",wer:k.side});
        }
        if(k.stand<0)k.stand=0;
      }
      for(const k of vorn)if(!k.raus)k.wert+=P.wertung.takt;
      takte.push({t, ereignisse, stand:kaempfer.map(k=>neu
        ?({side:k.side, stand:Math.round(k.stand), max:Math.round(k.stand0), raus:k.raus, angeschlagen:k.angeschlagen,
           wert:+k.wert.toFixed(1), x:Math.round(k.x), y:Math.round(k.y), ziel:k.kzwZiel})
        :({side:k.side, stand:Math.round(k.stand),
        max:Math.round(k.stand0), raus:k.raus, angeschlagen:k.angeschlagen, wert:+k.wert.toFixed(1)})),
        pakt:pakt?{...pakt}:null});
    }
    // Wer allein uebrig bleibt, „steht" die restlichen Takte — sonst bestrafte ein schneller
    // Sieg den Sieger um genau die Taktpunkte, die er sich erkaempft hat.
    const uebrig=stehend();
    if(uebrig.length===1&&gespielt<P.takte)uebrig[0].wert+=P.wertung.takt*(P.takte-gespielt);
    return neu?{kaempfer, takte, gespielt, start:kaempfer.map(k=>({side:k.side, x:k.startX, y:k.startY}))}:{kaempfer, takte, gespielt};
  }

  // TICKERZEILEN EINES TAKTS — reine Textabbildung des fertigen Protokolls (mdffaSchlagwechsel()
  // hat den Takt laengst gerechnet), damit die Rundenshow, die Testschnittstelle und ein spaeterer
  // Ticker in der Spieltagsbuehne dieselben Saetze sagen. `name(side)` liefert den Anzeigenamen.
  // Gewoehnliche Treffer und Fehlschlaege stehen NICHT im Ticker (zwoelf bis zwanzig je Runde),
  // sondern als Schadenszahl an der Eckkarte; hier stehen die Ereignisse, die den Kampf drehen.
  function mdffaTaktZeilen(takt,name){
    const z=[];
    for(const e of takt.ereignisse||[]){
      switch(e.typ){
        case "buendnis": z.push({typ:e.typ, text:"Zweckbündnis: "+name(e.a)+" und "+name(e.b)+" tun sich gegen "+name(e.gegen)+" zusammen."}); break;
        case "buendnis-ende": z.push({typ:e.typ, text:"Das Bündnis von "+name(e.a)+" und "+name(e.b)+" ist vorbei."}); break;
        case "position": z.push({typ:e.typ, text:name(e.wer)+" stellt sich klug — "+(e.gegen.length>1?e.gegen.length+" Angriffe laufen":"ein Angriff läuft")+" ins Leere."}); break;
        case "bruchpunkt": z.push({typ:e.typ, text:name(e.wer)+" ist angeschlagen."}); break;
        case "finisher": z.push({typ:e.typ, text:name(e.wer)+" setzt den Finisher — "+name(e.ziel)+" gibt auf."}); break;
        case "uebersteht": z.push({typ:e.typ, text:name(e.wer)+" übersteht den Finisher von "+name(e.von)+"."}); break;
        case "ko": z.push({typ:e.typ, text:name(e.ziel)+" geht zu Boden — K.o. durch "+name(e.wer)+"."}); break;
        case "ring": z.push({typ:e.typ, text:"Der Ring zieht sich zu: −"+e.schaden+" Stand für alle, die noch stehen."}); break;
        case "ring-aus": z.push({typ:e.typ, text:name(e.ziel)+" bleibt im Ring liegen."}); break;
        default: break;
      }
    }
    return z;
  }
  // Was eine Eckkarte je Takt zeigt: erlittene Wucht und ob der Kaempfer in diesem Takt eine
  // Schwachstelle getroffen hat — aus denselben Ereignissen, keine zweite Rechnung.
  function mdffaTaktBilanz(takt){
    const erlitten=[0,0,0,0], schwach=[false,false,false,false];
    for(const e of takt.ereignisse||[]){
      if(e.typ==="treffer"||e.typ==="schwachstelle"||e.typ==="zange")erlitten[e.ziel]+=e.wucht||0;
      if(e.typ==="schwachstelle")schwach[e.wer]=true;
    }
    return {erlitten:erlitten.map(x=>Math.round(x)), schwach};
  }

  // EINE RUNDE: vier Solo-Kaempfer, einer je Team, alle in derselben Rolle, als Schlagwechsel
  // (s. Kopfkommentar oben und mdffaSchlagwechsel()). `vierSpieler` ist ein Array der Laenge 4
  // im ArenaSpieler-Format (arena-kader-adapter.ts): Team-Index i ist side i. Rueckgabe:
  // Rundenrang 1-4 je Team nach Kampfrichterwertung (`beitrag`, Gleichstand-Teilung), dazu die
  // Boxscore-Felder je Kaempfer und das Takt-Protokoll `takte` fuer Ticker und Anzeige.
  //
  // FELDER WIE BISHER, BEDEUTUNG ANGEPASST: `beitrag` ist jetzt die Kampfrichterwertung (Wucht
  // der Treffer + Finish-/K.o.-Bonus + Taktpunkte), `hp`/`max` der Stand am Rundenende bzw. zu
  // Beginn, `dauer` die Zahl der gespielten Takte (vorher Sekunden), `down` wer aufgegeben hat.
  // Ruehrt keinen globalen Kampfzustand an (kein U, kein seed, kein disc) — anders als die
  // Sandplatz-Fassung kann diese Funktion deshalb auch mitten in einer laufenden Partie fuer
  // eine Sonde aufgerufen werden, ohne sie zu stoeren.
  // `gesetztFlags` (optional, 5. Parameter, PR 6 des 6-PR-Opus-Plans 21.10., "Buehnen-Anzeige",
  // Pflichtpunkt 4 "Abwesende Teams/Runden sichtbar machen"): ein Array von 4 Booleans/`null`
  // (eins je Team, Reihenfolge wie `vierSpieler`) -- `true`, wenn der MANAGER diese Rolle fuer
  // dieses Team explizit besetzt hat (`platzJeTeam`), `false`, wenn `spieleMiniDmFfaEvent()` hier
  // auf den Eignungs-Reihum zurueckgefallen ist (s. dessen Kopfkommentar "ein Pod-Teilnehmer
  // kennt nur seinen EIGENEN Kader"). FEHLT der Parameter (jeder bestehende Aufrufer: alle
  // Sonden, der Test-Interface-Pfad `window.__arena.miniDmFfaRunde(...)`) bleibt `gesetzt` fuer
  // jedes Team `null` ("unbekannt") -- rein additiv, kein Wert im Rueckgabe-Objekt aendert sich.
  // Der simulierte KAMPF SELBST aendert sich durch diesen Parameter NICHT (er fliesst nirgends in
  // `mdffaKaempfer()`/`mdffaSchlagwechsel()` ein) -- er ist reine ANZEIGE-Information dafuer, ob
  // dieser Kaempfer eine bewusste Aufstellung war oder der Reihum-Ersatz, NICHT eine Aenderung
  // daran, dass dieser Kaempfer tatsaechlich und ECHT mitgekaempft hat (s. `mini-dm-ffa-matchday.ts`
  // Kopfkommentar: "kein Erzwungen-leer-Resultat").
  function baueMiniDmFfaRunde(vierSpieler,slotId,saat,slotDef,gesetztFlags,kampfNeu){
    if(!Array.isArray(vierSpieler)||vierSpieler.length!==4){
      throw new Error("baueMiniDmFfaRunde: braucht genau 4 Spieler (einen je Team), bekam "+
        (Array.isArray(vierSpieler)?vierSpieler.length:typeof vierSpieler)+".");
    }
    // MINI_DM_FFA_ROLLEN6 (PR 2, s. dort) ist eine ECHTE OBERMENGE von MINI_DM_FFA_ROLLEN --
    // dieselben vier Rollen-Ids, dieselbe Reihenfolge, plus chaosdriver/lasthit. Die Pruefung
    // hier lockert sich deshalb gefahrlos auf die groessere Liste, statt zwei Pruefungen zu
    // pflegen; fuer jeden ALTEN Aufruf (eine der vier alten Rollen) aendert sich nichts.
    if(!MINI_DM_FFA_ROLLEN6.includes(slotId)){
      throw new Error("baueMiniDmFfaRunde: unbekannte Mini-DM-Rolle \""+slotId+"\" — erwartet "+
        "eine von "+MINI_DM_FFA_ROLLEN6.join(", ")+".");
    }
    const s=normalisiereSaat(saat);
    const kaempfer=vierSpieler.map((p,side)=>mdffaKaempfer(p,side,slotId,slotDef));
    const neu=kampfNeu!=null?!!kampfNeu:kampfZwNeu();
    const {takte,gespielt,start}=mdffaSchlagwechsel(kaempfer,s,neu);
    const beitraege=kaempfer.map(k=>k.wert);
    const {punkte,platz}=verteilePlatzierungspunkte(beitraege,MINI_DM_FFA_RUNDENPUNKTE);
    const teams=kaempfer.map((k,i)=>({side:k.side,n:k.n,eig:+k.eig.toFixed(2),
      eigOhneMutator:+k.eigOhneMutator.toFixed(2),beitrag:+beitraege[i].toFixed(2),
      rundenPlatz:platz[i], rundenPunkte:punkte[i], hp:Math.round(Math.max(0,k.stand)),
      max:Math.round(k.stand0), down:!!k.raus, rausTakt:k.rausTakt, rausArt:k.rausArt,
      gesetzt:(Array.isArray(gesetztFlags)&&gesetztFlags[i]!=null)?!!gesetztFlags[i]:null,
      st:{...k.st, wucht:+k.st.wucht.toFixed(1)}}));
    return neu?{slotId, seed:s, dauer:gespielt, takte, teams, start}:{slotId, seed:s, dauer:gespielt, takte, teams};
  }

  // DAS GANZE EVENT: vier Runden (eine je Rolle, s. MINI_DM_FFA_ROLLEN), Rundenpunkte
  // summiert ueber alle vier ergeben die Event-Endplatzierung, aus der die Liga-Punkte
  // (2-1-0-0, s.o.) folgen. `vierTeams` ist ein Array von 4 Kadern (ArenaSpieler[] je
  // Team, Format wie SQUAD/OPP/arena-kader-adapter.ts) — je Rolle wird der i-te Kaempfer
  // nach absteigender Mini-DM-Eignung (`p.d["mini-dm"]`) gestellt, dieselbe Regel, mit der
  // `build()` oben die normale 4-gegen-4-Aufstellung waehlt ("wer nicht gesetzt ist, wird
  // nach Eignung gesetzt"). Ein Kader mit weniger als vier Eignungstraegern wiederholt sich
  // zyklisch (Modulo), statt abzubrechen — praktisch fuer Testkader, in einer echten Liga
  // hat jedes Team laengst mindestens vier Feldspieler.
  //
  // TIEBREAK FUER GLEICHE EVENT-GESAMTPUNKTE (von Chris nicht spezifiziert, hier als
  // begruendete Vorgabe dokumentiert statt stillschweigend gewuerfelt): zuerst die Summe der
  // vier `rundenPunkte` (die Event-Endplatzierung selbst), bei Gleichstand darin die Summe
  // der vier rohen `beitrag`-Werte (feinere Aufloesung als die ganzzahligen Rundenpunkte —
  // dasselbe Prinzip wie Options C in der Recherche, nur als Tiebreak statt als Hauptformel).
  // Bleiben Teams AUCH DARIN exakt gleich, teilen sie sich die Liga-Punkte der betroffenen
  // Plaetze (verteilePlatzierungspunkte leistet das automatisch).
  // AUFSTELLUNG (20.10., PR A der heutigen Mini-DM-Anbindung): `platzJeTeam`, DRITTER Parameter,
  // optional — ein Array von vier `place`-Objekten (eins je Team, dieselbe Form wie `place` beim
  // 2-Team-Chassis: `{name: {d,slot}}`, s. arena-aufstellung-adapter.ts), `null`/`undefined` je
  // Team ohne Entwurf. OHNE diesen Parameter (jeder BESTEHENDE Aufrufer — alle Sonden, der
  // Test-Interface-Pfad `window.__arena.miniDmFfaEvent(teams,saat)`, die Anzeige renderMiniDmFfa())
  // ist das Verhalten BYTE-IDENTISCH zu vorher: reiner Eignungs-Reihum, s. Property unten. MIT
  // Parameter uebernimmt ein Spieler, den der Manager EXPLIZIT auf eine Mini-DM-Rolle gesetzt hat,
  // genau diese Rolle; Rollen ohne gesetzten Spieler fallen auf den Eignungs-Reihum der NICHT FUER
  // MINI-DM gesetzten Spieler zurueck, je Team (ein Pod-Teilnehmer kennt nur seinen EIGENEN Kader).
  // ACHTUNG, KEINE KOPIE DER 2-TEAM-REGEL (Opus-Review PR #1299): `bauFeldspiel` spielt, sobald
  // irgendein Spieler fuer die Disziplin gesetzt ist, NUR die Gesetzten ("wer gesetzt ist, spielt",
  // Unterzahl eingeschlossen) — hier dagegen fuellt der Reihum die uebrigen Rollen auf, und zwar
  // auch mit Spielern, die am selben Spieltag in der ANDEREN Disziplin gesetzt sind. Im echten
  // Spiel steht Mini-DM auf `MINI_DM_FIXED_PLAYER_COUNT = 1` (ein Eintrag, slotIndex 0 =
  // "frontliner"), d. h. drei der vier Rollenrunden bestreitet dieser Reihum. Ob das so bleiben
  // soll, ist eine offene Design-Frage fuer PR B (docs/design/mini-dm-ffa-aufstellung-mutatoren-20-10.md).
  function mdffaGesetzteRolle(kader,place){
    const m=new Map();
    if(!place)return m;
    for(const p of kader){
      const e=place[p.n];
      // MINI_DM_FFA_ROLLEN6 statt MINI_DM_FFA_ROLLEN (PR 2, s. dort): echte Obermenge, damit
      // ein Entwurf auf chaosdriver/lasthit (k=5/6) hier ebenfalls als "gesetzt" erkannt wird.
      if(e&&e.d==="mini-dm"&&MINI_DM_FFA_ROLLEN6.includes(e.slot)&&!m.has(e.slot))m.set(e.slot,p);
    }
    return m;
  }
  // GEMEINSAME AUSWAHL-GRUNDLAGE fuer `spieleMiniDmFfaEvent()` UND `miniDmFfaEinfluss()` (PP-
  // Sonde, s. dort) — EINE Stelle, die "gesetzt vs. frei" entscheidet, damit die PP-Sonde
  // nachweislich dieselbe Auswahl trifft wie das echte Event, nicht eine zweite, abweichende
  // Kopie der Logik.
  function mdffaAuswahlVorbereiten(vierTeams,platzJeTeam){
    const sortiert=vierTeams.map(kader=>[...kader].sort((a,b)=>(b.d["mini-dm"]||0)-(a.d["mini-dm"]||0)));
    const gesetztJeTeam=vierTeams.map((kader,teamIdx)=>mdffaGesetzteRolle(kader,platzJeTeam&&platzJeTeam[teamIdx]));
    // "Frei" = sortierter Kader OHNE die bereits explizit gesetzten Spieler — ohne jede gesetzte
    // Rolle (der Normalfall ohne `platzJeTeam`) ist `frei` identisch zu `sortiert`, der Reihum-
    // Fallback unten reproduziert dann exakt `kader[i%kader.length]` von vorher. Bleibt NACH dem
    // Herausnehmen nichts mehr uebrig (jeder Eignungstraeger ist irgendwo gesetzt), faellt der
    // Fallback auf den vollen sortierten Kader zurueck statt leerzulaufen.
    const freiJeTeam=sortiert.map((kader,teamIdx)=>{
      const gesetzteNamen=new Set([...gesetztJeTeam[teamIdx].values()].map(p=>p.n));
      const frei=kader.filter(p=>!gesetzteNamen.has(p.n));
      return frei.length?frei:kader;
    });
    // SEQUENTIELLER Reihum-Zaehler JE TEAM statt des globalen Rollen-Index `i`: ohne ihn wuerde
    // `frei[i%frei.length]` bei einer GESETZTEN Rolle 0 den besten "freien" Spieler (`frei[0]`)
    // NIE verwenden (Rolle 1 laese bereits bei Index 1 weiter) — ein Spieler koennte so trotz
    // freier Kapazitaet unbenutzt bleiben, selbst wenn der Kader genau zur Rollenzahl passt
    // (gefunden ueber den Wiring-Test `tests/mini-dm-ffa-pod-headless-runner.test.ts`, nicht ueber
    // den Live-Spielstand). Der Zaehler erhoeht sich NUR bei einer Rolle, die tatsaechlich auf
    // "frei" zurueckfaellt — bleibt KEINE Rolle gesetzt (der Normalfall ohne `platzJeTeam`), zaehlt
    // er exakt mit dem globalen Rollen-Index mit und reproduziert `kader[i%kader.length]` von
    // vorher bit-identisch (s. Property-Test).
    const freiIndexJeTeam=vierTeams.map(()=>0);
    return {sortiert,gesetztJeTeam,freiJeTeam,freiIndexJeTeam};
  }
  function mdffaWaehleVier(aufstellung,slotId){
    return aufstellung.sortiert.map((kader,teamIdx)=>{
      const gesetzt=aufstellung.gesetztJeTeam[teamIdx].get(slotId);
      if(gesetzt)return gesetzt;
      const frei=aufstellung.freiJeTeam[teamIdx];
      if(!frei.length)return null;
      const idx=aufstellung.freiIndexJeTeam[teamIdx]%frei.length;
      aufstellung.freiIndexJeTeam[teamIdx]+=1;
      return frei[idx];
    });
  }
  // `optionen` (VIERTER, optionaler Parameter, PR 2 des 6-PR-Plans 21.10.): {k, nurGesetzte,
  // formSaat}. OHNE `optionen` (oder mit leerem Objekt) EXAKT der alte Vierer-Pfad -- `mdffaRollenFuerK(null)`
  // liefert `rollenDefs=null`, jede Runde bekommt also KEIN `slotDef` durchgereicht und
  // `baueMiniDmFfaRunde`/`mdffaKaempfer` fallen exakt auf ihr altes Verhalten zurueck
  // (slotAufschlagMit/betroffeneAttributeMit OHNE slotDef, s. deren Kopfkommentar) -- BYTE-
  // IDENTISCH zu vorher, s. SHA-Vergleichstest. `optionen.k` (2..6) spielt stattdessen die
  // k-spezifischen Rollen aus MINI_DM_FFA_SLOTS_JE_K[k] (fuer k=4 PER KONSTRUKTION dieselben
  // Profile wie der Altpfad, s. Property-Test "mit {k:4} wie ganz ohne Optionen").
  // `optionen.nurGesetzte`: spielt nur Rollen, fuer die MINDESTENS EIN Team einen explizit
  // gesetzten Kaempfer hat (statt jede Rolle ueber den Eignungs-Reihum aufzufuellen) --
  // nur wirksam, wenn `platzJeTeam` ueberhaupt etwas setzt (sonst bliebe sonst JEDE Rolle
  // ungespielt statt auf den Reihum zurueckzufallen).
  //
  // `optionen.formSaat` (OPUS-REVIEW B1, PR 5 des 6-PR-Plans 21.10., echter Blocker mit
  // Chromium-Messung belegt): OHNE diesen Schalter liest `formVon()` (Zeile ~8087) die
  // GLOBALE `FORMKARTE`, die beim Seiten-Bootstrap EINMALIG per `zieheFormkarten(20260823)`
  // NUR fuer die zwei via `window.__olyArenaKader` geladenen Teams (SQUAD/OPP, in
  // `runMiniDmFfaPodFixtures()` die beiden Teams des ERSTEN Pods im Batch) gezogen wird --
  // s. Zeile 50186. Fuer JEDES andere Team (alle Pods ausser dem ersten, UND die Teams 2/3
  // selbst des ersten Pods) ist `FORMKARTE[name]` nie gesetzt, `formVon()` liefert dafuer
  // bedingungslos 0 -- kein Fehler, aber eine einseitige Formkarten-Vergabe an zwei von (bei
  // einem vollen Spieltag) 32 Teams. Gemessen (echtes Headless-Chromium, Pod aus zwei
  // attributgleichen Team-Paaren, nur umbenannt, Positionstausch): Team an Pod-Position 0/1
  // gewinnt 192/200 (k=4) bzw. 181/200 (k=6) Events gegen seinen attributgleichen Klon an
  // Position 2/3 -- kein Messrauschen, eine strukturelle Bevorzugung der ersten Pod-Position.
  //
  // DIE ABNAHME-SONDE (`miniDmFfaSonde()`/`mdffaVorbereiten()`, s. deren Kommentar oben) TRIFFT
  // DAS NICHT, weil sie `mdffaFormkartenFuer(teams, saat)` fuer ALLE VIER Kader VOR jedem Aufruf
  // von `spieleMiniDmFfaEvent()` SELBST aufruft -- PR 3s rho/Pp-Zahlen sind deshalb ECHT (das
  // gemessene System zieht Formkarten fuer alle 16 Spieler), entsprechen aber NICHT dem
  // Produktionspfad, der vor diesem Fix gebaut wurde (der zog sie fuer hoechstens 2).
  //
  // FIX: additiv, derselbe Mechanismus wie die Sonde -- `optionen.formSaat` gesetzt zieht
  // `mdffaFormkartenFuer(vierTeams, normalisiereSaat(optionen.formSaat))` genau HIER, VOR dem
  // ersten Rollen-Aufruf, fuer alle vier Kader dieses EINEN Pods. OHNE `optionen.formSaat`
  // (jeder bisherige Aufrufer: die rohe Testschnittstelle `window.__arena.miniDmFfaEvent(teams,saat)`
  // ohne vierten Parameter, UND `miniDmFfaSonde()`s eigener Aufruf, der die Karten schon VORHER
  // selbst gezogen hat) bleibt das Verhalten BYTE-IDENTISCH -- kein neuer Zweig wird betreten.
  function spieleMiniDmFfaEvent(vierTeams,saat,platzJeTeam,optionen){
    if(!Array.isArray(vierTeams)||vierTeams.length!==4){
      throw new Error("spieleMiniDmFfaEvent: braucht genau 4 Team-Kader, bekam "+
        (Array.isArray(vierTeams)?vierTeams.length:typeof vierTeams)+".");
    }
    const opt=optionen||{};
    if(opt.formSaat!=null)mdffaFormkartenFuer(vierTeams,normalisiereSaat(opt.formSaat));
    // GESPIELTE FORMKARTE (18.11.): die `form` aus `platzJeTeam` fuer die Dauer des Events, s. FORM_POD.
    const formPodVorher=FORM_POD, mdffaBasis=MDFFA;
    FORM_POD=mdffaFormAusPlatz(platzJeTeam)||formPodVorher;
    try{
    const {rollen,rollenDefs}=mdffaRollenFuerK(opt.k);
    // KAMPF-REGEL (28.11.): `opt.kampf` ("alt"|"neu", vom Runner aus dem Saison-Stempel) vor Messhebel/Umschlag.
    const kampfNeu=opt.kampf!=null?opt.kampf!=="alt":kampfZwNeu();
    // DAUER-REGEL "neu2" (01.12.): lange Rollenrunden (Parameter `ffaLang`) und Finale; sonst bit-gleich zu vorher.
    const lang=mdffaDauerNeu2(opt,kampfNeu);
    if(lang)MDFFA=mdffaLangVon(mdffaBasis,false);
    const saatBasis=normalisiereSaat(saat);
    const aufstellung=mdffaAuswahlVorbereiten(vierTeams,platzJeTeam);
    const irgendwasGesetzt=aufstellung.gesetztJeTeam.some(g=>g.size>0);
    const slotIdsGespielt=(opt.nurGesetzte&&irgendwasGesetzt)
      ?rollen.filter(slotId=>aufstellung.gesetztJeTeam.some(g=>g.has(slotId)))
      :rollen;
    // "ABWESENDE TEAMS/RUNDEN SICHTBAR MACHEN" (PR 6, Pflichtpunkt 4): `gesetztFlags` je Runde
    // NUR gebaut, wenn `platzJeTeam` ueberhaupt uebergeben wurde -- ohne ihn (jeder bisherige
    // Aufrufer: Sonden, Test-Interface) bleibt `gesetzt` im Rueckgabe-Objekt `null` (s.
    // `baueMiniDmFfaRunde()`-Kommentar), statt faelschlich ueberall "false" zu zeigen (OHNE
    // echte Aufstellungsdaten ist `aufstellung.gesetztJeTeam` fuer JEDES Team immer leer, das
    // waere "false" fuer alle, nicht "unbekannt").
    const hatAufstellung=Array.isArray(platzJeTeam);
    const vierJeRunde=[];
    const runden=slotIdsGespielt.map((slotId)=>{
      const i=rollen.indexOf(slotId);
      const slotDef=rollenDefs?rollenDefs[i]:null;
      const vier=mdffaWaehleVier(aufstellung,slotId);
      if(vier.some(p=>!p))throw new Error("spieleMiniDmFfaEvent: mindestens ein Team stellt keinen einzigen Mini-DM-Kaempfer.");
      const gesetztFlags=hatAufstellung
        ?aufstellung.gesetztJeTeam.map(g=>g.has(slotId))
        :undefined;
      // Runden-Saat aus der Event-Saat abgeleitet, aber je Rolle verschieden, damit die
      // Runden nicht denselben Zufallslauf wiederholen — derselbe Hash-vor-Uebergabe-Kniff
      // wie in normalisiereSaat()/seedZuZahl (arena-headless-runner.ts), nur hier ohne
      // Fremdabhaengigkeit inline gehalten. `i` ist der Index in `rollen`, NICHT in
      // `slotIdsGespielt` -- ohne optionen/nurGesetzte sind beide Listen identisch (gleiche
      // Reihenfolge), die Saat je Rolle bleibt also fuer den Altpfad exakt wie vorher.
      vierJeRunde.push(vier);
      const rd=baueMiniDmFfaRunde(vier,slotId,(saatBasis*2654435761+i*40503)>>>0,slotDef,gesetztFlags,kampfNeu);
      if(lang)rd.lang=true;
      return rd;
    });
    const summeRundenpunkte=[0,1,2,3].map(side=>runden.reduce((a,r)=>a+r.teams[side].rundenPunkte,0));
    const summeBeitrag=[0,1,2,3].map(side=>runden.reduce((a,r)=>a+r.teams[side].beitrag,0));
    // Zweistufiger Vergleichswert fuers Sortieren/Gleichstand-Erkennen: Rundenpunkte zuerst,
    // Beitrag nur als Bruchteil dahinter (kleiner als jeder moegliche Rundenpunkte-Abstand),
    // damit verteilePlatzierungspunkte() beides in EINEM Wertevergleich abbildet.
    const vergleichswert=[0,1,2,3].map(side=>summeRundenpunkte[side]+summeBeitrag[side]/1e6);
    // FINALE (01.12.): die besten zwei Teams (nach Rundenpunkten, dann Beitrag) spielen ein Duell im selben Takt-Chassis; es entscheidet nur Platz 1/2,
    // Platz 3/4 bleibt nach den Rollenrunden. Liga-Punkte 2-1-0-0 und Rundenpunkte 4-3-2-1 bleiben.
    const finale=lang?mdffaFinale(vierJeRunde,vergleichswert,saatBasis,mdffaBasis):null;
    const platzWert=vergleichswert.slice();
    if(finale){ platzWert[finale.sieger]+=1000; platzWert[finale.verlierer]+=500; }
    const {punkte:ligaPunkte,platz:eventPlatz}=verteilePlatzierungspunkte(platzWert,MINI_DM_FFA_LIGAPUNKTE);
    return {
      saat:saatBasis,
      runden,
      ...(finale?{dauer:"neu2",finale}:{}),
      teams:[0,1,2,3].map(side=>({
        side, rundenPunkteSumme:summeRundenpunkte[side], beitragSumme:+summeBeitrag[side].toFixed(2),
        eventPlatz:eventPlatz[side], ligaPunkte:ligaPunkte[side]
      }))
    };
    } finally { FORM_POD=formPodVorher; MDFFA=mdffaBasis; }
  }

  // DAS FINALE (01.12., Dauer-Regel "neu2"). Die besten zwei Teams nach den Rollenrunden schicken je EINEN Kaempfer: den mit der hoechsten Mini-DM-Eignung unter
  // denen, die in den Rollenrunden gekaempft haben (der „Champion" des Teams; Gleichstand: Name). Neutrales Profil (keine Rolle), dieselben Kanaele und derselbe
  // Schlagwechsel wie in einer Runde, nur zu zweit (kein Zweckbuendnis, Start links/rechts), mit den Finale-Parametern (`ffaLang.finale`). Sieger ist, wer
  // am Ende steht; fallen beide im selben Takt (Ring) oder laeuft die Zeit ab, entscheidet die Kampfrichterwertung, dann die Vorrunde (Rundenpunkte + Beitrag).
  // Die Wertung des Finalisten fliesst NICHT in die Spieler-PP (sonst zaehlte sein Kampf doppelt): sie legt nur Platz 1/2 fest. Rueckgabe wie eine Runde
  // (`takte` mit den ECHTEN Team-Seiten, `teams`, `start`), dazu `sieger`/`verlierer` (Team-Seiten).
  function mdffaFinale(vierJeRunde,vergleichswert,saatBasis,mdffaBasis){
    const reihe=[0,1,2,3].sort((x,y)=>vergleichswert[y]-vergleichswert[x]||x-y);
    const seiten=[reihe[0],reihe[1]];
    const champion=(side)=>{
      const liste=vierJeRunde.map(v=>v[side]).filter(Boolean);
      return liste.slice().sort((a,b)=>((b.d&&b.d["mini-dm"])||0)-((a.d&&a.d["mini-dm"])||0)||(a.n<b.n?-1:a.n>b.n?1:0))[0];
    };
    const vorher=MDFFA;
    MDFFA=mdffaLangVon(mdffaBasis,true);
    try{
      const kaempfer=seiten.map((sd,i)=>mdffaKaempfer(champion(sd),i,null,null));
      const {takte,gespielt,start}=mdffaSchlagwechsel(kaempfer,((saatBasis*2654435761+9*40503)>>>0),true,true);
      const stehend=kaempfer.filter(k=>!k.raus);
      let lokal;
      if(stehend.length===1)lokal=stehend[0].side;
      else lokal=kaempfer.slice().sort((x,y)=>y.wert-x.wert||vergleichswert[seiten[y.side]]-vergleichswert[seiten[x.side]]||x.side-y.side)[0].side;
      const abb=(i)=>seiten[i];
      const abbilden=(v)=>Array.isArray(v)?v.map(abb):typeof v==="number"?abb(v):v;
      const protokoll=takte.map(tk=>({t:tk.t,
        ereignisse:tk.ereignisse.map(e=>{ const o={...e}; for(const f of ["wer","ziel","von","a","b","gegen"])if(o[f]!=null)o[f]=abbilden(o[f]); return o; }),
        stand:tk.stand.map(st=>({...st,side:abb(st.side),ziel:st.ziel==null?null:abb(st.ziel)})), pakt:null}));
      const teams=kaempfer.map(k=>({side:abb(k.side),n:k.n,eig:+k.eig.toFixed(2),eigOhneMutator:+k.eigOhneMutator.toFixed(2),beitrag:+k.wert.toFixed(2),
        rundenPlatz:k.side===lokal?1:2, rundenPunkte:0, hp:Math.round(Math.max(0,k.stand)), max:Math.round(k.stand0), down:!!k.raus, rausTakt:k.rausTakt, rausArt:k.rausArt,
        gesetzt:null, st:{...k.st,wucht:+k.st.wucht.toFixed(1)}}));
      return {slotId:"finale", lang:true, finale:true, dauer:gespielt, takte:protokoll, teams, start:start.map(x=>({...x,side:abb(x.side)})),
        sieger:abb(lokal), verlierer:abb(1-lokal)};
    }finally{ MDFFA=vorher; }
  }

  // ===================================================================================
  // DIE FFA-ABNAHME (Nachtkonzept-Paket P0, 13.10. gebaut): gemessen wird das Format, das
  // gespielt wird — nicht das 4-gegen-4 aus MOTOREN["mini-dm"]. Zwei Sonden, beide reine
  // Lesezugriffe auf baueMiniDmFfaRunde()/spieleMiniDmFfaEvent(); Formkarten, Mutatoren und
  // der Messhebel werden danach exakt so zurueckgestellt, wie sie vorher standen.
  //
  // FORMKARTEN FUER ALLE SECHZEHN. zieheFormkarten() zieht nur fuer SQUAD/OPP — im FFA stehen
  // aber vier Kader. Die Sonde zieht deshalb je Event fuer jeden der vier Kader mit derselben
  // Hohe-Bits-Regel und denselben Werten [0,2,4,8] (s. zieheFormkarten()).
  function mdffaFormkartenFuer(teams,saat){
    let z=saat>>>0;
    const r=(n)=>{z=(Math.imul(z,1103515245)+12345)&0x7fffffff;return (z>>>16)%n;};
    for(const kader of teams)for(const p of kader)FORMKARTE[p.n]=FORMWERTE[r(FORMWERTE.length)];
    // P4-MESSSCHALTER auch fuer Pods (18.11.): im Modus "echt" je Pod-Team ein Einsatzlisten-
    // Szenario wie in zieheFormkarten() fuer SQUAD/OPP. Im Spiel steht der Modus immer auf
    // "ersatz" -- dann wird FORM_MESS nicht angefasst (bit-identisch).
    if(FORM_MESS_MODUS==="echt")FORM_MESS=zieheFormSzenarioEcht((saat^0x5bd1e995)>>>0,teams);
  }
  // Mini-DM-FFA: die `form`-tragenden Eintraege aus `platzJeTeam` (buildArenaAufstellung) fuer
  // formEchtVon(); ohne einen einzigen solchen Eintrag null -- dann bleibt alles wie vorher.
  function mdffaFormAusPlatz(platzJeTeam){
    if(!Array.isArray(platzJeTeam))return null;
    let m=null;
    for(const pl of platzJeTeam)if(pl)for(const name in pl){
      const e=pl[name];
      if(e&&typeof e.d==="string"&&typeof e.form==="number"&&Number.isFinite(e.form)){
        if(!m)m=new Map();
        m.set(name,{d:e.d,form:e.form,intensitaet:e.intensitaet});
      }
    }
    return m;
  }
  // Eine Event-Saat je (Gruppe, Lauf), dieselbe Bauart wie disziplinProbe/einflussVon.
  const mdffaEventSaat=(g,i,versatz)=>(7001+(versatz||0)+g*7919+i*104729)>>>0;
  function mdffaVorbereiten(teams,g,i,versatz,mutatorModus){
    mdffaFormkartenFuer(teams,(20260823+(versatz||0)+g*7919+i*104729)>>>0);
    if((mutatorModus||"je-spiel")==="je-spiel")MUTATOREN=zieheMutatorenWieSpiel((20260823+(versatz||0)+g*7919+i*15485863)>>>0);
    else if(mutatorModus==="aus")MUTATOREN=[];
  }

  // AUFSTELLUNGS-SIMULATION FUER DIE ABNAHME (20.10., PR A): `opt.platzModus` an `miniDmFfaSonde`
  // baut je Team ein synthetisches `place` (dieselbe Form, die `spieleMiniDmFfaEvent()` jetzt als
  // dritten Parameter nimmt), um zu testen, ob rho/Pp auch mit einer ECHTEN Manager-Aufstellung
  // (statt der reinen Eignungs-Auswahl) bestehen:
  //  - "optimal": Rolle i bekommt den Spieler auf Eignungs-Rang i — reproduziert bei einem Kader
  //    mit >= 4 Eignungstraegern GENAU die bisherige Auswahl (Sanity-Check: muss bit-identische
  //    rho/Pp-Werte liefern wie ganz ohne `platzModus`).
  //  - "verschoben": Rolle i bekommt Eignungs-Rang i+1 (der Manager haelt seinen Top-Mini-DM-
  //    Talent fuer eine andere Disziplin zurueck) — die realistische Abweichung, die der heutige
  //    Auftrag befuerchtet ("taktische statt rein eignungsoptimale Entscheidungen"), KEIN
  //    Worst-Case. Kader mit weniger als fuenf Eignungstraegern bleiben ohne Versatz (kein Rang
  //    i+1 mehr verfuegbar) — reproduziert dort "optimal".
  //  - "raenge:0,2,1,..." (PR 2 des 6-PR-Plans, 21.10.): VERALLGEMEINERT "optimal"/"verschoben"
  //    auf einen beliebigen Eignungs-Rang je Rolle -- Rolle i bekommt den sortierten Spieler auf
  //    Rang `raenge[i]` (modulo Kadergroesse). Gebraucht fuer `rollen.length` != 4 (opt.k an
  //    `miniDmFfaSonde`/`miniDmFfaEinfluss`), wo "optimal"/"verschoben" (fest auf 0..3/1..4)
  //    nicht mehr passen. `rollen` ist standardmaessig MINI_DM_FFA_ROLLEN (die alten vier) --
  //    jeder bestehende Aufruf (ohne diesen vierten Parameter) ist unveraendert.
  function mdffaPlatzFuerModus(teams,modus,rollen){
    if(!modus||modus==="aus")return [null,null,null,null];
    const lauf=rollen||MINI_DM_FFA_ROLLEN;
    const raenge=modus.startsWith("raenge:")?modus.slice(7).split(",").map(Number):null;
    return teams.map(kader=>{
      const sortiert=[...kader].sort((a,b)=>(b.d["mini-dm"]||0)-(a.d["mini-dm"]||0));
      const versatz=modus==="verschoben"&&sortiert.length>=lauf.length+1?1:0;
      const place={};
      if(!sortiert.length)return place;
      lauf.forEach((slotId,i)=>{
        const rang=raenge?(raenge[i]??i):(i+versatz);
        const idx=((rang%sortiert.length)+sortiert.length)%sortiert.length;
        const p=sortiert[idx];
        if(p)place[p.n]={d:"mini-dm",slot:slotId};
      });
      return place;
    });
  }

  // RANGTREUE-SONDE. `kader` = Liste von Team-Kadern (ArenaSpieler[], `d["mini-dm"]` gesetzt),
  // `opt.gruppen` = Liste von Vierergruppen (Indizes in `kader`), `opt.n` Laeufe je Gruppe,
  // `opt.versatz` Saatstrom, `opt.platzModus` s.o. Liefert je Event die vier Runden mit
  // {n, side, eig, wert} — eig OHNE Mutator (wie disziplinProbe: der Mutator weicht absichtlich
  // von der Eignung ab, die Abnahme soll das sehen) — und den Event-Ausgang. Die Statistik
  // rechnet das Skript.
  // `opt.k`/`opt.nurGesetzte` (PR 2, 21.10.): durchgereicht an `spieleMiniDmFfaEvent()`.
  // `opt.platzModus` baut sein synthetisches `place` auf der ZUR `opt.k` passenden Rollenliste
  // (statt immer MINI_DM_FFA_ROLLEN) -- s. `mdffaPlatzFuerModus()`-Kommentar, nur so passen
  // "optimal"/"verschoben"/"raenge:..." auch fuer eine Rollenzahl != 4.
  function miniDmFfaSonde(kader,opt){
    const o=opt||{}, n=o.n||6, versatz=o.versatz||0;
    const rollenFuerPlatz=mdffaRollenFuerK(o.k).rollen;
    const formVorher=FORMKARTE, mutVorher=MUTATOREN;
    const events=[];
    try{
      FORMKARTE={...FORMKARTE};
      (o.gruppen||[]).forEach((gr,g)=>{
        const teams=gr.map(ix=>mitKit(kader[ix]));
        const platzJeTeam=mdffaPlatzFuerModus(teams,o.platzModus,rollenFuerPlatz);
        for(let i=0;i<n;i++){
          mdffaVorbereiten(teams,g,i,versatz,o.mutatoren);
          const ev=spieleMiniDmFfaEvent(teams,mdffaEventSaat(g,i,versatz),platzJeTeam,{k:o.k,nurGesetzte:o.nurGesetzte,...(o.dauer!=null?{dauer:o.dauer}:{})});
          events.push({gruppe:g, lauf:i, teamsIx:gr,
            runden:ev.runden.map(r=>({slotId:r.slotId, takte:r.dauer,
              teilnehmer:r.teams.map(t=>({n:t.n, side:t.side, eig:t.eigOhneMutator, wert:t.beitrag,
                platz:t.rundenPlatz, raus:t.down, st:o.mitStatistik?t.st:undefined}))})),
            teams:ev.teams.map(t=>({side:t.side, eventPlatz:t.eventPlatz, ligaPunkte:t.ligaPunkte,
              rundenPunkte:t.rundenPunkteSumme, beitrag:t.beitragSumme})),
            ...(ev.finale?{finale:{takte:ev.finale.dauer, sieger:ev.finale.sieger, verlierer:ev.finale.verlierer,
              teilnehmer:ev.finale.teams.map(t=>({n:t.n, side:t.side, eig:t.eigOhneMutator, wert:t.beitrag, platz:t.rundenPlatz, raus:t.down}))}}:{})});
        }
      });
    }finally{ FORMKARTE=formVorher; MUTATOREN=mutVorher; }
    return {events, parameter:JSON.parse(JSON.stringify(MDFFA))};
  }

  // PP-SONDE NACH DER BUDGET-METHODE, auf dem FFA: je Runde, Kaempfer und Attribut +plus (bei
  // 100 gedeckelt, Eignung um Gewicht·plus/100 mit — derselbe Hebel ATTR_HEBUNG wie
  // einflussVon()), dieselbe Rundensaat, dieselben Formkarten und Mutatoren, Gewinn im
  // ANTEIL an der Rundenwertung (dasselbe Mass wie MOTOREN[...].wert()). Normiert wie
  // einflussVon(), Abweichung gegen BASIS_JE_DISC["mini-dm"].
  // `opt.k`/`opt.nurGesetzte` (PR 2, 21.10.): dieselbe Rollenliste (ggf. k-spezifisch mit
  // `slotDef`) und dasselbe "nur tatsaechlich gespielte Rollen"-Filter wie in
  // `spieleMiniDmFfaEvent()` -- die Pp-Sonde misst damit genau die Runden, die ein Event mit
  // denselben Optionen auch spielen wuerde, keine zweite, abweichende Auswahl.
  function miniDmFfaEinfluss(kader,opt){
    const o=opt||{}, n=o.n||3, versatz=o.versatz||0, hoehe=o.plus||15;
    const {rollen,rollenDefs}=mdffaRollenFuerK(o.k);
    const formVorher=FORMKARTE, mutVorher=MUTATOREN, hebungVorher=ATTR_HEBUNG, mdffaVorher=MDFFA;
    const summe={}; let proben=0;
    for(const at of EINFLUSS_ATTR)summe[at]=0;
    const anteile=(r)=>{const g=r.teams.reduce((a,t)=>a+t.beitrag,0)||1; return r.teams.map(t=>t.beitrag/g*100);};
    // DAUER-REGEL "neu2" (01.12.): die Pp-Sonde misst die langen Runden mit denselben Parametern wie das Event (Finale: kein Spieler-Beitrag, nichts zu messen).
    if(mdffaDauerNeu2(o,o.kampf!=null?o.kampf!=="alt":kampfZwNeu()))MDFFA=mdffaLangVon(MDFFA,false);
    try{
      FORMKARTE={...FORMKARTE};
      (o.gruppen||[]).forEach((gr,g)=>{
        const teams=gr.map(ix=>mitKit(kader[ix]));
        // `platzModus` s. `mdffaPlatzFuerModus()`/`miniDmFfaSonde()`-Kommentar — dieselbe
        // Auswahl-Grundlage (`mdffaAuswahlVorbereiten()`) wie `spieleMiniDmFfaEvent()`, damit die
        // Pp-Sonde den Einfluss der Spieler misst, die bei einer echten Aufstellung TATSAECHLICH
        // kaempfen, nicht eine zweite, abweichende Eignungs-Auswahl.
        const platzJeTeam=mdffaPlatzFuerModus(teams,o.platzModus,rollen);
        for(let i=0;i<n;i++){
          mdffaVorbereiten(teams,g,i,versatz,o.mutatoren);
          const saatBasis=normalisiereSaat(mdffaEventSaat(g,i,versatz));
          // NEU JE EVENT (nicht einmal je Gruppe): `mdffaAuswahlVorbereiten()` traegt einen
          // mutierenden "frei"-Zaehler je Team (s. `mdffaWaehleVier()`-Kommentar) — eine einzige
          // Instanz ueber alle `n` Laeufe hinweg haette den Zaehler ueber die Laeufe akkumuliert
          // und ab dem zweiten Lauf eine andere (falsche) Auswahl getroffen, obwohl
          // `spieleMiniDmFfaEvent()` je Aufruf frisch beginnt. Gefunden ueber den
          // Wiring-Test, bevor es den Live-Spielstand je erreicht hat.
          const aufstellung=mdffaAuswahlVorbereiten(teams,platzJeTeam);
          const irgendwasGesetzt=aufstellung.gesetztJeTeam.some(gj=>gj.size>0);
          const rollenGemessen=(o.nurGesetzte&&irgendwasGesetzt)
            ?rollen.filter(slotId=>aufstellung.gesetztJeTeam.some(gj=>gj.has(slotId)))
            :rollen;
          rollenGemessen.forEach((slotId)=>{
            const ri=rollen.indexOf(slotId);
            const slotDef=rollenDefs?rollenDefs[ri]:null;
            const vier=mdffaWaehleVier(aufstellung,slotId);
            const rs=(saatBasis*2654435761+ri*40503)>>>0;
            ATTR_HEBUNG=null;
            const grund=anteile(baueMiniDmFfaRunde(vier,slotId,rs,slotDef));
            vier.forEach((p,side)=>{
              for(const at of EINFLUSS_ATTR){
                ATTR_HEBUNG={wer:p.n, attribut:at, plus:hoehe};
                const neu=anteile(baueMiniDmFfaRunde(vier,slotId,rs,slotDef));
                summe[at]+=neu[side]-grund[side];
              }
              proben++;
            });
            ATTR_HEBUNG=null;
          });
        }
      });
    }finally{ FORMKARTE=formVorher; MUTATOREN=mutVorher; ATTR_HEBUNG=hebungVorher; MDFFA=mdffaVorher; }
    const roh=EINFLUSS_ATTR.map(at=>({attribut:at, gewinn:+(summe[at]/Math.max(1,proben)).toFixed(4)}));
    const pos=roh.reduce((x,y)=>x+Math.max(0,y.gewinn),0)||1;
    const reihen=roh.map(x=>({...x, anteil:Math.round(Math.max(0,x.gewinn)/pos*1000)/10}))
                    .sort((a,b)=>b.gewinn-a.gewinn);
    const W=BASIS_JE_DISC["mini-dm"]||{};
    const abweichung=EINFLUSS_ATTR.reduce((s,k)=>
      s+Math.abs((reihen.find(r=>r.attribut===k)||{anteil:0}).anteil-(W[k]||0)),0);
    return {disziplin:"mini-dm-ffa", proben, anhebung:hoehe, saatVersatz:versatz,
      abweichungPp:Math.round(abweichung*10)/10, reihen};
  }

  // ===================================================================================
  // MINI-DM ALS 4-TEAM-FFA, INTERAKTIV (Bugfix 22.09.). Chris' Screenshot zeigte einen
  // klassischen Zwei-Seiten-Kampf ("Vigilante Wranglers" 4 gegen "Armageddon Aftermath" 4,
  // Sudden Death, K/T/B/CC/H/S/SCH/ERL/FF/IMP-Boxscore) — GENAU das generische
  // Arena-Chassis von oben (ARENA_ART["mini-dm"], jeSeite:4), das TDM/Battlefield/Fechten
  // sich teilen. `build()` faellt fuer disc==="mini-dm" auf genau dieses Chassis zurueck,
  // weil `build()` bewusst UNVERAENDERT bleibt (s. Kommentar am Aufrufer unten): dieselbe
  // Funktion speist auch MOTOREN["mini-dm"]/einflussVon() fuer die Pp-Abweichungs-Pflicht-
  // pruefung (CLAUDE.md, "Eignungsmatrix ist gesperrt") — die darf diese Aenderung nicht
  // einmal indirekt beruehren.
  //
  // Der bereits gebaute, echte Mechanismus (`spieleMiniDmFfaEvent`/`baueMiniDmFfaRunde`,
  // s. deren Kopfkommentar) wird stattdessen HIER ans Publikum angeschlossen: vier Teams,
  // eine Ecke je Team, vier Runden (eine je Rolle), 2-1-0-0-Ligapunkte. `reset()` ruft
  // `renderMiniDmFfa()` fuer disc==="mini-dm" auf und blendet dafuer den klassischen
  // Zwei-Seiten-Rahmen (.scoreline/.hpbars/.arenaraum/.kaderleiste/.ctrl/.untenraum) aus.
  //
  // BEWUSST KEINE LIVE-ANIMATION MIT VIER GLEICHZEITIG SICHTBAREN ECKEN. Das waere die
  // naechstbessere Fassung, aber `draw()`/`feed()`/die Kopfzeile (.tname/.scoreline) und
  // `renderEndstand()` sind an drei Stellen strukturell auf GENAU ZWEI Seiten gebaut, nicht
  // nur eingefaerbt: `draw()` faerbt JEDE Seite ausser 0 pauschal in "--away"
  // (`u.side===0?css("--home"):css("--away")`, s. dort) — Team 1/2/3 waeren also farblich
  // ununterscheidbar; `feed()` sortiert jede Zeile binaer nach "h"/"a"
  // (`side===0?"h":"a"`); die Kopfzeile/`.kaderleiste` haben genau ZWEI DOM-Slots (tnameL/
  // tnameR, kaderL/kaderR) fuer genau zwei Team-Identitaeten. Das ist keine Kleinigkeit an
  // einer Stelle, sondern dieselbe Zwei-Seiten-Annahme an mehreren, und sie durchzieht
  // exakt das Chassis, das TDM/Battlefield produktiv UND gemessen nutzen (Pp-Abweichungs-
  // Pflichtpruefung, s.o.) — hier querzubauen waere das Risiko, ein bereits scharf
  // vermessenes Chassis fuer eine einzelne, noch nicht saisonaufgeloeste Disziplin (s.
  // `lib/battle/arena-resolved-disciplines.ts`) versehentlich zu verschieben. Diese Ansicht
  // zeigt deshalb das ECHTE Ergebnis (kein Wert erfunden, dieselbe Funktion wie in der
  // zaehlenden Messung) als Boxscore/Endstand statt als Live-Animation. Ein echter
  // Vier-Ecken-Live-Kampf bliebe ein separates, groesseres Vorhaben (neue Team-Farben statt
  // --home/--away, eine N-seitige Kopfzeile/Kaderleiste, ein N-seitiger Endstand) — s.
  // PR-Beschreibung fuer den vollen Befund.

  // Vier Team-Eintraege {name,kader} fuer die FFA-Anzeige: bevorzugt die echten Kader, die
  // `FoundationBattleArenaHost.tsx` ueber `window.__olyArenaKader.miniDmFfaTeams` hereinreicht
  // -- seit PR 6 der ECHTE Vierer-Pod dieses Spieltags fuer das als Heim gewaehlte Team
  // (`getMiniDmPodForTeam()`, s. dessen Kommentar im Host), NICHT mehr vier willkuerlich
  // gezogene Teams. Ohne echten Pod (Mini-DM steht an diesem Spieltag nicht an) oder ohne
  // Spielstand (Standalone/`battle-mode.html` direkt geoeffnet, oder das Claude-Artefakt)
  // gibt es keine vier echten Team-Kader — dann werden SQUAD/OPP (die beiden Mockup-Kader
  // oben in dieser Datei) je hälftig auf vier benannte Beispiel-Ecken verteilt, klar als
  // Beispiel beschriftet statt so zu tun, als waeren es vier echte Vereine.
  // GENAU DIESELBE PRUEFUNG wie innerhalb von `mdffaTeamEintraege()` unten -- eigene kleine
  // Funktion statt einer zweiten, eigenstaendig gepflegten Kopie der Bedingung (PR 6, s.
  // `echteBuchung`-Kommentar an der Aufrufstelle in `renderMiniDmFfa()`): die Buchung
  // (Saat/k/Aufstellung aus `gebuchteMiniDmFfaKontext()`) darf nur dann auf die ECHTEN
  // Pod-Teams angewendet werden, wenn `mdffaTeamEintraege()` auch wirklich DIESE liefert und
  // nicht auf die SQUAD/OPP-Beispiel-Ecken zurueckfaellt -- sonst liefe die echte Saat/
  // Aufstellung gegen die FALSCHEN (Beispiel-)Kader.
  function mdffaTeamEintraegeSindEcht(){
    const echte=echterKader&&Array.isArray(echterKader.miniDmFfaTeams)?echterKader.miniDmFfaTeams:null;
    return !!(echte&&echte.length===4&&echte.every(t=>t&&Array.isArray(t.kader)&&t.kader.length));
  }
  function mdffaTeamEintraege(){
    if(mdffaTeamEintraegeSindEcht())
      return echterKader.miniDmFfaTeams.map(t=>({name:String(t.name||"Team"),kader:mitKit(t.kader)}));
    const halb=(arr,label)=>{
      const mitte=Math.max(1,Math.ceil(arr.length/2));
      const a=arr.slice(0,mitte),b=arr.slice(mitte);
      return [{name:label+" A (Beispiel)",kader:a},{name:label+" B (Beispiel)",kader:b.length?b:a}];
    };
    return [...halb(SQUAD,"Eigene"),...halb(OPP,"Gegner")];
  }

  // Rollen-Klartext (Frontliner/Finisher/Trick Fighter/Iron Guard/Chaos Driver/Last Hit) statt
  // der internen Id. `SLOTS_JE_DISC["mini-dm"]` (dieselbe Liste, aus der auch die normale
  // Mini-DM-Aufstellung, Tab „Aufstellung", ihre Slot-Karten baut) traegt bewusst nur die
  // VIER Eintraege aus der Vor-2-6-Spieler-Zeit (s. Kommentar an `MINI_DM_FFA_SLOTS_JE_K` oben:
  // "SLOTS_JE_DISC['mini-dm'] bleibt unangetastet beim 4er-Set"). Bei k=5/6 (seit PR 6 zeigt
  // die Buehne erstmals ueberhaupt Runden jenseits von vier) fehlen "chaosdriver"/"lasthit" dort
  // -- ohne Rueckfall erschiene die rohe Id statt eines Anzeigenamens, in Titelkarte, Paarungen
  // UND Ticker (Opus-Review-Fund). Rueckfall auf `MINI_DM_FFA_SLOTS_JE_K[6]`, die volle
  // Sechser-Liste (Rollen-Ids sind je k ein fester Prefix derselben Reihenfolge, s.
  // `MINI_DM_FFA_ROLLEN6`/`rollenFuerK()`-Kommentar) -- deckt jede Rolle ab, die
  // `spieleMiniDmFfaEvent()` fuer irgendein k=2..6 tatsaechlich spielt.
  const mdffaRollenLabel=(slotId)=>{
    if(slotId==="finale")return "Finale";
    const eintrag=(SLOTS_JE_DISC["mini-dm"]||[]).find(s2=>s2.id===slotId)
      ||(MINI_DM_FFA_SLOTS_JE_K[6]||[]).find(s2=>s2.id===slotId);
    return eintrag?eintrag.label:slotId;
  };

  // Das laufende Ergebnis wird auf `disc`/den Team-Eintraegen zwischengespeichert, damit ein
  // Fenster-Resize o.ae. nicht neu wuerfelt — `renderMiniDmFfa()` rechnet nur bei einem
  // echten reset() (Disziplinwechsel oder Klick auf „Zuruecksetzen") neu.
  //
  // `mdffaOffenbarungsTimer`/`mdffaNaechsteRunde`/`mdffaSpringeZumEnde`/`mdffaTempo` (der
  // Rundenshow-Zustand dieser Funktion) sind bewusst weiter oben deklariert, direkt vor
  // `reset()` — s. deren Kopfkommentar dort.
  //
  // ECHTE SENDUNG STATT AUTOSTART (Broadcast-Paket C "Mini-DM-Rundenshow", 06.10., C1-C4):
  // vorher rechnete diese Funktion `ereignis` UND spielte die ganze Offenbarung in einem
  // Rutsch automatisch ab, sobald `reset()` sie aufrief — wer erst spaeter zur Arena
  // wechselte, verpasste die Enthuellung komplett, und die ganze Schau dauerte nur rund vier
  // Sekunden. Das Ergebnis steht WEITERHIN sofort und vollstaendig fest (keine Aenderung an
  // spieleMiniDmFfaEvent()/baueMiniDmFfaRunde(), s. deren Kopfkommentare) — neu ist nur, DASS
  // und WANN es auf den Schirm kommt: zuerst nur der Einlauf (vier Eckkarten ohne Ergebnis,
  // die vier bereits feststehenden Rollen-Paarungen), erst der Klick auf #mdffaStart deckt
  // Runde 1 auf. #mdffaAlles ueberspringt die Animation und zeigt sofort das Endergebnis,
  // #mdffaSpeedBtn waehlt Tempo 1x/2x fuer die Pausen zwischen den Schritten.
  function renderMiniDmFfa(){
    const teamsBox=document.getElementById("mdffaTeams");
    const rundenBox=document.getElementById("mdffaRunden");
    const endstandBox=document.getElementById("mdffaEndstand");
    const ctrlBox=document.getElementById("mdffaCtrl");
    const startBtn=document.getElementById("mdffaStart");
    const allesBtn=document.getElementById("mdffaAlles");
    const titelkarte=document.getElementById("mdffaTitelkarte");
    const paarungenBox=document.getElementById("mdffaPaarungen");
    const rundenbanner=document.getElementById("mdffaRundenbanner");
    const endstandKopf=document.getElementById("mdffaEndstandKopf");
    // TAKT-TICKER (13.10., Schlagwechsel): die Ereignisse, die eine Runde drehen — Buendnis,
    // Positionierung, Bruchpunkt, Finisher, K.o., Ring —, Takt fuer Takt aus dem fertigen
    // Protokoll (mdffaTaktZeilen()). Fehlt das Element (aelteres Markup), laeuft die Schau ohne.
    const tickerBox=document.getElementById("mdffaTicker");
    if(!teamsBox||!rundenBox||!endstandBox)return;
    if(tickerBox){tickerBox.textContent="";tickerBox.hidden=true;}
    if(mdffaOffenbarungsTimer){clearTimeout(mdffaOffenbarungsTimer);mdffaOffenbarungsTimer=null;}
    mdffaPauseZuruecksetzen();
    mdffaNaechsteRunde=null; mdffaSpringeZumEnde=null;
    const eintraege=mdffaTeamEintraege();
    // GEZEIGT = GEBUCHT (PR 6, s. `gebuchteMiniDmFfaKontext()`-Kommentar oben): mit echtem
    // Pod-Treffer dieselbe Saat/k/Aufstellung wie der zaehlende Lauf -- OHNE Treffer (kein
    // `echterKader`, oder dieses Team-Paar hat an diesem Spieltag keinen echten Mini-DM-Pod)
    // bleibt das Verhalten BYTE-IDENTISCH zu vorher: `gebuchteSaatFuerAktuelleDisziplin()`
    // faellt wie immer auf die Ersatzsaat 1337 zurueck, kein `k`, kein `platzJeTeam` --
    // derselbe alte Vierer-Rollenpfad.
    const mdffaKontext=gebuchteMiniDmFfaKontext();
    // ECHTE BUCHUNG NUR, WENN `mdffaKontext.saat` gesetzt ist UND `eintraege` oben wirklich
    // die ECHTEN Pod-Teams sind (`mdffaTeamEintraegeSindEcht()`), nicht der SQUAD/OPP-
    // Beispiel-Rueckfall (s. `gebuchteMiniDmFfaKontext()`-Kommentar). Der zweite Teil der
    // Bedingung faengt einen Zwischenzustand ab: der Host kann `miniDmFfaK`/`miniDmFfaSaat`/
    // `miniDmFfaAufstellung` bereits liefern (ein echter Pod existiert), waehrend die VIER
    // Pod-Kader selbst noch nachladen (`miniDmFfaTeams` ist dann noch `null`) -- ohne diese
    // Pruefung wuerde die echte Saat/Aufstellung sonst auf die falschen Beispiel-Kader
    // angewendet. Ohne Treffer bleibt JEDES der folgenden drei Argumente exakt wie vor diesem
    // Fix (Ersatzsaat 1337 ueber `gebuchteSaatFuerAktuelleDisziplin()`, `platzJeTeam`/
    // `optionen` ganz weggelassen statt leer uebergeben).
    const echteBuchung=mdffaKontext.saat!=null&&mdffaTeamEintraegeSindEcht();
    const saat=echteBuchung?mdffaKontext.saat:gebuchteSaatFuerAktuelleDisziplin();
    const saatBasis=normalisiereSaat(saat);
    // FORMKARTE-ISOLATION (Opus-Review-Fund, PR 6): `formSaat` (oben, nur im echteBuchung-Zweig
    // gesetzt) laesst `spieleMiniDmFfaEvent()` ueber `mdffaFormkartenFuer()` DAUERHAFT in die
    // GLOBALE `FORMKARTE`-Variable schreiben, fuer alle Spieler der vier Pod-Teams (dieselbe
    // Variable, die JEDE andere Disziplin fuer ihre Formwerte liest). Ohne Isolation leckt eine
    // Mini-DM-Vorschau hier in die naechste angesehene Disziplin: wer zuerst Mini-DM oeffnet und
    // danach z. B. Hockey, sieht dort ploetzlich ein anderes Ergebnis als das gebuchte --
    // genau der "gezeigt != gebucht"-Fehler, den diese PR fuer Mini-DM selbst beheben sollte,
    // jetzt aber fuer die anderen 19 Disziplinen neu eingefuehrt haette (gemessen: Hockey bei
    // Saat 4242 kippt von 8:2 auf 9:2, nur weil zwischendurch diese Funktion einmal mit
    // `formSaat` lief). Fix: dieselbe Kopie-vor/Rueckspielen-nach-Technik wie die bestehende
    // Sonde `miniDmFfaSonde()`/`miniDmFfaEinfluss()` (s. dort) -- `FORMKARTE={...FORMKARTE}`
    // VOR dem Aufruf (Kopie, nicht Referenz, der Aufruf darf also weiterhin schreiben), der
    // ORIGINALE Objekt-Verweis kommt im `finally` zurueck, bevor diese Funktion in JEDEM Fall
    // (Erfolg, Fehler, frueher return) zurueckkehrt -- unabhaengig von `echteBuchung`, auch der
    // Nicht-Treffer-Zweig (ohne `formSaat`) schreibt nirgends in `FORMKARTE`, die Kopie bleibt
    // dann einfach ungenutzt.
    const formVorher=FORMKARTE;
    let ereignis;
    try{
      FORMKARTE={...FORMKARTE};
      ereignis=spieleMiniDmFfaEvent(eintraege.map(t=>t.kader),saatBasis,
        echteBuchung?(mdffaKontext.aufstellung||undefined):undefined,
        echteBuchung?{...(mdffaKontext.k!=null?{k:mdffaKontext.k}:{}),formSaat:saatBasis}:undefined);
    }catch(fehler){
      teamsBox.textContent="";
      rundenBox.innerHTML="<p class='muted'>Mini-DM-FFA konnte nicht simuliert werden: "+
        (fehler&&fehler.message?fehler.message:String(fehler))+"</p>";
      endstandBox.textContent="";
      if(ctrlBox)ctrlBox.hidden=true;
      if(paarungenBox)paarungenBox.textContent="";
      if(titelkarte)titelkarte.hidden=true;
      if(rundenbanner)rundenbanner.hidden=true;
      if(endstandKopf)endstandKopf.hidden=true;
      mdffaBuehne.abbau();
      return;
    }finally{
      FORMKARTE=formVorher;
    }
    const ECKEN=["Ecke 1 (oben)","Ecke 2 (rechts)","Ecke 3 (unten)","Ecke 4 (links)"];
    mdffaBuehne.einlauf(eintraege,ereignis);
    const bySide=(side)=>ereignis.teams.find(t=>t.side===side);

    // AB HIER NUR NOCH ANZEIGE-CHORAGRAFIE. `ereignis` steht bereits vollstaendig fest —
    // spieleMiniDmFfaEvent() hat alle vier Runden UND den Endstand oben in einem einzigen,
    // unveraenderten Aufruf berechnet, bevor auch nur eine Zeile DOM geschrieben wird. Was
    // folgt, entscheidet nur noch WANN/WIE dieses bereits fertige Ergebnis auf den Schirm
    // kommt: Runde fuer Runde statt in einem Rutsch, der Endstand erst als letzter Schritt
    // statt als erster. Keine zweite Berechnung, kein zusaetzlicher rr()-Zug, keine
    // Ruckwirkung auf `ereignis` selbst.
    const traegheitsarm=(()=>{
      try{return !!(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches);}
      catch(e){return false;}
    })();
    // TEMPO-FAKTOR: teilt jede Pause unten durch `mdffaTempo` (1 oder 2), live lesbar bei
    // jedem Schritt (ein Tempo-Wechsel MITTEN in der Schau wirkt sich also sofort auf die
    // naechste Pause aus). traegheitsarm gewinnt immer -- 0ms bleibt 0ms, unabhaengig vom
    // gewaehlten Tempo.
    const ms=(basis)=>traegheitsarm?0:Math.round(basis/mdffaTempo);

    if(ctrlBox)ctrlBox.hidden=false;
    if(startBtn){startBtn.disabled=false;startBtn.textContent="Erste Runde aufdecken";}
    if(allesBtn)allesBtn.disabled=false;
    if(titelkarte)titelkarte.hidden=true;
    if(rundenbanner)rundenbanner.hidden=true;
    if(endstandKopf)endstandKopf.hidden=true;

    // EINLAUF (C1): vier Eckkarten OHNE Ergebnis (Ecke/Name/"wartet"), dazu die vier bereits
    // feststehenden Rollen-Paarungen -- WER in welcher Rolle gegen wen antritt, aber KEIN
    // einziger Wert aus `ereignis.runden[].teams[]` ausser dem Namen (kein Beitrag, kein
    // Platz, keine Punkte). Kein Spoiler: weder Platz noch Ligapunkte noch die
    // .mdffa-sieger-Klasse stehen vor dem ersten Klick irgendwo im DOM.
    teamsBox.textContent="";
    teamsBox.setAttribute("aria-live","polite");
    const eckKarten=[0,1,2,3].map(side=>{
      const karte=el("div","mdffa-team mdffa-c"+side+" mdffa-wartet");
      karte.appendChild(el("div","mdffa-eck",ECKEN[side]));
      karte.appendChild(el("div","mdffa-name",eintraege[side].name));
      const punkte=el("div","mdffa-punkte","–");
      punkte.appendChild(el("em",null,"wartet auf Runde 1"));
      karte.appendChild(punkte);
      // LEBENSBALKEN (C2) -- bleibt bis zur ersten Runde verborgen ([hidden], s.
      // aktualisiereHpBalken() unten): vor Runde 1 gibt es noch keinen "Endzustand einer
      // Runde" zu zeigen, ein voller gruener Balken waere hier eine erfundene Aussage.
      const hpwrap=el("div","mdffa-hpwrap"); hpwrap.hidden=true;
      hpwrap.appendChild(el("span","mdffa-hpbar"));
      karte.appendChild(hpwrap);
      const hplabel=el("div","mdffa-hplabel",""); hplabel.hidden=true;
      karte.appendChild(hplabel);
      // WER GERADE IM RING STEHT (13.10.): Name des Kaempfers der laufenden Runde und sein
      // Zustand im Schlagwechsel (Buendnis/gejagt/angeschlagen), erst ab Rundenbeginn gefuellt.
      const kaempfer=el("div","mdffa-kaempfer",""); kaempfer.hidden=true;
      karte.appendChild(kaempfer);
      const status=el("div","mdffa-status",""); status.hidden=true;
      karte.appendChild(status);
      const delta=el("div","mdffa-delta","");
      karte.appendChild(delta);
      teamsBox.appendChild(karte);
      return karte;
    });

    if(paarungenBox){
      paarungenBox.textContent="";
      ereignis.runden.forEach((runde,i)=>{
        const box=el("div","mdffa-paarung");
        box.appendChild(el("b",null,"Runde "+(i+1)+" · "+mdffaRollenLabel(runde.slotId)));
        const namen=[0,1,2,3].map(side=>{
          const t=runde.teams.find(tt=>tt.side===side);
          // Dieselbe "(Reihum)"-Kennzeichnung wie `setzeKaempfer()` weiter unten (PR 6,
          // Pflichtpunkt 4) -- auch in der Paarungs-Vorschau soll ein Team ohne gesetzten
          // Spieler als Reihum erkennbar sein, nicht wie eine bewusste Aufstellung aussehen.
          return t.n+(t.gesetzt===false?" (Reihum)":"")+" ("+eintraege[side].name+")";
        }).join(" · ");
        box.appendChild(document.createTextNode(namen));
        paarungenBox.appendChild(box);
      });
      if(ereignis.finale){
        const box=el("div","mdffa-paarung");
        box.appendChild(el("b",null,"Finale"));
        box.appendChild(document.createTextNode("die beiden besten Teams nach Runde "+ereignis.runden.length+", entscheidet Platz 1 und 2"));
        paarungenBox.appendChild(box);
      }
    }

    rundenBox.textContent="";
    rundenBox.setAttribute("aria-live","polite");
    endstandBox.textContent="";

    const laufendeSumme=[0,0,0,0];

    // EINE RUNDENZEILE BAUEN (Kaempfer, Beitrag, Rundenplatz/-punkte, HP-Rest). Ausgeschaltete
    // Kaempfer bekommen den Stempel statt eines HP-Werts (C2). Gemeinsamer Baustein fuer beide
    // Schreibwege unten -- sofort (alleRundenSofort/"Alles zeigen") und gestaffelt
    // (naechsteRunde, Normaltempo).
    function baueRundenzeile(t){
      const tr=document.createElement("tr");
      tr.className=(t.rundenPlatz===1?"mdffa-r1":"")+(t.down?" mdffa-down":"");
      const tdName=el("td",null,t.n+" ("+eintraege[t.side].name+")");
      const tdBeitrag=el("td","n",Math.round(t.beitrag)+" Wertung");
      const tdPunkte=document.createElement("td");
      tdPunkte.className="n mdffa-pop";
      tdPunkte.textContent=t.rundenPunkte+" Pkt.";
      const tdHp=document.createElement("td");
      tdHp.className="n";
      if(t.down)tdHp.appendChild(el("span","mdffa-stempel","Ausgeschaltet"));
      else tdHp.textContent="Stand "+Math.round(t.hp)+"/"+t.max;
      tr.appendChild(tdName);tr.appendChild(tdBeitrag);tr.appendChild(tdPunkte);tr.appendChild(tdHp);
      return tr;
    }

    // RUNDENTAFEL SOFORT, ALLE VIER ZEILEN AUF EINMAL (fuer "Alles zeigen" -- keine Animation,
    // kein Zwischenzustand mit unvollstaendiger Tafel).
    function schreibeRundentafelSofort(runde){
      const box=el("div","mdffa-runde mdffa-runde-neu");
      box.appendChild(el("h5",null,mdffaRollenLabel(runde.slotId)));
      const tbl=document.createElement("table");
      const tbody=document.createElement("tbody");
      runde.teams.slice().sort((a,b)=>a.rundenPlatz-b.rundenPlatz).forEach(t=>tbody.appendChild(baueRundenzeile(t)));
      tbl.appendChild(tbody);
      box.appendChild(tbl);
      rundenBox.appendChild(box);
    }

    // RUNDENTAFEL GESTAFFELT, EINE ZEILE NACH DER ANDEREN ECHT IN DEN DOM EINGEFUEGT statt per
    // CSS-animation-delay nur eingeblendet: eine fruehere Fassung liess die noch nicht
    // "faelligen" Plaetze als LEERE, aber schon volle Tabellenzeilen im Layout stehen (sichtbare
    // Luecke vor dem Einblenden, s. PR-Beschreibung) -- Zeilen, die es noch nicht geben soll,
    // existieren hier schlicht noch nicht im DOM. `starteRundentafelGestaffelt()` legt nur
    // Ueberschrift+leere Tabelle an und gibt das <tbody> zurueck; `enthuelleRundenzeile()`
    // fuegt je einen Aufruf GANZ OBEN ein (insertBefore vor dem bisherigen ersten Kind) --
    // Platz 4 zuerst, Platz 1 zuletzt ergibt am Ende trotzdem die gewohnte Reihenfolge Platz
    // 1 oben/Platz 4 unten, weil jede neue (bessere) Platzierung die vorherigen nach unten
    // schiebt, genau wie eine Rangliste, die von unten nach oben aufgebaut wird.
    function starteRundentafelGestaffelt(runde){
      const box=el("div","mdffa-runde mdffa-runde-neu");
      box.appendChild(el("h5",null,mdffaRollenLabel(runde.slotId)));
      const tbl=document.createElement("table");
      const tbody=document.createElement("tbody");
      tbl.appendChild(tbody);
      box.appendChild(tbl);
      rundenBox.appendChild(box);
      return tbody;
    }
    function enthuelleRundenzeile(tbody,t){
      const tr=baueRundenzeile(t);
      tr.classList.add("mdffa-zeile-neu");
      tbody.insertBefore(tr,tbody.firstChild);
    }

    // LEBENSBALKEN JE ECKE (C2, 2x2-Raster = dieselben vier Eckkarten): die Breite
    // transitioniert per CSS (s. .mdffa-hpbar) auf den tatsaechlichen hp-Wert, den
    // baueMiniDmFfaRunde() fuer diesen Kaempfer am RUNDENENDE zurueckgegeben hat -- EHRLICH
    // als Endzustand nach der Runde beschriftet (.mdffa-hplabel-Text), nicht als Live-
    // Kampfverlauf: die Simulation ist zu diesem Zeitpunkt laengst vollstaendig gelaufen.
    function aktualisiereHpBalken(runde){
      mdffaBuehne.rundenEnde(runde);
      runde.teams.forEach(t=>{
        const karte=eckKarten[t.side];
        const hpwrap=karte.querySelector(".mdffa-hpwrap");
        const bar=karte.querySelector(".mdffa-hpbar");
        const label=karte.querySelector(".mdffa-hplabel");
        if(hpwrap)hpwrap.hidden=false;
        if(label)label.hidden=false;
        if(bar)bar.style.width=Math.max(0,Math.min(100,(t.hp/Math.max(1,t.max))*100))+"%";
        if(label)label.textContent=(t.down?"ausgeschaltet":"Stand "+Math.round(t.hp)+"/"+t.max)+" — Ende der Runde";
        karte.classList.toggle("mdffa-down",!!t.down);
        karte.classList.remove("mdffa-wackelt");
      });
    }

    // TAKT-ANZEIGE (13.10.). `nameIn(runde)` liefert „Kaempfer (Team)" je side dieser Runde.
    const nameIn=(runde)=>(side)=>{
      const t=runde.teams.find(tt=>tt.side===side);
      return (t?t.n:"?")+" ("+eintraege[side].name+")";
    };
    function tickerKopf(runde,rundenNr){
      if(!tickerBox)return;
      tickerBox.hidden=false;
      const kopf=el("div","mdffa-tickerkopf",runde.finale?"Finale":"Runde "+rundenNr+" · "+mdffaRollenLabel(runde.slotId));
      tickerBox.insertBefore(kopf,tickerBox.firstChild);
    }
    function tickerZeile(t,zeile){
      if(!tickerBox)return;
      const z=el("div","mdffa-tickerzeile mdffa-t-"+zeile.typ);
      z.appendChild(el("b",null,"T"+t));
      z.appendChild(document.createTextNode(" "+zeile.text));
      tickerBox.insertBefore(z,tickerBox.firstChild);
      while(tickerBox.childNodes.length>60)tickerBox.removeChild(tickerBox.lastChild);
    }
    function setzeKaempfer(runde,rundenNr){
      mdffaBuehne.runde(runde,rundenNr,mdffaRollenLabel(runde.slotId));
      tickerKopf(runde,rundenNr);
      // FINALE: wer nicht im Ring steht, ist abgeblendet (Karte bleibt mit ihren Rundenpunkten stehen).
      eckKarten.forEach((karte,side)=>{
        const dabei=!runde.finale||runde.teams.some(t=>t.side===side);
        karte.classList.toggle("mdffa-draussen",!dabei);
        if(!dabei){
          const hpwrap=karte.querySelector(".mdffa-hpwrap"); if(hpwrap)hpwrap.hidden=true;
          const hplabel=karte.querySelector(".mdffa-hplabel"); if(hplabel)hplabel.hidden=true;
          const k=karte.querySelector(".mdffa-kaempfer"); if(k){ k.hidden=false; k.textContent="nicht im Finale"; }
          const st=karte.querySelector(".mdffa-status"); if(st){ st.hidden=true; st.textContent=""; }
        }
      });
      runde.teams.forEach(t=>{
        const karte=eckKarten[t.side];
        karte.classList.remove("mdffa-down","mdffa-wackelt");
        // "ABWESENDE TEAMS/RUNDEN SICHTBAR MACHEN" (PR 6, Pflichtpunkt 4): `t.gesetzt===false`
        // heisst, der Manager hat fuer diese Rolle KEINEN Spieler aufgestellt -- der Motor liess
        // das Team trotzdem echt (Eignungs-Reihum) antreten, "kein Erzwungen-leer-Resultat"
        // (s. `mini-dm-ffa-matchday.ts`-Kopfkommentar), aber die Buehne soll das nicht so
        // aussehen lassen, als haette der Manager bewusst GENAU DIESEN Kaempfer geschickt.
        // `t.gesetzt===null` (kein `platzJeTeam` ueberhaupt uebergeben, z. B. Standalone-Demo
        // ohne Spielstand) zeigt bewusst KEIN Label -- dort gibt es keine echte Aufstellung,
        // mit der man "Reihum" sinnvoll kontrastieren koennte.
        const k=karte.querySelector(".mdffa-kaempfer");
        if(k){
          k.hidden=false;
          k.textContent=t.gesetzt===false?t.n+" (Reihum)":t.n;
        }
        const st=karte.querySelector(".mdffa-status"); if(st){st.hidden=true;st.textContent="";}
        const hpwrap=karte.querySelector(".mdffa-hpwrap"); if(hpwrap)hpwrap.hidden=false;
        const bar=karte.querySelector(".mdffa-hpbar"); if(bar)bar.style.width="100%";
        const label=karte.querySelector(".mdffa-hplabel");
        if(label){label.hidden=false;label.textContent="Stand "+t.max+"/"+t.max;}
      });
    }
    function zeigeTakt(runde,tk){
      const buehneDauer=mdffaBuehne.takt(runde,tk)||0;
      const bilanz=mdffaTaktBilanz(tk);
      for(const z of mdffaTaktZeilen(tk,nameIn(runde)))tickerZeile(tk.t,z);
      tk.stand.forEach(s=>{
        const karte=eckKarten[s.side];
        const bar=karte.querySelector(".mdffa-hpbar");
        if(bar)bar.style.width=Math.max(0,Math.min(100,s.stand/Math.max(1,s.max)*100))+"%";
        const label=karte.querySelector(".mdffa-hplabel");
        const t=runde.teams.find(tt=>tt.side===s.side);
        if(label)label.textContent=s.raus
          ?(t&&t.rausArt==="finisher"?"gibt auf (Finisher)":t&&t.rausArt==="ring"?"im Ring liegen geblieben":"K.o.")+" · Takt "+(t?t.rausTakt:tk.t)
          :"Stand "+s.stand+"/"+s.max+" · Takt "+tk.t;
        karte.classList.toggle("mdffa-down",!!s.raus);
        karte.classList.toggle("mdffa-wackelt",!s.raus&&!!s.angeschlagen);
        const st=karte.querySelector(".mdffa-status");
        if(st){
          const p=tk.pakt;
          const text=s.raus?"":p&&(s.side===p.a||s.side===p.b)?"Zweckbündnis":p&&s.side===p.gegen?"wird gejagt"
            :s.angeschlagen?"angeschlagen":"";
          st.textContent=text; st.hidden=!text;
        }
        const d=karte.querySelector(".mdffa-delta");
        if(d){
          const teile=[];
          if(bilanz.erlitten[s.side]>0)teile.push("−"+bilanz.erlitten[s.side]);
          if(bilanz.schwach[s.side])teile.push("Schwachstelle");
          d.textContent=teile.join(" · ");
          d.classList.remove("mdffa-delta-neu"); void d.offsetWidth; if(teile.length)d.classList.add("mdffa-delta-neu");
        }
      });
      return buehneDauer;
    }

    // RUNDENSIEGER-BANNER (C2).
    function zeigeRundenbanner(runde,rundenNr){
      if(!rundenbanner)return;
      const sieger=runde.teams.find(t=>t.rundenPlatz===1);
      if(!sieger){rundenbanner.hidden=true;return;}
      rundenbanner.textContent="";
      rundenbanner.appendChild(document.createTextNode(runde.finale?"Finalsieg: ":"Rundensieger Runde "+rundenNr+": "));
      rundenbanner.appendChild(el("b",null,sieger.n+" ("+eintraege[sieger.side].name+")"));
      rundenbanner.hidden=false;
    }

    function aktualisiereEckKarte(side,rundenNr){
      mdffaBuehne.punkte(laufendeSumme,rundenNr);
      const karte=eckKarten[side];
      karte.classList.remove("mdffa-wartet");
      const punkte=karte.querySelector(".mdffa-punkte");
      punkte.textContent="";
      punkte.appendChild(document.createTextNode(laufendeSumme[side]+" Pkt. bisher"));
      punkte.appendChild(el("em",null,"nach Runde "+rundenNr+" von "+ereignis.runden.length));
    }

    // GESAMTPUNKTZAHL HOCHZAEHLEN UND UMSORTIEREN (C2): FLIP-Technik -- Position JEDER
    // Eckkarte VOR dem Umsortieren messen, in der neuen Reihenfolge neu anhaengen (reine
    // DOM-Reihenfolge, .mdffa-teams ist ein 4-Spalten-Grid), dann die dadurch entstandene
    // Verschiebung als Transform zuruecksetzen und per CSS-Transition (schon auf .mdffa-team
    // vorhanden) auf 0 abbauen. Reine Praesentation auf laengst feststehenden Werten, keine
    // neue Berechnung.
    function sortiereEckkartenUm(){
      if(traegheitsarm){
        [0,1,2,3].slice().sort((a,b)=>laufendeSumme[b]-laufendeSumme[a]||a-b)
          .forEach(side=>teamsBox.appendChild(eckKarten[side]));
        return;
      }
      const vorher=new Map();
      eckKarten.forEach(k=>vorher.set(k,k.getBoundingClientRect()));
      const reihenfolge=[0,1,2,3].slice().sort((a,b)=>laufendeSumme[b]-laufendeSumme[a]||a-b);
      reihenfolge.forEach(side=>teamsBox.appendChild(eckKarten[side]));
      reihenfolge.forEach(side=>{
        const node=eckKarten[side];
        const alt=vorher.get(node);
        const neu=node.getBoundingClientRect();
        const dx=alt.left-neu.left, dy=alt.top-neu.top;
        if(!dx&&!dy)return;
        node.style.transition="none";
        node.style.transform="translate("+dx+"px,"+dy+"px)";
        requestAnimationFrame(()=>{
          node.style.transition="";
          node.style.transform="";
        });
      });
    }

    // TITELKARTE PRO RUNDE (C2): "Runde X von 4 · <Rolle>", kurz fuer sich allein sichtbar,
    // bevor die Rundentafel/Lebensbalken/der Rundensieger dazukommen.
    function zeigeTitelkarte(rundenNr,rolle){
      mdffaBuehne.titel("Runde "+rundenNr+" von "+ereignis.runden.length,rolle);
      if(!titelkarte)return;
      titelkarte.textContent="";
      titelkarte.appendChild(el("b",null,"Runde "+rundenNr+" von "+ereignis.runden.length));
      titelkarte.appendChild(el("span",null,rolle));
      titelkarte.hidden=false;
    }

    // ERMITTELT DAS MVP-TEAM (C3): hoechste Beitragssumme ueber alle vier Runden. Reiner
    // Leser von `ereignis.teams[].beitragSumme` -- derselbe Wert, den die Endstand-Tabelle
    // unten ohnehin schon je Team zeigt (spieleMiniDmFfaEvent() summiert ihn bereits aus
    // runden[].teams[].beitrag, s. dessen Kopfkommentar) -- keine neue Berechnung.
    function ermittleMdffaMvpSeite(){
      let bester=0;
      for(let s=1;s<4;s++)if(bySide(s).beitragSumme>bySide(bester).beitragSumme)bester=s;
      return bester;
    }

    // ENDSTAND IM PHASE-5-STIL (C3): Banner analog zu .esieger (grossgeschrieben, satt in
    // --warn), Podest fuer Platz 1-4 mit MVP-Stern, PLUS die bestehende Ergebnistabelle
    // unveraendert darunter (Werte/Sortierung/Sieger-Markierung wie zuvor).
    function zeigeEndstand(){
      mdffaBuehne.endstand(ereignis);
      // Mini-DM endet nicht ueber finish(), sondern hier -- dieselbe Ende-Meldung an den Host.
      letzterAngezeigterSieger=null;
      setTimeout(meldeSpielEnde,0);
      if(titelkarte)titelkarte.hidden=true;
      if(rundenbanner)rundenbanner.hidden=true;
      if(ctrlBox)ctrlBox.hidden=true;
      if(paarungenBox)paarungenBox.textContent="";

      const reihenfolge=[0,1,2,3].slice().sort((a,b)=>bySide(a).eventPlatz-bySide(b).eventPlatz);
      reihenfolge.forEach(side=>teamsBox.appendChild(eckKarten[side]));
      reihenfolge.forEach(side=>{
        const erg=bySide(side);
        const karte=eckKarten[side];
        karte.classList.remove("mdffa-wartet","mdffa-down");
        karte.classList.toggle("mdffa-sieger",erg.eventPlatz===1);
        const punkte=karte.querySelector(".mdffa-punkte");
        punkte.textContent="";
        punkte.appendChild(document.createTextNode(erg.ligaPunkte+" Liga-Pkt."));
        punkte.appendChild(el("em",null,"Platz "+erg.eventPlatz+" · "+erg.rundenPunkteSumme+" Rundenpunkte"));
        const hpwrap=karte.querySelector(".mdffa-hpwrap"); if(hpwrap)hpwrap.remove();
        const hplabel=karte.querySelector(".mdffa-hplabel"); if(hplabel)hplabel.remove();
      });

      if(endstandKopf){
        endstandKopf.hidden=false;
        const mvpSide=ermittleMdffaMvpSeite();
        const sieger=bySide(reihenfolge[0]);
        const banner=document.getElementById("mdffaEndbanner");
        if(banner)banner.textContent=eintraege[reihenfolge[0]].name.toUpperCase()+" SIEGER — "+
          sieger.ligaPunkte+" Liga-Pkt. · "+sieger.rundenPunkteSumme+" Rundenpunkte"+(ereignis.finale?" · Finale gewonnen":"");
        const podest=document.getElementById("mdffaPodest");
        if(podest){
          podest.textContent="";
          reihenfolge.forEach(side=>{
            const erg=bySide(side);
            const platz=el("div","mdffa-podplatz mdffa-c"+side);
            platz.dataset.platz=String(erg.eventPlatz);
            platz.appendChild(el("div","mdffa-podrang","#"+erg.eventPlatz));
            const nameZeile=el("div","mdffa-podname",eintraege[side].name);
            if(side===mvpSide)nameZeile.insertBefore(
              mvpStern("Höchster Beitrag über alle vier Runden ("+
                Math.round(bySide(mvpSide).beitragSumme).toLocaleString("de-DE")+")"),
              nameZeile.firstChild);
            platz.appendChild(nameZeile);
            platz.appendChild(el("div","mdffa-podpunkte",erg.ligaPunkte+" Liga-Pkt. · "+erg.rundenPunkteSumme+" Rundenpkt."+
              (ereignis.finale&&side===ereignis.finale.sieger?" · Finalsieg":ereignis.finale&&side===ereignis.finale.verlierer?" · Finale verloren":"")));
            podest.appendChild(platz);
          });
        }
      }

      endstandBox.textContent="";
      const tbl=document.createElement("table");
      const thead=document.createElement("thead");
      const trh=document.createElement("tr");
      ["Team","Platz","Rundenpunkte","Beitrag gesamt","Liga-Punkte"].forEach(txt=>trh.appendChild(el("th",null,txt)));
      thead.appendChild(trh);tbl.appendChild(thead);
      const tbody=document.createElement("tbody");
      reihenfolge.forEach(side=>{
        const erg=bySide(side);
        const tr=document.createElement("tr");
        if(erg.eventPlatz===1)tr.className="mdffa-r1";
        tr.appendChild(el("td",null,eintraege[side].name));
        tr.appendChild(el("td",null,String(erg.eventPlatz)));
        tr.appendChild(el("td",null,String(erg.rundenPunkteSumme)));
        tr.appendChild(el("td",null,erg.beitragSumme.toLocaleString("de-DE")));
        tr.appendChild(el("td",null,String(erg.ligaPunkte)));
        tbody.appendChild(tr);
      });
      tbl.appendChild(tbody);
      endstandBox.appendChild(tbl);
      mdffaOffenbarungsTimer=null;
      mdffaPauseZuruecksetzen();
      mdffaNaechsteRunde=null; mdffaSpringeZumEnde=null;
    }

    // SCHRITT-KETTE EINER RUNDE (C1/C2, seit 13.10. mit dem Kampf selbst): Titelkarte -> (Pause)
    // -> DER SCHLAGWECHSEL TAKT FUER TAKT (Stand-Balken, Schadenszahlen, Ticker) -> Rundentafel
    // PLATZ 4->1 EINZELN ENTHUELLT -> Rundensieger -> (Pause) -> Eckkarten-Summe+Umsortierung
    // -> (Pause) -> naechste Runde. `mdffaNaechsteRunde` zeigt IMMER auf dieses `naechsteRunde`
    // der aktuell sichtbaren Schau -- der Start-Knopf (weiter unten verdrahtet) ruft nur
    // `mdffaNaechsteRunde(0)`.
    function naechsteRunde(i){
      if(i>=ereignis.runden.length){ if(ereignis.finale)zeigeFinale(); else zeigeEndstand(); return; }
      const runde=ereignis.runden[i];
      zeigeTitelkarte(i+1,mdffaRollenLabel(runde.slotId));
      mdffaOffenbarungsTimer=mdffaPlane(()=>{
        if(titelkarte)titelkarte.hidden=true;
        setzeKaempfer(runde,i+1);
        spieleTakte(runde,0,()=>tafelUndSumme(runde,i));
      },ms(1500));
    }
    // DAS FINALE (01.12., Dauer-Regel "neu2"): die zwei besten Teams nach den Rollenrunden, ein Kaempfer je Team, im selben Takt-Chassis wie die Runden. Das Ergebnis
    // steht in `ereignis.finale` laengst fest (spieleMiniDmFfaEvent); hier laeuft nur die Choreografie, dann der Endstand.
    function zeigeFinale(){
      const fin=ereignis.finale;
      const wer=(t)=>t.n+" ("+eintraege[t.side].name+")";
      const text=fin.teams.map(wer).join(" gegen ");
      mdffaBuehne.titel("Finale",text);
      if(titelkarte){
        titelkarte.textContent="";
        titelkarte.appendChild(el("b",null,"Finale"));
        titelkarte.appendChild(el("span",null,text));
        titelkarte.hidden=false;
      }
      mdffaOffenbarungsTimer=mdffaPlane(()=>{
        if(titelkarte)titelkarte.hidden=true;
        setzeKaempfer(fin,null);
        spieleTakte(fin,0,()=>finaleEnde(fin));
      },ms(1500));
    }
    function finaleEnde(fin){
      aktualisiereHpBalken(fin);
      zeigeRundenbanner(fin,0);
      mdffaOffenbarungsTimer=mdffaPlane(()=>{
        eckKarten.forEach(k=>k.classList.remove("mdffa-draussen"));
        zeigeEndstand();
      },ms(2400));
    }
    // DER KAMPF SELBST (13.10.): Takt fuer Takt die Staende, Schadenszahlen und Ticker-Zeilen aus
    // `runde.takte` — dem Protokoll, das baueMiniDmFfaRunde() schon vollstaendig gerechnet hat.
    //
    // TAKT-PAUSE 250ms, NICHT 800ms (Broadcast-Konsistenz-Paket 1, 13.10.): die urspruengliche
    // Pause liess die ganze Schau bei bis zu 12 Takten/Runde auf 53 s anwachsen (gemessen, vier
    // Runden mit durchschnittlich ~8 Takten) -- weit ueber dem Zielband 25-40 s, das Broadcast-
    // Paket C (06.10.) fuer genau diese Schau festgelegt hat und das die alte Pause `ms(800)`
    // beim Einbau der Takt-Anzeige (selbes Datum wie dieser Fix) nicht neu kalibriert hatte. 250ms
    // haelt auch den Maximalfall (4x12 Takte = 48) mit 39,2s knapp im Band; reine Choreografie-
    // Konstante, `runde.takte`/die Simulation selbst sind unberuehrt.
    function spieleTakte(runde,ti,fertig){
      if(ti>=runde.takte.length){ fertig(); return; }
      // Mit Laufwegen (neue Kampf-Regel) dauert ein Takt so lange, wie die Buehne zum Laufen und Schlagen braucht.
      const buehne=zeigeTakt(runde,runde.takte[ti]);
      mdffaOffenbarungsTimer=mdffaPlane(()=>spieleTakte(runde,ti+1,fertig),traegheitsarm?0:Math.max(ms(250),Math.round(buehne*1000)));
    }
    function tafelUndSumme(runde,i){
      {
        // ZWISCHENSTAND (01.12.): waehrend die Tafel steht, steht der Kampf -- kein Takt laeuft, die Stand-Balken zeigen das Ende der Runde.
        if(runde.lang)mdffaBuehne.titel("Zwischenstand nach Runde "+(i+1)+" von "+ereignis.runden.length,mdffaRollenLabel(runde.slotId));
        const tbody=starteRundentafelGestaffelt(runde);
        // PLATZ 4 ZUERST, PLATZ 1 ZULETZT (Auftrag: "Platzierung 4->1 nacheinander
        // enthuellen") -- enthuelleRundenzeile() fuegt jede neue Zeile GANZ OBEN ein, eine
        // absteigend sortierte Platzliste (4,3,2,1) ergibt dadurch am Ende die gewohnte
        // Reihenfolge Platz 1 oben/Platz 4 unten (s. Kopfkommentar bei
        // starteRundentafelGestaffelt()).
        const platzAbsteigend=runde.teams.slice().sort((a,b)=>b.rundenPlatz-a.rundenPlatz);
        function enthuelleSchritt(idx){
          if(idx>=platzAbsteigend.length){
            // Spoiler-Fix (Opus-Review PR #1155): HP-Balken/"Ausgeschaltet" ALLER vier Ecken
            // erst HIER setzen, nachdem die Tabelle selbst schon alle vier Plaetze gestaffelt
            // gezeigt hat -- vorher (direkt bei Rundenstart) verriet aktualisiereHpBalken() wer
            // ueberlebt hat, bevor Platz 2/1 ueberhaupt aufgedeckt waren.
            aktualisiereHpBalken(runde);
            zeigeRundenbanner(runde,i+1);
            runde.teams.forEach(t=>{ laufendeSumme[t.side]+=t.rundenPunkte; });
            mdffaOffenbarungsTimer=mdffaPlane(()=>{
              [0,1,2,3].forEach(side=>aktualisiereEckKarte(side,i+1));
              sortiereEckkartenUm();
              mdffaOffenbarungsTimer=mdffaPlane(()=>naechsteRunde(i+1),ms(1500));
            },ms(1600));
            return;
          }
          enthuelleRundenzeile(tbody,platzAbsteigend[idx]);
          mdffaOffenbarungsTimer=mdffaPlane(()=>enthuelleSchritt(idx+1),ms(550));
        }
        enthuelleSchritt(0);
      }
    }

    // "ALLES ZEIGEN" (C1): identischer Endzustand wie am Ende eines vollstaendig
    // durchlaufenen Ablaufs -- dieselbe schreibeRundentafelSofort()/zeigeEndstand(), nur ohne
    // einen einzigen setTimeout dazwischen. Kein zweiter Berechnungspfad, keine neue Rundung.
    function alleRundenSofort(){
      if(mdffaOffenbarungsTimer){clearTimeout(mdffaOffenbarungsTimer);mdffaOffenbarungsTimer=null;}
      mdffaPauseZuruecksetzen();
      if(titelkarte)titelkarte.hidden=true;
      rundenBox.textContent="";
      if(tickerBox){tickerBox.textContent="";}
      // Von vorn summieren: „Alles zeigen" kann mitten in der Schau kommen, nachdem schon ein
      // paar Runden in laufendeSumme stehen — sonst zaehlten diese doppelt.
      laufendeSumme.fill(0);
      for(let i=0;i<ereignis.runden.length;i++){
        const runde=ereignis.runden[i];
        tickerKopf(runde,i+1);
        for(const tk of runde.takte)for(const z of mdffaTaktZeilen(tk,nameIn(runde)))tickerZeile(tk.t,z);
        aktualisiereHpBalken(runde);
        schreibeRundentafelSofort(runde);
        runde.teams.forEach(t=>{ laufendeSumme[t.side]+=t.rundenPunkte; });
        [0,1,2,3].forEach(side=>aktualisiereEckKarte(side,i+1));
      }
      if(ereignis.finale){
        const fin=ereignis.finale;
        tickerKopf(fin,0);
        for(const tk of fin.takte)for(const z of mdffaTaktZeilen(tk,nameIn(fin)))tickerZeile(tk.t,z);
      }
      sortiereEckkartenUm();
      zeigeEndstand();
    }

    mdffaNaechsteRunde=naechsteRunde;
    mdffaSpringeZumEnde=alleRundenSofort;

    // C1: "Falls prefers-reduced-motion aktiv ist, zeige alles sofort ohne Animation" --
    // kein Knopfdruck noetig. Der Einlauf oben stand ohnehin nur fuer einen einzigen,
    // uebersprungenen Render-Tick.
    if(traegheitsarm)alleRundenSofort();
  }

  // START-/ALLES-ZEIGEN-/TEMPO-KNOEPFE DER MINI-DM-RUNDENSHOW (Broadcast-Paket C, 06.10.):
  // EINMAL verdrahtet, lange bevor renderMiniDmFfa() ueberhaupt zum ersten Mal lief -- genau
  // dasselbe Hoisting-Argument wie beim Play/Reset/Tempo-Knopf der klassischen Arena weiter
  // oben. Jeder Klick ruft nur die von renderMiniDmFfa() zuletzt gesetzte Funktion auf; ist
  // Mini-DM gerade nicht aktiv, sind die Knoepfe ohnehin unsichtbar (`#minidmffa` dann
  // `hidden`, s. reset()), ein Klick darauf also ausgeschlossen.
  document.getElementById("mdffaStart").addEventListener("click",()=>{
    const startBtn=document.getElementById("mdffaStart");
    // PAUSE (30.11.): nach dem Start bleibt der Knopf bedienbar und schaltet Pause/Weiter (Leertaste), statt sich zu sperren.
    if(mdffaGestartet){ mdffaPauseUmschalten(); return; }
    if(!mdffaNaechsteRunde)return;
    mdffaGestartet=true;
    if(startBtn)startBtn.textContent="Pause";
    mdffaNaechsteRunde(0);
  });
  document.getElementById("mdffaAlles").addEventListener("click",()=>{
    const startBtn=document.getElementById("mdffaStart");
    if(startBtn)startBtn.disabled=true;
    if(mdffaSpringeZumEnde)mdffaSpringeZumEnde();
  });
  document.getElementById("mdffaSpeedBtn").addEventListener("click",()=>{
    mdffaTempo=mdffaTempo===1?2:1;
    document.getElementById("mdffaSpeedBtn").textContent="Tempo "+mdffaTempo+"×";
  });

  // ANZEIGE-ZUSTAND DER BAHN (Time-Trial-Broadcast-Paket 07.10., docs/design/time-trial-
  // broadcast-paket-plan-07-10.md Abschnitt 2.3): genau die Globals, die bauSpurt() neben
  // dem Rennzustand zuruecksetzt -- ohne `seed` (s. Alternativ-Rechner-Kommentar weiter
  // unten). Seit e0fb49da ruft renderEndstandBahn() bahnLauf() auf; ohne diese Sicherung
  // leerte jeder Zweitlauf bahnEndeGemeldet/bahnZzGemeldet & Co., und updateHudBahn()
  // meldete im naechsten Frame alles neu -- inklusive des Endstands selbst, der wieder
  // renderEndstandBahn() ausloeste, das wieder neue Zweitlaeufe baute: eine Endlosschleife
  // je Frame (Time-Trial 1025 Ticker-Zeilen nach dem Zieleinlauf, 1,6 statt 60 Bilder/s).
  // WER IN bauSpurt() EIN NEUES ANZEIGE-GLOBAL ZURUECKSETZT, TRAEGT ES HIER EIN.
  function bahnAnzeigeSichern(){
    return {fortschrittVerlauf, letzterBuehneBahnGrossT, bahnFallenTypen, bahnKursName,
      bahnKursChaos, bahnGedraengeGemeldet, bahnKoennenGemeldet, bahnEndeGemeldet,
      bahnFuehrenderId, bahnFuehrenderSeit, staffelFuehrendeSeite, bahnHotSeatId,
      bahnZzGemeldet, ttAmpelGemeldet, ttRegieSeit, bahnBauchbindeIdx,
      bahnBauchbindeNaechste, bahnFalleGemeldet, bahnFalleAnzeige, staffelAktivVorher,
      staffelWechselAnzeige, staffelVerlauf, staffelBeinMarken, staffelAnkerGezeigt,
      staffelBeinDuellGemeldet, spurtStationBest, spurtFotofinishGezeigt,
      spurtStationStats, cam, camR, bahnWahl, bahnFokus, bahnFokusAuto, ttPanelSig,
      routeCache, waldCache,
      // DIE HATZ (s. BAHN_FLAGS/baueHatz): gehoert hier dazu wie jedes andere Bahn-
      // Anzeigefeld -- ohne diese zwei Zeilen wuerde ein headless Messlauf MITTEN in einem
      // sichtbaren Hatz-Rennen (M.sichern()/M.bau()/.../M.zurueck()) das sichtbare Rennen
      // nach der Messung faelschlich wieder als Hatz (oder umgekehrt) zeigen.
      bahnHatzAktiv, HATZ_WELLEN,
      // HYROX-STATIONEN: dieselbe Begruendung wie bei den zwei Zeilen direkt darueber --
      // ohne sie wuerde ein headless Messlauf ein sichtbares Hyrox-Rennen verwechseln.
      bahnHyroxAktiv, HYROX_STATIONEN,
      // NAHKAMERA-ZUSTAND (Nahkamera-PR, 08.11.): gehoert hier dazu wie bahnHyroxAktiv direkt
      // darueber -- sonst wuerde ein headless Messlauf mitten in einem sichtbaren Hyrox-Rennen
      // dessen Schnitt-Takt verwerfen.
      hyroxCamStationIdx, hyroxCamNaechsterSchnitt, hyroxCamGruppe,
      // HALLENRUNDE (Stufe 2, Design-Dokument 7.9): `hyroxCamZiel` und `HYROX_WEG`
      // mitnehmen -- dieselbe Begruendung wie bei den Hyrox-Feldern direkt darueber.
      hyroxCamZiel, HYROX_WEG, bahnCanyonAktiv, bahnCanyonLang, CANYON,
      // ZEITFAHREN-STRECKE (28.11.): die Regel des sichtbaren Rennens, sonst saehe es nach einem Messlauf die andere Strecke.
      bahnZfStrecke,
      // TAKESHI-KURS (29.11.): ebenso der Kurs des sichtbaren Rennens (Route, Fallen, Faktor).
      bahnTkKurs, bahnTkArt};
  }
  function bahnAnzeigeZurueck(a){
    if(!a)return;
    bahnHatzAktiv=!!a.bahnHatzAktiv; HATZ_WELLEN=a.HATZ_WELLEN??null;
    bahnHyroxAktiv=!!a.bahnHyroxAktiv; HYROX_STATIONEN=a.HYROX_STATIONEN??null;
    hyroxCamStationIdx=a.hyroxCamStationIdx??-1; hyroxCamNaechsterSchnitt=a.hyroxCamNaechsterSchnitt??0;
    hyroxCamGruppe=a.hyroxCamGruppe??null;
    hyroxCamZiel=a.hyroxCamZiel??null; HYROX_WEG=a.HYROX_WEG??HYROX_WEG;
    bahnCanyonAktiv=!!a.bahnCanyonAktiv; bahnCanyonLang=!!a.bahnCanyonLang; CANYON=a.CANYON??null;
    bahnZfStrecke=a.bahnZfStrecke||ZF_STRECKE_KONSTANTE.alt;
    bahnTkKurs=a.bahnTkKurs||TK_KURS_KONSTANTE.alt; bahnTkArt=a.bahnTkArt||null;
    fortschrittVerlauf=a.fortschrittVerlauf; letzterBuehneBahnGrossT=a.letzterBuehneBahnGrossT;
    bahnFallenTypen=a.bahnFallenTypen; bahnKursName=a.bahnKursName; bahnKursChaos=a.bahnKursChaos;
    bahnGedraengeGemeldet=a.bahnGedraengeGemeldet; bahnKoennenGemeldet=a.bahnKoennenGemeldet;
    bahnEndeGemeldet=a.bahnEndeGemeldet; bahnFuehrenderId=a.bahnFuehrenderId;
    bahnFuehrenderSeit=a.bahnFuehrenderSeit; staffelFuehrendeSeite=a.staffelFuehrendeSeite;
    bahnHotSeatId=a.bahnHotSeatId; bahnZzGemeldet=a.bahnZzGemeldet; ttAmpelGemeldet=a.ttAmpelGemeldet;
    ttRegieSeit=a.ttRegieSeit; bahnBauchbindeIdx=a.bahnBauchbindeIdx;
    bahnBauchbindeNaechste=a.bahnBauchbindeNaechste; bahnFalleGemeldet=a.bahnFalleGemeldet;
    bahnFalleAnzeige=a.bahnFalleAnzeige; staffelAktivVorher=a.staffelAktivVorher;
    staffelWechselAnzeige=a.staffelWechselAnzeige; staffelVerlauf=a.staffelVerlauf;
    staffelBeinMarken=a.staffelBeinMarken; staffelAnkerGezeigt=a.staffelAnkerGezeigt;
    staffelBeinDuellGemeldet=a.staffelBeinDuellGemeldet; spurtStationBest=a.spurtStationBest;
    spurtFotofinishGezeigt=a.spurtFotofinishGezeigt; spurtStationStats=a.spurtStationStats;
    cam=a.cam; camR=a.camR; bahnWahl=a.bahnWahl; bahnFokus=a.bahnFokus;
    bahnFokusAuto=a.bahnFokusAuto; ttPanelSig=a.ttPanelSig; routeCache=a.routeCache;
    waldCache=a.waldCache;
  }
  // JEDE BAHN-DISZIPLIN MELDET SICH SELBST AN. Sie teilen sich einen Motor, also teilen
  // sie sich auch die Messung — was hier steht, gilt fuer Spurt genauso wie fuer das
  // Zeitfahren und die Wand. Kommt eine sechste Bahn dazu, reicht ein Eintrag in
  // BAHN_ART; hier ist nichts nachzutragen.
  for(const bd of Object.keys(BAHN_ART)){
    MOTOREN[bd]={
      // POD-ZUSTAND (bahnPodKader/bahnPodJeTeam) gehoert mit dazu, seit die Arena ein Vier-Team-
      // Rennen auch SICHTBAR zeigt (bahnPodAnzeige): ein headless Lauf mitten in diesem Rennen
      // (spieleBahn, spieleBahnPod, Sonden) startet ueber vorher() garantiert ohne Pod-Kader und
      // gibt den sichtbaren ueber zurueck() wieder her. Im Duell sind beide immer null.
      sichern:()=>({disc, bahnDisc, LAEUFER, rennFertig, rennT, done, anzeige:bahnAnzeigeSichern(),
                    podKader:bahnPodKader, podJeTeam:bahnPodJeTeam,
                    // KONTAKT (Schritt 1): eigener Strom und Laeuferliste des laufenden Rennens.
                    kontaktSeed, kontaktLetzteBahn}),
      zurueck:(a)=>{disc=a.disc; bahnDisc=a.bahnDisc; LAEUFER=a.LAEUFER;
                    bahnPodKader=a.podKader??null; bahnPodJeTeam=a.podJeTeam??null;
                    if(a.kontaktSeed!=null)kontaktSeed=a.kontaktSeed;
                    if(a.kontaktLetzteBahn)kontaktLetzteBahn=a.kontaktLetzteBahn;
                    rennFertig=a.rennFertig; rennT=a.rennT; done=a.done;
                    // Die Schwebetexte der MESSUNG gehoeren nicht zum wiederhergestellten
                    // Rennen: ihre _laeufer-Verweise zeigen auf die Laeufer des Durchgangs,
                    // den es nicht mehr gibt — die ids gibt es im echten Rennen aber auch,
                    // also klebten sie sonst am falschen Mann. Vorher fiel das nicht auf,
                    // weil zeichneSpurt Schwebetexte gar nicht gezeichnet hat.
                    floats.length=0;
                    // Anzeige-Zustand ZULETZT zurueckstellen (Time-Trial-Broadcast-Paket
                    // 07.10.): bauSpurt() im Zweitlauf hat ihn geleert, hier kommt er zurueck.
                    bahnAnzeigeZurueck(a.anzeige);},
      vorher:()=>{disc=bd; bahnDisc=bd; bahnPodKader=null; bahnPodJeTeam=null;},
      bau:(saat)=>{bahnDisc=bd; bauSpurt(saat);},
      lauf:()=>{let g=0; while(!done&&g<bahnMaxT()){ stepSpurt(1/60); g+=1/60; }},
      namen:()=>LAEUFER.map(u=>u.n),
      // WORAN "BESSER" GEMESSEN WIRD — die einzige Entscheidung, die je Disziplin faellt.
      //
      // Im Einzelrennen ist es die PLATZIERUNG, negativ genommen, damit groesser besser
      // heisst. Absolute Zeit waere dort falsch: ein Rempler macht nicht mich schneller,
      // sondern den anderen langsamer, und eine relative Waffe an einem absoluten
      // Massstab liest sich als null.
      //
      // In der Staffel ist es umgekehrt. Alle sechs einer Mannschaft teilen sich
      // dieselbe Zeit und damit denselben Platz — Plaetze kippen nur, wenn die beiden
      // Teams tauschen, und das ist ein Muenzwurf, kein Mass. Gemessen las damit JEDES
      // Attribut exakt 0 %. Hier ist die Teamzeit richtig, und sie ist es gefahrlos:
      // getackelt wird in einer Staffel nicht.
      wert:()=>{
        if(BAHN_ART[bd].staffel){
          // NACHGEZOGEN, WEIL ES NACHWEISLICH NICHTS GEMESSEN HAT. Hier stand die
          // TEAMZEIT: `-(u.fertig)`, und `fertig` ist fuer alle sechs einer Mannschaft
          // dieselbe Zahl. Damit hatte jeder Laeufer eines Teams exakt denselben Wert,
          // und die Rangfolge innerhalb einer Mannschaft war gar nicht vorhanden. Die
          // Rangtreue der Staffel lag gemessen bei rho -0,038 — statistisch null. Ein
          // schneller Laeufer war von einem langsamen nicht zu unterscheiden.
          //
          // Der Kommentar an dieser Stelle begruendete die Teamzeit damit, dass eine
          // verpatzte Uebergabe "die Mannschaft" Zeit kostet und nicht den Einzelnen.
          // Das stimmt fuer die WERTUNG DES RENNENS und ist dort unveraendert: gewonnen
          // hat, wer zuerst im Ziel ist. Es stimmt aber nicht fuer die Frage, was EIN
          // Laeufer beigetragen hat — und genau die misst `wert()`.
          //
          // Jetzt zwei Groessen, die es beide nur in einer Staffel gibt:
          //   ETAPPENZEIT    die Zeit fuer den eigenen Abschnitt. Alle sechs Abschnitte
          //                  sind gleich lang, die Zeiten also direkt vergleichbar.
          //   WECHSELKONTO   die Bilanz der Uebergaben, an denen er beteiligt war —
          //                  abgebend wie annehmend, je +1 sauber und -1 verpatzt.
          //                  Ohne diesen Posten stuende der Abgebende nach seinem eigenen
          //                  Patzer sauber da (seine Etappenzeit ist ja vorbei) und der
          //                  Annehmende buesste allein dafuer.
          //
          // WECHSEL_GEWICHT ist PLATZHALTER: 0,35 s je Uebergabe entspricht ungefaehr der
          // Zeitstrafe, die ein verpatzter Wechsel im Motor tatsaechlich kostet
          // (wechselStrafe 1,55 auf das Tempo, ueber rund eine halbe Sekunde) — damit
          // wiegt ein Patzer im Wert etwa so schwer wie auf der Bahn.
          // `wechselKonto` steht bereits in SEKUNDEN (s. die Uebergabe in stepSpurt), es
          // wird also einfach addiert — kein Gewicht, das man einstellen koennte und das
          // dann jemand einstellt.
          const o={};
          for(const u of LAEUFER)
            o[u.n]=-(u.etappenZeit??(u.fertig??60))+u.wechselKonto;
          return o;
        }
        // TAKESHI'S CASTLE: BURGPUNKTE SIND DIE WERTUNG, NICHT NUR ANZEIGE.
        //
        // Chris' Entscheidung (05.09., nach Rueckfrage): die Platzierung nach Zeit ist
        // gemessen die beste Groesse fuer dieses Rennen (0,886 kaderfest je Spiel,
        // docs/design/takeshi-schach-optik-gameplay-plan-05-09.md, Anhang B.5/B.7) — aber
        // Chris will die Burgpunkte ("immer wenn Spieler es schaffen gibt's nen Punkt ...
        // am Ende wird zusammengezaehlt") als die ECHTE Wertung, nicht nur als Anzeige
        // neben ihr. Das ist W4 aus dem Plan: je Falle Stufe x (1 - Stopp-Anteil) — die
        // stetige Zeit, die der Sub-Skill an der Falle spart —, ein Sturz kostet die
        // halbe Stufe, und wer im Ziel ankommt, bekommt einen Zielbonus nach Platz.
        // Gemessen kaderfest, und zwar in der Fassung, die hier WIRKLICH laeuft — W4
        // ZUSAMMEN MIT den drei Kursen (S3+W4), nicht W4 allein: 0,866 je Spiel bei 6 je
        // Seite (Spannweite 0,126, Saison 0,937), bei 2/3/5 je Seite 0,842/0,902/0,882.
        // W4 ohne Kurse maesse 0,881 / 0,842 / 0,886 / 0,880 — diese Zahlen standen hier
        // vorher und gehoeren zu einer Variante, die nicht ausgeliefert wird. Unter der
        // reinen Platzierung (0,886), aber ueber der 0,80-Schranke bei jeder Kadergroesse,
        // die der Saisonplan wuerfelt. `u.fallen` fuehrt jede Falle bereits mit (stepSpurt,
        // rho-neutrales Protokoll), diese Formel liest nur.
        if(BAHN_ART[bd].takeshi){
          // Dieselbe Zahl wie Mauer, Laeuferzeile, Kopfzeile und Endstand-Overlay
          // (burgwertung = burgpunkte + zielbonus). Vorher stand die Bonus-Rechnung hier
          // ein zweites Mal ausgeschrieben; die Werte sind bit-identisch (nachgemessen,
          // 0,861 kaderfest vor wie nach dem Umzug).
          const o={};
          for(const u of LAEUFER)o[u.n]=burgwertung(u);
          return o;
        }
        // CLIMBING: NICHT-ANGEKOMMENE NACH HOECHSTMARKE, NICHT NACH BAHNREIHENFOLGE
        // (Gegencheck 2.3/3.4, Pflichtfix): mit einem Zeitlimit bleiben nach dem Ablauf
        // Kletterer `fertig==null` uebrig, und die generische Zeile darunter setzt fuer
        // sie ALLE dieselbe `99`, sodass die stabile Sortierung sie in `LAEUFER`-Reihenfolge
        // (also Bahn-Reihenfolge) belaesst — genau das misst dann die Bahnvergabe statt der
        // Hoehe (gemessen: 0,686 statt 0,830 bei 1,2x). `bahnRangliste()` (die echte
        // Wertung im Spiel) ordnet Nicht-Angekommene schon richtig; dieser Zweig zieht
        // dieselbe Regel fuer die Messfunktion nach: Zeit zuerst, darunter Hoechstmarke.
        // NUR fuer Climbing (`BAHN_ART[bd].climbing`) — jede andere Bahn faellt in den
        // `else`-Zweig, Zeichen fuer Zeichen die alte Zeile.
        if(BAHN_ART[bd].climbing){
          const cmp=(a,b)=>{
            const fa=bahnZeit(a), fb=bahnZeit(b);
            if(fa!=null&&fb!=null)return fa-fb;
            if((fa!=null)!==(fb!=null))return fa!=null?-1:1;
            return (b.hoch??b.pos)-(a.hoch??a.pos);
          };
          const o={}; [...LAEUFER].sort(cmp).forEach((u,pl)=>{o[u.n]=-(pl+1);}); return o;
        }
        // TIME-TRIAL: DIESELBE FORMEL WIE DIE PRODUKTIONS-PP, UEBER DENSELBEN AUFRUF
        // (Task #105, 15.10., Diagnose Abschnitt 2.1: "eine Aenderung an der
        // Produktions-PP allein, ohne M.wert() mitzuziehen, wuerde die Mess-Sonde von dem
        // entkoppeln, was tatsaechlich ausgezahlt wird"). Ruft `bahnRangliste()` direkt
        // auf, statt die Formel ein zweites Mal auszuschreiben — kein Zwillings-Code, der
        // auseinanderlaufen kann, wenn `marginAnteil` je wieder angefasst wird. Fuer jede
        // andere Bahn (`BA().marginAnteil` dort `undefined`) liefert `bahnRangliste()`
        // weiterhin reine Rangpunkte, bit-identisch zum generischen Zweig unten — deshalb
        // NUR fuer time-trial ein eigener Zweig, Spurt faellt weiter in den `else`-Pfad.
        if(bd==="time-trial"){
          const w=bahnRangliste();
          const o={};
          for(const u of LAEUFER)o[u.n]=w.punkte.get(u.id)??0;
          return o;
        }
        // EIGENE LAUFZEIT (bahnZeit), nicht die Zieluhrzeit — dieselbe Korrektur wie in
        // bahnRangliste (s. dort), hier fuer die Rangtreue-Messung selbst: `disziplinProbe`
        // liest `M.wert()`, nicht bahnRangliste. Fuer jede Bahn ausser Zeitfahren ist
        // `bahnZeit(u) === u.fertig`, also bit-identisch.
        const o={}; [...LAEUFER].sort((a,b)=>(bahnZeit(a)??99)-(bahnZeit(b)??99))
          .forEach((u,pl)=>{o[u.n]=-(pl+1);}); return o;
      }
    };
  }

  // ABNAHME DER RENNPLAN-ANSAGE. Spielt EIN Rennen einer beliebigen Bahn headless
  // durch (feste 1/60-Ticks, kein Rendering — dasselbe Muster wie spieleBasketball
  // in window.__arena) und kann dabei Ansagen ausloesen: `ansagen` ist eine Liste
  // {n, plan, bei}, also "wenn <n> die Streckenmarke <bei> (0..1) erreicht hat, sag
  // ihm <plan> an". Ohne die Liste ist der Durchlauf zeichenweise der von vorher —
  // genau das ist die Determinismus-Kontrolle: zweimal derselbe Aufruf, einmal mit und
  // einmal ohne Liste, und ohne Liste muessen alle Zeiten identisch sein.
  //
  // Geht durch planWechsel(), also durch DIESELBE Funktion, die auch der Klick in der
  // UI aufruft — es gibt keine zweite Wechsel-Logik fuer die Messung.
  //
  // STANDALONE FUNKTIONSDEKLARATION statt Objekt-Methode auf window.__arena (01.10.,
  // Alternativ-Rechner, Abschnitt 1.3 des Fable-Dokuments): Funktionsdeklarationen
  // werden in diesem IIFE gehoben, genau wie `rr()`/`seed` weiter unten in derselben
  // Datei schon vor ihrer eigenen Textzeile aufrufbar sind (s. deren Kommentar) — jeder
  // Aufrufer in DIESEM Modul, der vor dem window.__arena-Objekt steht (renderEndstandBahn
  // weiter oben), kann `bahnLauf(...)` deshalb schon beim Laden referenzieren, ohne dass
  // sich am Zeitpunkt der tatsaechlichen AUSFUEHRUNG (immer erst nach vollstaendigem
  // Laden des Moduls) etwas aendert. window.__arena.bahnLauf (s. dort, "bahnLauf,") ist
  // exakt dieselbe Funktion, kein zweiter Code-Pfad, kein Verhaltensunterschied.
  function bahnLauf(d,saat,ansagen){
    const bd=d||"spurt";
    if(!BAHN_ART[bd])throw new Error("bahnLauf: \""+bd+"\" ist keine Bahn-Disziplin");
    const M=MOTOREN[bd];
    const gesichert=M.sichern(); M.vorher(); M.bau(saat||1337);
    const offen=(ansagen||[]).map(a=>({n:a.n,plan:a.plan,bei:a.bei||0,getan:false}));
    let guard=0;
    // stumm: die Messung soll den Ticker nicht vollschreiben und keine Schwebetexte
    // hinterlassen — dieselbe Klammer wie stepSimStumm im Kampf.
    stumm=true;
    try{
      while(!done&&rennT<bahnMaxT()&&guard<20000){
        for(const a of offen){
          if(a.getan)continue;
          const u=LAEUFER.find(x=>x.n===a.n&&x.seite===0&&x.fertig==null);
          if(u&&u.pos>=a.bei)a.getan=planWechsel(u,a.plan);
        }
        stepSpurt(1/60); guard++;
      }
    } finally { stumm=false; }
    // DIE SONDE MELDET, WAS DAS SPIEL WERTET — nicht, was bahnRangliste rechnen KANN.
    // `seiten` kam vorher immer aus bahnRangliste, auch bei Staffel/Takeshi: die Sonde
    // sagte dann `wertung:"zieleinlauf"` und lieferte im selben Objekt Rangpunkte
    // (Staffel z.B. 21:57), waehrend die Anzeige 6:6 zeigte. Ein Test darauf haette den
    // falschen Vertrag festgeschrieben. Jetzt kommen `seiten` und `punkte` aus
    // bahnTeamstand — demselben Dispatch, den HUD, Kader und Overlay lesen; `punkte` ist
    // null, wo es (noch) keine Punkte je Laeufer gibt. Die Reihenfolge/`platz` kommt aus
    // bahnRangliste.reihe, damit die Sonde exakt die Plaetze des Overlays nennt statt
    // einer zweiten, leicht abweichenden Sortierung (fertig??99 ordnete Unfertige nicht
    // nach Strecke).
    const w=bahnRangliste(), st=bahnTeamstand();
    const erg={disziplin:bd, saat:saat||1337, zeit:+rennT.toFixed(3),
      wertung:BAHN_ART[bd].wertung||"zieleinlauf", seiten:st.seiten, gewertet:st.gewertet,
      laeufer:w.reihe.map((u,pl)=>({
        platz:pl+1, n:u.n, seite:u.seite, plan:u.plan,
        punkte:st.punkte?st.punkte.get(u.id):null, rangpunkte:w.punkte.get(u.id),
        raus:!!u.raus,
        ab:+u.ab.toFixed(4), tempo:u.tempo, sucht:u.sucht,
        // Ausgeschiedene: kein `zeit`. u.fertig traegt bei ihnen nur den Sortierschluessel
        // 90..100 (s. renderEndstandBahn), das ist keine gelaufene Zeit. `zeit` ist die
        // EIGENE Laufzeit (bahnZeit), nicht die Zieluhrzeit — bei gestaffeltem Start
        // (Zeitfahren) sonst durch die Startzeit verzerrt; fuer jede andere Bahn
        // bit-identisch, weil `startT` dort 0 bleibt.
        zeit:(u.fertig==null||u.raus)?null:+bahnZeit(u).toFixed(4), pos:+u.pos.toFixed(5),
        startT:+(u.startT||0).toFixed(3),
        zwischenzeiten:(u.zz||[]).map(v=>v==null?null:+v.toFixed(4)),
        bein:u.bein==null?null:(u.beineListe?u.beineListe[0]:u.bein),   // nur Staffel: welchen Abschnitt er laeuft (Doppellaeufer: sein erster)
        // Nur unterbesetzte Staffel: alle Beine dieses Laeufers und die Zeiten der Zusatzbeine.
        ...(u.beineListe?{beine:[...u.beineListe],
          zusatzEtappen:u.zusatzZeiten.map(v=>+v.toFixed(4))}:{}),
        etappe:u.etappenZeit==null?null:+u.etappenZeit.toFixed(4),
        wechselKonto:+(u.wechselKonto||0).toFixed(4),
        burg:BAHN_ART[bd].takeshi?{stern:+burgpunkte(u).toFixed(3),bonus:zielbonus(u)}:null,
        reserve:Math.round(u.reserve), reserveMax:u.reserveMax, leer:!!u.leer,
        // Wie oft er sich nach einem Einbruch wieder gefangen hat (13.09., s.
        // `pusteFangen` in stepSpurt) — die Zahl, an der sich "manche laufen aus und
        // muessen kurz regenerieren" ueberhaupt erst messen laesst. Ohne
        // Puste-Erholung immer 0.
        gefangen:u.gefangen||0,
        sogAnteil:+(u.schattenS/Math.max(0.1,u.schattenS+u.spitzeS)).toFixed(3),
        ansagen:u.ansagen||0,
        // KONTAKT-BOXSCORE (Schritt 1, Konzept 5.1): NUR mit eingeschalteten Stufen -- ohne Flag
        // fehlt der Schluessel ganz, das Ergebnis (und der Fingerabdruck) bleibt bit-identisch.
        // Reine Statistik, geht nie in wert()/bahnRangliste().
        ...(kontaktBahnAktiv(bd)?{kontakt:kontaktBoxscore(u)}:{})}))};
    M.zurueck(gesichert);
    return erg;
  }

  // ZEITFENSTER EINES BUEHNEN-LAUFS (Sim-s): 120 s wie bisher; Tag-Team (22.11.) und mehrere Bloecke (BUEHNE MEHR INHALT, 29.11.:
  // drei Runden/Gaenge/Partien plus Zwischenstand-Pausen) richten sich nach der Warteschlange, sonst fehlte der Rest in u.summe.
  function buehneLaufGrenze(bd){
    const art=BUEHNE_ART[bd]; if(!art)return 120;
    // DAUER (01.12.): Tafel-Pausen des Tag-Teams und die zweite Kette des Gauntlets zaehlen mit.
    if(ttBauteAktiv&&bd==="breaking")return Math.max(120,buehneQueue.length*art.rundenDauer*1.1+(buehneBlockGrenzen?buehneBlockGrenzen.size:0)*BUEHNE_BLOCK_PAUSE+5);
    if(bd==="breaking"&&gauntletRundenN()>1)return Math.max(120,buehneQueue.length*art.rundenDauer*1.1+(buehneBlockGrenzen?buehneBlockGrenzen.size:0)*BUEHNE_BLOCK_PAUSE+30);
    if(bnBloecke(art)>1)return Math.max(120,buehneQueue.length*art.rundenDauer*1.1
      +(buehneBlockGrenzen?buehneBlockGrenzen.size:0)*BUEHNE_BLOCK_PAUSE+30);
    return 120;
  }
  // JEDE BUeHNE-DISZIPLIN MELDET SICH SELBST AN — wie die Bahnen. Die Wertung ist hier
  // am einfachsten von allen: die Summe der Durchgangspunkte ist bereits eine Zahl, bei
  // der groesser besser heisst, keine Platzierung noetig.
  for(const bd of Object.keys(BUEHNE_ART)){
    MOTOREN[bd]={
      // LASTEN_FINALE additiv mitgesichert (Sandsack-Finale, Paket 1): sonst koennte ein
      // verschachtelter M.bau()/M.zurueck()-Aufruf (z.B. in einer Mess-Sonde) den Stand
      // eines FREMDEN Laufs stehen lassen, obwohl TEILNEHMER/buehneQueue schon zurueckgesetzt
      // sind. Fuer jede Nicht-Heben-Buehne bleibt LASTEN_FINALE ohnehin immer null.
      // SANDSACK_WEGC (Weg C, Stufe 2) aus demselben Grund mitgesichert; bei Flag 0 immer null.
      // SANDSACK_PAR_FILM/_SZENE (Weg C parallel, Stufe 3) aus demselben Grund: eine Mess-Sonde
      // waehrend eines laufenden Live-Spiels (bauBuehne() setzt beide zurueck) loeschte sonst
      // das Bild der Schicht. Bei Flag != 10 immer null.
      // BUEHNE MEHR INHALT (29.11.): Bloecke der gesicherten Disziplin und der Zwischenstand-Zustand mitgesichert, sonst stuende
      // ein Live-Spiel nach einer Mess-Sonde mit der Blockzahl des Messlaufs da.
      sichern:()=>({disc, buehneDisc, TEILNEHMER, buehneT, buehneZeiger, buehneQueue, buehneAkt, done, LASTEN_FINALE, SANDSACK_WEGC, SANDSACK_PAR_FILM, SANDSACK_PAR_SZENE, kontaktSeed,
        inhaltBloecke:BUEHNE_ART[buehneDisc]&&BUEHNE_ART[buehneDisc].rundenNBasis!=null?BUEHNE_ART[buehneDisc].bloecke:null,
        hebenVersuche:buehneDisc==="gewichtheben"&&BUEHNE_ART[buehneDisc]?BUEHNE_ART[buehneDisc].rundenN/2:null,
        blockZustand:{buehneBlockGrenzen, buehneBlockPauseBis, buehneBlockPauseGedient, buehneZwischenstand, buehneUhrAbzug}}),
      zurueck:(a)=>{disc=a.disc; buehneDisc=a.buehneDisc; TEILNEHMER=a.TEILNEHMER; if(a.kontaktSeed!=null)kontaktSeed=a.kontaktSeed;
                    if(a.inhaltBloecke!=null)buehneInhaltAnwenden(a.buehneDisc,a.inhaltBloecke);
                    if(a.hebenVersuche!=null)spielzeitHebenAnwenden(a.buehneDisc,a.hebenVersuche);
                    if(a.blockZustand){ buehneBlockGrenzen=a.blockZustand.buehneBlockGrenzen; buehneBlockPauseBis=a.blockZustand.buehneBlockPauseBis;
                      buehneBlockPauseGedient=a.blockZustand.buehneBlockPauseGedient; buehneZwischenstand=a.blockZustand.buehneZwischenstand; buehneUhrAbzug=a.blockZustand.buehneUhrAbzug||0; }
                    buehneT=a.buehneT; buehneZeiger=a.buehneZeiger; buehneQueue=a.buehneQueue;
                    buehneAkt=a.buehneAkt; done=a.done; LASTEN_FINALE=a.LASTEN_FINALE;
                    SANDSACK_WEGC=a.SANDSACK_WEGC??null;
                    SANDSACK_PAR_FILM=a.SANDSACK_PAR_FILM??null; SANDSACK_PAR_SZENE=a.SANDSACK_PAR_SZENE??null;},
      vorher:()=>{disc=bd; buehneDisc=bd;},
      bau:(saat)=>{buehneDisc=bd; bauBuehne(saat);},
      // Tag-Team (22.11.): das Fenster richtet sich nach der Warteschlange (ein Anschlag je rundenDauer), sonst wuerde ein langer Kampf nach
      // 120 s abgeschnitten und der Rest fehlte in u.summe. Alle anderen Buehnen bleiben bei 120 s (bitgleich).
      lauf:()=>{let g=0; const grenze=buehneLaufGrenze(bd); while(!done&&g<grenze){ stepBuehne(1/60); g+=1/60; }},
      namen:()=>TEILNEHMER.map(u=>u.n),
      // Duell (Speed-Schach, I-Spy): "besser" ist der eigene Vorteil am Brett, nicht die
      // absolute Punktesumme — ein Brett kann man mit wenigen, aber besseren Zuegen
      // gewinnen. Sonst wie ueberall: die Summe der Durchgangspunkte.
      // EIGENE PUNKTE, AUCH IM DUELL. Hier stand fuer Speed-Schach und I-Spy der
      // VORTEIL, also die Differenz zum Gegner am selben Brett. Das drueckt die
      // Rangtreue konstruktionsbedingt: wer an einem starken Brett alles richtig macht,
      // steht trotzdem negativ da. Fable hat es an denselben Spielen gegengerechnet —
      // rho(Eignung, Vorteil) 0,541 und 0,548, rho(Eignung, eigene Punkte) 0,948 und
      // 0,782. Die Mechanik war nie das Problem, nur das Mass.
      //
      // Gewichtheben macht es schon richtig und begruendet es an Ort und Stelle: "ein
      // Heber, der an einem starken Slot 380 kg hebt, hat 380 kg gehoben, auch wenn er
      // verliert". Derselbe Satz gilt am Schachbrett.
      //
      // Der DUELLSTAND bleibt unangetastet — er entscheidet weiter das Spiel und steht
      // weiter im Ticker. Geaendert ist nur, woran der Beitrag EINES Spielers gemessen
      // wird.
      wert:()=>{const o={}; for(const u of TEILNEHMER)o[u.n]=u.summe; return o;}
    };
  }
  // JEDES FELDSPIEL MELDET SICH SELBST AN. "Besser" ist hier ein kleiner Box-Score:
  // Punkte zaehlen voll, Rebounds und Abwehr-Ereignisse (Steal/Block) etwas weniger,
  // ein Ballverlust zieht ab — dieselbe Grundidee wie eine echte Plus/Minus-Statistik.
  for(const fd of Object.keys(FELDSPIEL_ART)){
    MOTOREN[fd]={
      // fsLive: nur waehrend eines Basketball-Spiels gesetzt (initBasketballLive), fuer
      // die drei Vorab-Disziplinen bleibt es null — kein Sonderfall im Motor, einfach
      // mitgesichert wie alles andere.
      // HS/HS_SKILL: der Zustand eines Hockey-Shootouts (29.11.), null im Feldspiel.
      sichern:()=>({disc, feldspielDisc, FSTEAM, fsZuege, fsZeiger, fsAkt, fsT, fsPunkte, done, fsLive, fsSchiri, kontaktSeed, HS, HS_SKILL, BD, BD_SKILL, GF, GF_SKILL}),
      zurueck:(a)=>{disc=a.disc; feldspielDisc=a.feldspielDisc; FSTEAM=a.FSTEAM; if(a.kontaktSeed!=null)kontaktSeed=a.kontaktSeed;
                    fsZuege=a.fsZuege; fsZeiger=a.fsZeiger; fsAkt=a.fsAkt; fsT=a.fsT;
                    fsPunkte=a.fsPunkte; done=a.done; fsLive=a.fsLive; fsSchiri=a.fsSchiri;
                    HS=a.HS||null; HS_SKILL=a.HS_SKILL||new WeakMap(); BD=a.BD||null; BD_SKILL=a.BD_SKILL||new WeakMap(); GF=a.GF||null; GF_SKILL=a.GF_SKILL||new WeakMap();},
      vorher:()=>{disc=fd; feldspielDisc=fd;},
      bau:(saat)=>{feldspielDisc=fd; bauFeldspiel(saat);},
      // Opus-Review-Fund (30.08.): das Budget stand bei 120 — exakt SPIELDAUER_BASKETBALL,
      // also OHNE Reserve. Waehrend jeder Freiwurf-Standphase steht die Uhr (fsT), aber
      // dieses `g` zaehlt echte Simulationssekunden weiter — jede Sequenz (3,7-7,9s) ging
      // also voll zulasten des Budgets, bevor `fsT` je 120 erreichte. Foulstarke Builds
      // brachen ihr eigenes Spiel dadurch systematisch frueher ab, mit direkter Wirkung auf
      // einflussVon()/boxscoreSerie() (die Pp-Messung selbst). 60s Reserve deckt den
      // schlimmsten plausiblen Fall (mehrere Sequenzen a ~8s) sicher ab.
      // Das Budget muss ueber SPIELDAUER_BASKETBALL plus Reserve fuer die Standphasen
      // liegen (s. Opus-Review-Fund oben) — mit der Spieldauer aus Eingriff (d) auf 180 s
      // sind 180 hier exakt die Spieldauer und damit wieder OHNE Reserve, genau der
      // Fehler, den der Kommentar darueber beschreibt. Direkt aus der Konstante
      // abgeleitet statt als zweite Zahl gepflegt, damit beide nicht auseinanderlaufen
      // koennen; die 60 s Reserve decken den schlimmsten plausiblen Fall (mehrere
      // Freiwurf-Sequenzen a ~8 s) unveraendert ab.
      // Je Disziplin abgeleitet, nicht mehr fest aus Basketballs Konstante: Hockey faehrt
      // 240 s, Basketball 360 s, die Vorab-Disziplinen so lange wie ihre Zuege dauern.
      // Die 60 s Reserve fuer Standphasen bleiben unveraendert.
      lauf:()=>{const budget=(HS?HS.dauer:(BD?BD.dauer:(GF?GF.dauer:(spieldauerVon(fd)||SPIELDAUER_BASKETBALL))))+60; // HOCKEY-SHOOTOUT: eigene Dauer
                let g=0; while(!done&&g<budget){ stepFeldspiel(1/60); g+=1/60; }},
      namen:()=>[...FSTEAM[0],...FSTEAM[1]].map(u=>u.n),
      wert:()=>{const o={}; for(const u of [...FSTEAM[0],...FSTEAM[1]])
        o[u.n]=feldspielWert(u,fd); return o;}
    };
  }

  // NUR EINER BEKOMMT DIE PUNKTE.
  //
  // Zwei Anlaeufe vorher waren falsch, beide aus demselben Grund — ich hatte nicht
  // ueberlegt, WAS die Groesse eigentlich misst:
  //
  //   1. Mittlere Platzverbesserung ueber ALLE Teilnehmer -> immer exakt null. Plaetze
  //      sind ein Nullsummenspiel; wer einen gutmacht, nimmt ihn einem anderen weg.
  //   2. Mittlere ZIELZEIT bei Anhebung aller -> misst nur, was schneller macht. Damit
  //      kann Wucht nie gewinnen: ein Rempler macht nicht MICH schneller, sondern den
  //      anderen langsamer. Eine relative Waffe an einem absoluten Massstab gemessen.
  //
  // Richtig ist: nur EINER bekommt die Punkte, und gezaehlt wird, wie viel ER dadurch
  // gewinnt. Das erfasst besser werden UND andere aufhalten.
  const EINFLUSS_ATTR=["power","health","stamina","intelligence","awareness","determination",
                       "speed","dexterity","charisma","will","spirit","torment"];
  // MESS-LECK HOCKEY (04.10., docs/design/stand-aller-disziplinen.md, Sechzehnter Nachtrag):
  // "Target page, context or browser has been closed" bei messe-arena-einfluss.mjs hockey
  // n>=12. URSACHE, gemessen statt vermutet: nicht der V8-Heap (der bleibt nach GC bei 5-16 MB
  // flach), sondern das DOM. feed() schreibt seit dem Protokoll-Reiter (Broadcast-Audit Runde
  // 2, Punkt 8, 01.10.) JEDE Zeile ungedeckelt nach #protokoll; geleert wird das nur von
  // tickerZuruecksetzen() beim Start eines ECHTEN Spiels. Die Messsonden riefen M.lauf() aber
  // ohne `stumm` -- obwohl mehrere Kommentare im Motor (Fallakte, Fechten-Periodenbanner)
  // genau das voraussetzen ("die Abnahme ruft M.lauf() mit stumm=true, feed() kehrt sofort
  // zurueck"). Bei Disziplinen, deren lauf() selbst stumm schaltet (Bahn, Kampf ueber
  // stepSimStumm), fiel das nie auf; die Feldspiel-Motoren rufen stepFeldspiel() direkt.
  // Hockey: rund 1000 DOM-Knoten je Spiel (Zeile + 2-3 Spans), einflussVon(hockey,n) faehrt
  // 145*n Spiele in EINEM synchronen Aufruf -> bei n=48 rund 7 Mio. Knoten, mehrere GB
  // Renderer-Speicher, cgroup-OOM. Mit stumm bleibt die Knotenzahl konstant.
  // BIT-IDENTISCH: `stumm` steuert ausschliesslich Anzeige (feed/callout/schwebe/effekt/
  // Feiern, alle ohne rr() und ohne Schreibzugriff auf Teilnehmer), nachgemessen ueber
  // miss-alle-disziplinen.mjs 24 (alle zwanzig) und messe-arena-einfluss.mjs vor/nach.
  // try/finally wie bei spieleBahn()/bahnLauf(): ein Fehler im Lauf darf den Schalter nicht
  // dauerhaft auf stumm stehen lassen.
  function messLaufStumm(M){
    const vorher=stumm; stumm=true;
    try{ M.lauf(); } finally { stumm=vorher; }
  }

