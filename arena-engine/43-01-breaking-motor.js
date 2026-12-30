  // ================== BREAKING WIRD ZUM GAUNTLET (22.09.) ==================
  // s. Kommentar an BUEHNE_ART.breaking.gauntlet fuer Chris' Wortlaut und die Herleitung.
  // Kein Attribut- oder Rezeptzuschnitt aendert sich hier -- die Eignungsmatrix bleibt
  // gesperrt (CLAUDE.md), gauntletRunde() ist reine Extraktion der schon bestehenden
  // Ertragende-Formel aus dem generischen art.rundenN-Block oben in bauBuehne().
  // KALIBRIERRUNDE (22.09.) -- s. PR-Beschreibung fuer die vollstaendige Vorher/Nachher-
  // Messreihe (miss-alle-disziplinen.mjs/messe-arena-einfluss.mjs). Kurzfassung: HP_MAX 100
  // liess ein Duell nach durchschnittlich 6-8 Zuegen enden -- kurz genug, dass ein einziger
  // ungluecklicher Fehlschlag einen eigentlich staerkeren Kaempfer aus dem GESAMTEN Gauntlet
  // wirft (sein ganzer Beitrag zu `u.summe` bricht in diesem Moment ab), ein Gambler's-Ruin-
  // Effekt mit zu wenigen Schritten -- kein Fall fuer die gesperrte Eignungsmatrix, sondern
  // fuer mehr Zuege je Duell (Reliabilitaets-Hebel, s. CLAUDE.md).
  const GAUNTLET_HP_MAX=400;
  // Haelt ein Ertragender stand, verliert er wenig HP; bricht er ein, viel -- dieselbe
  // Erfolg/Fail-Ziehung wie die Punktevergabe, kein zweiter Zufallszug.
  const GAUNTLET_SCHADEN_ERFOLG=10, GAUNTLET_SCHADEN_FAIL=24;
  // Ermuedung deckelt sich nach GAUNTLET_ERMUED_ANSCHLAEGE EIGENEN Zuegen -- der generische
  // Block oben nimmt dafuer `ri/(art.rundenN-1)`, das geht hier nicht: ein Ueberlebender
  // sammelt ueber mehrere Duelle hinweg WEIT mehr als art.rundenN eigene Zuege (das ist der
  // ganze Witz des Gauntlets), `art.rundenN-1` waere also nach dem allerersten Duell schon
  // durchlaufen. Derselbe Skalenbereich wie vorher (rundenN:8 hiess "voll ermuedet bei Zug 7"),
  // hier nur unabhaengig von art.rundenN benannt.
  const GAUNTLET_ERMUED_ANSCHLAEGE=12;
  // Sicherheitsnetz gegen eine rechnerisch praktisch ausgeschlossene Endlosschleife (erfolg
  // ist immer auf [0.15,0.94] geklemmt, jeder Zug zieht also mit Sicherheit HP ab). Ueberschlag:
  // elf Ausscheiden (beide Kader komplett aufgebraucht bis auf einen) bei HP_MAX 100 und
  // realistischem Schaden je Zug (10..24) brauchen rund 60-100 Zuege -- 600 ist ein
  // Vielfaches davon, nie ein reales Limit.
  const GAUNTLET_MAX_ANSCHLAEGE=600;
  // B2 (Fable 30.09., Paket 3): "der Peiniger wirkt" -- die Wucht des ZUFUeGENDEN skaliert den
  // HP-Verlust des Ertragenden, um den heutigen Wert bei SPITZENMOMENT 50. Kein zweiter
  // rr()-Aufruf, keine Aenderung am Erfolgswurf des Ertragenden selbst -- nur die FOLGE eines
  // bereits gewuerfelten Ausgangs wird skaliert, s. baueGauntlet(). Vorher war der Peiniger
  // mechanisch nicht vorhanden (Chris' Satz hat zwei Beteiligte, die Mechanik nur einen).
  //
  // DECKEL VON ±20 % AUF ±5 % GESENKT (erster Messdurchgang, Paket 3): genau das vom
  // Ideendokument selbst benannte Risiko ("Paarungsrauschen... wenn die Messung Spannweite
  // > 0,30 zeigt, auf ±10 % oder ganz zurueck"). Isolationstest (B1/B4/B5 unveraendert, nur
  // dieser Faktor testweise auf 1 gesetzt): rho 0,784 -> 0,802 (ueber die Schranke) -- B2 ist
  // damit der Haupttreiber des rho-Einbruchs, NICHT B1 (B1 alleine aus machte rho sogar
  // schlechter, 0,757, B1 ist also eher rho-foerderlich, s. Kommentar bei
  // GAUNTLET_FAMILIE_GEWICHT). Stufenweise gesenkt statt B2 ganz zu entfernen (es ist Chris'
  // eigenes Bild: "einer fuegt Schmerz zu, der andere muss es aushalten"): ±10 % (der von der
  // Doku selbst vorgeschlagene Fallback) mass immer noch 0,792 -- unter der Schranke, weil der
  // Gauntlet ANDERS als die generischen Buehnen-Disziplinen ist, fuer die ±10% kalibriert war:
  // die Kette gibt dem Peiniger-Effekt ueber viele Anschlaege Zeit, sich aufzusummieren
  // (laengere Ueberlebensdauer wirkt selbst wieder verstaerkend, derselbe Hebel wie bei
  // GAUNTLET_HP_MAX). Erst ±5 % (0,801, knapp aber reproduzierbar -- diese Messung ist
  // deterministisch, kein Stichprobenrauschen zwischen Wiederholungen) haelt die Schranke.
  const GAUNTLET_PEINIGER_DECKEL=0.05;
  function gauntletSchadenFaktor(peiniger){
    return Math.max(1-GAUNTLET_PEINIGER_DECKEL,Math.min(1+GAUNTLET_PEINIGER_DECKEL,
      1+2*GAUNTLET_PEINIGER_DECKEL*((peiniger.SPITZENMOMENT-50)/100)));
  }
  // B4 (Fable 30.09., Paket 3): "Verschnaufen zwischen den Bouts" -- der UEBERLEBENDE eines
  // Bouts bekommt, bevor der naechste frische Herausforderer antritt, eine kleine,
  // deterministische Regeneration (kein rr()): 2-4 % seiner HP, je nach AUSDAUER. Kein Heilen
  // ("angeschlagen in die Kaempfe" bleibt), nur ein Durchatmen in der Ringecke -- AUSDAUER
  // (Matrixgewicht 8) wirkte bisher nur als Ermuedungsdeckel, nie als sichtbares Plus.
  const GAUNTLET_VERSCHNAUFEN_ANTEIL=0.04;
  function gauntletVerschnaufen(u){
    return Math.round(u.hpMax*GAUNTLET_VERSCHNAUFEN_ANTEIL*(0.5+u.AUSDAUER/200));
  }
  // B5 (Fable 30.09., Paket 3): "Provokation" -- bei hohem WAGNIS fordert der Ertragende das
  // naechste Geraet der Leiter eine Stufe frueher (deterministisch, kein eigener rr(), s.
  // baueGauntlet()) und bekommt dafuer einen Aufschlag auf den SPITZENMOMENT-Bonus, WENN er
  // haelt -- das ist die ausstehende Angleichung an den generischen WAGNIS-Trade-off
  // (BUEHNE_WAGNIS_RISIKO/_ERTRAG vor bauBuehne()), auf Breaking-Art: das Risiko ist nicht ein
  // zusaetzlicher Erfolgsabzug, sondern die haertere Stufe selbst (s. GAUNTLET_STUFE_ABZUG
  // unten), der Ertrag ein groesserer Bonus bei Erfolg.
  const GAUNTLET_PROVOKATION_SCHWELLE=58;
  const GAUNTLET_PROVOKATION_ERTRAG=0.22;
  // B1 (Fable 30.09., Paket 3, "staerkste Idee"): DREI FAMILIEN, DREI WEGE. Bisher war
  // `erfolg` immer derselbe TECHNIK/NERVEN-Mix, egal welches der zehn Geraete gerade auf dem
  // Tisch lag -- der Vorschlaghammer war so leicht auszuhalten wie der Strick. Jetzt bestimmt
  // die FAMILIE des gerade benutzten Geraets (`geraet.familie`, s. FOLTER_GERAETE oben) zur
  // Haelfte mit, welcher Kanal zaehlt: ZERMUERBUNG -> NERVEN, HIEB -> TECHNIK, WUCHT ->
  // SPITZENMOMENT -- exakt die drei Kanaele, die das Rezept oben ohnehin schon fuehrt
  // (NERVEN={will,health}, TECHNIK={torment,power,determination}, SPITZENMOMENT=
  // {power,will}), kein neuer Sub-Skill, keine Matrixaenderung. Die andere Haelfte bleibt der
  // bisherige TECHNIK/NERVEN-Mix (`mixAlt`) -- der Wurf wird dadurch "breiter, nicht lauter"
  // (Doku-Wortlaut): wer in seiner Familie schwach ist, haelt seltener stand, unabhaengig vom
  // alten Mix. GAUNTLET_STUFE_ABZUG zieht zusaetzlich je Eskalationsstufe INNERHALB DES BOUTS
  // (`geraet.stufe`, dieselbe Leiter wie `folterStufe()`/`gauntletZugImBout()`, 0..9) ab
  // Erfolgschance ab -- "ein langer Bout endet, weil das Aushalten schwerer wird, nicht weil
  // der HP-Verlust waechst" (Doku). Der HP-Verlust selbst (GAUNTLET_SCHADEN_ERFOLG/FAIL) bleibt
  // UNVERAeNDERT fuer alle zehn Stufen -- das schuetzt den Reliabilitaets-Hebel, fuer den
  // GAUNTLET_HP_MAX 100 -> 400 gesetzt wurde (s. Kommentar oben).
  const GAUNTLET_STUFE_ABZUG=0.02;
  // NACHGEMESSEN, NACHJUSTIERT (erster Messdurchgang, Paket 3): mit Familiengewicht 0,5 kippte
  // power doppelt in den Erfolgswurf -- einmal ueber TECHNIK (Hieb-Familie, power:15) und
  // einmal ueber SPITZENMOMENT (Wucht-Familie, power:55), zusaetzlich zum schon bestehenden
  // Punktbonus `L.SPITZENMOMENT*0.35*bonus`. Gemessen: rho 0,808->0,784 (unter die Schranke),
  // Pp 12,7/13,5 -> 25,0/26,8 (ein Strom ueber der Schranke), power +7,9/+8,3 Pp ueber Matrix,
  // health -5,1 Pp darunter -- exakt der "Ueberlebensdauer-Hebel", den das Ideendokument fuer
  // power vorab als Risiko benannt hat (Abschnitt B1, "Erste/Zweite Schraube"). Beide dort
  // vorgeschlagenen Schrauben angewandt: `GAUNTLET_FAMILIE_GEWICHT` 0,5 -> 0,35 (Familienkanal
  // zaehlt weniger stark, der alte TECHNIK/NERVEN-Mix mehr), UND power aus dem TECHNIK-Rezept
  // genommen (s. `rezept.TECHNIK` bei BUEHNE_ART.breaking, auf torment/determination verteilt)
  // -- power sitzt danach nur noch in SPITZENMOMENT, nicht mehr zusaetzlich in TECHNIK.
  const GAUNTLET_FAMILIE_GEWICHT=0.35;

  // IDENTISCHE FORMEL wie der generische Auftritt-Block (bauBuehne(), s. `for(let ri=0;
  // ri<art.rundenN;ri++)` weiter oben) -- nur der Rundenindex `ri` kommt hier aus der Laenge
  // der bisher gesammelten EIGENEN Runden dieses Teilnehmers statt aus einer festen Schleife.
  // TECHNIK/NERVEN bestimmen die Erfolgschance, GRUNDLAGE/SPITZENMOMENT/WAGNIS/PUBLIKUM die
  // Punktzahl, art.failAbzug das Misslingen -- Zeichen fuer Zeichen dieselben Kanaele, also
  // dieselbe Pp-Abweichung zur Matrix wie zuvor (s. PR-Beschreibung fuer die Nachmessung).
  // AUSNAHME SEIT 26.09.: der generische Block rechnet WAGNIS jetzt als echten Trade-off
  // (BUEHNE_WAGNIS_RISIKO/_ERTRAG, s. vor bauBuehne()). Breaking fuehrt hier BEWUSST noch die
  // alte Grundformel (WAGNIS nur im Erfolgsbonus, jetzt ueber B5/`geraet.provoziert` erweitert)
  // — die Umstellung auf den vollen generischen Trade-off war auf die sechs Geschwister des
  // generischen Blocks beschraenkt; die B1/B2/B4/B5-Runde (Paket 3, 30.09.) ist Breakings
  // EIGENE Abnahme dieser Kaskade (Gauntlet: ein Fehlschlag kostet hier HP, s. PR-Beschreibung
  // fuer die Vorher/Nachher-Messung).
  //
  // `geraet` (B1/B5, neu): {stufe, familie, provoziert} des gerade von baueGauntlet()
  // gewaehlten Foltergeraets fuer DIESEN Zug -- optional, damit ein Aufruf ohne drittes
  // Argument (sollte es ihn je geben) auf das alte Verhalten (familienlos, stufe 0)
  // zurueckfaellt, statt zu crashen.
  // VERLETZUNG ALS MOMENT (23.12.) in der Folterkette: der Moment faellt beim ersten Anschlag, nach dem der Verletzte genug eingesteckt hat (Anteil `ab` x 0,7 seiner Lebenspunkte);
  // ab dann zaehlen seine Fertigkeiten mit dem Faktor (nur fuer die Rechnung der Kette, danach wieder die alten Werte fuer die Anzeige), bei 0 bricht er.
  const BK_VM_KANAELE=Object.freeze(["NERVEN","TECHNIK","AUSDAUER","SPITZENMOMENT","GRUNDLAGE","PUBLIKUM","WAGNIS"]);
  let bkVmZurueck=[];
  function bkVmSchwaechen(u,faktor){ const alt={}; for(const k of BK_VM_KANAELE){ alt[k]=u[k]; if(typeof u[k]==="number")u[k]=u[k]*faktor; } bkVmZurueck.push([u,alt]); }
  function bkVmWiederherstellen(){ for(const [u,alt] of bkVmZurueck)Object.assign(u,alt); bkVmZurueck=[]; }
  // Wer angeschlagen an den Start geht (`ab` 0, der Moment war in der ersten Disziplin), ist von Anfang an geschwaecht.
  function bkVmVorab(u){
    const e=buehnePlan.get(u); if(!e||!e.vm||e.vm.ab>0)return;
    e.fertig=true; if(e.vm.faktor<=0){ u.hp=0; u.raus=true; } else bkVmSchwaechen(u,e.vm.faktor);
  }
  // Wer verletzt ausgeschieden ist, bleibt auch in der zweiten Runde draussen.
  function bkVmDraussen(u){ const e=buehnePlan.get(u); return !!(e&&e.vm&&e.fertig&&e.vm.faktor<=0); }
  const bkErster=(l,ab)=>{ let i=ab; while(i<l.length&&l[i].hp<=0)i++; return i; };
  function bkVmFaellig(z){
    const e=buehnePlan.get(z); if(!e||!e.vm||e.fertig)return null;
    return (1-z.hp/z.hpMax)>=Math.min(0.85,e.vm.ab*0.7)?e:null;
  }
  // Moment an diesen Anschlag haengen (`rec.vm`, die Anzeige zeigt ihn beim Enthuellen) und in die Nachlese. `von` = der Folterer (steht direkt daneben) oder null.
  function bkVmMelden(e,z,von,rec){
    e.fertig=true;
    const raus=e.vm.faktor<=0, art=von?"treffer":"unfall";
    rec.vm={n:z.n, side:z.side, von:von?von.n:null, name:e.vm.name, raus, art};
    buehneVorfaelle.push(vmVorfall(z.n,von?von.n:null,art,buehneVorfaelle.length+1,e.vm.ab,e.vm,von?1.0:null));
    if(!raus)bkVmSchwaechen(z,e.vm.faktor);
  }
  // Wer bis zum Ende nicht so weit kam: der Moment haengt am letzten Anschlag, den er eingesteckt hat, sonst an seinem ersten als Folterer (ohne Fremdeinwirkung). Aendert nichts mehr.
  function bkVmNachholen(alle){
    for(const u of alle){
      const e=buehnePlan.get(u); if(!e||!e.vm||e.fertig)continue;
      const eigen=u.runden.filter(r=>!r.vm);
      if(eigen.length){ const r=eigen[eigen.length-1]; bkVmMelden(e,u,alle.find(x=>x.side!==u.side&&x.n===(r.peinigerN||r.gegnerN))||null,r); continue; }
      for(const o of alle){ const r=o.runden.find(x=>!x.vm&&o.side!==u.side&&(x.peinigerN||x.gegnerN)===u.n); if(r){ bkVmMelden(e,u,null,r); break; } }
    }
  }
  // FREUND UND RIVALE: der Folterer haelt sich gegen Freunde etwas zurueck, gegen Rivalen langt er mehr zu (hoechstens rund 9 %). Ohne Stempel exakt 1.
  function bkSozFaktor(p,z){ return sozAn()?1+0.3*sozNeigung(sozWertVon(buehnePlan.get(p),z.n),"angreifen"):1; }
  // Der Ruf beim ersten Anschlag eines Paares mit Beziehung (der Folterer steht am Opfer, das ist die echte Naehe).
  function bkSozRuf(p,z,rec){
    if(!sozAn())return;
    const w=sozWertVon(buehnePlan.get(p),z.n)||sozWertVon(buehnePlan.get(z),p.n); if(Math.abs(w)<SOZ.schwelle)return;
    if(buehneSozListe.some(x=>x.a===p.n&&x.b===z.n))return;
    buehneSozListe.push({art:"rempler",a:p.n,b:z.n,abstandM:1.0});
    rec.ruf={w, a:p.n, b:z.n, side:p.side};
  }
  function gauntletRunde(L,ri,art,geraet){
    const ermued=1-Math.max(0,(60-L.AUSDAUER))*0.0035*Math.min(1,ri/gauntletErmuedN());
    const basis=(20+L.GRUNDLAGE*0.7)*Math.max(0.4,ermued);
    const stufe=geraet&&geraet.stufe!=null?geraet.stufe:0;
    const familienKanal=!geraet?0
      :geraet.familie==="zermuerbung"?L.NERVEN
      :geraet.familie==="hieb"?L.TECHNIK
      :L.SPITZENMOMENT;
    const mixAlt=L.TECHNIK*0.0055+L.NERVEN*0.0035;
    const erfolg=Math.max(0.05,Math.min(0.94,
      0.15+(1-GAUNTLET_FAMILIE_GEWICHT)*mixAlt+GAUNTLET_FAMILIE_GEWICHT*familienKanal*0.009
      -stufe*GAUNTLET_STUFE_ABZUG));
    let punkte,ereignis,haelt;
    if(rr()<erfolg){
      let bonus=0.4+L.WAGNIS*0.006;
      if(geraet&&geraet.provoziert)bonus*=(1+GAUNTLET_PROVOKATION_ERTRAG);
      punkte=basis+L.SPITZENMOMENT*0.35*bonus;
      ereignis=art.erfolgWort; haelt=true;
    } else {
      punkte=basis*art.failAbzug;
      ereignis=art.failWort; haelt=false;
    }
    punkte=Math.max(0,Math.round(punkte+L.PUBLIKUM*0.12));
    return {punkte,ereignis,haelt};
  }

  // Baut die gesamte Kette VOR dem ersten Frame (wie jeder andere Buehnen-Baustein: bauen,
  // dann ueber die Zeit enthuellen). `mine`/`gegner` sind hier (seit 08.11.) die nach Slot
  // geordneten Kopien (`mineGeordnet`/`gegnerGeordnet`, s. Aufrufstelle und Kommentar bei
  // ihrer Definition in bauBuehne()) -- Team-Slot 1..n in echter Aufstellungsreihenfolge,
  // nicht mehr Kaderlisten-Reihenfolge.
  // DAUER (01.12.): unter "neu2" laengere Duelle (HP 1000 statt 400), Notbremse mitgezogen.
  let gauntletEigeneGrenzen=null, gauntletAnzeigeRunde=0;
  // ZWEI RUNDEN (01.12.): Lebende je Seite ueber alle Runden (Buchung) bzw. aus den schon gezeigten Runden (Anzeige). Mit einer Runde: Stand wie bisher.
  const gauntletLebendeEnde=(s)=>TEILNEHMER.filter(u=>u.side===s).reduce((a,u)=>a+(u.rausRunden&&u.rausRunden.length?u.rausRunden.filter(x=>!x).length:(u.raus?0:1)),0);
  const gauntletGesamtEnde=(s)=>TEILNEHMER.filter(u=>u.side===s).reduce((a,u)=>a+(u.rausRunden&&u.rausRunden.length?u.rausRunden.length:1),0);
  const gauntletLebendeFrueher=(s,gebrochen)=>gauntletAnzeigeRunde<=0?0:TEILNEHMER.filter(u=>u.side===s).reduce((a,u)=>
    a+(u.rausRunden||[]).slice(0,gauntletAnzeigeRunde).filter(x=>gebrochen?x:!x).length,0);
  const gauntletHpMax=()=>dauerRegel()==="neu2"?DAUER_BREAKING_GAUNTLET.hpMax:GAUNTLET_HP_MAX;
  // Die Skalen laufen mit der Duell-Laenge (HP-Faktor 900/400): Ermuedung und Geraete-Leiter strecken sich mit.
  const gauntletErmuedN=()=>dauerRegel()==="neu2"?Math.round(GAUNTLET_ERMUED_ANSCHLAEGE*DAUER_BREAKING_GAUNTLET.hpMax/GAUNTLET_HP_MAX):GAUNTLET_ERMUED_ANSCHLAEGE;
  const gauntletStufenN=(art)=>dauerRegel()==="neu2"?Math.round(art.rundenN*DAUER_BREAKING_GAUNTLET.hpMax/GAUNTLET_HP_MAX):art.rundenN;
  const gauntletMaxAnschlaege=()=>dauerRegel()==="neu2"?DAUER_BREAKING_GAUNTLET.maxAnschlaege:GAUNTLET_MAX_ANSCHLAEGE;
  const gauntletRundenN=()=>dauerRegel()==="neu2"?DAUER_BREAKING_GAUNTLET.runden:1;
  function baueGauntlet(art,mine,gegner){
    const A=mine.map(p=>TEILNEHMER.find(x=>x.side===0&&x.n===p.n)).filter(Boolean);
    const B=gegner.map(p=>TEILNEHMER.find(x=>x.side===1&&x.n===p.n)).filter(Boolean);
    for(const u of A.concat(B)){
      u.runden=[]; u.summe=0; u.aktuell=-1;
      u.hpMax=gauntletHpMax(); u.hp=u.hpMax; u.raus=false; u.rausRunden=[];
      u.bout=0; u.gegnerN=null;
    }
    // KETTENLEISTE (B1): feste Kampfreihenfolge je Team, rein strukturell (kein rr()) --
    // dieselbe Kategorie wie u.duellNr/u.rolle bei baueHebenDuelle(). `gauntletReihen` ist
    // die Datenquelle der Kettenleiste in zeichneBreaking(); `u.gauntletIdx` bleibt zusaetzlich
    // am Teilnehmer selbst, falls eine spaetere Anzeige den Platz eines einzelnen Kaempfers
    // ohne Team-Scan braucht.
    A.forEach((u,i)=>{u.gauntletIdx=i;}); B.forEach((u,i)=>{u.gauntletIdx=i;});
    gauntletReihen={0:A,1:B};
    buehneQueue=[];
    if(!A.length||!B.length)return; // Ein leeres Team: niemand tritt an -- leere Kette.
    bkVmZurueck=[]; A.concat(B).forEach(bkVmVorab);
    // ZWEI RUNDEN (01.12., Dauer-Regel "neu2"): eine Runde = eine ganze Kette bis ein Team aufgebraucht ist. Vor Runde 2 stehen alle wieder bei
    // vollen HP; die Geraete-Leiter beginnt drei Stufen hoeher (haerter). `rec.runde` markiert die Runde jedes Anschlags (Anzeige, Zwischenstand).
    const RUNDEN=gauntletRundenN(), rundenStart=[];
    gauntletEigeneGrenzen=null; gauntletAnzeigeRunde=0;
    let ai=bkErster(A,0), bi=bkErster(B,0), x=A[ai]||A[0], y=B[bi]||B[0], bout=0;
    for(let runde=0;runde<RUNDEN;runde++){
    if(runde>0){
      for(const u of A.concat(B)){ const weg=bkVmDraussen(u); u.hp=weg?0:u.hpMax; u.raus=weg; }
      ai=bkErster(A,0); bi=bkErster(B,0); x=A[ai]||A[0]; y=B[bi]||B[0];
      rundenStart.push(buehneQueue.length);
    }
    bout++;
    x.bout=bout; y.bout=bout;
    // WER ERTRAEGT ZUERST? Team Heim (x) eroeffnet als Peiniger -- dieselbe leichte, seed-
    // neutrale Konvention wie der generische Block ("Heim vor Gast", s. `mine.forEach`/
    // `gegner.forEach` oben). Danach eroeffnet nach jedem K.o. IMMER der frische Herausforderer
    // als Ertragender: der Sieger behaelt die Peiniger-Rolle, mit der er gerade gewonnen hat,
    // ins naechste Duell hinein -- sein Schwung setzt sich fort.
    let ertragenderIstX=false;
    const rundeStufePlus=runde>0?DAUER_BREAKING_GAUNTLET.rundeHaerter:0;
    for(let anschlag=0;anschlag<gauntletMaxAnschlaege();anschlag++){
      const ertragende=ertragenderIstX?x:y, peiniger=ertragenderIstX?y:x;
      ertragende.gegnerN=peiniger.n; peiniger.gegnerN=ertragende.n;
      const ri=ertragende.runden.length;
      // B1/B5 (Fable 30.09., Paket 3): WELCHES Geraet liegt diesen Zug auf dem Tisch? Die
      // Leiter zaehlt INNERHALB DES BOUTS (nicht ueber die ganze Kette, s. B4.1-Kommentar bei
      // `gauntletZugImBout()` weiter unten) -- `zugImBout` ist dieselbe 0-basierte Zaehlung,
      // nur VOR dem Push dieser Runde gebildet (die Runden desselben, noch laufenden Bouts
      // liegen als EIN zusammenhaengender Block am Ende von `ertragende.runden`). B5:
      // provoziert der Ertragende (WAGNIS >= GAUNTLET_PROVOKATION_SCHWELLE, deterministisch,
      // kein rr()), liegt die naechste Stufe der Leiter schon JETZT auf dem Tisch statt erst
      // naechsten Zug -- "gib mir die Saege".
      let zugImBout=0;
      for(let j=ertragende.runden.length-1;j>=0&&ertragende.runden[j].bout===ertragende.bout;j--)zugImBout++;
      const stufeGrund=Math.min(FOLTER_GERAETE.length-1,folterStufe(zugImBout,gauntletStufenN(art))+rundeStufePlus);
      const provoziert=ertragende.WAGNIS>=GAUNTLET_PROVOKATION_SCHWELLE;
      const stufe=provoziert?Math.min(FOLTER_GERAETE.length-1,stufeGrund+1):stufeGrund;
      const geraet={stufe,familie:FOLTER_GERAETE[stufe].familie,provoziert};
      const r=gauntletRunde(ertragende,ri,art,geraet);
      const hpVor=ertragende.hp;
      // B2 (Fable 30.09., Paket 3): der Schaden skaliert jetzt mit der Wucht des PEINIGERS
      // (gauntletSchadenFaktor(), ±20 % um den alten Festwert), nicht mehr nur mit dem Erfolg/
      // Fail-Ausgang des Ertragenden -- derselbe gewuerfelte Ausgang (`r.haelt`), nur die FOLGE
      // skaliert durch den, der gerade zufuegt.
      const schaden=Math.round((r.haelt?GAUNTLET_SCHADEN_ERFOLG:GAUNTLET_SCHADEN_FAIL)*gauntletSchadenFaktor(peiniger)*bkSozFaktor(peiniger,ertragende));
      ertragende.hp=Math.max(0,ertragende.hp-schaden);
      const vmE=bkVmFaellig(ertragende);
      if(vmE&&vmE.vm.faktor<=0)ertragende.hp=0;
      // `hpVor`/`hpNach`/`gegnerN`/`bout` reisen PRO RUNDE mit (nicht nur auf `u` selbst) --
      // stepBuehne()/zeichneBreaking() enthuellen chronologisch und muessen fuer eine LAENGST
      // vergangene Runde denselben Gegner/HP-Stand zeigen koennen, den diese Runde damals
      // hatte, nicht den (moeglicherweise laengst ueberholten) Endstand von `u`. `stufe`/
      // `familie`/`provoziert`/`schaden` reisen aus demselben Grund mit (B1/B2/B5, Paket 3):
      // die Anzeige (zeichneBreaking(), s.u.) muss fuer eine laengst vergangene, aber gerade
      // erst enthuellte Runde GENAU das Geraet und den Schaden zeigen, das/den dieser Zug
      // tatsaechlich benutzt/verursacht hat -- nicht neu aus dem (moeglicherweise ueberholten)
      // Endzustand rekonstruieren.
      ertragende.runden.push({punkte:r.punkte,ereignis:r.ereignis,
        gegnerN:peiniger.n,bout:ertragende.bout,hpVor,hpNach:ertragende.hp,hpMax:ertragende.hpMax,
        stufe,familie:geraet.familie,provoziert,schaden,...(RUNDEN>1?{runde}:{})});
      { const rec=ertragende.runden[ertragende.runden.length-1]; if(vmE)bkVmMelden(vmE,ertragende,peiniger,rec); else bkSozRuf(peiniger,ertragende,rec); }
      buehneQueue.push(ertragende);
      if(ertragende.hp<=0){
        ertragende.raus=true;
        if(ertragende===y){
          bi=bkErster(B,bi+1);
          if(bi>=B.length)break; // Team Gast komplett aufgebraucht -> Team Heim gewinnt.
          y=B[bi]; bout++; x.bout=bout; y.bout=bout;
          ertragenderIstX=false; // der frische Herausforderer ertraegt zuerst.
          // B4 (Fable 30.09., Paket 3): der Ueberlebende (x) verschnauft, bevor der naechste
          // Herausforderer antritt -- deterministisch, kein rr(), gedeckelt auf hpMax.
          x.hp=Math.min(x.hpMax,x.hp+gauntletVerschnaufen(x));
        } else {
          ai=bkErster(A,ai+1);
          if(ai>=A.length)break; // Team Heim komplett aufgebraucht -> Team Gast gewinnt.
          x=A[ai]; bout++; x.bout=bout; y.bout=bout;
          ertragenderIstX=true;
          // B4: derselbe Verschnaufer, hier fuer den UEBERLEBENDEN y (Team Gast).
          y.hp=Math.min(y.hpMax,y.hp+gauntletVerschnaufen(y));
        }
      } else {
        ertragenderIstX=!ertragenderIstX;
      }
    }
    for(const u of A.concat(B))u.rausRunden[runde]=!!u.raus;
    }
    bkVmNachholen(A.concat(B)); bkVmWiederherstellen();
    if(RUNDEN>1){
      gauntletEigeneGrenzen=new Map();
      rundenStart.forEach((q,i)=>gauntletEigeneGrenzen.set(q,{block:i+1,brett:null,gauntlet:true,runden:RUNDEN}));
      buehneBlockGrenzen=gauntletEigeneGrenzen;
    }
  }

  // ================== BREAKING ALS TAG-TEAM-1v1 (22.11., docs/design/breaking-tagteam-22-11.md) ==================
  // Arbeitsliste 21.11., Welle 4, Chris woertlich: „Breaking: Tag-Team-1v1 (Tekken/Street-Fighter-Art, Ein- und
  // Auswechseln, jeder kommt dran), HP/DMG je Spieler und Waffe unterschiedlich.“ Breaking bleibt ein Folter-/Aushalte-
  // Zweikampf (NICHT Breakdance): einer fuegt Schmerz zu, der andere haelt aus, dann Wechsel, bis einer aufgibt.
  //
  // REGELN. 6 gegen 6, je Team EINER im Ring. Ein GANG = zwei Phasen: A peinigt (B haelt aus), danach B peinigt (A haelt aus).
  // Nach jedem Gang wechseln beide Teams gleichzeitig und verdeckt (deterministische KI, kein rr()). Umlauf-Regel: niemand
  // kommt ein zweites Mal rein, bevor alle lebenden Teamkameraden dran waren; Standzeit hoechstens 2 Gaenge am Stueck;
  // Geraete-Eskalation je Umlauf (I/II/III, Schaden x1/x1,5/x2,2, ab Umlauf 4 x3/x4), damit der Kampf durch Aufgabe endet (Notbremse nach Umlauf 5 oder 700 Anschlaegen, nur an Gang-Grenzen; gemessen 0,3 %; nach
  // Notbremse: Zahl der Gebrochenen, dann Rest-HP-Anteil).
  // HP = 200 + 1,5 x NERVEN je Spieler; Schaden des Peinigers aus TECHNIK (0,6) und SPITZENMOMENT (0,4), gedeckelt auf
  // +-15 % (HP-Bilanz); dem Peiniger wird je Anschlag eine GUTSCHRIFT gebucht (Qual-Punkte): erwarteter Schaden dieses Anschlags
  // (Mittel aus halten/brechen der Waffe x Eskalation) x TT.k x Wertungsfaktor aus TECHNIK/SPITZENMOMENT (`ttGutFaktor`, Steigung
  // TT.gutSteil, ohne Deckel). Sie haengt an SEINEM Schlag, nicht am Haltewurf des Gegners (sonst traegt jeder Treffer fremdes
  // Wuerfelrauschen in den eigenen Wert). Matrix nur gelesen.
  // GEMESSEN (22.11., docs/design/breaking-tagteam-22-11.md Abschnitt 11): Gutschrift aus dem tatsaechlichen Schaden und kleinem k
  // (0,5-1) brachte rho je Spiel nur 0,77-0,81 und Pp 22,5-58 (Qual und Entschlossenheit zu schwach, Wille und Gesundheit zu stark);
  // die erwartungsbasierte Gutschrift mit k 4 / Steigung 3 trifft die Matrix (Pp 8,9) bei rho 0,897. Konter-Wechsel (Konzept 4,
  // Regel 3) kostete rho 0,04 und steht deshalb auf `konterSchwelle:0` (aus); Standzeit 2 bleibt.
  //
  // WAFFE FREI WAEHLBAR (Chris, 22.11., ersetzt das Leibgeraet nach Klassenfarbe des Konzepts): keine feste Waffe. Jeder Spieler
  // nutzt in JEDEM Gang genau EINE Waffe und darf sie von Gang zu Gang wechseln. Gleiches Schadensbudget je Phase fuer alle
  // drei Waffen (Wucht 3 x 14/33, Hieb 4 x 10/25, Zermuerbung 5 x 8/20, je rund 70 bei 50 % Halten), nur das PROFIL
  // unterscheidet sich (wenige schwere Schlaege / viele kleine / nicht erholbar) und welcher Teilwert des Aushaltenden
  // dagegenhaelt (SPITZENMOMENT / TECHNIK / NERVEN). Wer waehlt: der Manager kann je Spieler eine Waffenfolge in der
  // Einsatzliste vorgeben (`place[n].waffen`, Index = eigener Gang); was er nicht setzt, fuellt die KI deterministisch:
  // die Waffe, deren Kanal beim aktuellen Gegner am schwaechsten ist (Konterwahl; Gleichstand Wucht, Hieb, Zermuerbung).
  // Gleiche Logik fuer KI-Teams und delegierte Bereiche („Mensch ueberschreibt, KI respektiert“).
  //
  // GEZEIGT = GEBUCHT: baueTagTeam() rechnet den ganzen Kampf VOR dem ersten Frame (wie baueGauntlet()); die Anzeige
  // enthuellt Anschlag fuer Anschlag. Jeder Anschlag traegt einen Schnappschuss (`r.snap`) beider Teams, den die Anzeige liest.
  // Format-Schalter: `ttAn()` (Umschlag `formatByDisciplineId.breaking` = "gauntlet" | "tagteam", Messhebel
  // `window.__arena.breakingFormat()`); "gauntlet" ist das alte Format Zeichen fuer Zeichen (baueGauntlet()).
  const TT_WAFFEN_KONSTANTE={
    wucht:       {id:"wucht",       name:"Wucht",      n:6, halt:7, bricht:16.5,erh:0.5,kanal:"SPITZENMOMENT",geraete:[6,8,9]},
    hieb:        {id:"hieb",        name:"Hieb",       n:8, halt:5, bricht:12.5,erh:0.5,kanal:"TECHNIK",      geraete:[1,2,5]},
    zermuerbung: {id:"zermuerbung", name:"Zermürbung", n:10,halt:4, bricht:10,  erh:0,  kanal:"NERVEN",       geraete:[0,3,4]}
  };
  const TT_WAFFEN_IDS=["wucht","hieb","zermuerbung"];
  const TT_KONSTANTE={hpBasis:200, hpNerven:1.5, eskal:[1,1.5,2.2,3,4], stufeJeUmlauf:3, peinigerDeckel:0.15, peinigerSteil:0.30,
    k:3.0, standzeit:2, schutzAnteil:0.25, konterSchwelle:0, konterVorsprung:10, erholRate:0.06, umlaufMax:5,
    anschlagMax:700, gangMax:120, verschnaufen:0.04, gutErwartet:true, gutSteil:3.0, bruchBonus:0};
  let TT={...TT_KONSTANTE, waffen:{...TT_WAFFEN_KONSTANTE}};
  let TT_EXPLIZIT=false, TT_AN_HEBEL=true;
  function ttAn(){
    if(TT_EXPLIZIT)return TT_AN_HEBEL;
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.breaking;
    return f!=="gauntlet";
  }
  // Zustand je Teilnehmer in einer WeakMap (kein neues Feld am Spielerobjekt): einsaetze, gaenge (eigene Gaenge, Index der
  // Waffenfolge), stand (Gaenge am Stueck), erh (erholbarer Schaden).
  const ttSt=new WeakMap();
  let ttScharf=false, ttRundenN=1, ttSeitenZusatz=[0,0], ttEnde=null, ttGezeigt=null, ttBauteAktiv=false, ttProtokoll=[], ttQueueRec=[];
  function ttSchadenFaktor(p){
    const pw=0.6*p.TECHNIK+0.4*p.SPITZENMOMENT;
    return Math.max(1-TT.peinigerDeckel,Math.min(1+TT.peinigerDeckel,1+TT.peinigerSteil*(pw-50)/100));
  }
  // Wertungsfaktor des Peinigers fuer die Gutschrift: dieselbe Groesse wie der Schadensfaktor (0,6 TECHNIK + 0,4 SPITZENMOMENT),
  // nur mit eigener, steilerer Steigung und ohne den +-15-%-Deckel des Schadens (der Deckel schuetzt die HP-Bilanz, nicht die Punkte).
  function ttGutFaktor(p){
    const pw=0.6*p.TECHNIK+0.4*p.SPITZENMOMENT;
    return Math.max(0.3,1+TT.gutSteil*(pw-50)/100);
  }
  function ttWaffeGueltig(id){return typeof id==="string"&&Object.prototype.hasOwnProperty.call(TT.waffen,id);}
  // KI-Konterwahl: die Waffe, deren Kanal beim Aushaltenden am schwaechsten ist. Rein, kein rr().
  function ttWaffeKI(zu){
    let best=null,bestW=1e9;
    for(const id of TT_WAFFEN_IDS){ const w=TT.waffen[id], v=zu[w.kanal]; if(v<bestW-1e-9){bestW=v;best=id;} }
    return best;
  }
  function ttWaffeWaehlen(u,zu){
    const pl=place[u.n]&&place[u.n].waffen, st=ttSt.get(u);
    if(Array.isArray(pl)&&pl.length){
      const v=pl[st.gaenge%pl.length];
      if(ttWaffeGueltig(v))return {id:v,quelle:"plan"};
    }
    return {id:ttWaffeKI(zu),quelle:"ki"};
  }
  // DAUER (01.12.): unter "neu2" rechnet der Kampf mit den Dauer-Werten (mehr HP, Eskalation ueber Umlauf 5 hinaus, hoehere Notbremsen); ein per
  // Messhebel gesetztes Regel-Objekt (breakingFormat({...})) bleibt unangetastet. Nur waehrend des Baus, die Anzeige liest TT.standzeit/TT.waffen.
  let TT_OBJ_HEBEL=false;
  function baueTagTeam(art,mine,gegner){
    const vorher=TT;
    if(dauerRegel()==="neu2"&&!TT_OBJ_HEBEL)TT={...TT,...DAUER_BREAKING_TAGTEAM};
    try{ baueTagTeamKern(art,mine,gegner); } finally { TT=vorher; }
  }
  function baueTagTeamKern(art,mine,gegner){
    ttBauteAktiv=true; ttScharf=false; ttVerlauf=[]; ttFenster=null; ttQueueRec=[]; ttRundenN=1;
    mine.concat(gegner).forEach(p=>{ const tu=TEILNEHMER.find(x=>x.n===p.n); if(tu)ttKlasse.set(tu,TT_KLASSEN_FARBE[p.c]||"#9aa7ba"); });
    const A=mine.map(p=>TEILNEHMER.find(x=>x.side===0&&x.n===p.n)).filter(Boolean);
    const B=gegner.map(p=>TEILNEHMER.find(x=>x.side===1&&x.n===p.n)).filter(Boolean);
    const alle=A.concat(B);
    for(const u of alle){
      u.runden=[]; u.summe=0; u.aktuell=-1;
      u.hpMax=Math.round((TT.hpBasis+TT.hpNerven*u.NERVEN)*(TT.hpFaktor||1)); u.hp=u.hpMax; u.raus=false; u.rausRunden=TT.runden>1?[]:null;
      u.bout=0; u.gegnerN=null;
      ttSt.set(u,{einsaetze:0,gaenge:0,stand:0,erh:0});
    }
    A.forEach((u,i)=>{u.gauntletIdx=i;}); B.forEach((u,i)=>{u.gauntletIdx=i;});
    gauntletReihen={0:A,1:B};
    buehneQueue=[]; ttSeitenZusatz=[0,0]; ttEnde=null; ttGezeigt=null; ttProtokoll=[];
    if(!A.length||!B.length)return;
    bkVmZurueck=[]; alle.forEach(bkVmVorab);
    const T=[A,B], akt=[0,0];
    akt[0]=bkErster(A,0)%A.length; akt[1]=bkErster(B,0)%B.length;
    ttSt.get(A[akt[0]]).einsaetze=1; ttSt.get(B[akt[1]]).einsaetze=1;
    const lebt=(u)=>u.hp>0;
    const snapDe=(extra)=>Object.assign({hp:alle.map(u=>u.hp),erh:alle.map(u=>Math.round(ttSt.get(u).erh)),akt:[akt[0],akt[1]],
      stand:[ttSt.get(T[0][akt[0]]).stand,ttSt.get(T[1][akt[1]]).stand],ein:[ttSt.get(T[0][akt[0]]).einsaetze,ttSt.get(T[1][akt[1]]).einsaetze]},extra);
    const umlaufRoh=(t)=>{ let m=1e9; for(const u of T[t])if(lebt(u))m=Math.min(m,ttSt.get(u).einsaetze); return m===1e9?1e9:1+m; };
    const eligible=(t)=>{
      const bank=T[t].filter((u,i)=>i!==akt[t]&&lebt(u));
      if(!bank.length)return [];
      const mn=Math.min(...bank.map(u=>ttSt.get(u).einsaetze));
      return bank.filter(u=>ttSt.get(u).einsaetze===mn);
    };
    let anschlaege=0, gang=0, ersteSeite=0, wechselNotiz=[], ende="aufgabe";
    const erholung=(u)=>{
      const st=ttSt.get(u); if(st.erh<=0||u.hp>=u.hpMax)return;
      const h=Math.min(Math.round(u.hpMax*TT.erholRate*(0.5+u.AUSDAUER/200)),Math.round(st.erh),u.hpMax-u.hp);
      u.hp+=h; st.erh-=h;
    };
    // EINE PHASE: `p` peinigt `z` mit Waffe `w`, bis die Anschlaege durch sind oder z bricht.
    let versatz=0, rundeNr=0, eskalMal=1;
    const phase=(p,z,wahl,umlauf,phaseNr)=>{
      const w=TT.waffen[wahl.id], pT=p.side, zT=z.side;
      const stufeUm=Math.min(TT.eskal.length-1,umlauf-1+versatz);
      for(let i=0;i<w.n;i++){
        z.gegnerN=p.n; p.gegnerN=z.n;
        const ri=z.runden.length;
        const provoziert=z.WAGNIS>=GAUNTLET_PROVOKATION_SCHWELLE;
        const stufe=Math.min(FOLTER_GERAETE.length-1,Math.min(2,stufeUm)*TT.stufeJeUmlauf+(provoziert?1:0));
        const r=gauntletRunde(z,ri,art,{stufe,familie:w.id,provoziert});
        const hpVor=z.hp;
        const schaden=Math.max(1,Math.round((r.haelt?w.halt:w.bricht)*(TT.eskal[stufeUm]*eskalMal)*ttSchadenFaktor(p)*bkSozFaktor(p,z)));
        z.hp=Math.max(0,z.hp-schaden);
        const vmE=bkVmFaellig(z);
        if(vmE&&vmE.vm.faktor<=0)z.hp=0;
        const echt=hpVor-z.hp, stz=ttSt.get(z);
        stz.erh=Math.min(stz.erh+echt*w.erh,z.hpMax-z.hp);
        // GUTSCHRIFT des Peinigers: aus SEINEM Schlag (erwarteter Schaden dieses Anschlags x Peinigerfaktor x Eskalation), nicht aus dem
        // Ausgang des Haltewurfs des Gegners -- sonst traegt jeder Treffer das Rauschen eines fremden Wurfs in den eigenen Wert.
        const gut=TT.gutErwartet?Math.round(TT.k*0.5*(w.halt+w.bricht)*(TT.eskal[stufeUm]*eskalMal)*ttGutFaktor(p)):Math.round(TT.k*echt);
        anschlaege++;
        const rec={punkte:r.punkte,ereignis:r.ereignis,gegnerN:p.n,bout:gang,hpVor,hpNach:z.hp,hpMax:z.hpMax,
          stufe:w.geraete[Math.min(2,stufeUm)],familie:w.id,provoziert,schaden:echt,
          tt:true,gut,peinigerN:p.n,peinigerSide:pT,waffe:w.id,waffeQuelle:wahl.quelle,umlauf,gang,phase:phaseNr,
          anschlagNr:i+1,phasenN:w.n,wechsel:null,snap:null,...(TT.runden>1?{runde:rundeNr}:{})};
        z.runden.push(rec);
        if(vmE)bkVmMelden(vmE,z,p,rec); else bkSozRuf(p,z,rec);
        if(z.hp<=0){ z.raus=true; }
        rec.snap=snapDe({umlauf,gang,phase:phaseNr,peiniger:pT,ertrager:zT,haelt:r.haelt});
        if(wechselNotiz.length){ rec.wechsel=wechselNotiz; wechselNotiz=[]; }
        buehneQueue.push(z); ttQueueRec.push(rec);
        ttProtokoll.push({art:"anschlag",gang,phase:phaseNr,umlauf,peiniger:p.n,peinigerSide:pT,ertragender:z.n,waffe:w.id,quelle:wahl.quelle,schaden:echt,haelt:r.haelt,hpNach:z.hp,gut,punkte:r.punkte});
        if(z.hp<=0){
          // Bruch-Bonus: wer den Gegner mitten in der Phase bricht, bekommt die Gutschrift der restlichen Anschlaege der Phase dazu
          // (sonst wuerde fruehes Brechen bestraft). Wird mit diesem Anschlag enthuellt.
          if(TT.gutErwartet&&TT.bruchBonus&&i<w.n-1)rec.gut+=Math.round(TT.bruchBonus*(w.n-1-i)*TT.k*0.5*(w.halt+w.bricht)*(TT.eskal[stufeUm]*eskalMal)*ttGutFaktor(p));
          return true;
        }
      }
      return false;
    };
    // WECHSELFENSTER: beide Teams gleichzeitig und verdeckt. Entscheidung aus dem Stand VOR dem Wechsel.
    const entscheide=(t)=>{
      const u=T[t][akt[t]], el=eligible(t);
      if(!el.length)return null;
      const gebrochen=!lebt(u), st=ttSt.get(u);
      // Proxy fuer die Waffe des Gegners: Konterwahl gegen den aktuellen Ring-Spieler.
      const kanal=TT.waffen[ttWaffeKI(u)].kanal;
      let grund=null;
      if(gebrochen)grund="gebrochen";
      else if(st.stand>=TT.standzeit)grund="standzeit";
      else if(u.hp/u.hpMax<TT.schutzAnteil)grund="schutz";
      else if(u[kanal]<TT.konterSchwelle&&el.some(c=>c[kanal]>=u[kanal]+TT.konterVorsprung))grund="konter";
      if(!grund)return null;
      const letzter=T[t].length-1;
      let pool=el.filter(c=>c.gauntletIdx!==letzter);
      if(!pool.length)pool=el;
      let best=null,bs=-1e9;
      for(const c of pool){
        const s=c[kanal]+40*(c.hp/c.hpMax);
        if(s>bs+1e-9){bs=s;best=c;}
      }
      return {rein:best.gauntletIdx,grund};
    };
    // ZWEI RUNDEN (01.12., Regel "neu2"): derselbe Kampf noch einmal mit vollen HP, in Runde 2 beginnt die Eskalation `eskalVersatz` Stufen hoeher.
    // Mit einer Runde (TT.runden fehlt) ist alles unten Zeichen fuer Zeichen der bisherige Ablauf.
    const RN=TT.runden||1, ergebnisse=[]; ttRundenN=RN;
    for(let runde=0;runde<RN;runde++){
    rundeNr=runde; versatz=runde>0?(TT.eskalVersatz||0):0; eskalMal=runde>0?(TT.eskalFaktor||1):1;
    if(runde>0){
      for(const u of alle){ const weg=bkVmDraussen(u); u.hp=weg?0:u.hpMax; u.raus=weg; ttSt.set(u,{einsaetze:0,gaenge:0,stand:0,erh:0}); }
      akt[0]=bkErster(A,0)%A.length; akt[1]=bkErster(B,0)%B.length; ttSt.get(A[akt[0]]).einsaetze=1; ttSt.get(B[akt[1]]).einsaetze=1; ersteSeite=0; wechselNotiz=[];
    }
    const gang0=gang, anschlag0=anschlaege; ende="aufgabe";
    for(;;){
      if(gang-gang0>=TT.gangMax||anschlaege-anschlag0>=TT.anschlagMax){ ende="notbremse"; break; }
      const um=Math.max(umlaufRoh(0),umlaufRoh(1));
      if(um>TT.umlaufMax){ ende="notbremse"; break; }
      gang++;
      const umlauf=Math.min(um,TT.umlaufMax);
      const p0=T[ersteSeite][akt[ersteSeite]], p1=T[1-ersteSeite][akt[1-ersteSeite]];
      for(const u of [p0,p1]){ const s=ttSt.get(u); u.bout=gang; s.stand++; }
      const bankZuvor=[];
      for(let t=0;t<2;t++)T[t].forEach((u,i)=>{if(i!==akt[t]&&lebt(u))bankZuvor.push(u);});
      let bruch=null;
      // Die Waffe wird erst zu Beginn der eigenen Phase gewaehlt; der Plan zaehlt die Gaenge, in denen der Spieler wirklich peinigt.
      const wahl0=ttWaffeWaehlen(p0,p1); ttSt.get(p0).gaenge++;
      if(phase(p0,p1,wahl0,umlauf,1))bruch=p1;
      else{
        const wahl1=ttWaffeWaehlen(p1,p0); ttSt.get(p1).gaenge++;
        if(phase(p1,p0,wahl1,umlauf,2))bruch=p0;
      }
      for(const u of bankZuvor)erholung(u);
      const tot=[T[0].every(u=>!lebt(u)),T[1].every(u=>!lebt(u))];
      if(tot[0]||tot[1]){ ende="aufgabe"; break; }
      if(anschlaege-anschlag0>=TT.anschlagMax){ ende="notbremse"; break; }
      // Verschnaufen des Ueberlebenden nach einem Bruch (nur erholbarer Teil)
      if(bruch){
        const sieger=bruch===p1?p0:p1, ss=ttSt.get(sieger);
        const h=Math.min(Math.round(sieger.hpMax*TT.verschnaufen*(0.5+sieger.AUSDAUER/200)),Math.round(ss.erh),sieger.hpMax-sieger.hp);
        if(h>0){sieger.hp+=h; ss.erh-=h;}
      }
      const w0=entscheide(0), w1=entscheide(1);
      wechselNotiz=[];
      [w0,w1].forEach((w,t)=>{
        if(!w)return;
        const raus=T[t][akt[t]], rein=T[t][w.rein];
        wechselNotiz.push({team:t,raus:raus.n,rein:rein.n,grund:w.grund});
        ttProtokoll.push({art:"wechsel",gang,team:t,raus:raus.n,rein:rein.n,grund:w.grund});
        ttSt.get(raus).stand=0;
        akt[t]=w.rein; const s=ttSt.get(rein); s.einsaetze++; s.stand=0;
      });
      // Wer eroeffnet den naechsten Gang? Nach einem Bruch peinigt der Ueberlebende zuerst (Sieger behaelt die Rolle).
      if(bruch)ersteSeite=bruch.side===0?1:0; else ersteSeite=1-ersteSeite;
    }
    // Ergebnis: Lebende je Seite; bei Notbremse und gleicher Zahl entscheidet der Rest-HP-Anteil.
    const lebende=[T[0].filter(lebt).length,T[1].filter(lebt).length];
    const anteil=(t)=>{ const s=T[t].reduce((a,u)=>a+Math.max(0,u.hp),0), m=T[t].reduce((a,u)=>a+u.hpMax,0); return m>0?s/m:0; };
    if(ende==="notbremse"&&lebende[0]===lebende[1]){
      const a0=anteil(0), a1=anteil(1);
      if(Math.abs(a0-a1)>1e-9)ttSeitenZusatz=a0>a1?[ttSeitenZusatz[0]+0.5,ttSeitenZusatz[1]]:[ttSeitenZusatz[0],ttSeitenZusatz[1]+0.5];
    }
    for(const u of alle)if(u.rausRunden)u.rausRunden[runde]=!!u.raus;
    ergebnisse.push({art:ende,lebende,anteil:[anteil(0),anteil(1)]});
    }
    const letzteR=ergebnisse[ergebnisse.length-1];
    ttEnde={art:ergebnisse.some(e=>e.art==="notbremse")?"notbremse":"aufgabe",lebende:ergebnisse.length>1?[ergebnisse.reduce((a,e)=>a+e.lebende[0],0),ergebnisse.reduce((a,e)=>a+e.lebende[1],0)]:letzteR.lebende,
      anteil:letzteR.anteil,gaenge:gang,anschlaege,...(RN>1?{runden:ergebnisse}:{})};
    bkVmNachholen(alle); bkVmWiederherstellen();
    ttBlockGrenzenBauen();
  }
  // ================== EIN ZUG NACH DEM ANDEREN (29.12., Chris: „immer noch so schneller Ablauf mit Hauen“) ==================
  // Eine PHASE (ein Peiniger, eine Waffe, 6 bis 10 gerechnete Anschlaege) wird als EINE grosse Aktion gezeigt: alle ihre Eintraege werden im selben
  // Tick enthuellt (Summe = Rechnung), davor liegt eine Pause zum Waehlen und Ausholen, danach die Reaktion. Nur Takt: kein rr(), keine Wertung,
  // Reihenfolge der Warteschlange unveraendert. buehneLaufGrenze() (83-02) verlaengert das Messfenster um genau diese Dauer (ttTaktDauer).
  const TT_TAKT=Object.freeze({normal:1.5, lehre:2.6, lehrZuege:4, bruch:1.2, wechsel:0.35});
  const ttGleichePhase=(a,b)=>!!a&&!!b&&a.gang===b.gang&&a.phase===b.phase&&a.peinigerSide===b.peinigerSide&&(a.runde||0)===(b.runde||0);
  function ttPhaseGroesse(i){
    let j=i; while(j+1<ttQueueRec.length&&ttGleichePhase(ttQueueRec[i],ttQueueRec[j+1]))j++;
    return i<ttQueueRec.length?j-i+1:1;
  }
  // Zeit VOR der Enthuellung der Phase, die bei Eintrag i beginnt: Reaktion auf die vorige plus Ansatz dieser.
  function ttTakt(i){
    const r=ttQueueRec[i]; if(!r)return TT_TAKT.normal;
    const vor=ttQueueRec[i-1];
    let lehre=0, k=0; while(k<i&&lehre<TT_TAKT.lehrZuege){ k+=ttPhaseGroesse(k); lehre++; }
    let d=lehre<TT_TAKT.lehrZuege?TT_TAKT.lehre:TT_TAKT.normal;
    if(vor&&vor.hpNach<=0)d+=TT_TAKT.bruch;
    if(r.wechsel&&r.wechsel.length)d+=TT_TAKT.wechsel;
    return d;
  }
  function ttTaktDauer(){
    let d=TT_TAKT.lehre;
    for(let i=0;i<ttQueueRec.length;i+=ttPhaseGroesse(i))d+=ttTakt(i);
    return d+(ttRundenN>1?(ttRundenN-1)*(BUEHNE_BLOCK_PAUSE+TT_TAKT.lehre):0);
  }
  // ZWISCHENSTAND (01.12.): bei zwei Runden eine Tafel vor Runde 2 (Lebende nach Runde 1); reine Anzeige-Taktung, kein rr().
  function ttBlockGrenzenBauen(){
    if(!(ttRundenN>1))return;
    const q=ttQueueRec.findIndex(rec=>rec.runde>0);
    buehneBlockGrenzen=q>0?new Map([[q,{block:1,brett:null,gauntlet:true,runden:ttRundenN,haerter:true}]]):null;
  }
  // GEZEIGT: Schnappschuss des zuletzt enthuellten Anschlags (reveal-gegatet, kein Spoiler).
  function ttHpJetzt(u){
    if(!ttGezeigt)return u.hpMax;
    const arr=ttGezeigt.snap.hp, idx=(u.side===0?0:(gauntletReihen[0]||[]).length)+u.gauntletIdx;
    return arr[idx]!=null?arr[idx]:u.hpMax;
  }

  // ================== BREAKING TAG-TEAM: ANZEIGE (22.11., Mockup public/mockups/breaking-tagteam-22-11.html) ==================
  // Rein praesentational: liest den Schnappschuss des zuletzt ENTHUELLTEN Anschlags (`ttGezeigt.snap`, reveal-gegatet), schreibt
  // nur Anzeige-Zustand (u.hp/u.down/u.lunge fuer die Figuren-Animation, ttFenster/ttVerlauf), kein rr(), keine Wertung.
  // Figuren: nur der Bestand (angriff/treffer/tod/walk, Sued/Ost/Nord); Geraete-Zeichen vorerst die Platzhalter FOLTER_GERAETE.
  const TT_KLASSEN_FARBE={Berserker:"#e8604f",Warlord:"#e8604f",Tank:"#e8604f",Sprinter:"#62d394",Rogue:"#62d394",Charger:"#62d394",
    Mage:"#5fa8ff",Overseer:"#5fa8ff",Templar:"#5fa8ff",Bard:"#f0c35a",Hero:"#f0c35a",Badass:"#f0c35a",Tactician:"#f0c35a"};
  const TT_WAFFEN_FARBE={wucht:"#ff5a5a",hieb:"#ff9a4a",zermuerbung:"#8db3ff"};
  const ttKlasse=new WeakMap();
  let ttFenster=null, ttVerlauf=[];
  // ANZEIGE (05.12.): solange die Zwischentafel steht, zeichnet der Tag-Team-Schirm keine Ereignis-Banner darunter (Geraete-Plakette, WECHSEL, Aufgabe/GEBROCHEN): kein Durchscheinen.
  const ttTafelSteht=()=>!!(buehneZwischenstand&&buehneT<buehneZwischenstand.bis);
  function ttIdx(u){ return (u.side===0?0:(gauntletReihen[0]||[]).length)+u.gauntletIdx; }
  function ttErhJetzt(u){ return ttGezeigt?(ttGezeigt.snap.erh[ttIdx(u)]||0):0; }
  function ttAktive(){
    const sn=ttGezeigt?ttGezeigt.snap.akt:[0,0];
    return [(gauntletReihen[0]||[])[sn[0]]||null,(gauntletReihen[1]||[])[sn[1]]||null];
  }
  function ttNotiere(r,u){
    const p=TEILNEHMER.find(x=>x.side===r.peinigerSide&&x.n===r.peinigerN);
    ttVerlauf.push({txt:(p?p.n:"?")+" › "+u.n+"  "+TT.waffen[r.waffe].name+"  −"+r.schaden,haelt:r.ereignis===BB().erfolgWort,gang:r.gang});
    if(ttVerlauf.length>7)ttVerlauf.shift();
    if(r.wechsel&&r.wechsel.length)ttFenster={bis:buehneT+2.6,eintraege:r.wechsel,gang:r.gang,umlauf:r.umlauf};
  }
  // Anzeige-Schritt: Figuren-Zustand je Frame aus dem enthuellten Schnappschuss ableiten (kein Eingriff in die Simulation).
  function stepTagTeam(dt){
    for(const u of TEILNEHMER){
      const hp=ttHpJetzt(u);
      u.hp=hp; u.down=!!(ttGezeigt&&hp<=0); u.vx=0; u.vy=0;
    }
  }
  function ttText(txt,x,y,gr,farbe,ausrichtung,haus){
    ctx.font=(haus?"400 ":"700 ")+gr+"px "+(haus?"'RaniraSeason',Georgia,'Times New Roman',serif":"'Barlow Condensed','Roboto Condensed','Arial Narrow',sans-serif");
    ctx.textAlign=ausrichtung||"left"; ctx.textBaseline="alphabetic";
    ctx.lineWidth=Math.max(2,gr/6); ctx.strokeStyle="rgba(6,8,12,.9)"; ctx.strokeText(txt,x,y);
    ctx.fillStyle=farbe; ctx.fillText(txt,x,y);
  }
  function ttFlaeche(x,y,w,h,rand){
    ctx.fillStyle="rgba(9,12,18,.88)"; ctx.fillRect(x,y,w,h);
    ctx.strokeStyle=rand||"rgba(244,230,196,.22)"; ctx.lineWidth=1.2; ctx.strokeRect(x+.5,y+.5,w-1,h-1);
  }
  function ttHpBalken(x,y,w,h,u,rechts){
    const hp=Math.max(0,ttHpJetzt(u)), erh=ttErhJetzt(u), m=u.hpMax||1;
    ctx.fillStyle="#0b0f16"; ctx.fillRect(x,y,w,h);
    const bw=w*Math.min(1,hp/m), ew=w*Math.min(1,Math.min(erh,m-hp)/m);
    const frac=hp/m;
    ctx.fillStyle=frac<0.25?"#d3392f":frac<0.5?"#d19a2a":"#3fae69";
    if(rechts)ctx.fillRect(x+w-bw,y,bw,h); else ctx.fillRect(x,y,bw,h);
    if(ew>0){
      ctx.fillStyle="#8a2a25";
      if(rechts)ctx.fillRect(x+w-bw-ew,y,ew,h); else ctx.fillRect(x+bw,y,ew,h);
    }
    ctx.strokeStyle="rgba(244,230,196,.2)"; ctx.strokeRect(x+.5,y+.5,w-1,h-1);
  }
  function zeichneBreakingTagTeam(art){
    if(!TEILNEHMER.length||!gauntletReihen)return;
    breakingKulisseNachRunde();
    const u0=ttAktive(), sn=ttGezeigt?ttGezeigt.snap:null, r=ttGezeigt;
    const farbe=[css("--home")||"#F2A03D",css("--away")||"#45B0C9"];
    // Entwurfsmasse: Leinwand 1240 x 470 (Standard der Motor-Seite); alles wird mit E auf die echte Leinwand skaliert.
    const E=Math.min(W/1240,H/470), px=(v)=>v*E, ox=(W-1240*E)/2, oy=(H-470*E)/2;
    ctx.save(); ctx.translate(ox,oy);
    // Grund: die Kulisse (bodenBuehne, Folterkeller-Platzhalter, die PixelLab-Arena kommt separat) bleibt sichtbar; ein leichter Schleier
    // unten und oben haelt Tafeln und Zahlen lesbar.
    const schleier=ctx.createLinearGradient(0,-oy,0,H-oy);
    schleier.addColorStop(0,"rgba(4,5,9,.55)"); schleier.addColorStop(0.3,"rgba(4,5,9,.22)"); schleier.addColorStop(0.62,"rgba(4,5,9,.12)"); schleier.addColorStop(1,"rgba(4,5,9,.7)");
    ctx.fillStyle=schleier; ctx.fillRect(-ox,-oy,W,H);
    ctx.fillStyle="rgba(0,0,0,.30)"; ctx.beginPath(); ctx.ellipse(px(620),px(328),px(330),px(22),0,0,6.2832); ctx.fill();
    // ---- Kopf: Lebensbalken links/rechts, Stand in der Mitte ----
    const kopfY=px(70), kopfH=px(52), rand=px(8), mitteW=px(150), luecke=px(8);
    // SEITENRAND (05.12.): die Spielerkarten der App liegen links/rechts ueber der Leinwand (Host misst sie, __arena.seitenRand); Kopf und Bank bleiben zwischen ihnen.
    const rl=rand+SEITEN_RAND_L, rr=rand+SEITEN_RAND_R, seitenW=(px(1240)-rl-rr-mitteW-2*luecke)/2, mcx=rl+seitenW+luecke+mitteW/2;
    // ---- Requisiten am Ring (07.12.): unter Kopf und Bank, hinter den Aktiven; in Runde 2 die haerteren ----
    breakingRingZeichnen(px,E,rl,px(1240)-rr);
    for(let t=0;t<2;t++){
      const u=u0[t]; if(!u)continue;
      const x=t===0?rl:px(1240)-rr-seitenW, rolle=(sn&&sn.peiniger===t)?"PEINIGT":(sn&&sn.ertrager===t)?"HÄLT AUS":"BEREIT";
      ttFlaeche(x,kopfY,seitenW,kopfH,"rgba(244,230,196,.34)");
      ctx.fillStyle=farbe[t]; ctx.fillRect(t===0?x:x+seitenW-px(5),kopfY,px(5),kopfH);
      const kl=ttKlasse.get(u)||"#9aa7ba", wf=(r&&sn&&sn.peiniger===t)?TT_WAFFEN_FARBE[r.waffe]:"#9aa7ba";
      ctx.fillStyle=kl; ctx.fillRect(t===0?x+px(5):x+seitenW-px(8),kopfY,px(3),kopfH);
      const innen=px(14), tx=t===0?x+px(5)+innen:x+seitenW-px(8)-innen, al=t===0?"left":"right";
      ttText(u.n.length>22?u.n.slice(0,21)+"…":u.n,tx,kopfY+px(17),px(17),"#f4e6c4",al,true);
      ttText(rolle,tx,kopfY+px(29),px(11),rolle==="PEINIGT"?"#f0c35a":"#eef2f8",al);
      if(r&&sn&&sn.peiniger===t)ttText(TT.waffen[r.waffe].name+" · "+r.anschlagNr+"/"+r.phasenN,t===0?tx+px(66):tx-px(66),kopfY+px(29),px(11),wf,al);
      const bx=t===0?tx:x+px(5)+innen, bw=seitenW-px(5)-px(8)-2*innen;
      ttHpBalken(bx,kopfY+px(33),bw,px(13),u,t===1);
      ttText(Math.max(0,ttHpJetzt(u))+" / "+(u.hpMax||0),t===0?bx+px(5):bx+bw-px(5),kopfY+px(43),px(11),"#fff",al);
      ttText((u.summe||0)+" Pkt",t===0?bx+bw-px(5):bx+px(5),kopfY+px(43),px(10),"#c9d3e4",t===0?"right":"left");
      if(sn){
        // Standzeit: zwei Punkte, ein gefuellter je Gang am Stueck; Einsaetze des Spielers in diesem Kampf
        const stand=sn.stand[t], px0=t===0?x+seitenW-px(96):x+px(18);
        for(let i=0;i<TT.standzeit;i++){ ctx.fillStyle=i<stand?"#f0c35a":"#1a2231"; ctx.fillRect(px0+i*px(14),kopfY+px(8),px(10),px(7)); }
        ttText("Standzeit",t===0?px0+TT.standzeit*px(14)+px(4):px0+TT.standzeit*px(14)+px(4),kopfY+px(15),px(9),"#9aa7ba","left");
        ttText("Einsatz "+sn.ein[t],t===0?x+seitenW-px(30):x+px(30)+px(60),kopfY+px(28),px(10),"#9aa7ba",t===0?"right":"left");
      }
    }
    const mx=mcx-mitteW/2;
    ttFlaeche(mx,kopfY,mitteW,kopfH,"rgba(244,230,196,.34)");
    const gebrochen=[gauntletBesiegt(0),gauntletBesiegt(1)];
    ttText((ttRundenN>1?"RUNDE "+((r&&r.runde||0)+1)+" · ":"")+"GANG "+(r?r.gang:1)+" · UMLAUF "+(r?r.umlauf:1),mcx,kopfY+px(13),px(11),"#f0c35a","center");
    ttText(String(gebrochen[0]),mcx-px(32),kopfY+px(41),px(30),farbe[0],"center");
    ttText(":",mcx,kopfY+px(38),px(20),"#66738a","center");
    ttText(String(gebrochen[1]),mcx+px(32),kopfY+px(41),px(30),farbe[1],"center");
    ttText("GEBROCHEN",mcx,kopfY+px(50),px(10),"#9aa7ba","center");
    // ---- Bank: fuenf Karten je Team ----
    const bankY=kopfY+kopfH+px(5), kW=(seitenW-px(4*5))/5, kH=px(32);
    for(let t=0;t<2;t++){
      const reihe=gauntletReihen[t]||[], aktiv=u0[t];
      reihe.filter(u=>u!==aktiv).forEach((u,i)=>{
        const x=t===0?rl+i*(kW+px(5)):px(1240)-rr-(i+1)*kW-i*px(5), tot=ttGezeigt&&ttHpJetzt(u)<=0;
        ctx.globalAlpha=tot?0.45:1;
        ttFlaeche(x,bankY,kW,kH);
        ctx.fillStyle=ttKlasse.get(u)||"#9aa7ba"; ctx.fillRect(x,bankY,px(3),kH);
        const maxZ=Math.max(5,Math.min(13,Math.floor((kW-px(10))/(px(12)*0.5)))); ttText(u.n.length>maxZ?u.n.slice(0,maxZ-1)+"…":u.n,x+px(8),bankY+px(12),px(12),"#f4e6c4","left");
        const war=u.aktuell>=0&&u.runden.slice(0,u.aktuell+1).some(q=>(q.runde||0)===gauntletAnzeigeRunde), erholt=ttErhJetzt(u)>0&&ttHpJetzt(u)<u.hpMax;
        const txt=tot?"GEBROCHEN":erholt?"erholt sich":war?"war dran":"wartet";
        ttText(txt,x+px(8),bankY+px(22),px(10),tot?"#66738a":erholt?"#62d394":"#9aa7ba","left");
        ttHpBalken(x+px(6),bankY+kH-px(7),kW-px(12),px(4),u,t===1);
        ctx.globalAlpha=1;
      });
    }
    // ---- Ring: die zwei Aktiven gross ----
    const fussY=px(334), ringX=[px(620)-px(200),px(620)+px(200)], S=1.55*E;
    for(let t=0;t<2;t++){
      const u=u0[t]; if(!u)continue;
      ctx.save(); ctx.translate(ringX[t],fussY-px(26)*1.55); ctx.scale(S,S);
      zeichneSprite(ctx,u,0,0);
      ctx.restore();
    }
    // Geraete-Plakette ueber dem Ring
    if(r&&!ttTafelSteht()){
      const w=TT.waffen[r.waffe], dev=FOLTER_GERAETE[r.stufe], pw=px(330), ph=px(34), gx=px(620)-pw/2, gy=bankY+kH+px(14);
      ttFlaeche(gx,gy,pw,ph,TT_WAFFEN_FARBE[r.waffe]);
      ctx.fillStyle=TT_WAFFEN_FARBE[r.waffe]; ctx.fillRect(gx,gy,px(4),ph);
      // Geraet als PixelLab-Bild (07.12.), in Runde 2 die haertere Fassung; ohne Bild die Strichfassung
      if(!folterGeraetBildZeichnen(ctx,r.stufe,(r.runde||0)>=1,gx+px(27),gy+ph/2,px(30))){ ctx.save(); ctx.translate(gx+px(24),gy+ph/2); ctx.scale(E*0.9,E*0.9); try{dev.zeichne(ctx);}catch(e){} ctx.restore(); }
      ttText(dev.name+" "+(["I","II","III"][Math.min(2,r.umlauf-1)]),gx+px(52),gy+px(16),px(17),"#f4e6c4","left",true);
      ttText(w.name+" · "+r.anschlagNr+" von "+r.phasenN+" · trifft "+(w.kanal==="NERVEN"?"Nerven":w.kanal==="TECHNIK"?"Technik":"Spitzenmoment")+(r.waffeQuelle==="plan"?" · Plan":" · KI-Wahl"),gx+px(52),gy+px(29),px(10),"#9aa7ba","left");
      const jetzt=buehneT-(r.zeigeT!=null?r.zeigeT:buehneT), ertr=u0[sn.ertrager];
      if(ertr){
        const t0=Math.max(0,Math.min(1,jetzt/0.9));
        ctx.globalAlpha=1-t0;
        ttText("−"+r.schaden,ringX[sn.ertrager],fussY-px(120)-t0*px(28),px(30),r.ereignis===BB().erfolgWort?"#f4e6c4":"#ff6058","center");
        ctx.globalAlpha=1;
      }
    }
    // ---- Fuss: Geraet trifft Kanal / Phasenleiste / Verlauf ----
    const fy=px(346), fh=px(118), gap=px(8), spalte=(px(1240)-2*rand-2*gap)/3;
    ttFlaeche(rand,fy,spalte,fh);
    ttText("GERÄT TRIFFT KANAL",rand+px(10),fy+px(17),px(11),"#f0c35a","left");
    const zu=r&&sn&&u0[sn.ertrager]?u0[sn.ertrager]:null;
    [["Spitzenmoment","SPITZENMOMENT","wucht"],["Technik","TECHNIK","hieb"],["Nerven","NERVEN","zermuerbung"]].forEach((k,i)=>{
      const yy=fy+px(40)+i*px(24), wert=zu?Math.round(zu[k[1]]):0, treff=r&&r.waffe===k[2];
      ttText(k[0],rand+px(10),yy,px(13),treff?"#f4e6c4":"#9aa7ba","left");
      const bx2=rand+px(104), bw2=spalte-px(104)-px(44);
      ctx.fillStyle="#0b0f16"; ctx.fillRect(bx2,yy-px(10),bw2,px(10));
      ctx.fillStyle=treff?TT_WAFFEN_FARBE[k[2]]:"#4a5568"; ctx.fillRect(bx2,yy-px(10),bw2*Math.min(1,wert/100),px(10));
      ttText(String(wert),bx2+bw2+px(7),yy,px(13),treff?"#f4e6c4":"#9aa7ba","left");
    });
    const mx2=rand+spalte+gap;
    ttFlaeche(mx2,fy,spalte,fh);
    ttText("PHASE",mx2+px(10),fy+px(17),px(11),"#f0c35a","left");
    if(r){
      const n=r.phasenN, bw3=Math.min(px(30),(spalte-px(20)-n*px(3))/n);
      for(let i=0;i<n;i++){
        const x=mx2+px(10)+i*(bw3+px(3)), erledigt=i<r.anschlagNr;
        ctx.fillStyle=!erledigt?"#1a2231":(i===r.anschlagNr-1?(r.ereignis===BB().erfolgWort?"#f4e6c4":"#ff6058"):"#6b7a92");
        ctx.fillRect(x,fy+px(28),bw3,px(18));
      }
      ttText("Phase "+r.phase+" von 2 · "+(sn.peiniger===0?"links":"rechts")+" peinigt",mx2+px(10),fy+px(70),px(13),"#eef2f8","left");
      ttText("Danach verdeckter Wechsel beider Teams",mx2+px(10),fy+px(90),px(11),"#9aa7ba","left");
    }
    const vx=mx2+spalte+gap;
    ttFlaeche(vx,fy,spalte,fh);
    ttText("VERLAUF",vx+px(10),fy+px(17),px(11),"#f0c35a","left");
    ttVerlauf.slice().reverse().slice(0,5).forEach((e,i)=>ttText(e.txt,vx+px(10),fy+px(38)+i*px(17),px(12),e.haelt?"#eef2f8":"#ff8a7c","left"));
    // ---- Wechselfenster: zwischen den beiden Ring-Spielern, damit die Figuren frei bleiben ----
    // Beim Ende (Aufgabe-Stempel) steht genau EIN Banner: das WECHSEL-Fenster des letzten Gangs entfaellt dann ganz, auch nach dem Stempel.
    // <hash-aus> O9 (13.12.): EINE EINBLENDUNG ZUR ZEIT. Das WECHSEL-Fenster (y 214-300) und der Aufgabe-Stempel („GIBT AUF“/„GEBROCHEN“, y 270-292)
    // liegen auf derselben Mitte und lagen ineinander, wenn ein Wechsel und ein Ausscheiden in dieselben ~2 s fielen (der Bruch loest den Wechsel aus).
    // Der Stempel hat Vorrang (er ist der Moment); das Fenster wartet und erscheint danach noch mindestens 1,6 s, ausser der Kampf ist zu Ende
    // (dann gilt die Regel direkt darunter: genau ein Banner). Nur Anzeige-Zustand (ttFenster.bis), kein rr(), keine Wertung.
    if(ttFenster&&!ttFenster.weg&&letzterGauntletBruch&&!ttTafelSteht()){
      const seitB=buehneT-letzterGauntletBruch.bruchT;
      if(seitB>=0&&seitB<2.2){
        if(ttFenster.bisMerk==null)ttFenster.bisMerk=Math.max(ttFenster.bis,letzterGauntletBruch.bruchT+2.2+1.6);
        ttFenster.bis=-1;
      } else if(ttFenster.bisMerk!=null){
        ttFenster.bis=ttFenster.bisMerk; ttFenster.bisMerk=null;
        if(done)ttFenster.weg=true;
      }
    }
    // </hash-aus>
    if(ttFenster&&done&&letzterGauntletBruch&&buehneT-letzterGauntletBruch.bruchT<2.2)ttFenster.weg=true;
    if(ttFenster&&!ttFenster.weg&&buehneT<ttFenster.bis&&!ttTafelSteht()){
      const fw=px(300), fh2=px(86), x=px(620)-fw/2, y=px(214);
      ttFlaeche(x,y,fw,fh2,"#f0c35a");
      ttText("WECHSEL · GANG "+(ttFenster.gang-1)+" → "+ttFenster.gang,px(620),y+px(21),px(17),"#f0c35a","center",true);
      const GRUND={gebrochen:"gebrochen",standzeit:"Standzeit erreicht",schutz:"unter 25 % HP",konter:"Konter"};
      ttFenster.eintraege.forEach((e,i)=>ttText(e.raus+" → "+e.rein+" ("+(GRUND[e.grund]||e.grund)+")",px(620),y+px(42)+i*px(18),px(12),farbe[e.team],"center"));
      if(!ttFenster.eintraege.length)ttText("beide bleiben im Ring",px(620),y+px(48),px(13),"#9aa7ba","center");
    }
    // ---- Notbremse: Entscheidung nach Rest-HP (nur wenn der Kampf so endet und alles gezeigt ist) ----
    if(done&&ttEnde&&ttEnde.art==="notbremse"){
      ttText("NOTBREMSE · Entscheidung: Zahl der Lebenden, dann Rest-HP",px(620),px(262),px(16),"#f0c35a","center");
    }
    // ---- Aufgabe ----
    if(letzterGauntletBruch&&!ttTafelSteht()){
      const seit=buehneT-letzterGauntletBruch.bruchT;
      if(seit>=0&&seit<2.2){
        ctx.globalAlpha=Math.min(1,(2.2-seit)*1.5);
        ttText(gauntletAusscheidenWort(letzterGauntletBruch.u),px(620),px(270),px(44),"#ff6058","center",true);
        ttText(letzterGauntletBruch.u.n+" scheidet aus",px(620),px(292),px(15),"#f4e6c4","center");
        ctx.globalAlpha=1;
      }
    }
    ctx.restore();
  }

  // GAUNTLET-STUFENWECHSEL war hier (Audit-Punkt 7, Abschnitt 3.4): eine Funktion
  // `gauntletStufenwechsel(hpVor,hpNach,hpMax)` markierte per HP-Schwelle (die Haelfte, dann
  // ein Fuenftel), wann sich das Kraeftemessen eines Ertragenden sichtbar dreht, und loeste
  // dafuer ein eigenes Banner aus. Breaking-Broadcast-Paket (07.10., Plan Abschnitt 2.2, B1):
  // in 13 von 13 gemessenen Faellen kuendigte dieses Banner nur 3-9s vor dem Banner fuer die
  // Aufgabe DESSELBEN Kaempfers denselben Moment ein zweites Mal an. Banner bleiben seitdem
  // ausschliesslich der Aufgabe (Elimination) vorbehalten; die Funktion wurde entfernt, weil
  // nichts mehr big() daraus ableitet.
  // B3 (Fable-Ideen 30.09., Politur A, Klasse A): „GIBT AUF" ODER „GEBROCHEN". Chris: „bis
  // einer aufgibt" -- heute faellt jeder bei HP 0 unter demselben Stempel aus dem Ring.
  // AUSDRUECKLICH BEWUSST KEINE MECHANIK (s. Dokument 3.7/B3-Begruendung): der Ausscheidende
  // kaempft in JEDEM Fall bis HP 0 (Ausgang/Kette unveraendert), nur die BESCHRIFTUNG des
  // immer gleichen Ausscheidens liest `u.NERVEN` -- ein Sub-Skill, der fuer die gesamte
  // Begegnung FEST steht (kein neuer Kanal, kein rr(), kein Einfluss auf gauntletRunde()/
  // baueGauntlet()/wert()). Schwelle 50 (Skala-Mitte, wie ueberall sonst im Motor
  // "ueber/unter 50" liest, z.B. HEBEN_TECHNIK_K): hohes NERVEN kaempft bis zuletzt
  // (GEBROCHEN), niedriges winkt vorher ab (GIBT AUF) -- reine Text-/Ton-Verzweigung.
  const GAUNTLET_NERVEN_SCHWELLE=50;
  function gauntletAusscheidenWort(u){
    return (u&&u.NERVEN>=GAUNTLET_NERVEN_SCHWELLE)?"GEBROCHEN":"GIBT AUF";
  }
  // HP-Stand EINES Teilnehmers, so wie er GERADE ENTHUELLT ist -- liest `hpNach` aus der
  // zuletzt enthuellten eigenen Runde (baueGauntlet() fuehrt das je Runde mit, s. dortiger
  // Kommentar), nicht `u.hp` selbst (das haelt schon den fertigen ENDSTAND der ganzen Kette).
  // Vor der ersten eigenen Enthuellung (u.aktuell===-1, noch kein einziger Zug gezeigt) ist der
  // Kaempfer unverletzt: voller HP-Stand.
  function gauntletHpJetzt(u){
    if(ttBauteAktiv)return ttHpJetzt(u);
    const r=u.aktuell>=0?u.runden[u.aktuell]:null;
    // ZWEI RUNDEN (01.12.): ein Zug aus einer frueheren Runde zaehlt nicht mehr, sobald die naechste Runde gezeigt wird (alle wieder bei vollen HP).
    if(r&&r.hpNach!=null&&(r.runde||0)>=gauntletAnzeigeRunde)return r.hpNach;
    return u.hpMax!=null?u.hpMax:GAUNTLET_HP_MAX;
  }
  // DIESELBE ENTHUELLUNGS-GRENZE, ZWEIMAL GEBRAUCHT: `u.bout`/`u.raus` stehen am Ende von
  // baueGauntlet() bereits auf ihrem FERTIGEN Endwert (baueGauntlet() baut die ganze Kette
  // VOR dem ersten Frame, s. dortiger Kommentar) -- ein Blick auf `u.bout` waehrend der
  // laufenden Enthuellung zeigt deshalb, wie weit dieser Kaempfer bis zum ENDE der Simulation
  // gekommen ist, nicht wie weit die ANZEIGE gerade ist (Review-Fund: die Seitentafel zeigte
  // "Kampf 9", waehrend der Ticker fuer denselben Moment noch "Kampf 8" meldete -- ein
  // waschechter Spoiler). `gauntletZugJetzt()` liest stattdessen nur den bereits enthuellten
  // Zug (`u.runden[u.aktuell]`, exakt das, was der Ticker auch zeigt).
  function gauntletZugJetzt(u){
    return u.aktuell>=0?u.runden[u.aktuell]:null;
  }
  // B4.1 (Broadcast-Optik-Recherche 27.09., Klasse A): DIE FOLTERSTUFE GEHOERT ZUM
  // LAUFENDEN KAMPF, NICHT ZUR KARRIERE. `folterStufe(runde,rundenN)` bekam bisher
  // `u.aktuell` (den eigenen Zugzaehler UEBER ALLE ueberstandenen Kaempfe hinweg, s.
  // baueGauntlet()-Kommentar: ein Ueberlebender "sammelt ueber mehrere Duelle hinweg
  // beliebig viele eigene Zuege") — ein Veteran, der schon acht eigene Zuege hinter sich
  // hat, klebte damit vom ALLERERSTEN Anschlag seines naechsten Kampfes an beim
  // Vorschlaghammer (Doku B4.1: "Heute klebt ein Veteran ab Zug 8 am Hammer"), obwohl die
  // Eskalation "es wird immer schlimmer" fuer DIESEN Kampf gerade erst beginnt.
  // `gauntletZugImBout(u,idx)` zaehlt stattdessen nur die eigenen Runden INNERHALB DES
  // BOUTS, zu dem `u.runden[idx]` gehoert (0-basiert) — reiner Lesezugriff auf `r.bout`
  // (das jede Runde seit baueGauntlet() schon traegt, s. dortiger Kommentar), kein neues
  // Feld, kein rr(). `bout` waechst innerhalb von `u.runden` monoton (jede Elimination
  // erhoeht den globalen Zaehler um genau eins, nie zurueck), Eintraege desselben Bouts
  // liegen deshalb immer als EIN zusammenhaengender Block am Ende bis `idx` — ein
  // Rueckwaertslauf bis zum Blockanfang reicht, keine zweite Datenstruktur noetig.
  function gauntletZugImBout(u,idx){
    if(idx<0||!u.runden[idx])return 0;
    const bout=u.runden[idx].bout;
    let n=0;
    for(let j=idx;j>=0&&u.runden[j]&&u.runden[j].bout===bout;j--)n++;
    return n-1; // 0-basiert, wie folterStufe() es fuer `runde` erwartet
  }
  // "Raus" ERST, WENN DIE ENTHUELLUNG DEN K.O.-ZUG SELBST ERREICHT HAT -- `u.raus` (Endstand)
  // waere sonst ein zweiter Spoiler derselben Art: ein Team staende im HUD schon beim allerersten
  // Frame auf "0 Ueberlebende", obwohl der Ticker den entscheidenden Zug noch gar nicht gezeigt
  // hat.
  // "NEUE FUEHRUNG IM ZWISCHENSTAND" (Broadcast Runde 2, Vorschlag 1, 26.09.). Ersetzt die
  // pauschale 60-Punkte-Schwelle (`r.punkte>=60`) fuer die Auftritt-Buehnen (Eiskunstlauf,
  // Showcase, Wettessen): `vorherSumme` ist `u.summe` VOR diesem Durchgang (der Aufrufer
  // liest sie vor der `u.summe+=r.punkte`-Zeile, s. dort), `nachSumme` danach. Big nur beim
  // WECHSEL von "nicht fuehrend" zu "fuehrend oder gleichauf" -- ein Dauerfuehrer feuert
  // damit nicht bei jedem weiteren Durchgang erneut. Dieselbe Groesse (`u.summe`), die auch
  // zeichneEisStand()/WERTUNG_AUFTRITT lesen, kein neuer Wert, keine neue Formel.
  function buehneWurdeFuehrend(u,vorherSumme,nachSumme,bester){
    return vorherSumme<bester && nachSumme>=bester;
  }
  // BIG-ENTSCHEIDUNG FUER DIE AUFTRITT-BUEHNEN (Eiskunstlauf, Showcase, Wettessen; Broadcast
  // Runde 2, Vorschlag 1.2, 26.09.). Ersetzt `r.punkte>=60` (Eiskunstlauf 52 von 146
  // Durchgaengen, Showcase/Wettessen dieselbe Schwelle -- gemessen, s. Konzeptdokument
  // Abschnitt 4.2/4.3): big nur bei drei echten Momenten statt einer Punktzahl.
  //
  // KORREKTUR NACH SICHTPRUEFUNG (26.09.): das Konzept schlug "big bei JEDEM Sturz" vor
  // ("heute NIE big, obwohl es der einzige Moment ist, den jeder Zuschauer sofort sieht").
  // Gemessen (Playwright, vier Saaten) liegt die STURZ-QUOTE dieser Erfolgsformel aber bei
  // 57-71 % aller Durchgaenge (`erfolg=min(0.94,0.15+TECHNIK*0.0055+NERVEN*0.0035)` --
  // TECHNIK/NERVEN 50 ergibt bereits nur 60 % Erfolgschance) -- ein Sturz ist hier also der
  // NORMALFALL, nicht die Ausnahme. "Jeder Sturz big" haette Regel 8 ("Highlights sind
  // seltene Momente") krachend verfehlt: in der Messung waeren 27-34 von 47 Ticker-Zeilen
  // big geworden, mehr als die alte 60-Punkte-Schwelle je erzeugte. Ersatz, der die
  // Sichtbarkeits-Absicht traegt, aber selten bleibt: ein Sturz ist nur big, wenn er DIE/DEN
  // ZWISCHENSTAND-FUEHRENDEN trifft -- dasselbe Muster wie "Puste-Einbruch des Fuehrenden"
  // bei der Bahn (s. dort). `bester` wird EINMAL berechnet und an alle drei Pruefungen
  // durchgereicht, statt TEILNEHMER dreimal zu filtern.
  //   1. DIE/DER FUEHRENDE STUERZT.
  //   2. UEBERNIMMT DIE ZWISCHENFUEHRUNG -- buehneWurdeFuehrend(), s. dort.
  //   3. LETZTES ELEMENT DES FUEHRENDEN -- der Abschluss des bislang besten Auftritts.
  //
  // RUECKGABE SEIT C3 (Highlight-Titel, 01.10.): statt true die MOMENTART als String --
  // "patzer" (1.), "fuehrungswechsel" (2.), "bestmarke" (3.) -- und statt false `null`.
  // Dieselben drei Bedingungen in derselben Reihenfolge, nur benannt: jede Aufrufstelle
  // liest den Wert weiter als Wahrheitswert (big ja/nein) und reicht ihn zusaetzlich als
  // feed()s `kind` durch. Keine neue Rechnung, keine zusaetzliche TEILNEHMER-Runde.
  function buehneAuftrittBig(u,r,vorherSumme){
    const bester=Math.max(0,...TEILNEHMER.filter(x=>x.id!==u.id&&x.aktuell>=0).map(x=>x.summe||0));
    if(r.ereignis===BB().failWort)return vorherSumme>=bester?"patzer":null;
    if(buehneWurdeFuehrend(u,vorherSumme,u.summe,bester))return "fuehrungswechsel";
    if(u.aktuell+1>=BB().rundenN && (u.summe||0)>=bester)return "bestmarke";
    return null;
  }
  function gauntletRausJetzt(u){
    const r=gauntletZugJetzt(u);
    return !!(r&&r.hpNach<=0&&(r.runde||0)>=gauntletAnzeigeRunde);
  }
  // BESIEGTE GEGNER bis zum gezeigten Zug, ueber alle Runden (23.12.): die Zahl, die die Buchung nennt (`anzeige` "besiegt" in
  // spieleBuehneGauntlet). Kopf, Endstand und Kerker-Anzeige zeigen dieselbe; reine Anzeige, liest nur.
  function gauntletBesiegt(s){
    return gauntletLebendeFrueher(1-s,true)+(gauntletReihen[1-s]||[]).filter(gauntletRausJetzt).length;
  }

  // ===================================================================================
  // SONDEN BREAKING (Phase 2 Schritt 3, 06.12.): die Mess- und Lesesonden dieser Disziplin aus
  // `window.__arena`, vorher im Objektliteral in 90-03-sonden-export-bootstrap.js. Rumpf jeder Eigenschaft
  // unveraendert. Aufgerufen wird die Funktion nur an EINER Stelle: 90-03 mischt ihr Objekt mit `...sondenBreaking()`
  // in das window.__arena-Literal (am Ende der IIFE, alle Namen sind dann initialisiert). Dieselben Schluessel,
  // dieselben Funktionen (Waechter tests/arena-sonden-schluessel.test.ts).
  function sondenBreaking(){ return {
    // <hash-aus> Sichtpruefung: Iso-Kerker an/aus (true/false), null = Schalter lesen
    breakingIsoQa:(an)=>{ bikQa=an===null||an===undefined?null:!!an; try{ draw(); }catch(e){} return breakingIsoAktiv(); },
    // </hash-aus>
    // BUeHNEN-GAUNTLET-CHASSIS FUER art.gauntlet (bisher nur Breaking, 22.09.) -- FUENFTES
    // Buehnen-Chassis neben Heben/Duell/Auftritt/Schatzsuche (letztere laeuft technisch ueber
    // spieleBuehneAuftritt(), s. dortiger Kommentar). Der Seitenstand ist hier weder eine
    // Duell-/Brettzaehlung noch eine Punktsumme, sondern die Ueberlebenden-Zaehlung -- exakt
    // Chris' "wer uebrig bleibt, scored einen Punkt". `u.raus` liest hier den FERTIGEN
    // Endstand, den `M.lauf()` (oben) schon vollstaendig durchgerechnet hat -- anders als
    // updateHudBuehne()s eigener BB().gauntlet-Zweig (der `gauntletRausJetzt()` braucht,
    // weil dort waehrend der laufenden Enthuellung angezeigt wird, s. dortiger Spoiler-
    // Kommentar) ist das hier der EINZIGE Blick auf das Ergebnis, nach Abschluss der ganzen
    // Simulation -- kein zu frueher Blick moeglich.
    //
    // KEIN GLEICHSTAND MOEGLICH (anders als Speed-Schach/Tennis/Fechten): baueGauntlet()
    // laeuft immer bis GENAU ein Team komplett aufgebraucht ist (oder beide Teams leer sind,
    // ein praktisch ausgeschlossener Randfall) -- `seiten` ist deshalb entweder [>=1,0] oder
    // [0,>=1], nie [0,0] bei echten Aufstellungen. Kein `gesamtKg`-Tiebreak noetig.
    // TAG-TEAM (22.11.): endet fast immer ebenfalls durch Aufgabe (Notbremse gemessen 0,3 %); bei der Notbremse mit gleicher Zahl Lebender
    // entscheidet der Rest-HP-Anteil ueber +0,5 (`ttSeitenZusatz`), sonst bleibt es ein Remis.
    spieleBuehneGauntlet:(bd,saat)=>{
      if(typeof BUEHNE_ART==="undefined"||!BUEHNE_ART[bd]||!BUEHNE_ART[bd].gauntlet)return null;
      const M=MOTOREN[bd]; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      M.bau(saat);
      M.lauf();
      const wert=M.wert();
      const namen=M.namen();
      const boxscore=namen.map(n=>({name:n,wert:wert[n]??0}));
      const alive=(s)=>gauntletLebendeEnde(s);
      // EIN MASS (0b, 28.11.): der Rest-HP-Zuschlag bei der Notbremse (+0,5) war ein verdeckter Tiebreak -- die Arena zeigt
      // nur die Verbliebenen. Gleichstand bleibt Remis; Rueckweg "alt" mit Zuschlag.
      const seiten=ttBauteAktiv&&!einMassNeu()?[alive(0)+ttSeitenZusatz[0],alive(1)+ttSeitenZusatz[1]]:[alive(0),alive(1)];
      // ANZEIGE-ZAHL (21.11., Spieltagswertung): besiegte Gegner je Seite (Chris: Breaking zaehlt besiegte Gegner, nicht
      // 1 : 0). Seite A besiegt die ausgeschiedenen Spieler von B und umgekehrt. Nur Nachlese.
      const gesamt=(s)=>gauntletGesamtEnde(s);
      const anzeige={art:"besiegt",werte:[gesamt(1)-alive(1),gesamt(0)-alive(0)]};
      M.zurueck(g);
      return {disziplin:bd, seiten, boxscore, anzeige, ...buehneNachlese()};
    },
    // CYPHER-VIZ-PROBE (Ziel 4, Opus-Plan 7.1): rein diagnostisch, wie renderProbe/
    // figurProbe daneben — liest die fuenf viz*-Felder aller TEILNEHMER von aussen
    // (Playwright, ohne UI), damit sich die "immer nur EINER in der Mitte"-Garantie ohne
    // Pixel-Vergleich nachmessen laesst: `data.filter(d=>d.phase!=="ring").length` darf
    // ueber jede Sample-Reihe nie > 1 sein. Reines Lesen, kein Einfluss auf die Simulation.
    cypherVizProbe:()=>TEILNEHMER.map(u=>({id:u.id,n:u.n,phase:u.vizPhase,
      r:Math.round(u.vizR),a:Math.round((u.vizA||0)*100)/100,summe:u.summe,aktuell:u.aktuell})),
    // GAUNTLET-ZUG-PROBE (B1/B2/B4/B5, Fable 30.09., Paket 3): rein diagnostisch, wie
    // cypherVizProbe direkt darueber -- liest `stufe`/`familie`/`provoziert`/`schaden` der
    // komplett vorberechneten Runden aller Breaking-Teilnehmer von aussen (Playwright, ohne
    // UI), damit sich die neuen Felder nachweisen lassen, ohne den Canvas-Text zu parsen.
    // Reines Lesen aus bereits von baueGauntlet() vorberechneten Daten, kein Einfluss auf
    // die Simulation.
    gauntletZugProbe:()=>TEILNEHMER.filter(u=>u.runden&&u.runden.length).map(u=>({
      n:u.n,bout:u.bout,aktuell:u.aktuell,zuege:u.runden.length,
      stufen:u.runden.map(r=>r.stufe),familien:u.runden.map(r=>r.familie),
      provoziertAnzahl:u.runden.filter(r=>r.provoziert).length,
      schadenReihe:u.runden.map(r=>r.schaden)})),
    // BREAKING-FORMAT (22.11.) -- MESSHEBEL: `breakingFormat("gauntlet"|"tagteam"|obj|null)` stellt das Format fuer
    // Messung/Rueckweg um und liefert den vorherigen Stand ({an, regel}) zurueck; null = Spielkonstante / Umschlag.
    breakingFormat:(r)=>{
      const vorher={an:TT_EXPLIZIT?TT_AN_HEBEL:null,regel:TT};
      TT_EXPLIZIT=r!=null; TT_AN_HEBEL=true; TT_OBJ_HEBEL=!!(r&&typeof r==="object");
      if(r==="gauntlet"){ TT_AN_HEBEL=false; }
      else if(r&&typeof r==="object"){ TT={...TT_KONSTANTE,waffen:{...TT_WAFFEN_KONSTANTE},...r}; }
      else if(r==null){ TT={...TT_KONSTANTE,waffen:{...TT_WAFFEN_KONSTANTE}}; }
      return vorher;
    },
    breakingEnde:()=>ttEnde&&{...ttEnde},
    breakingProtokoll:()=>ttProtokoll.map(e=>({...e})),
  }; }

