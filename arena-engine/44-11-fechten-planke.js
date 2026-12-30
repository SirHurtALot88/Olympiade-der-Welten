  // ================== FECHTEN: PLANKE MIT WORTGEFECHT (15.12., Scheibe 1, Stempel fechtenPlanke) ==================
  // Chris 15.12.: „wie wirken sich denn antworten aus ... weil die fechten attribute gelten ja weiterhin es muss also irgendwie passen“
  // und „du kannst bauen, spielkonzept geht vor messung“. Konzept: docs/design/fechten-varianten-15-12.md (Reiter A Planke, Reiter D
  // Arena-Wortgefecht), Bau: docs/design/fechten-planke-bau-15-12.md. Scheibe 1 ist NUR die Rechnung; Bild (Planke, Sprechblasen, Gunst-Anzeige)
  // kommt mit Scheibe 3, Schiri-Zettel und Gelb mit Scheibe 4. Der Spruch-Fundus (Scheibe 2, 15.12.) steht unten bei den Konstanten.
  //
  // WIE ES SICH EINFUEGT: `fechtenGefechtAuswerten()` (44-06) ruft unter dem Stempel `fechtenPlankeAktiv()` diese Auswertung statt der Mensur.
  // Die Gaenge beider Fechter (`runden[]`, Attribute, Rezept, `punkte`, `u.summe`) stehen zu diesem Zeitpunkt schon fest und werden NICHT veraendert;
  // geaendert wird nur, WAS im Gang als Treffer zaehlt (`ereignis`) und wer das Brett gewinnt. Damit bleibt rho fuer die Einzelwertung (`wert()` liest `u.summe`)
  // unberuehrt, und was die Anzeige beim Enthuellen zeigt (Ausfall, Treffer, Parade), ist dasselbe, was gebucht wird (gezeigt = gebucht).
  // Ohne Stempel (Umschlag-Feld fehlt, Messhebel null) wird nichts davon aufgerufen: Fechten rechnet Zeichen fuer Zeichen wie vorher.
  //
  // DIE PLANKE: fuenf Areale, die Front startet in der Mitte. Je Gang-Paar (Heim-Gang r, Gast-Gang r):
  //   nur Heim trifft   -> Front einen Schritt zum Gast-Ende;  nur Gast trifft -> einen Schritt zum Heim-Ende;
  //   beide treffen (Doppeltreffer) oder keiner -> die Front bleibt (der Getroffene steht vor dem Sieger wieder auf: Respawn).
  //   Wer die Front drei Schritte weit schiebt (PLANKE.ende), gewinnt einen DURCHGANG, die Front springt zurueck in die Mitte.
  // Das Brett gewinnt, wer mehr Durchgaenge hat, bei Gleichstand wer die Front weiter vorn stehen hat, sonst Remis (ein Mass, kein Los-Entscheid).
  // Die Mensur (Zusatztreffer ueber die Endlinie) entfaellt: die Front ersetzt sie.
  //
  // DAS WORTGEFECHT (Bonus, kein Ersatz): vor jedem Gang-Paar spricht abwechselnd einer einen Spruch, der andere kontert. Spott kommt aus Torment (mehr Torment,
  // bessere Sprueche), Konter aus Awareness, dazu Gunst der Menge (-5 bis +5, aus Sicht des Heim-Fechters) und Zufall. Der Sieger des Worts hat den Gegner aus dem
  // Takt: seine Trefferchance im Gang liegt um WORT_BONUS (0,10) hoeher, die des Verlierers um ebenso viel niedriger. Umgesetzt als Erwartungswert: ein verfehlter
  // Gang des Siegers wird mit Wahrscheinlichkeit 0,10/(1-c) zum Treffer, ein Treffer des Verlierers mit 0,10/c zum Fehlschlag (c = Trefferanteil des Fechters
  // in diesem Gefecht, auf 0,15 bis 0,85 begrenzt). Ob der Stich sitzt, entscheiden weiter die Fechten-Attribute; das Wort verschiebt nur um etwa zehn Punkte.
  // Die Sprueche kommen aus dem Fundus (Scheibe 2, unten): 5 Themen x 3 Guete-Stufen Spott (nach Torment des Sprechers) und Konter (nach Awareness des Konterers).
  // Reiner Text, keine Wertung: Auswahl per festem Hash, ohne eigenen rr() (Fingerabdruck und Zugfolge bleiben).
  //
  // RNG: je Gang-Paar genau drei rr() (Wort, Heim-Umschlag, Gast-Umschlag), immer, auch wenn nichts umschlaegt; danach wie vorher das eine Los bei Gleichstand.
  // NEUE FELDER NUR IN WEAKMAPS (PLANKE_STAND je Fechter, PLANKE_RUNDE je Gang-Eintrag), nichts am Teilnehmer oder am Gang-Eintrag.
  const PLANKE={ ende:3, areale:5, wortBonus:0.10, gunstMax:5, gunstKonter:0.02, konterMitte:0.5, konterSpanne:250, konterMin:0.2, konterMax:0.8, trefferMin:0.15, trefferMax:0.85 };
  // SPRUCH-FUNDUS (Scheibe 2, 15.12.): je Thema drei Spott-Stufen und drei Konter-Stufen (Stufe 0 schwach, 2 stark), zusammen 30 Sprueche. Ton: deadpan, bissig,
  // keine echten Personen, nichts Diskriminierendes (gespottet wird ueber Waffe, Mut, Fussarbeit, Publikum und Ende, nie ueber Herkunft oder Koerper).
  // Der Konter antwortet auf das THEMA, also passt jede Konter-Stufe zu jeder Spott-Stufe desselben Themas. Lesbar als Tabelle im PR und in docs/design/fechten-fundus-15-12.md.
  const PLANKE_FUNDUS=[
    { thema:"Degen",
      spott:["Dein Degen zittert wie ein nasser Hund.","Dein Degen hat mehr Rost als Erfahrung, und der Rost trifft öfter.","Man hat deinem Degen schon Beileid ausgesprochen, nur dir hat es noch keiner gesagt."],
      konter:["Das sagt der Richtige. Deiner ist geliehen.","Er zittert vor Vorfreude. Er kennt dein Ende schon.","Er zittert nur aus Mitleid. Bei dir reicht ein halber Stich."] },
    { thema:"Mut",
      spott:["Du kämpfst wie ein Hahn im Regen.","Du rennst vor Gegnern schneller, als dein Vertrag ausläuft.","Dein Mut hat sich beurlauben lassen, nur sein Schatten steht noch am Ausgang."],
      konter:["Ein nasser Hahn trifft trotzdem öfter als du.","Wer rennt, kommt wenigstens an. Du bleibst stehen und blutest.","Mein Schatten wartet am Ausgang, weil er deinen Anblick nicht erträgt."] },
    { thema:"Füße",
      spott:["Deine Fußarbeit ist ein Unfall mit Ansage.","Du tanzt, als hätte dir jemand die Planke vorher angesägt.","Hätte dein Gleichgewicht ein Rückgrat, müsste die Planke nicht ständig um Verzeihung bitten."],
      konter:["Dafür bleibe ich auf den Beinen.","Ein Unfall? Dann bist du das Opfer und ich der Zeuge.","Die Planke kennt mich. Dich kennt sie nur vom Fallen."] },
    { thema:"Menge",
      spott:["Die Menge klatscht nur, damit du schneller gehst.","Selbst die billigen Plätze verlangen ihr Geld zurück.","Dein Fanclub hat sich aufgelöst. Jetzt klatschen nur noch die Fliegen."],
      konter:["Immerhin kennen sie meinen Namen.","Für dich wollten sie das Geld zurück. Für mich gaben sie Zugabe.","Die Fliegen klatschen für mich. Sie riechen, wer gleich am Boden liegt."] },
    { thema:"Ende",
      spott:["Dein letzter Sieg ist so alt, dass er nicht mehr auf der Tafel steht.","Der Heiler hat dir schon ein Bett freigehalten, vorsichtshalber das gute.","Sag dem Heiler Bescheid. Der Schreiner hat schon Maß bei dir genommen."],
      konter:["Der Heiler kennt dich besser als mich.","Der Schreiner soll zwei Maße nehmen. Eines für dich, eines für deine Ausrede.","Auf der Rechnung des Heilers steht dein Name. Auf meiner steht der Sieg."] },
  ];
  const PLANKE_STUMM=["schweigt, den Mund halb offen.","sucht nach einer Antwort, die nicht kommt.","hustet, statt zu kontern."];   // Wenn der Konter nicht sitzt (Anzeige nur als Regieanweisung)
  const PLANKE_SPRUECHE=PLANKE_FUNDUS.length*3;   // Spott-Sprueche im Fundus (15); Konter ebenso
  // Guete-Stufe nach Attribut (Torment fuer Spott, Awareness fuer Konter): unter 40 schwach, bis 64 solide, ab 65 stark. Reiner Text, ohne Wirkung auf die Wertung
  // (die Wirkung von Torment und Awareness liegt allein in plankeKonterChance).
  const plankeStufe=(v)=>v>=65?2:(v>=40?1:0);
  // Fester Hash (FNV-1a) ueber Sprecher, Konterer, Brett und Gang: gleiche Eingabe, gleicher Spruch, ohne rr(). Das Thema wandert je Gang-Paar um drei weiter,
  // damit am selben Brett nie zweimal hintereinander dasselbe Thema faellt.
  function plankeHash(text){ let h=2166136261; for(let i=0;i<text.length;i++){ h^=text.charCodeAt(i); h=Math.imul(h,16777619)>>>0; } return h>>>0; }
  function plankeSpruch(sprecher,konterer,r,konterSitzt){
    const h=plankeHash(String(sprecher.n)+"|"+String(konterer.n)+"|"+String(sprecher.brett)+"|"+(sprecher.side));
    const thema=(h%PLANKE_FUNDUS.length+r*3)%PLANKE_FUNDUS.length;
    const sS=plankeStufe(plankeWert(sprecher,"torment")), kS=plankeStufe(plankeWert(konterer,"awareness"));
    const f=PLANKE_FUNDUS[thema];
    return { thema, spruch:thema*3+sS, spottStufe:sS, konterStufe:konterSitzt?kS:null, spott:f.spott[sS],
      antwort:konterSitzt?f.konter[kS]:PLANKE_STUMM[(h>>>7)%PLANKE_STUMM.length] };
  }
  const PLANKE_STAND=new WeakMap();   // Fechter -> {dgE,dgG,front,woerter,gewonnen,verloren,umschlaege} (Endstand aus eigener Sicht)
  const PLANKE_RUNDE=new WeakMap();   // Gang-Eintrag -> {dgE,dgG,front,wort} (Stand NACH diesem Gang-Paar aus Sicht des Fechters; wort = Wortgang davor)
  let FECHTEN_PLANKE_EXPLIZIT=null;   // Messhebel `window.__arena.fechtenPlanke("planke"|"alt"|null)`
  // Gilt die Planke? Messhebel vor Kader-Umschlag (`formatByDisciplineId.fechtenPlanke`, nur die neue Regel "planke" reist mit, lib/resolve/fechten-planke.ts).
  function fechtenPlankeAktiv(){
    if(FECHTEN_PLANKE_EXPLIZIT!=null)return FECHTEN_PLANKE_EXPLIZIT==="planke";
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.fechtenPlanke;
    return f==="planke";
  }
  const plankeWert=(u,k)=>{ const v=u&&u.attr?u.attr[k]:null; return Math.max(0,Math.min(100,typeof v==="number"?v:50)); };
  // Wahrscheinlichkeit, dass der Konter sitzt (reine Funktion): Awareness des Konterers gegen Torment des Sprechers, dazu die Gunst fuer den Konterer.
  function plankeKonterChance(spott,konter,gunstKonterer){
    const p=PLANKE.konterMitte+(konter-spott)/PLANKE.konterSpanne+PLANKE.gunstKonter*gunstKonterer;
    return Math.max(PLANKE.konterMin,Math.min(PLANKE.konterMax,p));
  }
  const plankeTrefferAnteil=(u,art)=>{
    const n=u.runden.length||1;
    const c=u.runden.filter(r=>r.ereignis===art.erfolgWort).length/n;
    return Math.max(PLANKE.trefferMin,Math.min(PLANKE.trefferMax,c));
  };
  // Die Auswertung eines Gefechts (a = Heim, b = Gast). Gibt den Endstand zurueck: {dgA,dgB,front} (front > 0: Heim steht weiter vorn).
  function fechtenPlankeAuswerten(art,a,b){
    const erfolg=art.erfolgWort, fail=art.failWort;
    const cA=plankeTrefferAnteil(a,art), cB=plankeTrefferAnteil(b,art);   // vor dem Umschlagen gemessen, damit die Reihenfolge der Gaenge nichts verschiebt
    let front=0, dgA=0, dgB=0, gunst=0, woerter=0, gewonnenA=0, gewonnenB=0, umschlaege=0;
    for(let r=0;r<art.rundenN;r++){
      const ra=a.runden[r], rb=b.runden[r];
      if(!ra||!rb)break;
      // 1) Wortgang: Heim spricht in geraden Gaengen, Gast in ungeraden.
      const heimSpricht=r%2===0;
      const sprecher=heimSpricht?a:b, konterer=heimSpricht?b:a;
      const gunstKonterer=heimSpricht?-gunst:gunst;
      const pKonter=plankeKonterChance(plankeWert(sprecher,"torment"),plankeWert(konterer,"awareness"),gunstKonterer);
      const konterSitzt=rr()<pKonter;
      const heimGewinnt=konterSitzt?!heimSpricht:heimSpricht;      // Konter sitzt: der Konterer gewinnt das Wort; sonst bleibt der Sprecher vorn
      // Gunst der Menge: der Sieger des Worts +1, ein Sprecher, auf den keine Antwort kam, +1 mehr (die Menge liebt den Spott, der sitzt).
      const schritt=1+(konterSitzt?0:1);
      gunst=Math.max(-PLANKE.gunstMax,Math.min(PLANKE.gunstMax,gunst+(heimGewinnt?schritt:-schritt)));
      woerter++; if(heimGewinnt)gewonnenA++; else gewonnenB++;
      // 2) Bonus: Sieger-Fehlschlag wird mit 0,10/(1-c) zum Treffer, Verlierer-Treffer mit 0,10/c zum Fehlschlag. Drei rr() je Gang-Paar, immer gezogen.
      const rw1=rr(), rw2=rr();
      const sieg=heimGewinnt?ra:rb, verl=heimGewinnt?rb:ra, cS=heimGewinnt?cA:cB, cV=heimGewinnt?cB:cA;
      let flip=null;
      if(sieg.ereignis!==erfolg&&!fechtVmAusGang.has(sieg)&&rw1<PLANKE.wortBonus/(1-cS)){ sieg.ereignis=erfolg; sieg.knapp=false; flip="plus"; umschlaege++; }
      if(verl.ereignis===erfolg&&rw2<PLANKE.wortBonus/cV){ verl.ereignis=fail; verl.knapp=true; flip=flip?"beide":"minus"; umschlaege++; }
      // 3) Front.
      const trifftA=ra.ereignis===erfolg, trifftB=rb.ereignis===erfolg;
      if(trifftA&&!trifftB)front++; else if(trifftB&&!trifftA)front--;
      let durchgang=0;
      if(front>=PLANKE.ende){ dgA++; front=0; durchgang=1; }
      else if(front<=-PLANKE.ende){ dgB++; front=0; durchgang=-1; }
      const sp=plankeSpruch(sprecher,konterer,r,konterSitzt);
      const wort={ sprecher:heimSpricht?0:1, sieger:heimGewinnt?0:1, konter:konterSitzt, spruch:sp.spruch, thema:sp.thema, spottStufe:sp.spottStufe, konterStufe:sp.konterStufe,
        spott:sp.spott, antwort:sp.antwort, gunst, umschlag:flip, durchgang };
      PLANKE_RUNDE.set(ra,{dgE:dgA,dgG:dgB,front:front,wort});
      PLANKE_RUNDE.set(rb,{dgE:dgB,dgG:dgA,front:-front,wort});
    }
    PLANKE_STAND.set(a,{dgE:dgA,dgG:dgB,front:front,woerter,gewonnen:gewonnenA,verloren:gewonnenB,umschlaege});
    PLANKE_STAND.set(b,{dgE:dgB,dgG:dgA,front:-front,woerter,gewonnen:gewonnenB,verloren:gewonnenA,umschlaege});
    return {dgA,dgB,front};
  }
  // Laufender Stand der Planke fuer die Kopfzeile und die Brett-Kachel (gezeigt = gebucht): Stand nach dem letzten Gang-Paar, das BEIDE Fechter schon gezeigt haben.
  // `null`, wenn dieses Gefecht nicht nach der Planke gewertet wird (dann gilt die Trefferdifferenz wie vorher). Positiv: `u` liegt vorn (Durchgaenge zaehlen vor der Front).
  function fechtenPlankeLaufend(u,gegner){
    if(!PLANKE_STAND.has(u)||!gegner)return null;
    const i=Math.min(u.aktuell,gegner.aktuell);
    if(i<0)return 0;
    const s=u.runden[i]?PLANKE_RUNDE.get(u.runden[i]):null;
    return s?(s.dgE-s.dgG)*100+s.front:null;
  }
  // Text fuer die Meldung „Brett entschieden“: Durchgaenge und Front statt Trefferzahl; `null` ohne Planke.
  function fechtenPlankeBrettText(u){
    const s=PLANKE_STAND.get(u); if(!s)return null;
    const stand=s.dgE+":"+s.dgG+" Durchgänge"+(s.dgE===s.dgG&&s.front!==0?(s.front>0?", Front vorn":", Front zurück"):"");
    return u.gefechtRemis?"unentschieden (Planke "+stand+")":u.gefechtSieg?"gewonnen (Planke "+stand+")":"verloren (Planke "+stand+")";
  }
  // Messhebel und Lesesonde (nur Messen/Tests): `fechtenPlanke("planke"|"alt"|null)` gibt den Stand davor zurueck; `fechtenPlankeSonde(saat)` baut ein Gefecht und liest Planke,
  // Wortgaenge und Umschlaege je Brett aus (ohne die Wiedergabe zu laufen).
  function sondenFechtenPlanke(){ return {
    fechtenPlanke:(v)=>{ const vorher=FECHTEN_PLANKE_EXPLIZIT; FECHTEN_PLANKE_EXPLIZIT=(v==="planke"||v==="alt")?v:null; return vorher; },
    fechtenPlankeFundus:()=>({ fundus:PLANKE_FUNDUS, stumm:PLANKE_STUMM, spott:PLANKE_SPRUECHE, stufe:plankeStufe }),
    fechtenPlankeSonde:(saat,jeSeite)=>{
      const M=MOTOREN.fechten; if(!M)return null;
      const art=BUEHNE_ART.fechten, altJeSeite=art.jeSeite;
      if(jeSeite)art.jeSeite=jeSeite;   // Kadergroesse dieses einen Gefechts (2..6), danach gleich zurueck
      const g=M.sichern(); if(M.vorher)M.vorher();
      try{
        M.bau(saat);
        const bretter=[];
        for(const a of TEILNEHMER.filter(u=>u.side===0)){
          const b=TEILNEHMER.find(x=>x.side===1&&x.brett===a.brett);
          if(!b)continue;
          const st=PLANKE_STAND.get(a);
          bretter.push({ brett:a.brett, heim:a.n, gast:b.n, planke:!!st, dgHeim:st?st.dgE:null, dgGast:st?st.dgG:null, front:st?st.front:null,
            woerter:st?st.woerter:0, heimWort:st?st.gewonnen:0, gastWort:st?st.verloren:0, umschlaege:st?st.umschlaege:0,
            trefferHeim:a.runden.filter(r=>r.ereignis===art.erfolgWort).length, trefferGast:b.runden.filter(r=>r.ereignis===art.erfolgWort).length,
            heimSieg:!!a.gefechtSieg, gastSieg:!!b.gefechtSieg, remis:!!a.gefechtRemis,
            gaenge:a.runden.map((r,i)=>{ const s=PLANKE_RUNDE.get(r); return s?{wort:s.wort,front:s.front,dgHeim:s.dgE,dgGast:s.dgG,heimTrifft:r.ereignis===art.erfolgWort,gastTrifft:b.runden[i].ereignis===art.erfolgWort}:null; }) });
        }
        return {rundenN:art.rundenN, planke:PLANKE, bretter};
      } finally { M.zurueck(g); art.jeSeite=altJeSeite; }
    },
  }; }
