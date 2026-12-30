  // Wie schnell einer GERADE laeuft. Antritt traegt die ersten Sekunden, danach uebernimmt
  // das Endtempo. Darauf wirken: sein Rennplan, der Windschatten, seine Kraftreserve und
  // was ihm gerade zugestossen ist.
  function tempoVon(u){
    // JEDER HAT SEINE EIGENE ANFAHRT. Bisher hing die Phase an der Rennuhr: nach 3,2
    // Sekunden war ANTRITT fuer alle erledigt. In einer Staffel ist das falsch — der
    // Schlusslaeufer uebernimmt bei Sekunde neun aus dem Stand und muss selbst erst in
    // Fahrt kommen. Gemessen trug Spirit (das im Antritt sitzt) exakt 0 %, obwohl die
    // Matrix es mit 16 fuehrt.
    // ZEITFAHREN-STRECKE (28.11.): auf der langen Strecke traegt der Antritt dieselbe Wegstrecke (3,2 s x Faktor).
    const phase=Math.min(1,(rennT-(u.startT||0))/(zfStreckeF()!==1?3.2*zfStreckeF():3.2));
    const grund=u.ANTRITT*(1-phase)+u.ENDTEMPO*phase;
    // Der Plan: bis zum Angriffspunkt laeuft er verhalten, danach alles.
    const planT=laufAnteil(u)>=u.ab?1.0:u.tempo;
    // Ermuedung: wer wenig Stehvermoegen hat, verliert ab der Haelfte spuerbar.
    // ERMUEDUNG. Der Beiwert entscheidet, wie stark das Stehvermoegen die zweite
    // Haelfte bestimmt — und damit, wie viel Wille und Entschlossenheit tragen. In
    // Spurt lasen sie zusammen 55 %, wo die Matrix 29 sagt; der Kraftvorrat war nicht
    // die Ursache (mehr Reserve aenderte 59,6 auf 58,9), sondern diese Zeile.
    // DOPPELTER LAEUFER BEHAELT SEINE ERSCHOEPFUNG (Staffel unterbesetzt, s. `staffelBeinZiel` in
    // bauSpurt): `beineFertig` zaehlt die Beine, die er schon gelaufen ist. Ein zweites Bein
    // beginnt damit dort, wo das erste aufgehoert hat, und nicht frisch bei 0. Ohne Liste (jede
    // voll besetzte Staffel, jede andere Bahn) ist es die alte Zeile.
    const anteil=u.beineFertig?laufAnteil(u)+u.beineFertig:laufAnteil(u);
    // GANZE RUNDE (17.11.): ein Doppellaeufer (unterbesetzte Staffel, ab seinem zweiten Bein) faellt
    // tiefer als der Boden 0,60 -- eine zweite 400-m-Runde ohne Erholung. Ohne das war ein muede
    // zweimal laufender Bester nicht langsamer als der schwaechste Frische, und "mit fuenf statt sechs"
    // gewann wieder oefter (tests/staffel-unterbesetzt-doppellauf.test.ts). Jede andere Bahn und jeder
    // Laeufer mit einem Bein liest hier 0,60 wie bisher. 0,52 -> 0,45 mit dem Pod-Rezept des Review-
    // Nachtrags (17.11., docs/design/vier-teams-staffel-battlefield-17-11.md 2.7): sonst war "fuenf statt
    // sechs" im Pod-A/B im Mittel wieder minimal besser platziert (2,42 gegen 2,50).
    const muedBoden=(u.beineFertig&&BA().rundePuste)?BA().rundePuste.doppelMuedBoden:0.60;
    const mued=anteil>0.45?Math.max(muedBoden,1-(100-u.STEHEN)*(BA().muedGrad??0.00055)*(anteil-0.45)*100):1;
    const stolper=u.stolper>0?0.35:1;
    const sog=u.imSchatten?(zfRfSchattenAn()?1:SCHATTEN_TEMPO):1;   // R5: im Feld der Rundfahrt spart der Windschatten nur Kraft, kein Tempo
    // LEER heisst leer — aber nicht liegengeblieben. Wer seine Reserve verbraucht hat,
    // faellt zurueck und kommt nicht mehr heran.
    //
    // Der Faktor stand auf 0,66 und riss das Feld auf: der Letzte brauchte 21,0 s gegen
    // 8,4 s des Siegers, also Faktor 2,5. Ein Sprintfeld spreizt sich nie so weit — das
    // Modell hatte schlicht keinen BODEN. Mit 0,80 bleibt der Einbruch die Entscheidung
    // des Rennens, ohne dass ein Laeufer aus dem Bild faellt. Stehvermoegen federt ihn
    // zusaetzlich ab: wer zaeh ist, schleppt sich besser ins Ziel als einer, der es nicht
    // ist — genau das, wofuer der Wert da ist.
    // EINBRUCH ALS EINBRUCH (TT-P1/SP-P1, Opus-Konzeptreview 26.09.): `leerTempoBasis`
    // ersetzt die feste 0,74 nur dort, wo eine Bahn sie setzt (unten in time-trial/spurt) —
    // jede andere Bahn liest hier weiter exakt 0,74, bit-identisch zu vorher.
    const leer=u.leer?((BA().leerTempoBasis??0.74)+u.STEHEN*0.0012):1;
    // ANGESCHLAGEN. Wo es Nerven gibt, sind sie keine reine Schwelle: wer schon zweimal
    // im Wasser lag, geht die naechste Falle zaghafter an. Ohne das wirkte der Wille nur
    // im Moment des Ausscheidens — gemessen 8,9 % bei einem Matrixgewicht von 22.
    const nerv=(BA().nervenKosten&&u.nervenMax)?0.78+0.22*Math.max(0,u.nerven/u.nervenMax):1;
    // Ein Bahnwechsel kostet Tempo, solange er laeuft.
    const quer=u.wechsel>0?0.94:1;
    // GESPUER (Pp-Fix Time-Trial, 23.09.): streckenweiter Dexterity/Awareness-Kanal, s.
    // Kommentar bei `gespuerSkill` in BAHN_ART["time-trial"]. Gated auf `BA().gespuerSkill`
    // (nur time-trial setzt es) — jede andere Bahn liest hier `undefined`, `gespuer` bleibt
    // exakt 1, diese Zeile also bit-identisch zu vorher.
    const gespuerSkill=BA().gespuerSkill;
    const gespuer=gespuerSkill?1-(100-skillLesen(u,gespuerSkill))*(BA().gespuerGrad??0):1;
    return (BA().grundTempo+grund*BA().tempoSpanne)*planT*mued*stolper*sog*leer*nerv*quer
           // S-N2 (Spurt, QA-Schalter): an der Station kriecht er mit `u.kriechK` statt zu
           // stehen. Ohne Schalter ist kriechK undefined, (undefined||0) also 0 wie vorher.
           *kurvenFaktor(u)*(kontaktHaengerBremse(u)||(u.kraft>0?0.82:1))*(u.huerde>0?(u.kriechK||0):1)
           // GELAENDE + TAGESFORM (Zeitfahren, K5): fuer jede andere Bahn ist
           // gelaendeFaktor(u) immer 1 und u.formTag immer undefined (||1) — bit-
           // identisch, s. Kommentar bei gelaendeAn.
           *gelaendeFaktor(u)*zfAbsTempo(u)*(u.formTag||1)*gespuer
           // STAFFEL "MARKE UND ZUG" (B2): Haltung auf dem Bein. Ohne `u.haltung` (Schalter
           // aus, jede andere Bahn) steht hier exakt *1 — bit-identisch.
           *(u.haltung?zugFaktor(u):1)
           // GANZE RUNDE, PUSTE WIRKT (17.11., nur Staffel, s. BAHN_ART.staffel.rundePuste). Jede
           // andere Bahn liest hier `undefined` und multipliziert mit exakt 1 -- bit-identisch.
           *(BA().rundePuste?staffelRundeFade(u):1)
           // ZEITFAHREN-RUNDFAHRT R6 (61-12): Angriff, Mitgehen, Nachjagen, Schlusssprint; ausserhalb einer Feld-Etappe exakt *1
           *zfRfR6Tempo(u)
           // R7 (61-12): Tempo-Angleichung im Hauptfeld und Abloesung; ausserhalb einer Feld-Etappe exakt *1
           *zfRfR7Tempo(u)
           // ZURUFE (61-12b): ohne Regel exakt *1
           *zfZrTempo(u);
  }

  // ===================================================================================
  // RENNPLAN-ANSAGE — der Plan eines eigenen Laeufers, MITTEN IM RENNEN gewechselt.
  //
  // Das Gegenstueck zum Fokus-Doppeln im Basketball (#685): auf der Bahn gibt es keine
  // Verteidigung zu verschieben, aber es gibt die eine Entscheidung, die ein Rennen
  // ausmacht — WANN gehe ich? Bisher stand sie vor dem Start fest (planJeSlot) und lief
  // dann elf Sekunden lang von allein ab. Zuschauen heisst dabei: sehen, dass der Plan
  // nicht aufgeht, und nichts tun koennen.
  //
  // WARUM DAS FAST NICHTS KOSTET. Der Plan ist keine Zustandsmaschine, sondern reine
  // Zahlen: `tempo`, `sucht`, `ab`. tempoVon() (oben) und der Kraftverbrauch in
  // stepSpurt lesen sie JEDEN TICK neu. Ein Wechsel ist damit eine Zuweisung — kein
  // Nachrechnen, keine Umschaltphase, kein zweiter Codepfad neben dem, den die
  // KI-Aufstellung ohnehin nimmt.
  //
  // DER EINE STOLPERSTEIN IST `ab`. Das ist der ANGRIFFSPUNKT: eine Position im
  // Rennverlauf (0..1), ab der der Laeufer alles gibt (`planT = pos>=ab ? 1.0 : tempo`).
  // Er ist eine SCHWELLE, kein Ereignis — deshalb muss man beim Wechsel zwei Faelle
  // trennen, sonst wirkt der neue Plan rueckwaerts in die schon gelaufene Strecke:
  //
  //   1. Er ist noch NICHT angegangen (pos < ab). Dann gilt der neue Angriffspunkt
  //      unveraendert. Liegt er bereits hinter ihm, geht er JETZT los — das ist eine
  //      Entscheidung in diesem Moment, keine rueckwirkende: nachgezahlt wird nichts,
  //      weil `zehr` und `planT` je Tick aus den AKTUELLEN Werten entstehen. Genau das
  //      ist die Ansage "Schlusssprint, sofort".
  //   2. Er ist schon angegangen (pos >= ab). Dann darf ein Plan mit spaeterem
  //      Angriffspunkt den Antritt NICHT zurueckdrehen — man kann einen Sprint nicht
  //      ungeschehen machen. Der Angriffspunkt wird deshalb auf hoechstens die aktuelle
  //      Position geklemmt: der Laeufer bleibt vorn, uebernimmt aber `tempo`/`sucht` des
  //      neuen Plans fuer alles Weitere (im Sprint heisst das: er sucht wieder Sog und
  //      spart darin ein Drittel Reserve).
  //
  // KEIN KONTINGENT, KEINE ABKLINGZEIT. Der Preis steht schon in der Fiktion und ist
  // vollstaendig simuliert: ein falscher Plan verbrennt Reserve (`reserve`, s.
  // KRAFT_VON) und auf Takeshis Bahn zusaetzlich Nerven. Wer dreimal umdisponiert,
  // laeuft dreimal ueber seiner Schwelle und ist vor dem Ziel leer. Ein zweites
  // Kostenmodell obendrauf wuerde dieselbe Sache doppelt berechnen.
  //
  // GILT FUER ALLE FUENF BAHNEN. Jede fuehrt in BAHN_ART ihre eigenen drei Plaene, und
  // alle drei Felder werden vom gemeinsamen Motor gelesen — Spurt und Staffel nutzen
  // zusaetzlich `sucht` (Windschatten), Zeitfahren/Wand/Takeshi fuehren es mit 0. Die
  // Staffel ist der einzige Sonderfall, und er ist harmlos: dort laeuft je Mannschaft
  // nur einer (`u.aktiv`), die Wartenden stehen in ihrer Wechselzone. Eine Ansage an
  // einen Wartenden ist trotzdem sinnvoll — sie stellt seinen Abschnitt ein, bevor er
  // den Stab bekommt.
  const ANSAGE_NACHLEUCHTEN=1.4;   // Sekunden Rennzeit, die die Marke am Kopf nachleuchtet
  function planWechsel(u,planId){
    const p=(BA().plaene||{})[planId];
    if(!p||u.plan===planId)return false;
    const schonAngegangen=u.pos>=u.ab;
    u.plan=planId;
    u.tempo=p.tempo; u.sucht=p.sucht; u.label=p.label; u.text=p.text;
    u.ab=schonAngegangen?Math.min(p.ab,u.pos):p.ab;
    // VIERTES FELD (Gegencheck 3.11, nur Climbing setzt `rastUnter` je Plan): unveraendert
    // `undefined` fuer jede andere Bahn, liest sich am Griff als "nie rasten".
    u.rastUnter=p.rastUnter;
    u.ansagen=(u.ansagen||0)+1;
    u.ansageBei=rennT;               // nur fuer die Anzeige, s. zeichneSpurt
    return true;
  }

  // Gesamtfortschritt einer Seite ueber das GANZE Rennen (0..1) — dieselbe Zahl wie
  // die des aktiven Laeufers (`u.pos`, unveraendert von der Oval-Zeichnung oben),
  // oder 1, wenn die Mannschaft schon im Ziel ist. Nur lesend, fuer das Broadcast-
  // HUD (staffelZeitDelta unten) und dessen Verlaufspuffer.
  function gesamtfortschritt(seite){
    const a=LAEUFER.find(o=>o.seite===seite&&o.aktiv);
    if(a)return a.pos;
    const team=LAEUFER.filter(o=>o.seite===seite);
    return team.length&&team.every(o=>o.fertig!=null)?1:0;
  }
  // LIVE-ZEIT-DELTA (Recherche-Dokument Abschnitt 4.2): dieselbe Fortschritt-Zeit-
  // Interpolation, mit der Radsport-/Zeitfahren-Uebertragungen den Rueckstand zum
  // Fuehrenden einblenden. Sucht in `fortschrittVerlauf` der FUEHRENDEN Seite den
  // Zeitpunkt, an dem sie beim Fortschritt der ZURUECKLIEGENDEN Seite stand, und
  // vergleicht ihn mit der aktuellen Rennzeit. Laeuft jeden Frame neu, springt nie,
  // konvergiert am Ziel exakt auf den echten Zieleinlauf-Abstand (beide Groessen
  // sind dieselbe Messung, einmal geschaetzt, einmal final). Liest nur `rennT`/
  // `u.pos`/den Verlaufspuffer — schreibt nichts, aendert nichts an wert()/rho.
  function staffelZeitDelta(){
    const p0=gesamtfortschritt(0), p1=gesamtfortschritt(1);
    const fuehrend=p0>=p1?0:1, pH=fuehrend===0?p1:p0;
    const buf=fortschrittVerlauf[fuehrend];
    const i=buf.findIndex(pt=>pt.p>=pH);
    if(i<=0)return {seite:fuehrend, delta:0, unklar:true};  // noch keine Vergleichsbasis
    const a=buf[i-1], b=buf[i];
    const frac=(pH-a.p)/((b.p-a.p)||1);
    const zeitFuehrendBeiPH=a.t+(b.t-a.t)*frac;
    return {seite:fuehrend, delta:Math.max(0,rennT-zeitFuehrendBeiPH), unklar:false};
  }

