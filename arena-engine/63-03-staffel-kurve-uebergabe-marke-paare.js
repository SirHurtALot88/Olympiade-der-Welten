  // ============================ DIE KURVE ============================
  // Chris' Auftrag woertlich: "dann support stats bei der staffel zb in
  // kurvengeschwindigkeit oder staffelstab uebergabe ueberleiten damit es nicht nur der
  // reine speed ist".
  //
  // WARUM DAS DIE STAFFEL BRAUCHT. Bis hierher war WENDIGKEIT in der Staffel praktisch
  // arbeitslos: zwei Bahnen, keine freie Spur, keine Huerden. Sie wirkte an genau EINER
  // Stelle — beim Aufraeumen nach einer verpatzten Uebergabe, also nur dann, wenn schon
  // etwas schiefgegangen war. Ein Wert, der nur im Schadensfall zaehlt, ist im Boxscore
  // unsichtbar.
  //
  // Jetzt hat jeder Abschnitt eine Kurve, und wer sie traegt, verliert dort weniger
  // Tempo. Das ist keine erfundene Regel: eine 4x400-Staffel laeuft ueberwiegend in der
  // Kurve, und der Unterschied zwischen einem guten und einem schlechten Kurvenlaeufer
  // ist eine der wenigen Groessen, die im Staffellauf ueberhaupt neben der reinen
  // Schnelligkeit steht.
  //
  // KURVE_ANTEIL sagt, welcher Teil eines Abschnitts Kurve ist; die Zahlen darunter, wie
  // viel Tempo sie kostet und wie viel davon Bahnarbeit zurueckholt. Alle drei sind
  // PLATZHALTER, bis die Bahn-Recherche eigene Zahlen liefert — sie stehen hier als
  // Struktur, nicht als eingemessene Groesse.
  // UEBERGABE. Der Zeitverlust im Wechsel, stufenlos aus dem Koennen beider Beteiligten.
  // Real trennt einen guten von einem mittelmaessigen Wechsel ungefaehr eine Zehntel-
  // sekunde; ein echter Patzer kostet ein Vielfaches davon. Alle fuenf Zahlen sind
  // PLATZHALTER, bis die Bahn-Recherche eigene liefert.
  const WECHSEL_MAX=0.42;          // Verlust bei Koennen 0
  const WECHSEL_K=0.0036;          // wieviel je Punkt Koennen zurueckkommt
  const WECHSEL_MIN=0.04;          // schneller als das geht kein Wechsel
  // K3 (staffel-modellierung-recherche-05-09.md, Teil 3.3): halbiert. 0,22 traf real
  // ~9% der Wechsel als Patzer; real fallen ~21% der Teams je Rennen aus (~4,5-4,6% je
  // Wechsel bei fuenf Wechseln) — 0,11 liegt in dieser Groessenordnung. Gemessen (E2b+PATZ):
  // rho je Spiel 0,906, kostet nichts an anderer Stelle.
  const WECHSEL_PATZER=0.11;       // Grundchance auf einen echten Patzer
  const WECHSEL_PATZER_K=0.0020;   // wieviel Koennen sie senkt
  const WECHSEL_ROBUST_K=0.0012;   // wieviel Verlaesslichkeit die Patzerchance senkt
  // ============ DIE UEBERGABE BEKOMMT EINE AUSFUEHRUNG (13.09.) ============
  // Chris, woertlich, nach dem ersten Live-Rennen: "und auch hier gilt spieler sollen ggf.
  // mal aufholen koennen usw und momentan ist es schon sehr sehr statiscch".
  //
  // NACHGEMESSEN, und er hat noch untertrieben. Ueber 200 Rennen mit 200 verschiedenen
  // Saaten (Sonde: Fuehrung an jeder der sechs Beingrenzen aus `etappenZeit` und
  // `wechselKonto` rekonstruiert):
  //
  //   * Die Wechselverluste waren ZEICHENGLEICH IDENTISCH ueber alle Saaten hinweg —
  //     Seite 0 bekam in JEDEM Rennen 0.166 / 0.278 / 0.332 / 0.254 / 0.260 Sim-Sekunden.
  //   * Fuehrungswechsel: in 100 % der Rennen exakt einer, immer an derselben Stelle.
  //     Wer nach Bein 1 fuehrte, gewann in 0,0 % der Rennen — nicht, weil es spannend
  //     waere, sondern weil ES IMMER DASSELBE RENNEN WAR.
  //   * Zielabstand: Median 1,05 Sim-s von 10,5, also zehn Prozent. Nie ein Fotofinish.
  //
  // ZWEI URSACHEN, beide hier:
  //
  //  1. `verlust` war eine REINE FUNKTION von TECHNIK. max(MIN, MAX - koennen*K) hat
  //     keinen Zufallsanteil. Zwei feste Kader ergaben damit fuenf feste Zahlen.
  //  2. Der Patzer, der das auffangen sollte, feuerte praktisch nie. Seine Chance ist
  //     max(0.01, 0.11 - koennen*0.0020 - verlaesslich*0.0012); bei den ueblichen Werten
  //     (koennen und verlaesslich je 40-55) wird der Ausdruck NEGATIV und faellt auf den
  //     Boden 0,01. Der Kommentar an WECHSEL_PATZER oben zielte auf 4,5-4,6 % je Wechsel
  //     — angekommen sind 1 %, weil der Boden die eigentliche Zahl ueberschrieb.
  //
  // WAS ECHTE STAFFELN SPANNEND MACHT, ist genau das, was hier fehlte: die AUSFUEHRUNG
  // der Uebergabe schwankt von Lauf zu Lauf, auch bei denselben zwei Laeufern. Der
  // Abnehmende startet auf seine Marke und muss auf Hoechsttempo sein, wenn der Stab
  // kommt; passt das Timing in der 30-m-Zone nicht, kostet es Zehntel, ohne dass jemand
  // etwas falsch gemacht haette (World Athletics, 30-m-Wechselzone seit 2018). Genau das
  // — und NICHT irgendein erfundener Zusatzmechanismus — kommt jetzt dazu:
  //
  //   verlust = Grundwert(TECHNIK) + Ausfuehrungsstreuung + ggf. Patzer
  //
  // Die Streuung ist DREIECKSFOERMIG ((rr()+rr())-1 statt 2*rr()-1): kleine Abweichungen
  // sind haeufig, grosse selten — dieselbe Form, die eine echte Uebergabe hat. Ihre
  // BREITE sinkt mit dem Koennen, gute Paare liefern also verlaesslicher ab. Damit bleibt
  // die Rangtreue am Koennen haengen und nicht am Wurf.
  //
  // WIE BREIT, NACHGEMESSEN STATT GERATEN. Ein erster Anlauf mit 0,24/0,0022/0,06 kostete
  // an Rangtreue NICHTS (rho je Spiel 0,915 -> 0,918, bei einer Kader-Spannweite von
  // 0,099 — also nicht von Null unterscheidbar), bewegte aber auch nur wenig: die Zahl
  // VERSCHIEDENER Rennausgaenge stieg von 27 auf 60 je 200 Saaten. Weil die Rangtreue so
  // viel Luft hat (Schranke 0,80, gemessen 0,92), ist die Streuung danach fast verdoppelt
  // worden — die Messung unten in der PR-Beschreibung zeigt, was das bringt und was es
  // kostet. Mehr geht bewusst nicht: die Uebergabe soll ein Wettkampf sein, kein Wuerfeln.
  const WECHSEL_STREU_MAX=0.40;    // Streubreite bei Koennen 0 (Sim-Sekunden, +/-)
  const WECHSEL_STREU_K=0.0035;    // wieviel Koennen sie einengt
  const WECHSEL_STREU_MIN=0.10;    // enger wird auch ein Weltklasse-Paar nicht
  // PATZERBODEN statt 0,01: die Zahl, die der Kommentar an WECHSEL_PATZER immer gemeint
  // hat (4,5 % je Wechsel, real ~21 % der Teams je Rennen). Bei zehn Uebergaben je Rennen
  // sieht damit rund ein Drittel der Rennen einen echten Patzer statt einem von zehn.
  const WECHSEL_PATZER_MIN=0.045;
  // ...UND ER KOSTET WENIGER. 0,9 Sim-s waren 13 reale Sekunden auf ein Rennen von 154 —
  // 8,6 % der Gesamtzeit. Ein wirklich verpatzter Wechsel kostet real eher 0,5 bis 1,0 s
  // auf 38 s eines 4x100, also 1,3 bis 2,6 %. 0,34 Sim-s sind 5 reale Sekunden = 3,2 %,
  // in derselben Groessenordnung. Der Patzer wird damit HAEUFIGER UND KLEINER — er
  // entscheidet ein enges Rennen, statt es als seltener Totalausfall zu erschlagen.
  const WECHSEL_PATZER_KOSTEN=0.34;
  const SPITZE_ZUG=0.0038;         // wieviel WUCHT die Fuehrungsarbeit verbilligt (Staffel)
  // =====================================================================================
  // STAFFEL "MARKE UND ZUG" — Paket O2 (docs/design/staffel-nachtkonzept-03-10.md, Chris'
  // Freigabe "Ja, O2", Traeger 0,5*WUCHT+0,5*TECHNIK, FLIEG_MAX 0,24). Klasse B.
  //
  // HINTER EINEM SCHALTER, STANDARD AUS (Muster `sandsackVorschauAktiv`, Gewichtheben-
  // Sandsack-Finale): `staffelMarkeZug.aktiv` setzt ausschliesslich der QA-Einstieg
  // window.__arena.staffelMarkeZug(). Solange er aus ist, bekommt kein Laeufer `u.haltung`/
  // `u.marke` (staffelHaltungenSetzen() laeuft nicht), und JEDE neue Zeile unten haengt an
  // genau diesen beiden Feldern — tempoVon() multipliziert mit exakt 1, der Wechselzweig
  // laeuft Zeichen fuer Zeichen den alten Weg, kein zusaetzlicher rr()-Zug. Der
  // Isolationsnachweis ist dadurch strukturell, nicht nur gemessen.
  //
  // EINE HALTUNG JE LAEUFER, ZWEI STELLEN (Konzept 3.1): im WECHSEL ist sie die Anlaufmarke
  // des Nehmers (`u.marke`, B1), auf dem BEIN das Tempo (`u.haltung`, B2). Beide sind eigene
  // Felder, weil die Persoenlichkeitstabelle (B3, Konzept 3.4) sie je Persoenlichkeit
  // getrennt setzt (ein Bollwerk laeuft Normal, sichert aber die Uebergabe ab).
  //
  // B1 MARKE: Gewinn/Streuung/Patzer-Multiplikatoren aus Konzept 3.2 (Opus 26.09.).
  const STAFFEL_MARKE={
    absichern:{g:0.6, s:0.7, p:0.5, label:"kurze Marke"},
    normal:   {g:1.0, s:1.0, p:1.0, label:"normale Marke"},
    angreifen:{g:1.4, s:1.3, p:2.0, label:"weite Marke"}
  };
  // B2 ZUG: +5 % bis 45 % des Beins, danach ein linearer Fade, den der Traeger
  // (0,5*WUCHT+0,5*TECHNIK, "Zug und Uebersicht") abfedert; Boden 0,80. Absichern laeuft
  // gleichmaessig 1,2 % unter Normal (Konzept 3.3).
  //
  // ZUG_FADE IST AM MOTOR KALIBRIERT, NICHT AUS DEM KONZEPT UEBERNOMMEN. Das Konzept nennt
  // 0,00004 und verspricht damit einen Break-even bei traeger ~65. Nachgerechnet traegt das
  // nicht: bei 0,00004 liegt der Break-even (Angriff gleich schnell wie Normal) unter
  // traeger 30 — der Angriff waere fuer fast jeden Kaderlaeufer ein Gewinn, also genau der
  // "Knopf, der immer besser ist" (Designregel 3), nur umgekehrt zu Konzept 5.2. Der Motor
  // misst die Beinzeit mit echter Ermuedung (`mued` faellt bei STEHEN 50 schon ab ~60 % des
  // Beins auf den Boden 0,60), dadurch wiegt die zweite Beinhaelfte zeitlich doppelt. Der
  // Wert unten ist mit window.__arena.staffelZugProbe() auf den Kaderprofilen der
  // Kaderfamilie (480 Beine, n=8 je Paarung) so gesetzt, dass der Break-even bei traeger
  // 62,9 liegt (Kalibrierziel 5.2, "60-65"): ab traeger 65 traegt der Angriff in 100 % der
  // Beine (+11 bis +41 ms), unter 55 in 0 % (-24 bis -115 ms). 0,00009 lag bei 71,6.
  // Tabelle in docs/design/stand-aller-disziplinen.md (Sechzehnter Nachtrag, 04.10.).
  const ZUG_PLUS=0.05, ZUG_AB=0.45, ZUG_BODEN=0.80, ZUG_ABSICHERN=0.012;
  const ZUG_FADE=0.000068;
  // FLIEG_MAX 0,24 (Konzept 6/8.7, Kompromiss) steht als Schalterfeld `staffelMarkeZug.
  // fliegMax` (Deklaration weiter oben bei staffelAktivVorher, vor bauSpurt()), damit die
  // QA-Sonde `fliegMax:0` den Designregel-1-Nachweis fahren kann ("alle Normal ohne
  // fliegenden Gewinn" muss bit-identisch zu heute messen).
  const staffelTraeger=(u)=>0.5*(u.WUCHT||0)+0.5*(u.TECHNIK||0);
  // Tempofaktor der Haltung auf dem Bein. Ohne `u.haltung` (Schalter aus) und bei "normal"
  // exakt 1 — tempoVon() bleibt damit bit-identisch.
  function zugFaktor(u){
    if(u.haltung==="angreifen"){
      const a=laufAnteil(u);
      if(a<ZUG_AB)return 1+ZUG_PLUS;
      return Math.max(ZUG_BODEN,1+ZUG_PLUS-(100-staffelTraeger(u))*ZUG_FADE*(a-ZUG_AB)*100);
    }
    if(u.haltung==="absichern")return 1-ZUG_ABSICHERN;
    return 1;
  }
  // B3 STUFE 1 — DIE AUTOMATIK AUS DER PERSOENLICHKEIT (Konzept 3.4), Muster
  // sandsackPersoenlichkeit(): deterministisch aus `u.pers` (persOf, dieselbe leitePers()-
  // Herleitung aus Klasse/Rasse/Unterklasse/Traits, die Arena und Sandsack-Finale lesen) und
  // den Laeuferwerten, KEIN rr(), keine Oberflaeche. KI und Mensch bekommen dieselbe Regel.
  // Die Tabelle steht je Persoenlichkeit mit ihrem PERSZIEL/PERSDEF-Kanal:
  //   draufgaenger (speer, wild)          Bein Angreifen        Marke Angreifen
  //   duellant     (bedrohung)            Bein Normal           Marke Normal
  //   opportunist  (schwach)              Angreifen nur bei traeger>=65 (er rechnet), Marke Normal
  //   bollwerk     (naechster, vorsichtig) Bein Normal          Marke Absichern bei Paar-TECHNIK<50
  //   beschuetzer  (schild, defensiv)     Bein Absichern        Marke Absichern
  //   schleicher   (hinten)               Bein Normal           Marke Normal
  // DUELLANT BEWUSST OHNE DIE BEDINGTE HALTUNG ("Angreifen, wenn die Seite beim Beinstart
  // hinten liegt"): das ist Option O3 (bedingter Schlussmann) und war NICHT Teil der
  // Freigabe ("nur O2"). Ohne O3 laeuft er Normal.
  // KADER-REGEL UEBER DER PERSOENLICHKEIT (Konzept 3.4): ein Paar mit TECHNIK-Schnitt unter
  // 45 sichert immer ab, eine weite Marke braucht mindestens 55 — der Draufgaenger mit
  // Butterfingern bekommt keine weite Marke.
  // Bein 1 (Index 0) laeuft aus dem Block: keine Marke (`u.marke` bleibt null).
  const STAFFEL_PERS_HALTUNG={
    draufgaenger:{bein:"angreifen", marke:"angreifen"},
    duellant:    {bein:"normal",    marke:"normal"},
    opportunist: {bein:"rechnet",   marke:"normal"},
    bollwerk:    {bein:"normal",    marke:"vorsicht50"},
    beschuetzer: {bein:"absichern", marke:"absichern"},
    schleicher:  {bein:"normal",    marke:"normal"}
  };
  const STAFFEL_ZUG_RECHNET=65, STAFFEL_MARKE_SCHARF_AB=55, STAFFEL_MARKE_SICHER_UNTER=45;
  // Deterministischer Namens-Hash fuer die QA-Variante "zufall" (Konzept 7.3, "Hash aus dem
  // Namen, wie im Modell") — nur in der Sonde erreichbar.
  const staffelNamensHash=(s)=>{ let h=2166136261; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; };
  function staffelHaltungenSetzen(){
    const modus=staffelMarkeZug.modus||"ki";
    const HALT=["absichern","normal","angreifen"];
    for(const u of LAEUFER){
      const geber=u.bein>0?LAEUFER.find(o=>o.seite===u.seite&&o.bein===u.bein-1):null;
      const paarTechnik=geber?(geber.TECHNIK+u.TECHNIK)/2:null;
      let bein="normal", marke="normal";
      if(modus==="ki"||modus==="kader"){
        if(modus==="kader"){
          // Die im Modell gemessene reine Kader-Regel (Konzept 5.3 "KI-Vorgabe"): Angreifen
          // bei traeger>=65, Absichern bei Paar-TECHNIK<45 — als Vergleichsvariante.
          const h=staffelTraeger(u)>=STAFFEL_ZUG_RECHNET?"angreifen":"normal";
          bein=h; marke=h;
        } else {
          const t=STAFFEL_PERS_HALTUNG[u.pers]||STAFFEL_PERS_HALTUNG.duellant;
          bein=t.bein==="rechnet"?(staffelTraeger(u)>=STAFFEL_ZUG_RECHNET?"angreifen":"normal"):t.bein;
          marke=t.marke==="vorsicht50"?(paarTechnik!=null&&paarTechnik<50?"absichern":"normal"):t.marke;
        }
        if(paarTechnik!=null){
          if(paarTechnik<STAFFEL_MARKE_SICHER_UNTER)marke="absichern";
          else if(marke==="angreifen"&&paarTechnik<STAFFEL_MARKE_SCHARF_AB)marke="normal";
        }
      } else if(modus==="zufall"){
        const h=staffelNamensHash(u.n);
        bein=HALT[h%3]; marke=HALT[Math.floor(h/3)%3];
      } else if(HALT.includes(modus)){
        bein=modus; marke=modus;
      }
      u.haltung=bein;
      u.marke=geber?marke:null;
      u.zugBilanz=0; u.zugErgebnis=null; u.zugEingebrochen=false;
      u.wechselNetto=null; u.wechselGewinn=null; u.wechselPatzer=false;
    }
  }
  // =====================================================================================
  // STAFFEL O7 "EINGESPIELTE PAARE" (docs/design/fable-ideen-bahn-30-09.md 4.1, eingeordnet als
  // O7 in staffel-nachtkonzept-03-10.md; Chris' Freigabe 11.10.: "Ja, bauen"). Klasse S.
  //
  // Ein Geber/Nehmer-Paar mit gemeinsamer Staffel-Geschichte (Zaehler im Spielstand, gepflegt in
  // lib/season/staffel-wechsel-paar-bonus-service.ts) bekommt im WECHSEL zwei Dinge:
  //   1. einen kleinen Bonus auf Q (drei Stufen 0,03/0,06/0,10 nach 1/2/3+ gemeinsamen Spielen —
  //      die Stufen leben in der TS-Schicht, der Motor bekommt nur den fertigen Wert ueber die
  //      Aufstellung und klemmt ihn auf STAFFEL_PAAR_BONUS_MAX),
  //   2. ab "eingespielt" (drei gemeinsame Spiele) eine etwas engere Ausfuehrungsstreuung.
  // Beides am NEHMER (`naechster`), weil Q dort berechnet wird. Der Gewinn landet wie jeder
  // Wechsel haelftig auf beiden Konten (wechselKonto) — symmetrisch, wie Fable 4.1 es verlangt,
  // und er geht in Q, nicht in die Etappe.
  //
  // KEIN ZUSAETZLICHER rr()-ZUG: der Bonus ist ein Summand im bestehenden Q, die Daempfung ein
  // Faktor auf die bestehende Streubreite — gleiche Zahl und Reihenfolge der Wuerfe, mit oder ohne
  // Paar. Ohne Paar-Felder liefert staffelPaarVon() null, und beide Stellen rechnen Zeichen fuer
  // Zeichen die alte Formel (strukturelle Isolation, gemessen bit-identisch: PR-Beschreibung).
  //
  // GEBER-PRUEFUNG: der Bonus gilt nur, wenn der TATSAECHLICHE Geber der ist, den die Aufstellung
  // erwartet (`wechselPaarGeber`). Faellt ein gesetzter Laeufer aus dem Arena-Kader (fehlender
  // Attributbogen), ruecken die Beine auf und andere tauschen den Stab — dann verfaellt der Bonus
  // des Nehmers, statt auf ein fremdes Paar zu wandern.
  const STAFFEL_PAAR_BONUS_MAX=0.10;        // Obergrenze auf Q (Fable 4.1: "bis zu +0,10")
  const STAFFEL_PAAR_STREU_DAEMPFUNG=0.90;  // Streubreite eines eingespielten Paares: x0,90
  function staffelPaarVon(geber,nehmer){
    if(!(nehmer.wechselPaarBonus>0)||!nehmer.wechselPaarGeber||nehmer.wechselPaarGeber!==geber.n)return null;
    return {bonus:Math.min(STAFFEL_PAAR_BONUS_MAX,nehmer.wechselPaarBonus), eingespielt:!!nehmer.wechselPaarEingespielt};
  }
  // MESS-SONDE (Schalter `staffelPaarSonde`, Standard null — im Spiel nie gesetzt). Die kaderfeste
  // Messung (disziplinProbe/einflussVon) stellt keine Staffel auf, kennt also keine Paar-Geschichte;
  // ohne diese Sonde liesse sich der Bonus nicht gegen rho/Pp abnehmen. Sie setzt jedem Nehmer OHNE
  // Bonus aus der Aufstellung einen, nach `modus`:
  //   "zufall"  gemeinsame Spiele 0..3 gleichverteilt aus einem Hash der beiden NAMEN — fest je
  //             Paar ueber alle Saaten (wie ein Spielstand), aber UNABHAENGIG vom Koennen. Das ist
  //             der vorsichtige Fall: ein Bonus, der mit dem Koennen korreliert (Fable: "gute
  //             Wechsler bleiben oefter zusammen"), haette rho eher geholfen.
  //   "alle"    jedes Paar eingespielt (oberste Stufe + Daempfung) — die Obergrenze der Wirkung.
  //   "stufe"   jedes Paar mit genau `spiele` (0..3) gemeinsamen Spielen.
  // `stufen` (optional, vier Werte) ersetzt die Standardstufen; Standard = STAFFEL_PAAR_BONUS_STUFEN
  // der TS-Schicht. Kein rr(), nur Felder am Laeufer, die auch das Aufstellungs-Rohr setzen wuerde.
  const STAFFEL_PAAR_SONDE_STUFEN=[0,0.03,0.06,0.10];
  function staffelPaarSondeSetzen(){
    const o=staffelPaarSonde||{};
    const stufen=Array.isArray(o.stufen)&&o.stufen.length===4?o.stufen.map(Number):STAFFEL_PAAR_SONDE_STUFEN;
    for(const u of LAEUFER){
      if(!(u.bein>0)||u.wechselPaarBonus>0)continue;
      const geber=LAEUFER.find(x=>x.seite===u.seite&&x.bein===u.bein-1);
      if(!geber)continue;
      const spiele=o.modus==="alle"?3
        :o.modus==="stufe"?Math.max(0,Math.min(3,Math.floor(Number(o.spiele)||0)))
        :staffelNamensHash(geber.n+">"+u.n)%4;
      const bonus=stufen[spiele]||0;
      if(!(bonus>0))continue;
      u.wechselPaarBonus=bonus; u.wechselPaarGeber=geber.n; u.wechselPaarEingespielt=spiele>=3;
    }
  }

  // PHASE 2 SCHRITT 2 (06.12.): aus setz() in bauSpurt() gezogen (nach Puste/Nerven, vor staffelPlanNachPuste()), Aufruf dort als
  // `if(art.staffel)staffelBeinSetzen(L,p,d,idx,seite,staffelBeine,seitenListen);`. Kein rr().
  function staffelBeinSetzen(L,p,d,idx,seite,staffelBeine,seitenListen){
    // STAFFEL: jeder bekommt seinen Abschnitt und wartet dort. Nur der Startlaeufer ist
    // von Anfang an unterwegs; die uebrigen stehen sichtbar in ihrer Wechselzone, was
    // genau das ist, was man bei einer Staffel sieht.
    const nb=staffelBeine[seite];   // s. `staffelBeine` oben — die echte Beinzahl DIESER Seite
    L.bein=idx; L.beinVon=idx/nb; L.beinBis=(idx+1)/nb;
    L.pos=L.beinVon; L.aktiv=(idx===0); L.bahn=seite; L.bahnZ=seite; L.startT=0;
    L.beineGesamt=nb;
    // UNTERBESETZT (s. `staffelBeinZiel` oben): Laeufer idx laeuft die Beine idx, idx+m,
    // idx+2m, ... Nur dann bekommt er die Liste; bei voller Besetzung bleibt sie weg, und
    // jede Stelle in stepSpurt/tempoVon rechnet wie vorher.
    const m=seitenListen[seite].length;
    if(m<nb){
      L.beineListe=[]; for(let b=idx;b<nb;b+=m)L.beineListe.push(b);
      L.beineIdx=0; L.beineFertig=0; L.wechselVerlustBisher=0; L.zusatzZeiten=[];
    }
    // STAFFEL O7 "EINGESPIELTE PAARE": der Paar-Bonus des NEHMERS aus der Aufstellung (s.
    // Parser bei echterKader.aufstellung). Ohne die Felder bekommt der Laeufer keines der
    // drei — staffelPaarVon() im WECHSEL-Block liefert dann null, die Formel ist die alte.
    const pl=place[p.n];
    if(pl&&pl.d===d&&pl.wechselPaarBonus>0&&pl.wechselPaarGeber){
      L.wechselPaarBonus=pl.wechselPaarBonus; L.wechselPaarGeber=pl.wechselPaarGeber;
      L.wechselPaarEingespielt=!!pl.wechselPaarEingespielt;
    }
  }

  // PHASE 2 SCHRITT 2 (06.12.): aus setz() in bauSpurt() gezogen (direkt nach spurtWerte()), Aufruf dort als
  // `if(art.staffel)staffelMengeAusEignung(w,p,d,engP,breitP);` -- skaliert die Sub-Skills in `w` an Ort und Stelle. Kein rr().
  function staffelMengeAusEignung(w,p,d,engP,breitP){
    // STAFFEL: MENGE AUS DER EIGNUNG, FORM AUS DEM REZEPT (wie aufEignung in der Arena).
    // Uebertragen aus docs/design/staffel-modellierung-recherche-05-09.md, Teil 3.1 (K1):
    // gemessen an Kopien kaderfest 0,681 -> 0,858 (rho je Spiel), NUR fuer die Staffel
    // gegated (art.staffel) — Spurt/Zeitfahren behalten ihre alte Kopplung "Rezept gibt
    // Form UND Menge, Eignung nur Anzeige" unveraendert, das ist eine offene Frage an
    // Chris (Bericht Teil 6, Frage 1), nicht Teil dieser Aenderung.
    const eigW=(p.d[d]!=null?p.d[d]:gewichtet(p.a,BASIS_JE_DISC[d]||{}))+engP+breitP+eigHebung(p,d)+eigMutator(p,d);
    // PP-KALIBRIERUNG (Task #40, 02.10.): `m` war 0,73*ANTRITT+0,27*ENDTEMPO, also nur
    // Speed/Spirit/Stamina/Will (ANTRITT/ENDTEMPO lesen kein Awareness/Dexterity/
    // Charisma/Determination/Health). Gemessen (messe-arena-einfluss.mjs staffel 48, zwei
    // Saatstroeme) stand die Abweichung zur Matrix bei 61,9 Pp: Speed (Matrix 24) kam
    // nur auf 8,9 %, Spirit (Matrix 16) auf 3,5 % — beide sitzen SOWOHL im Zaehler
    // (eigW, ueber die Matrix) ALS AUCH im Nenner (m, ueber ANTRITT/ENDTEMPO) und damit
    // kuerzt sich ihr Einfluss auf f=eigW/m grossteils weg. Awareness/Dexterity/
    // Charisma/Determination/Health sitzen NUR im Zaehler (ueber TECHNIK/WENDIGKEIT/
    // STEHEN/ROBUST) und wurden dadurch ungedaempft durchgereicht: Awareness mass
    // 21,2 % gegen Matrix 12, Dexterity 15,8 % gegen 8, Determination 10,4 % gegen 4.
    //
    // FIX: `m` jetzt wie bei Takeshi/Climbing (`art.mengeAusEignung` unten) das
    // GLEICHGEWICHTETE Mittel ALLER sieben Sub-Skills statt nur der zwei Tempo-Werte —
    // dann sitzt jedes Attribut, das in irgendeinem Sub-Skill vorkommt, auch im Nenner.
    // Gemessen (messe-arena-einfluss.mjs staffel 48, zwei Saatstroeme, s. PR-
    // Beschreibung): 37,7/41,1 Pp (vorher 61,9/61,9) bei rho/Spiel weiterhin > 0,80
    // (0,893/0,895 kaderfest gegen Basis 0,898/0,888) — eine deutliche Verbesserung,
    // aber NICHT das Ziel <=25.
    //
    // WEITERE VERSUCHE (dokumentiert, nicht gewaehlt, s. PR-Beschreibung fuer die
    // vollstaendigen Messwerte): (a) ein per kleinsten-Quadraten GEWICHTETES statt
    // gleichgewichtetes Mittel der sieben Sub-Skills — verschlechterte auf 47-50 Pp,
    // weil `m`s eigene Attribut-Zusammensetzung kein guter Stellvertreter fuer den
    // tatsaechlich simulierten Einfluss ist; (b) Speed aus WENDIGKEIT/WUCHT entfernen
    // (Entflechtung von ANTRITT/ENDTEMPO) — verschlechterte auf 49-50 Pp, weil es Speeds
    // Praesenz im Nenner SENKT statt hebt und die Daempfung damit schwaecht statt
    // staerkt; (c) Rezept-Anteile direkt umschichten (Speed/Stamina runter, Awareness/
    // Dexterity/Charisma/Health rauf, innerhalb derselben Sub-Skills) — 42 Pp, ebenfalls
    // schlechter, UND gegenlaeufig zur Richtung der Verschiebung (Dexterity/Charisma
    // sanken trotz hoeherem Rezeptanteil). Der gemeinsame Befund: TECHNIK/WENDIGKEIT
    // wirken ueber den Schnitt ZWEIER Laeufer und nur an ihren eigenen ein bis zwei von
    // fuenf Wechseln/Kurven — eine strukturelle Verduennung, die keine Rezept- oder
    // Nenner-Umschichtung innerhalb der bestehenden Kanaele auflösen kann; eine echte
    // Schliessung auf <=25 braucht entweder eine groessere Mechanik-Aenderung (ausserhalb
    // dieser Klasse-A-Runde) oder eine eigene Messung der WECHSEL_*/KURVE_*-Konstanten
    // (als "PLATZHALTER" markiert, s. oben), die diese Runde nicht mehr geschafft hat.
    //
    // Eigenes `if`, nicht `art.mengeAusEignung` selbst (das bleibt allein Takeshi/
    // Climbing vorbehalten) — Spurt/Zeitfahren/Climbing/Takeshi bleiben dadurch
    // unberuehrt, bit-identisch bestaetigt (`miss-alle-disziplinen.mjs 24 spurt
    // time-trial takeshis-castle climbing` vor/nach, s. PR-Beschreibung).
    const ks=Object.keys(w); const m=ks.reduce((s,k)=>s+w[k],0)/ks.length;
    const f=m>0?eigW/m:1;
    for(const k in w)w[k]=Math.round(Math.max(1,Math.min(100,w[k]*f)));
  }
