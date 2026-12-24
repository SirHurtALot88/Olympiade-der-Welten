  // =====================================================================================
  // SANDSACK-FINALE — Paket 1 (03.10., docs/design/gewichtheben-sandsack-rennen-opus-
  // konzept-03-10.md, Chris' Freigabe "1 ja / 2 3 Stationen / 3 Fable-Koexistenz / 4
  // Lastenplan nach Traits"). Siebter Mannschaftspunkt NACH den sechs Hantel-Duellen.
  //
  // BAUREGEL (Abschnitt 7.1 des Konzepts, fuer die Bit-Identitaet der Hantel): diese ganze
  // Sektion liest NUR u.LAST/u.TECHNIK/u.NERVEN/u.ANSAGE/u.ERHOLUNG (die laengst VOR
  // baueHebenDuelle() auf TEILNEHMER stehen, s. setz() oben) und schreibt NIE in u.summe,
  // u.zweikampf, u.runden, u.duellGewonnen, u.tagesmax, ansage[] oder buehneQueue. Neue
  // Felder sind ausschliesslich u.lastKg/u.lastSaecke/u.lastRutscher/u.lastPausen/
  // u.lastDoppelt (additiv, wie u.kuehneVersuche es fuer den kuehnen Versuch ist) und das
  // eigene Objekt LASTEN_FINALE. `seiten`/`duelle(s)` in spieleBuehneHeben() bleiben in
  // diesem Paket UNVERAENDERT — das Verdrahten des Finalpunkts in die Arena-Tabelle (Opus
  // 10, Schritt 3 "erst dann seiten in die Arena-Wertung") ist bewusst ZURUECKGESTELLT,
  // bis die Praesentation (Paket 2) existiert; vorher eine Tabellenwirkung ohne sichtbares
  // Rennen zu verdrahten waere eine neue, aus Chris' vier Antworten nicht ableitbare
  // Spielablauf-Aenderung (s. PR-Beschreibung, "Offene Frage").
  //
  // DREI STATIONEN (Chris, 03.10., Antwort 2), Gewichte/Strecken aus Opus 4.1. `label` ist
  // der mechanische Name, `fableLabel` die Fable-Praesentationsbezeichnung (Depot/Steg/
  // Rampe & Silo, docs/design/gewichtheben-sandsack-rennen-fable-praesentation-03-10.md
  // Abschnitt 2.2) — reines Flavour-Text-Feld fuer Paket 2, OHNE jede mechanische Wirkung
  // (Auftrag: "Fable-Namen nur als Label/Flavour-Text, Opus-Formeln als mechanische
  // Wahrheit").
  const SANDSACK_STATIONEN=[
    {id:"hof",       label:"Der Hof",       fableLabel:"Depot",        saecke:[15,20,25,30,35,40], d:24, steig:1,   kante:false, doppelnErlaubt:true},
    {id:"rampe",     label:"Die Rampe",     fableLabel:"Steg",         saecke:[30,40,50,60,70],    d:16, steig:1.3, kante:false, doppelnErlaubt:true},
    {id:"ladekante", label:"Die Ladekante", fableLabel:"Rampe & Silo", saecke:[60,75,90,105],      d:8,  steig:1,   kante:true,  doppelnErlaubt:false}
  ];
  const SANDSACK_SAECKE_GESAMT=SANDSACK_STATIONEN.reduce((s,st)=>s+st.saecke.length,0); // 15
  // sichere Traglast K = 30 + 1,2*LAST (Opus 4.1). Paket-1b-Kalibrierrunde (04.10., Task #60,
  // docs/design/gewichtheben-sandsack-finale-paket1b-kalibrierung-04-10.md): K_LAST auf 1,3
  // angehoben (Hebel A dort) — der bei weitem wichtigste Pp-Hebel, misst aber rho-empfindlich
  // (nicht-monotone Reaktion auf Nachbarwerte, s. Dokument Abschnitt 2).
  const SANDSACK_K_BASIS=30, SANDSACK_K_LAST=1.3;
  // Wagnis-Flex (Opus 4.2): Kf = K*(1+0,012*(ANSAGE-50))
  const SANDSACK_WAGNIS_FLEX=0.012;
  // vLeer = 3,6 + 0,6*TECHNIK/100. Paket-1b: TECHNIK_K von 0,006 auf 0,003 halbiert (Hebel B,
  // s.o.) — behebt die dexterity/speed-Ueberzeichnung aus Paket 1 ohne rho zu schaden.
  const SANDSACK_VLEER_BASIS=3.6, SANDSACK_VLEER_TECHNIK_K=0.003;
  // Biss: nur oberhalb rf>0,7, dann 1+0,25*(NERVEN-50)/50
  const SANDSACK_BISS_SCHWELLE=0.7, SANDSACK_BISS_NERVEN_K=0.005;
  // vLast-Kurve
  const SANDSACK_VLAST_FAKTOR=0.85, SANDSACK_VLAST_EXPONENT=1.6, SANDSACK_VLAST_MIN=0.18;
  const SANDSACK_VLAST_ERMUEDUNG_K=0.35;     // (1-0,35*E/100) im Lasttempo
  const SANDSACK_RUECKWEG_ERMUEDUNG_K=0.25;  // (1-0,25*E/100) im Leertempo des Rueckwegs
  // Doppeln (Opus 4.3): (kg1+kg2)/Kf <= 0,40+0,005*(ANSAGE-50)
  const SANDSACK_DOPPELN_SCHWELLE=0.40, SANDSACK_DOPPELN_ANSAGE_K=0.005;
  // Erschoepfung (Opus 4.5). Paket-1b: ERMUEDUNG_K von 60 auf 130 angehoben (Hebel D, wichtigster
  // Einzelfund der Kalibrierrunde — verstaerkt LASTs Vorteil KUMULATIV ueber die 15 Saecke statt
  // nur je Sack). Ein scharfes lokales Optimum: 150/180 brechen rho stark ein (mehr Teams
  // erreichen das Zeitlimit, die Zeit-Rangordnung zerfaellt), 90/100 sind schwaecher als 130.
  const SANDSACK_ERMUEDUNG_K=130, SANDSACK_ERMUEDUNG_ERHOLUNG_BASIS=1.35, SANDSACK_ERMUEDUNG_ERHOLUNG_K=0.7;
  const SANDSACK_RUECKWEG_E_K=2;             // E -= 2*ERHOLUNG/100*d/20 auf dem Rueckweg
  const SANDSACK_RAST_E_BASIS=2, SANDSACK_RAST_E_ERHOLUNG_K=4; // E -= (2+4*ERHOLUNG/100) je Sekunde Ruhe (Staffel-Partner)
  // Pause (Opus 4.6)
  const SANDSACK_PAUSE_SCHWELLE_BASIS=50, SANDSACK_PAUSE_SCHWELLE_NERVEN_K=0.35, SANDSACK_PAUSE_ZIEL_ABSTAND=25;
  // Paket-1b: PAUSE_RATE_ERHOLUNG_K von 5 auf 9 angehoben (Hebel I) — daempft das durch die
  // hoehere Erschoepfungskurve eingefuehrte Pausen-Rauschen, letzter Schritt von rho 0,782 auf
  // 0,794. Werte darueber (10/13) bringen keinen weiteren Gewinn (Plateau bzw. Verschlechterung).
  const SANDSACK_PAUSE_RATE_BASIS=3, SANDSACK_PAUSE_RATE_ERHOLUNG_K=9;
  // Rutscher (Opus 4.7), Wahrscheinlichkeit auf [0,005; 0,45] gedeckelt
  const SANDSACK_RUTSCHER_BASIS=0.02, SANDSACK_RUTSCHER_RF_K=0.35, SANDSACK_RUTSCHER_RF_SCHWELLE=0.6;
  const SANDSACK_RUTSCHER_E_K=0.15, SANDSACK_RUTSCHER_TECHNIK_K=0.04;
  const SANDSACK_RUTSCHER_MIN=0.005, SANDSACK_RUTSCHER_MAX=0.45;
  const SANDSACK_RUTSCHER_ZEIT_BASIS=0.8, SANDSACK_RUTSCHER_ZEIT_R_K=0.8;
  const SANDSACK_RUTSCHER_NERVEN_BASIS=1.3, SANDSACK_RUTSCHER_NERVEN_K=0.6;
  const SANDSACK_RUTSCHER_E_ZUSCHLAG=4;
  // Wechsel (Opus 4.8) und Zeitlimit/Medley-Regel (Opus 4.4)
  const SANDSACK_WECHSEL_SEK=0.3;
  const SANDSACK_ZEITLIMIT=190;
  // Ladekante-Wuchtbonus (Opus 4.2, "auf die Ladekante wuchten"): 0,6 + FAKTOR*max(0,r-0,5).
  // Eigener, benannter Hebel (Paket 1b Kalibrierrunde) statt des Inline-Literals 1,5 — wirkt
  // NUR an Station C (schwerste Saecke, hoechstes rf) und damit gezielter auf LAST als eine
  // globale K_LAST-Aenderung, die alle drei Stationen gleichzeitig verschiebt.
  const SANDSACK_KANTE_WUCHT_BASIS=0.6, SANDSACK_KANTE_WUCHT_R_K=1.5;

  // -------------------------------------------------------------------------------------
  // TEAM-TAKTIK AUS PERSOENLICHKEIT (Chris' Antwort 4, 03.10.): KEIN neues Trait-System —
  // dieselben vier Kanaele, die PR #1133 im bestehenden PERSZIEL/PERSDEF-Bund fuer die
  // Arena schon nutzt (Zielneigung, Haltung, Zusammenhalt, Bindung). `leitePers(p)` ist
  // eine reine Funktion von Klasse/Rasse/Unterklasse/Traits (s. oben) — hier DIREKT auf
  // die ORIGINAL-Spielerobjekte (mine[i]/gegner[i], mit .c/.r/.sub/.tp/.tn) angewendet,
  // NICHT ueber das globale `persOf` (das haengt am zuletzt gesetzten SQUAD/OPP und ist
  // Arena-Zustand, den dieser Code nicht mitlesen soll — kein Shared-State-Lauf zwischen
  // Gewichtheben und der Arena).
  //
  // ABLEITUNGSREGEL (Designentscheidung dieses Pakets, dokumentiert statt stillschweigend
  // gewaehlt — s. PR-Beschreibung):
  //   - Zusammenhalt (PERSDEF[pk].z, Skala SK(ZUSAMMEN,.)) UND Bindung (PERSDEF[pk].b,
  //     Skala SK(BINDUNG,.)) sind die beiden direktesten Signale aus Chris' eigenem Satz
  //     ("ob sie besser zusammenarbeiten" = Zusammenhalt; "denken sie waeren besser als
  //     ihre Kollegen" = eine geringe BINDUNG/Verlaesslichkeit gegenueber dem Team, nicht
  //     Opportunismus im Kampf-Sinn, sondern derselbe Kanal uebertragen auf die Werkbank).
  //     Zusammen 70 % Gewicht (0,40/0,30), weil sie im Bestandssystem bereits GENAU
  //     "wie nah bleibt er bei der Mannschaft" (z) bzw. "wie verlaesslich/stetig" (b)
  //     bedeuten.
  //   - Zielneigung (PERSZIEL[pk]) traegt 20 %: "speer" (die gegnerische Spitze ALLEIN
  //     aufbrechen) und "bedrohung" (den Staerksten direkt herausfordern) sind
  //     Dominanz-/Alleingang-Signale; "schild" (fuer die eigenen Leute freiraeumen) und
  //     "hinten" (die unauffaellige Rand-Rolle) sind Team-Signale; "naechster"/"schwach"
  //     sind geometrisch/opportunistisch und werten neutral.
  //   - Haltung (PERSDEF[pk].h) traegt die restlichen 10 % als kleiner Zuschlag: "wild"/
  //     "offensiv" (ruecksichtslos, kaempft/traegt allein bis zum Ende) hebt den Ego-Wert
  //     leicht, "defensiv"/"vorsichtig" senkt ihn leicht.
  // Ergebnis: team=0 reiner Alleingang/Ego, team=1 reiner Mannschaftsspieler. Teamwert
  // ueber 0,60 -> Staffel-Neigung, unter 0,40 -> Anker-Neigung, dazwischen -> Stationen
  // (die ausgewogene Mitte). Die Schwellen sind bewusst symmetrisch um 0,5 und lassen eine
  // breite neutrale Zone fuer "Stationen" (Mehrwege-Leitlinie: ein Team ohne klare
  // Mannschafts- oder Ego-Schlagseite bekommt trotzdem einen eigenen, plausiblen Plan statt
  // eines erzwungenen Extrems).
  const SANDSACK_ZIEL_EGO={bedrohung:0.5, speer:1, schild:-1, hinten:-0.5, naechster:0, schwach:0};
  const SANDSACK_HALTUNG_EGO={defensiv:-1, vorsichtig:-0.5, ausgewogen:0, offensiv:0.5, wild:1};
  const SANDSACK_STAFFEL_SCHWELLE=0.60, SANDSACK_ANKER_SCHWELLE=0.40;
  function sandsackPersoenlichkeit(p){
    const pk=leitePers(p).key, def=PERSDEF[pk]||PERSDEF.duellant;
    const z=SK(ZUSAMMEN, def.z), b=SK(BINDUNG, def.b);
    const zielEgo=SANDSACK_ZIEL_EGO[PERSZIEL[pk]]||0;
    const haltungEgo=SANDSACK_HALTUNG_EGO[def.h]||0;
    const team=Math.max(0,Math.min(1, 0.40*z + 0.30*b + 0.20*(0.5-zielEgo/2) + 0.10*(0.5-haltungEgo/2)));
    return {pers:pk, team};
  }
  function sandsackLastenplan(spieler){
    const profile=spieler.map(p=>sandsackPersoenlichkeit(p));
    const mittel=profile.length?profile.reduce((s,x)=>s+x.team,0)/profile.length:0.5;
    const plan=mittel>=SANDSACK_STAFFEL_SCHWELLE?"staffel":(mittel<=SANDSACK_ANKER_SCHWELLE?"anker":"stationen");
    return {plan, mittel, profile};
  }

  // -------------------------------------------------------------------------------------
  // ROLLENVERTEILUNG INNERHALB DES GEWAEHLTEN PLANS. Chris' Antwort 4 entscheidet NUR den
  // PLAN per Persoenlichkeit — WER konkret welche Station traegt, ist davon unberuehrt und
  // bleibt eine kleine, dokumentierte Eignungs-Heuristik (kein Auftrag, hier ebenfalls
  // weg von Leistung zu geben; die Opus-846-Kombinationen-Suche aus Stufe 1 des
  // Konzeptpapiers ist durch die trait-gesteuerte Planwahl bereits ersetzt).
  //
  // ZWEI VERWORFENE FASSUNGEN VOR DIESER (Selbstverifikation dieses Pakets, s. PR-
  // Beschreibung): eine reine Sub-Skill-Gewichtung und ein 65/35-Mix aus `u.eig` und
  // Sub-Skills liessen beide wiederholt einen Spieler mit sehr niedrigem LAST (z.B. 22) an
  // der Ladekante (60-105 kg) landen, weil sein NERVEN/ERHOLUNG den Linearwert trotzdem
  // hob — `K=30+1,2*LAST` macht so jemanden an schweren Saecken katastrophal langsam
  // (r=kg/K bis ueber 1,8), was `scripts/miss-sandsack-finale.mjs` als vollstaendige
  // Favoriten-Umkehr in zwei von fuenf Paarungen zeigte (Team lief sogar ins Zeitlimit).
  // Ein LINEARER Blend aus Sub-Skills kann diese K-Kapazitaetsschwelle nicht abbilden, egal
  // wie die Gewichte stehen.
  //
  // FIX: keine Gewichte mehr raten — direkt die ECHTE Gang-Formel (sandsackGang, Opus 4.2)
  // fragen, wie lange DIESER Spieler fuer DIESE Station solo braeuchte (E=0, kein Rutscher-
  // Wurf — eine Schaetzung fuer die Zuteilung, nicht die eigentliche, variable Simulation
  // weiter unten). Das bildet die K-Schwelle automatisch korrekt ab UND erzeugt die von
  // Opus 6.3 gewollte Spezialisierung (Agile vorn, Kraft hinten) als Konsequenz der echten
  // Formel, nicht als zusaetzliche Handarbeit. Der Anker (Opus 5.1, woertlich "Der Beste
  // traegt jeden Sack") ist damit wer die geschaetzte GESAMTZEIT ueber alle drei Stationen
  // minimiert.
  const sandsackSchaetzStationszeit=(u,station)=>{
    let t=0; for(const kg of station.saecke)t+=sandsackGang(u,kg,station,0,1).dauer;
    return t;
  };
  const sandsackSchaetzGesamtzeit=(u)=>SANDSACK_STATIONEN.reduce((s,st)=>s+sandsackSchaetzStationszeit(u,st),0);
  const sandsackSuitAnker=(u)=>-sandsackSchaetzGesamtzeit(u);
  const sandsackSuitStation=(u,s)=>-sandsackSchaetzStationszeit(u,SANDSACK_STATIONEN[s]);
  function sandsackZuteilung(plan,u6){
    const n=SANDSACK_STATIONEN.length;
    if(!u6.length)return SANDSACK_STATIONEN.map(()=>({leute:[]}));
    if(plan==="anker"||u6.length<2){
      const carrier=[...u6].sort((a,b)=>sandsackSuitAnker(b)-sandsackSuitAnker(a))[0];
      return SANDSACK_STATIONEN.map(()=>({leute:[carrier]}));
    }
    const fallback=[...u6].sort((a,b)=>sandsackSuitAnker(b)-sandsackSuitAnker(a))[0];
    if(plan==="staffel"){
      const pool=[...u6]; const paare=new Array(n).fill(null);
      for(let s=0;s<n&&pool.length>=2;s++){
        let best=null;
        for(let i=0;i<pool.length;i++)for(let j=i+1;j<pool.length;j++){
          const score=sandsackSuitStation(pool[i],s)+sandsackSuitStation(pool[j],s);
          if(!best||score>best.score)best={i,j,score};
        }
        paare[s]=[pool[best.i],pool[best.j]];
        pool.splice(Math.max(best.i,best.j),1); pool.splice(Math.min(best.i,best.j),1);
      }
      return paare.map(p=>({leute:p||[fallback]}));
    }
    // "stationen": drei Spezialisten, je einer pro Station, groedig bestes Paar
    // (Spieler,Station) zuerst vergeben — kein Auftrag fuer eine erschoepfende
    // Zuteilungssuche, eine deterministische Heuristik reicht fuer Paket 1.
    const pool=[...u6]; const zuteilung=new Array(n).fill(null);
    for(let runde=0;runde<Math.min(n,u6.length);runde++){
      let best=null;
      for(const u of pool)for(let s=0;s<n;s++){
        if(zuteilung[s])continue;
        const score=sandsackSuitStation(u,s);
        if(!best||score>best.score)best={u,s,score};
      }
      if(!best)break;
      zuteilung[best.s]=best.u; pool.splice(pool.indexOf(best.u),1);
    }
    return zuteilung.map(u=>({leute:[u||fallback]}));
  }

  // -------------------------------------------------------------------------------------
  // FALLE 17, WOERTLICH ERNST GENOMMEN (Opus 4.7, Handbuch-Falle 17): Doppeln veraendert
  // die Zahl der Gaenge, deshalb duerfen die Rutscher-Wuerfe NICHT "on demand" je Gang
  // gezogen werden (sonst verschiebt eine hoehere ANSAGE die Ziehungsfolge). Stattdessen:
  // GENAU 15 feste Ziehungen je Team, VOR dem Rennen, indiziert nach Sack-Position
  // (0..14) in der GESAMTEN 15-Sack-Reihenfolge — ein Gang nutzt den Wurf seines ersten
  // Sack-Index, der zweite Index bei einem Doppel-Gang verfaellt ungenutzt, wird aber
  // trotzdem gezogen (das Array hat immer Laenge 15, unabhaengig davon, wie viele Gaenge
  // das Rennen am Ende tatsaechlich braucht).
  //
  // EIGENER SAATSTROM (Opus 5.7.1/7.1): eine komplett separate, lokal seedende Quelle statt
  // eines Zugriffs auf den globalen `rr()`/`seed` der Hantel — damit ist nicht nur die
  // ZAHL der Ziehungen fix (Falle 17), sondern es gibt ueberhaupt KEINEN gemeinsamen
  // veraenderlichen Zustand mit baueHebenDuelle()/hebeUebung() mehr, der je verschoben
  // werden koennte. `saat` ist der rohe bauBuehne()-Aufrufwert (s. Aufrufstelle oben), die
  // XOR-Konstanten trennen Heim- von Gastziehungen UND das Finale von jedem anderen
  // Verbraucher derselben Spielsaat (z.B. Mutatoren, Formkarten).
  function sandsackWuerfe(saat,seite){
    let s=(normalisiereSaat(saat)^(seite===1?0x9E3779B1:0x2545F491)^0x53414E44)>>>0;
    const z=[];
    for(let i=0;i<SANDSACK_SAECKE_GESAMT;i++){ s=(s*1664525+1013904223)>>>0; z.push(s/4294967296); }
    return z;
  }

  // Eine Last-Gang-Zeit (Opus 4.2) plus Rutscher-Ausgang (Opus 4.7) fuer EINEN Traeger.
  // `E` ist die Erschoepfung VOR diesem Gang (0..100, theoretisch unbegrenzt nach oben —
  // deshalb die defensiven Max(0,1; ...)-Boeden in vLast/Leertempo, die im Opus-Papier
  // nicht explizit stehen, aber jede Division vor einem negativen/Null-Nenner schuetzen,
  // ohne die Werte im normalen Bereich (E bis ~150) ueberhaupt zu beruehren).
  // `k` (optional, Weg C Stufe 2): eigene Werte fuer die fuenf Hebel kLast/wagnisFlex/
  // vleerTechnikK/bissNervenK/rutscherTechnikK. Ohne `k` (jeder Paket-1-Aufruf) exakt die
  // SANDSACK_*-Konstanten wie bisher — Paket 1/1b bleibt Zeichen fuer Zeichen unveraendert.
  function sandsackGang(u,kg,station,E,wurf,k){
    const K=SANDSACK_K_BASIS+(k?k.kLast:SANDSACK_K_LAST)*u.LAST;
    const Kf=K*(1+(k?k.wagnisFlex:SANDSACK_WAGNIS_FLEX)*(u.ANSAGE-50));
    const r=kg/K, rf=kg/Kf;
    const vLeer=SANDSACK_VLEER_BASIS+(k?k.vleerTechnikK:SANDSACK_VLEER_TECHNIK_K)*u.TECHNIK;
    const biss=rf>SANDSACK_BISS_SCHWELLE?1+(k?k.bissNervenK:SANDSACK_BISS_NERVEN_K)*(u.NERVEN-50):1;
    const vLast=vLeer*Math.max(SANDSACK_VLAST_MIN,1-SANDSACK_VLAST_FAKTOR*Math.pow(rf,SANDSACK_VLAST_EXPONENT))
                *Math.max(0.1,1-SANDSACK_VLAST_ERMUEDUNG_K*E/100)*biss;
    let dauer=(0.5+0.6*r) + (station.d*station.steig)/vLast
      + (station.kante?SANDSACK_KANTE_WUCHT_BASIS+SANDSACK_KANTE_WUCHT_R_K*Math.max(0,r-0.5):0)
      + station.d/(vLeer*Math.max(0.1,1-SANDSACK_RUECKWEG_ERMUEDUNG_K*E/100));
    const p=Math.min(SANDSACK_RUTSCHER_MAX,Math.max(SANDSACK_RUTSCHER_MIN,
      SANDSACK_RUTSCHER_BASIS+SANDSACK_RUTSCHER_RF_K*Math.max(0,rf-SANDSACK_RUTSCHER_RF_SCHWELLE)
      +SANDSACK_RUTSCHER_E_K*Math.pow(E/100,2)-(k?k.rutscherTechnikK:SANDSACK_RUTSCHER_TECHNIK_K)*(u.TECHNIK-50)/50));
    let rutscher=false;
    if(wurf<p){
      rutscher=true;
      dauer+=(SANDSACK_RUTSCHER_ZEIT_BASIS+SANDSACK_RUTSCHER_ZEIT_R_K*r)*(SANDSACK_RUTSCHER_NERVEN_BASIS-SANDSACK_RUTSCHER_NERVEN_K*u.NERVEN/100);
    }
    return {dauer,rutscher,r};
  }

  // Ein Rennen fuer EINE Seite: drei Stationen nacheinander (Opus 4.1), je nach Plan ein
  // Alleingang (anker/stationen-Spezialist) oder ein alternierendes Paar (staffel).
  function sandsackSeiteLauf(bahnen,wuerfe){
    const E=new Map(); const getE=(u)=>E.get(u)||0; const setE=(u,v)=>E.set(u,Math.max(0,v));
    let t=0, abgeliefertKg=0, saeckeGesamt=0, rutscherN=0, pausenN=0, doppeltN=0;
    let letzterTraeger=null, sackIdx=0, zeitlimitErreicht=false;
    const protokoll=[], pausen=[];
    for(let s=0;s<SANDSACK_STATIONEN.length && !zeitlimitErreicht;s++){
      const station=SANDSACK_STATIONEN[s], leute=bahnen[s].leute;
      if(!leute.length)continue;
      let partnerIdx=0, i=0;
      while(i<station.saecke.length){
        if(t>=SANDSACK_ZEITLIMIT){ zeitlimitErreicht=true; break; }
        const carrier=leute[partnerIdx%leute.length];
        // gangStart/pauseDauer: nur fuer das Protokoll (Weg-C-6v6-Messvariante, s.
        // baueSandsack6v6), dieselbe Rechnung wie vorher.
        const gangStart=t; let pauseDauer=0;
        // Pause: deterministisch, VOR dem Gang (Opus 4.6).
        let eStand=getE(carrier);
        const schwelle=SANDSACK_PAUSE_SCHWELLE_BASIS+SANDSACK_PAUSE_SCHWELLE_NERVEN_K*(carrier.NERVEN-50);
        if(eStand>=schwelle){
          const ziel=schwelle-SANDSACK_PAUSE_ZIEL_ABSTAND;
          const rate=SANDSACK_PAUSE_RATE_BASIS+SANDSACK_PAUSE_RATE_ERHOLUNG_K*carrier.ERHOLUNG/100;
          pauseDauer=(eStand-ziel)/rate; t+=pauseDauer; pausenN++; pausen.push({u:carrier});
          setE(carrier,ziel); eStand=ziel;
        }
        // Doppeln: deterministisch, nur Station A/B (Opus 4.3).
        let kg=station.saecke[i], saeckeDiesmal=1, doppelt=false;
        if(station.doppelnErlaubt && i+1<station.saecke.length){
          const K=SANDSACK_K_BASIS+SANDSACK_K_LAST*carrier.LAST;
          const Kf=K*(1+SANDSACK_WAGNIS_FLEX*(carrier.ANSAGE-50));
          const kombiniert=station.saecke[i]+station.saecke[i+1];
          if(kombiniert/Kf<=SANDSACK_DOPPELN_SCHWELLE+SANDSACK_DOPPELN_ANSAGE_K*(carrier.ANSAGE-50)){
            kg=kombiniert; saeckeDiesmal=2; doppelt=true;
          }
        }
        // Wechsel: 0,3 s, nur wenn sich der Traeger seit dem letzten Gang aendert (Opus 4.8).
        if(letzterTraeger&&letzterTraeger!==carrier)t+=SANDSACK_WECHSEL_SEK;
        letzterTraeger=carrier;
        const wurf=wuerfe[sackIdx]??1;
        const {dauer,rutscher,r}=sandsackGang(carrier,kg,station,eStand,wurf);
        t+=dauer;
        if(rutscher)rutscherN++;
        if(doppelt)doppeltN++;
        // Erschoepfung NACH dem Gang (Opus 4.5): r*r, nicht r — die relative Last entscheidet.
        let e2=eStand+SANDSACK_ERMUEDUNG_K*r*r*(station.d*station.steig/20)
          *(SANDSACK_ERMUEDUNG_ERHOLUNG_BASIS-SANDSACK_ERMUEDUNG_ERHOLUNG_K*carrier.ERHOLUNG/100);
        if(rutscher)e2+=SANDSACK_RUTSCHER_E_ZUSCHLAG;
        e2-=SANDSACK_RUECKWEG_E_K*(carrier.ERHOLUNG/100)*(station.d/20);
        setE(carrier,e2);
        // Staffel: der ruhende Partner erholt sich waehrend dieser Gangzeit (Opus 4.5, dritte Zeile).
        if(leute.length===2){
          const partner=leute[(partnerIdx+1)%2];
          setE(partner,getE(partner)-(SANDSACK_RAST_E_BASIS+SANDSACK_RAST_E_ERHOLUNG_K*partner.ERHOLUNG/100)*dauer);
        }
        // Felder ab stationIdx: additiv (Weg-C-6v6-Messvariante, Tragenote je Gang), von
        // Paket 1/2 nicht gelesen.
        protokoll.push({u:carrier,kg,saecke:saeckeDiesmal,rutscher,doppelt,
          stationIdx:s, kgListe:doppelt?[station.saecke[i],station.saecke[i+1]]:[station.saecke[i]],
          gangDauer:dauer, pauseDauer, start:gangStart, ende:t});
        abgeliefertKg+=kg; saeckeGesamt+=saeckeDiesmal;
        i+=saeckeDiesmal; sackIdx+=saeckeDiesmal;
        if(leute.length===2)partnerIdx++;
      }
    }
    return {zeit:t, fertig:!zeitlimitErreicht, abgeliefertKg, saecke:saeckeGesamt,
      rutscherN, pausenN, doppeltN, protokoll, pausen};
  }

  // EINSTIEGSPUNKT: nach baueHebenDuelle() aufgerufen (s. Aufrufstelle oben). `saat` ist der
  // rohe bauBuehne()-Aufrufwert, NICHT die mutierte globale `seed`.
  function baueSandsackFinale(art,mine,gegner,saat){
    const rosterSeiten=[mine,gegner];
    const ergebnis=[];
    for(let side=0;side<2;side++){
      const spieler=rosterSeiten[side]||[];
      const u6=spieler.map(p=>TEILNEHMER.find(x=>x.side===side&&x.n===p.n)).filter(Boolean);
      const personenMitU=spieler.filter(p=>u6.some(u=>u.n===p.n));
      const {plan,mittel}=sandsackLastenplan(personenMitU.length?personenMitU:spieler);
      const bahnen=sandsackZuteilung(plan,u6);
      const wuerfe=sandsackWuerfe(saat,side);
      // RANDFALL: eine Seite ohne jeden Teilnehmer (SQUAD/OPP leer — ausserhalb jedes echten
      // Spielstands) darf nicht als "fertig in 0 Sekunden" gegen eine echte Mannschaft
      // gewinnen; sandsackSeiteLauf() selbst kann das nicht unterscheiden (leere Stationen
      // sehen wie ein Rennen ohne Gaenge aus, s. dort). Betrifft keinen echten Spielstand
      // (mine/gegner kommen immer aus einer befuellten SQUAD/OPP-Aufstellung).
      const lauf=u6.length?sandsackSeiteLauf(bahnen,wuerfe)
        :{zeit:Infinity,fertig:false,abgeliefertKg:0,saecke:0,rutscherN:0,pausenN:0,doppeltN:0,protokoll:[],pausen:[]};
      ergebnis.push({plan,teamScore:+mittel.toFixed(3),...lauf});
      for(const u of u6){ u.lastKg=0; u.lastSaecke=0; u.lastRutscher=0; u.lastPausen=0; u.lastDoppelt=0; }
      for(const e of lauf.protokoll){
        e.u.lastKg+=e.kg; e.u.lastSaecke+=e.saecke;
        if(e.rutscher)e.u.lastRutscher++; if(e.doppelt)e.u.lastDoppelt++;
      }
      for(const pa of lauf.pausen)pa.u.lastPausen++;
    }
    const [A,B]=ergebnis;
    // Medley-Regel (Opus 4.4): beide fertig -> kuerzere Zeit; einer fertig -> der ist Sieger;
    // keiner fertig -> mehr abgeliefertes Gewicht, dann mehr Saecke, dann kuerzere Zeit.
    let sieger=null;
    if(A.fertig&&B.fertig)sieger=A.zeit===B.zeit?null:(A.zeit<B.zeit?0:1);
    else if(A.fertig!==B.fertig)sieger=A.fertig?0:1;
    else if(A.abgeliefertKg!==B.abgeliefertKg)sieger=A.abgeliefertKg>B.abgeliefertKg?0:1;
    else if(A.saecke!==B.saecke)sieger=A.saecke>B.saecke?0:1;
    else sieger=A.zeit<=B.zeit?0:1;
    LASTEN_FINALE={
      plan:[A.plan,B.plan], teamScore:[A.teamScore,B.teamScore],
      zeit:[+A.zeit.toFixed(2),+B.zeit.toFixed(2)], fertig:[A.fertig,B.fertig],
      abgeliefertKg:[A.abgeliefertKg,B.abgeliefertKg], saecke:[A.saecke,B.saecke],
      rutscher:[A.rutscherN,B.rutscherN], pausen:[A.pausenN,B.pausenN],
      doppelt:[A.doppeltN,B.doppeltN], sieger
    };
  }

  // =====================================================================================
  // SANDSACK WEG C — STUFE 2: DIE FORMAT-MECHANIK (05.10., docs/design/gewichtheben-sandsack-
  // finale-wegc-format-05-10.md). Chris' Freigabe "Weg C — Rennen ist das neue Gewichtheben"
  // (Fable-Praesentation 03.10., Abschnitt 8): DREI Sandsack-Laeufe ERSETZEN die sechs Hantel-
  // Duelle vollstaendig. Festlegungen: halbe Bahnbreite, drei Stationen mit Steg, vorzeitiger
  // Schluss bei uneinholbarem Vorsprung. NUR aktiv bei BUEHNE_FLAGS.gewichthebenSandsack>=1
  // (Aufrufstelle in bauBuehne()); bei 0 erreicht kein einziger Aufruf diesen Block.
  //
  // STRUKTURENTSCHEIDUNG (Doku Abschnitt 2): ZWEI GEGEN ZWEI JE LAUF, PAARE UEBER DEN SLOT.
  // Lauf k traegt die Slot-Plaetze 2k und 2k+1 beider Seiten (Power Opener + Safe Lift,
  // Pressure + Technical Lift, Grip Anchor + Final Attempt) — dieselbe Index-Paarung, mit der
  // baueHebenDuelle() heute Slot gegen Slot setzt. Jeder der sechs traegt in genau EINEM Lauf,
  // und in JEDEM Paar-Plan an JEDER der drei Stationen (s. sandsackWegCPaarPlan).
  // Verworfen: "jeder Lauf ist ein Mannschaftslauf mit allen sechs" (Paket-1-Plaene) — beim
  // Anker-Plan traegt einer alles, bei Stationen drei von sechs; wer keinen Sack traegt, hat
  // keinen Spielerwert, und die Einzelspiel-Rangtreue misst Nullen (Doku Abschnitt 2.2).
  //
  // WIEDERVERWENDET, NICHT NEU ERFUNDEN: sandsackGang() (Gangzeit + Rutscher, Paket 1/1b
  // kalibriert), sandsackPersoenlichkeit() (PERSZIEL/PERSDEF-Teamwert), sandsackWuerfe()
  // (Falle 17: feste Ziehung je Sack-Index aus eigenem Saatstrom) und die SANDSACK_*-Konstanten
  // fuer Erschoepfung, Pause, Doppeln, Rutscher, Wechsel und Rast auf ihren Paket-1b-Werten —
  // einzige Abweichung: Erschoepfung je Gang x1,5 (halbe Strecke, s. SANDSACK_WEGC_KONF). Neu ist
  // nur, was das Format verlangt: ein Lauf-Kern mit Ereignisprotokoll und Zwischenstaenden (fuer
  // den vorzeitigen Schluss), die Paar-Taktik und der Spielerwert. sandsackSeiteLauf() selbst
  // bleibt unangetastet (Paket 1 laeuft bei Flag 0 bit-identisch weiter).
  // =====================================================================================

  // HALBE BAHNBREITE (Chris, Fable-Frage 1): alle Stationsstrecken mal 0,5 — bei gleichem Takt
  // halbiert das die Geh- und Tragezeit, die festen Anteile (Aufnehmen, Wuchten) bleiben.
  const SANDSACK_WEGC_STRECKE=0.5;
  // DREI STATIONEN MIT STEG, DREI SAECKE JE STATION (neun je Lauf). Gewichte aus der Paket-1-
  // Leiter (Opus 4.1) ausgeduennt, je Station leicht/mittel/schwer, damit jede Station ihre
  // Lastklasse behaelt. Strecke/Steigung/Kante wie Paket 1. DREI je Station (nicht zwei), damit
  // in JEDEM Paar-Plan beide Traeger an JEDER Station tragen (s. sandsackWegCPaarPlan) — erste
  // Fassung mit zwei je Station und Stationsaufteilung: der Spielerwert hing am Stationsmix
  // (Doku Abschnitt 6.1), und sechs Saecke liessen keine Ermuedung entstehen (0,01 Pausen/Lauf).
  const SANDSACK_WEGC_STATIONEN=[
    {id:"hof",       label:"Der Hof",       fableLabel:"Depot",        saecke:[20,30,40],  d:24*SANDSACK_WEGC_STRECKE, steig:1,   kante:false, doppelnErlaubt:true},
    {id:"rampe",     label:"Die Rampe",     fableLabel:"Steg",         saecke:[40,55,70],  d:16*SANDSACK_WEGC_STRECKE, steig:1.3, kante:false, doppelnErlaubt:true},
    {id:"ladekante", label:"Die Ladekante", fableLabel:"Rampe & Silo", saecke:[65,85,105], d:8*SANDSACK_WEGC_STRECKE,  steig:1,   kante:true,  doppelnErlaubt:false}
  ];
  const SANDSACK_WEGC_HOF_VARIANTEN=[[20,30,40],[25,40],[30]];
  let SANDSACK_WEGC_SAECKE=0, SANDSACK_WEGC_SACK_STATION=[];
  // Sack-Index -> Station, fuer die feste Zuteilung je Sack; neu gebildet, wenn der Kalibrierhebel
  // hofSaecke die Hof-Saecke tauscht.
  const sandsackWegCAbleiten=()=>{
    SANDSACK_WEGC_SAECKE=SANDSACK_WEGC_STATIONEN.reduce((s,st)=>s+st.saecke.length,0);
    SANDSACK_WEGC_SACK_STATION=SANDSACK_WEGC_STATIONEN.flatMap((st,s)=>st.saecke.map(()=>s));
  };
  sandsackWegCAbleiten();
  const SANDSACK_WEGC_JE_LAUF=2;      // Traeger je Seite und Lauf
  // ZEITLIMIT JE LAUF (Medley-Regel wie Paket 1, 4.4): deckelt die Sendezeit eines Laufs. Bei
  // 1:1-Wiedergabe (Paket-2-Pacing) hoechstens 65 Zuschausekunden je Lauf (Kalibrierung Doku 6).
  const SANDSACK_WEGC_ZEITLIMIT=65;
  // SPIELERWERT: Referenzprofile (alle fuenf Sub-Skills gleich) fuer die Tragenote,
  // s. sandsackWegCNote().
  const SANDSACK_WEGC_REF_MITTE=50, SANDSACK_WEGC_REF_SPANNE=10;
  // DIE WEG-C-WERTE DER HEBEL (Startwerte = gemessener Stand, Doku Abschnitt 6). Die fuenf
  // Gang-Hebel und die zwei Doppeln-Hebel stehen auf den Paket-1b-Werten (unveraendert
  // uebernommen); sie stehen hier nur als eigene Kopie, damit eine kuenftige Weg-C-Kalibrierung
  // Paket 1 nicht mitzieht. Veraenderlich NUR ueber window.__arena.sandsackWegCKalib()
  // (Messlaeufe, scripts/miss-sandsack-wegc.mjs --kalib=...), nie im Spiel:
  //   schlussAbStation  vorzeitiger Schluss erst, wenn JEDER Traeger beider Seiten an dieser
  //                     Station (0 Hof, 1 Steg, 2 Ladekante) mindestens einen Sack abgeliefert
  //                     hat. 1 = Steg: ab 0 (nur Hof) traegt die Messung nicht (Doku 6.2).
  //   vorzeitig         false: kein vorzeitiger Schluss (Lauf endet mit dem Sieger)
  //   ermuedungFaktor   Erschoepfung je Gang mal Faktor. 1,5: die halbe Strecke halbiert die
  //                     Muedigkeit der Paket-1-Formel (d/20), 1,5 holt einen Teil zurueck — mehr
  //                     kostet Rangtreue (2,0: 0,851), weniger laesst die Pausen verschwinden.
  //   planZwang         0 Persoenlichkeit (Spiel); 1/2/3 alle Paare Staffel/Stationen/Anker
  //   hofSaecke         0 [20,30,40] (Spiel); 1 [25,40]; 2 [30] — Sendezeit-Varianten
  //   noteModus         1 Inversion (Spiel); 0 gepoolte Log-Zeit (erste Fassung, Doku 6.1)
  //   pauseSchwelle     E-Schwelle der Pause bei NERVEN 50 (Paket 1: 50)
  const SANDSACK_WEGC_KONF={schlussAbStation:1, vorzeitig:true, ermuedungFaktor:1.5,
    kLast:SANDSACK_K_LAST, wagnisFlex:SANDSACK_WAGNIS_FLEX, vleerTechnikK:SANDSACK_VLEER_TECHNIK_K,
    bissNervenK:SANDSACK_BISS_NERVEN_K, rutscherTechnikK:SANDSACK_RUTSCHER_TECHNIK_K,
    doppelnSchwelle:SANDSACK_DOPPELN_SCHWELLE, doppelnAnsageK:SANDSACK_DOPPELN_ANSAGE_K,
    planZwang:0, hofSaecke:0, zeitlimit:SANDSACK_WEGC_ZEITLIMIT, noteModus:1,
    pauseSchwelle:SANDSACK_PAUSE_SCHWELLE_BASIS};
  const sandsackWegCRefProfil=(v)=>({LAST:v,TECHNIK:v,NERVEN:v,ANSAGE:v,ERHOLUNG:v});
  const SANDSACK_WEGC_REF=[
    sandsackWegCRefProfil(SANDSACK_WEGC_REF_MITTE-SANDSACK_WEGC_REF_SPANNE),
    sandsackWegCRefProfil(SANDSACK_WEGC_REF_MITTE),
    sandsackWegCRefProfil(SANDSACK_WEGC_REF_MITTE+SANDSACK_WEGC_REF_SPANNE)
  ];

  // -------------------------------------------------------------------------------------
  // DER LAUF-KERN FUER EINE SEITE. Dieselben Formeln, in derselben Reihenfolge wie
  // sandsackSeiteLauf() (Pause vor dem Gang, Doppeln, Wechsel, Gang, Erschoepfung danach,
  // Rast fuer den Wartenden), mit drei Unterschieden, die das Format braucht:
  //   1. `zuteilung` ist entweder {wechsel:[A,B]} (Staffel: Gang um Gang im Wechsel, der
  //      Zaehler laeuft ueber alle Stationen weiter — sonst truege der Startlaeufer an jeder
  //      Station den leichteren Sack) oder {traeger:[u je Sack-Index]} (feste Zuteilung je
  //      Sack). Doppeln setzt bei fester Zuteilung voraus, dass beide Saecke DEMSELBEN Traeger
  //      zugeteilt sind (wer seinen Sack abgibt, kann ihn nicht mitnehmen).
  //   2. Der Wartende erholt sich ueber Pause + Wechsel + Gang (Paket 1: nur ueber den Gang) —
  //      er steht in jeder dieser Sekunden still.
  //   3. Jeder Gang wird mit Start/Ende protokolliert, und nach jedem Gang wird der Zustand
  //      gesichert: aus jedem Zwischenstand laesst sich der Rest mit erzwungenem Wurf weiter-
  //      rechnen (wurfVon=()=>1: kein Rutscher, untere Schranke; ()=>0: jeder Sack rutscht,
  //      obere Schranke) — die Grundlage fuer "uneinholbar".
  // `wurfVon(sackIdx)` liefert den Rutscher-Wurf je Sack-Index (Falle 17: fest je Index, nie je
  // Gang gezogen). `limit` null = ohne Zeitlimit (Schranken-Rechnung).
  function sandsackWegCSimuliere(zuteilung,alle,wurfVon,start,limit){
    const st=SANDSACK_WEGC_STATIONEN;
    const z=start?{...start,E:new Map(start.E)}
      :{t:0,s:0,i:0,sackIdx:0,partnerIdx:0,letzter:null,E:new Map()};
    const getE=(u)=>z.E.get(u)||0, setE=(u,v)=>z.E.set(u,Math.max(0,v));
    const gaenge=[], zustaende=[];
    let zeitlimitErreicht=false;
    const wechsel=!!zuteilung.wechsel;
    while(z.s<st.length){
      const station=st[z.s];
      if(z.i>=station.saecke.length){ z.s++; z.i=0; continue; }
      if(limit!=null&&z.t>=limit){ zeitlimitErreicht=true; break; }
      const carrier=wechsel?zuteilung.wechsel[z.partnerIdx%2]:zuteilung.traeger[z.sackIdx];
      const gangStart=z.t;
      let eStand=getE(carrier), pauseDauer=0;
      const schwelle=SANDSACK_WEGC_KONF.pauseSchwelle+SANDSACK_PAUSE_SCHWELLE_NERVEN_K*(carrier.NERVEN-50);
      if(eStand>=schwelle){
        const ziel=Math.max(0,schwelle-SANDSACK_PAUSE_ZIEL_ABSTAND);
        const rate=SANDSACK_PAUSE_RATE_BASIS+SANDSACK_PAUSE_RATE_ERHOLUNG_K*carrier.ERHOLUNG/100;
        pauseDauer=(eStand-ziel)/rate; z.t+=pauseDauer;
        setE(carrier,ziel); eStand=ziel;
      }
      let kgListe=[station.saecke[z.i]], doppelt=false;
      if(station.doppelnErlaubt&&z.i+1<station.saecke.length
         &&(wechsel||zuteilung.traeger[z.sackIdx+1]===carrier)){
        const KO=SANDSACK_WEGC_KONF;
        const K=SANDSACK_K_BASIS+KO.kLast*carrier.LAST;
        const Kf=K*(1+KO.wagnisFlex*(carrier.ANSAGE-50));
        const kombiniert=station.saecke[z.i]+station.saecke[z.i+1];
        if(kombiniert/Kf<=KO.doppelnSchwelle+KO.doppelnAnsageK*(carrier.ANSAGE-50)){
          kgListe=[station.saecke[z.i],station.saecke[z.i+1]]; doppelt=true;
        }
      }
      const kg=kgListe.reduce((a,b)=>a+b,0);
      let wechselDauer=0;
      if(z.letzter&&z.letzter!==carrier){ wechselDauer=SANDSACK_WECHSEL_SEK; z.t+=wechselDauer; }
      z.letzter=carrier;
      const g=sandsackGang(carrier,kg,station,eStand,wurfVon(z.sackIdx),SANDSACK_WEGC_KONF);
      z.t+=g.dauer;
      let e2=eStand+SANDSACK_WEGC_KONF.ermuedungFaktor*SANDSACK_ERMUEDUNG_K*g.r*g.r*(station.d*station.steig/20)
        *(SANDSACK_ERMUEDUNG_ERHOLUNG_BASIS-SANDSACK_ERMUEDUNG_ERHOLUNG_K*carrier.ERHOLUNG/100);
      if(g.rutscher)e2+=SANDSACK_RUTSCHER_E_ZUSCHLAG;
      e2-=SANDSACK_RUECKWEG_E_K*(carrier.ERHOLUNG/100)*(station.d/20);
      setE(carrier,e2);
      const ruhe=pauseDauer+wechselDauer+g.dauer;
      for(const o of alle)if(o!==carrier)setE(o,getE(o)-(SANDSACK_RAST_E_BASIS+SANDSACK_RAST_E_ERHOLUNG_K*o.ERHOLUNG/100)*ruhe);
      gaenge.push({u:carrier, stationIdx:z.s, kgListe, kg, saecke:kgListe.length, doppelt, eVor:eStand,
        rutscher:g.rutscher, pauseDauer, gangDauer:g.dauer, start:gangStart, ende:z.t, sackIdx:z.sackIdx});
      z.i+=kgListe.length; z.sackIdx+=kgListe.length;
      if(wechsel)z.partnerIdx++;
      zustaende.push({t:z.t,s:z.s,i:z.i,sackIdx:z.sackIdx,partnerIdx:z.partnerIdx,letzter:z.letzter,E:new Map(z.E)});
    }
    const abgeliefertKg=gaenge.reduce((a,g)=>a+g.kg,0), saecke=gaenge.reduce((a,g)=>a+g.saecke,0);
    return {zeit:z.t, fertig:!zeitlimitErreicht&&saecke>=SANDSACK_WEGC_SAECKE, abgeliefertKg, saecke, gaenge, zustaende};
  }

  // -------------------------------------------------------------------------------------
  // PAAR-TAKTIK (Paket-1-Automatik "Lastenplan nach Traits", auf zwei Traeger uebertragen).
  // Der PLAN kommt weiter aus der Persoenlichkeit (sandsackPersoenlichkeit, Mittel der beiden,
  // dieselben Schwellen 0,60/0,40). Jeder Plan laesst BEIDE an JEDER Station tragen — der Plan
  // entscheidet, WER WIE VIEL traegt, nicht wer welche Station bekommt:
  //   staffel   (Mannschaftsspieler): Gang um Gang im Wechsel ueber den ganzen Lauf; wer
  //             anfaengt, entscheidet die schnellere der zwei Reihenfolgen.
  //   stationen (ausgewogen, "Spezialisten"): an jeder Station traegt, wer DORT schneller ist,
  //             zwei der drei Saecke, der andere einen.
  //   anker     (Ego, Chris: "denken sie waeren besser als ihre Kollegen"): der Egoistischere
  //             (niedrigerer Teamwert) beansprucht an JEDER Station zwei der drei Saecke — ob er
  //             dort der Schnellere ist oder nicht. Das ist der eingebaute Preis des Egos.
  // WELCHEN der drei Saecke einer Station der Einzelne bekommt (leicht/mittel/schwer), rechnet
  // die echte Lauf-Formel (deterministisch, ohne Rutscher): von allen 27 Kombinationen die
  // schnellste — wie Paket 1 nach seinem Rollen-Fix ("keine Gewichte raten, die Formel fragen").
  // Bei Unterzahl (ein Traeger): Alleingang ueber alle neun Saecke.
  function sandsackWegCPaarPlan(personen,u2){
    const st=SANDSACK_WEGC_STATIONEN;
    const prof=personen.map(p=>sandsackPersoenlichkeit(p));
    const mittel=prof.length?prof.reduce((s,x)=>s+x.team,0)/prof.length:0.5;
    if(u2.length<2){
      return {plan:"alleingang", teamScore:+mittel.toFixed(3),
        zuteilung:{traeger:SANDSACK_WEGC_SACK_STATION.map(()=>u2[0])}};
    }
    let plan=mittel>=SANDSACK_STAFFEL_SCHWELLE?"staffel":(mittel<=SANDSACK_ANKER_SCHWELLE?"anker":"stationen");
    if(SANDSACK_WEGC_KONF.planZwang)plan=["","staffel","stationen","anker"][SANDSACK_WEGC_KONF.planZwang];
    const schaetze=(zut)=>sandsackWegCSimuliere(zut,u2,()=>1,null,null).zeit;
    const [A,B]=u2;
    let kandidaten=[];
    if(plan==="staffel"){
      kandidaten=[{wechsel:[A,B]},{wechsel:[B,A]}];
    } else {
      // Je Station: wer traegt zwei Saecke ("haupt"), und welcher der drei geht an den anderen.
      let hauptJeStation;
      if(plan==="anker"){
        const ego=prof[1].team<prof[0].team?B:A;
        hauptJeStation=st.map(()=>ego);
      } else {
        const solo=(u,s)=>sandsackSchaetzStationszeitWegC(u,st[s]);
        hauptJeStation=st.map((_,s)=>solo(A,s)<=solo(B,s)?A:B);
      }
      const laengen=st.map(x=>x.saecke.length);
      const kombis=laengen.reduce((a,b)=>a*b,1);
      for(let kombi=0;kombi<kombis;kombi++){
        // Index des Sacks, den der Nicht-Haupttraeger je Station bekommt (gemischte Basis).
        const abgabe=[]; let rest=kombi;
        for(const l of laengen){ abgabe.push(rest%l); rest=Math.floor(rest/l); }
        const traeger=[];
        st.forEach((station,s)=>{
          const haupt=hauptJeStation[s], neben=haupt===A?B:A;
          station.saecke.forEach((_,i)=>traeger.push(i===abgabe[s]?neben:haupt));
        });
        kandidaten.push({traeger});
      }
    }
    let beste=null;
    for(const zut of kandidaten){ const t=schaetze(zut); if(!beste||t<beste.t)beste={zut,t}; }
    return {plan, teamScore:+mittel.toFixed(3), zuteilung:beste.zut};
  }
  // Solo-Schaetzung einer Station (E=0, kein Rutscher) — wie sandsackSchaetzStationszeit (Paket 1),
  // nur fuer die Weg-C-Stationen.
  const sandsackSchaetzStationszeitWegC=(u,station)=>{
    let t=0; for(const kg of station.saecke)t+=sandsackGang(u,kg,station,0,1,SANDSACK_WEGC_KONF).dauer;
    return t;
  };

  // -------------------------------------------------------------------------------------
  // DER SPIELERWERT (das, was MOTOREN.gewichtheben.wert() bei Flag 1 liest): die TRAGENOTE.
  // Ein Paar teilt sich EINE Laufzeit — die taugt nicht als Spielerwert (zwei Traeger, eine
  // Zahl). Gemessen werden deshalb die EIGENEN Gaenge, jeder gegen einen Referenztraeger, der
  // GENAU DIESELBE Last traegt (alle fuenf Sub-Skills gleich v, frisch, ohne Rutscher):
  //   v_g   = die Stufe v in [0;100], bei der der Referenztraeger fuer diese Last so lange
  //           braeuchte wie der Spieler selbst (Gang + eigene Pause davor; Rutscher zaehlt mit)
  //   w_g   = ln(T_ref40 / T_ref60) — wie scharf diese Last ueberhaupt zwischen Staerkeren und
  //           Schwaecheren trennt (an 20 kg im Hof fast gar nicht, an 105 kg an der Kante stark)
  //   Note  = Summe(w_g * v_g) / Summe(w_g);  Spielerwert = round(Note x10)
  // Die Note liegt damit auf der Sub-Skill-Skala ("traegt wie ein 62er") und ist unabhaengig
  // davon, WELCHE Saecke einer bekommen hat — der Plan (wer den 105er traegt) verschiebt sie
  // nicht, die Gewichtung w_g sorgt nur dafuer, dass aussagekraeftige Lasten mehr zaehlen. Ein
  // Doppel-Gang wird gegen zwei Einzelgaenge der Referenz gemessen (der gesparte Weg ist der Lohn
  // des Mutes, ANSAGE). Wechselzeit (0,3 s) zaehlt nicht: sie ist Teamzeit. Die Begrenzung auf
  // [0;100] verhindert, dass ein einziger Gang an der Tempo-Untergrenze (Spieler weit unter der
  // Traglast) die ganze Note bestimmt — genau das passierte in der gepoolten ersten Fassung
  // (noteModus 0, Doku 6.1/6.3).
  const sandsackWegCRefCache=new Map();
  function sandsackWegCRefZeit(profilIdx,station,kg){
    const key=profilIdx+"|"+station.id+"|"+kg;
    let t=sandsackWegCRefCache.get(key);
    if(t==null){ t=sandsackGang(SANDSACK_WEGC_REF[profilIdx],kg,station,0,1,SANDSACK_WEGC_KONF).dauer; sandsackWegCRefCache.set(key,t); }
    return t;
  }
  // Erste Fassung (noteModus 0): gepoolte Log-Zeit 50+20*ln(T50/T_eigen)/ln(T40/T60) ueber alle
  // eigenen Saecke — nur noch fuer den Nachweis in der Doku erreichbar.
  function sandsackWegCNote(gaenge){
    if(!gaenge.length)return null;
    if(SANDSACK_WEGC_KONF.noteModus===1)return sandsackWegCNoteInvers(gaenge);
    const ref=[0,0,0]; let eigen=0;
    for(const g of gaenge){
      const station=SANDSACK_WEGC_STATIONEN[g.stationIdx];
      for(let p=0;p<3;p++)ref[p]+=g.kgListe.reduce((a,kg)=>a+sandsackWegCRefZeit(p,station,kg),0);
      eigen+=g.gangDauer+g.pauseDauer;
    }
    const spreizung=Math.log(ref[0]/ref[2])/(2*SANDSACK_WEGC_REF_SPANNE);
    return SANDSACK_WEGC_REF_MITTE+Math.log(ref[1]/eigen)/Math.max(1e-6,spreizung);
  }

  // NOTE PER INVERSION (noteModus 1, die Spielfassung, s. Kommentar ueber sandsackWegCRefCache):
  // Bisektion ueber v; die Referenz-Gangzeit faellt streng mit v (alle Sub-Skills wirken in
  // dieselbe Richtung), 24 Schritte genuegen fuer 1e-5 Stufen.
  function sandsackWegCRefLast(v,g){
    const station=SANDSACK_WEGC_STATIONEN[g.stationIdx], prof=sandsackWegCRefProfil(v);
    return g.kgListe.reduce((a,kg)=>a+sandsackGang(prof,kg,station,0,1,SANDSACK_WEGC_KONF).dauer,0);
  }
  function sandsackWegCNoteInvers(gaenge){
    let summe=0, gewicht=0;
    for(const g of gaenge){
      const eigen=g.gangDauer+g.pauseDauer;
      let lo=0, hi=100;
      if(sandsackWegCRefLast(hi,g)>=eigen)lo=hi;
      else if(sandsackWegCRefLast(lo,g)<=eigen)hi=lo;
      else for(let it=0;it<24;it++){ const m=(lo+hi)/2; if(sandsackWegCRefLast(m,g)>eigen)lo=m; else hi=m; }
      const v=(lo+hi)/2;
      const w=Math.log(sandsackWegCRefLast(40,g)/sandsackWegCRefLast(60,g));
      summe+=v*w; gewicht+=w;
    }
    return gewicht>0?summe/gewicht:null;
  }

  // -------------------------------------------------------------------------------------
  // "UNEINHOLBAR", STRENG (Chris' Festlegung: vorzeitiger Schluss bei uneinholbarem Vorsprung).
  // Nach jedem abgelieferten Gang (egal welcher Seite) wird geprueft, ob der Lauf entschieden
  // ist — ausschliesslich aus dem SICHTBAREN Zwischenstand (wer traegt, wie viele Saecke noch,
  // wie erschoepft), nie aus kuenftigen Wuerfen:
  //   obere Schranke der Fuehrenden  = Restlauf, in dem JEDER verbleibende Sack rutscht
  //   untere Schranke der Verfolger  = Restlauf ganz ohne Rutscher (Pausen bleiben, sie sind
  //                                    deterministisch)
  // Uneinholbar heisst: selbst wenn der Fuehrenden ab jetzt alles misslingt und den Verfolgern
  // alles gelingt, kommen die Verfolger nicht mehr vorher an — und die Fuehrenden schaffen es
  // auch im schlechtesten Fall noch im Zeitlimit. Zusaetzlich wird gegen den tatsaechlich
  // gerechneten Ausgang geprueft (rein defensiv: Pausen koennen die Monotonie in seltenen
  // Randfaellen brechen; die Sonde zaehlt solche Faelle, gemessen 0).
  // BEDINGUNG "JEDER HAT AM STEG GETRAGEN" (schlussAbStation 1): geprueft wird erst, wenn alle
  // vier Traeger BEIDER Seiten an der Rampe/am Steg (oder spaeter) mindestens einen Sack
  // abgeliefert haben; endet der Lauf regulaer (Sieger fertig), bevor das erfuellt ist, laeuft
  // die Verfolgerseite noch, bis es erfuellt ist. Grund: der Spielerwert braucht wenigstens eine
  // Last, die Staerkere von Schwaecheren trennt — Hof-Saecke tun das kaum. Mit Schluss schon nach
  // dem Hof (schlussAbStation 0) fiel die Rangtreue auf 0,740 und Pp auf 29/24 (Doku 6.2).
  function sandsackWegCSchranke(lauf,alle,zuteilung,idx,wurf){
    if(idx>=lauf.gaenge.length&&lauf.fertig)return lauf.zeit;
    const start=idx>0?lauf.zustaende[idx-1]:null;
    return sandsackWegCSimuliere(zuteilung,alle,()=>wurf,start,null).zeit;
  }
  function sandsackWegCMedley(A,B){
    if(A.fertig&&B.fertig)return A.zeit===B.zeit?null:(A.zeit<B.zeit?0:1);
    if(A.fertig!==B.fertig)return A.fertig?0:1;
    if(A.abgeliefertKg!==B.abgeliefertKg)return A.abgeliefertKg>B.abgeliefertKg?0:1;
    if(A.saecke!==B.saecke)return A.saecke>B.saecke?0:1;
    return A.zeit===B.zeit?null:(A.zeit<B.zeit?0:1);
  }

  // EIN LAUF: zwei Paare, beide Bahnen gleichzeitig. `nr` 0..2, `saat` der rohe bauBuehne()-Wert.
  function sandsackWegCLauf(nr,paare,saat){
    // EIGENER SAATSTROM JE LAUF (Falle 17 wie Paket 1): sandsackWuerfe() zieht je Seite eine
    // feste Folge nach Sack-Index; der Lauf-Index wird vorher in die Saat gemischt, damit die
    // drei Laeufe unabhaengige Folgen bekommen. Kein Zugriff auf rr().
    const saatLauf=(normalisiereSaat(saat)^Math.imul(nr+1,0x5BD1E995))>>>0;
    const seiten=[0,1].map(side=>{
      const P=paare[side];
      const taktik=sandsackWegCPaarPlan(P.personen,P.u2);
      const wuerfe=sandsackWuerfe(saatLauf,side);
      const lauf=sandsackWegCSimuliere(taktik.zuteilung,P.u2,(i)=>wuerfe[i]??1,null,SANDSACK_WEGC_KONF.zeitlimit);
      return {...taktik, u2:P.u2, lauf};
    });
    const [A,B]=seiten.map(s=>s.lauf);
    let sieger=sandsackWegCMedley(A,B);
    // Exakter Gleichstand (gleiche Zeit auf die Nanosekunde): seeded Los aus dem Hash, kein rr().
    if(sieger==null)sieger=cypherHash(saatLauf,977)%2;
    const traegerAlle=[...seiten[0].u2,...seiten[1].u2];
    const ab=SANDSACK_WEGC_KONF.schlussAbStation;
    const hatGetragen=(t)=>traegerAlle.every(u=>seiten.some(s=>s.lauf.gaenge.some(g=>g.u===u&&g.ende<=t&&g.stationIdx>=ab)));
    // REGULAERES ENDE: der Sieger liefert seinen letzten Sack ab; ohne Fertige das Zeitlimit
    // (letzter begonnener Gang). Danach ggf. bis "jeder hat einmal getragen" verlaengert.
    let ende=seiten[sieger].lauf.fertig?seiten[sieger].lauf.zeit:Math.max(A.zeit,B.zeit);
    const ereignisse=[...new Set([...A.gaenge,...B.gaenge].map(g=>g.ende))].sort((x,y)=>x-y);
    if(!hatGetragen(ende)){
      const t=ereignisse.find(e=>e>=ende&&hatGetragen(e));
      if(t!=null)ende=t;
    }
    let vorzeitig=false, schrankenWiderspruch=0;
    for(const t of (SANDSACK_WEGC_KONF.vorzeitig?ereignisse:[])){
      if(t>=ende)break;
      if(!hatGetragen(t))continue;
      const idx=seiten.map(s=>s.lauf.gaenge.filter(g=>g.ende<=t).length);
      const ob=seiten.map((s,i)=>sandsackWegCSchranke(s.lauf,s.u2,s.zuteilung,idx[i],0));
      const un=seiten.map((s,i)=>sandsackWegCSchranke(s.lauf,s.u2,s.zuteilung,idx[i],1));
      let entschieden=null;
      for(const x of [0,1])if(ob[x]<un[1-x]&&ob[x]<=SANDSACK_WEGC_KONF.zeitlimit)entschieden=x;
      if(entschieden==null)continue;
      if(entschieden!==sieger){ schrankenWiderspruch++; continue; }
      ende=t; vorzeitig=true; break;
    }
    // AUSWERTUNG BIS `ende`: nur Gaenge, die bis dahin abgeliefert sind, zaehlen — fuer den
    // Spielerwert, das Silo und die Anzeige gleichermassen (Anzeige und Messung laufen nie
    // auseinander).
    const zaehlt=seiten.map(s=>s.lauf.gaenge.filter(g=>g.ende<=ende));
    const spieler=[];
    seiten.forEach((s,side)=>{
      for(const u of s.u2){
        const eigene=zaehlt[side].filter(g=>g.u===u);
        spieler.push({u, side, note:sandsackWegCNote(eigene),
          kg:eigene.reduce((a,g)=>a+g.kg,0), saecke:eigene.reduce((a,g)=>a+g.saecke,0),
          rutscher:eigene.filter(g=>g.rutscher).length, pausen:eigene.filter(g=>g.pauseDauer>0).length,
          doppelt:eigene.filter(g=>g.doppelt).length});
      }
    });
    return {nr, sieger, ende:+ende.toFixed(2), vorzeitig, schrankenWiderspruch,
      plan:seiten.map(s=>s.plan), teamScore:seiten.map(s=>s.teamScore),
      traeger:seiten.map(s=>s.u2.map(u=>u.n)),
      zuteilung:seiten.map(s=>s.zuteilung.wechsel?{wechsel:s.zuteilung.wechsel.map(u=>u.n)}
        :{traeger:s.zuteilung.traeger.map(u=>u.n)}),
      zeitVoll:[+A.zeit.toFixed(2),+B.zeit.toFixed(2)], fertigVoll:[A.fertig,B.fertig],
      abgeliefertKg:zaehlt.map(g=>g.reduce((a,x)=>a+x.kg,0)),
      saecke:zaehlt.map(g=>g.reduce((a,x)=>a+x.saecke,0)),
      gaenge:zaehlt.map(gs=>gs.map(g=>({n:g.u.n, station:SANDSACK_WEGC_STATIONEN[g.stationIdx].id,
        kg:g.kg, saecke:g.saecke, doppelt:g.doppelt, rutscher:g.rutscher,
        pause:+g.pauseDauer.toFixed(2), start:+g.start.toFixed(2), ende:+g.ende.toFixed(2)}))),
      spieler};
  }

  // EINSTIEGSPUNKT (bauBuehne(), nur bei BUEHNE_FLAGS.gewichthebenSandsack>=1). Ersetzt
  // baueHebenDuelle() + baueSandsackFinale(): KEIN rr()-Aufruf, keine Hantel-Rechnung. Schreibt
  // je Teilnehmer `summe` (= Tragenote x10, das was wert() liest) und die Boxscore-Felder
  // lastKg/lastSaecke/lastRutscher/lastPausen/lastDoppelt (dieselben Namen wie Paket 1, jetzt je
  // Lauf statt je Finale), dazu laufNr/laufGewonnen. `buehneQueue` bleibt leer: die Hantel-
  // Enthuellung gibt es in diesem Format nicht, das Bild der Laeufe ist Stufe 3.
  function baueSandsackWegC(art,mine,gegner,saat){
    const n=Math.min(mine.length,gegner.length);
    const laeufe=[];
    for(let k=0;k*SANDSACK_WEGC_JE_LAUF<n;k++){
      const paare=[mine,gegner].map((liste,side)=>{
        const personen=liste.slice(k*SANDSACK_WEGC_JE_LAUF,Math.min(n,(k+1)*SANDSACK_WEGC_JE_LAUF));
        const u2=personen.map(p=>TEILNEHMER.find(x=>x.side===side&&x.n===p.n)).filter(Boolean);
        return {personen:personen.filter(p=>u2.some(u=>u.n===p.n)), u2};
      });
      if(!paare[0].u2.length||!paare[1].u2.length)continue;
      laeufe.push(sandsackWegCLauf(laeufe.length,paare,saat));
    }
    for(const u of TEILNEHMER){
      u.runden=[]; u.summe=0; u.aktuell=-1;
      u.lastKg=0; u.lastSaecke=0; u.lastRutscher=0; u.lastPausen=0; u.lastDoppelt=0;
      u.laufNr=null; u.laufGewonnen=false; u.tragenote=null;
    }
    for(const L of laeufe)for(const sp of L.spieler){
      const u=sp.u;
      u.tragenote=sp.note==null?null:+sp.note.toFixed(2);
      u.summe=sp.note==null?0:Math.round(sp.note*10);
      u.lastKg=sp.kg; u.lastSaecke=sp.saecke; u.lastRutscher=sp.rutscher;
      u.lastPausen=sp.pausen; u.lastDoppelt=sp.doppelt;
      u.laufNr=L.nr; u.laufGewonnen=L.sieger===sp.side;
    }
    for(const L of laeufe)delete L.spieler; // nur Namen/Zahlen im Ergebnisobjekt, keine u-Referenzen
    const seiten=[0,1].map(s=>laeufe.filter(L=>L.sieger===s).length);
    SANDSACK_WEGC={laeufe, seiten,
      sendezeitSim:+laeufe.reduce((a,L)=>a+L.ende,0).toFixed(2),
      abgeliefertKg:[0,1].map(s=>laeufe.reduce((a,L)=>a+L.abgeliefertKg[s],0))};
    buehneQueue=[];
  }

  // =====================================================================================
  // WEG C IM SECHSER-BILD — REINE MESSVARIANTE (05.10., docs/design/gewichtheben-sandsack-wegc-
  // 6v6-vergleich-05-10.md). Chris' Frage: wie saehe Weg C aus, wenn statt der Paare (Stufe 2)
  // das Paket-1-Sechserbild laeuft — alle sechs eines Teams in EINEM Rennen, Lastenplan
  // Staffel/Stationen/Anker aus der Persoenlichkeit? Aktiv NUR bei
  // BUEHNE_FLAGS.gewichthebenSandsack 2..5 (Messskripte, --flags=...), nie im Spiel, kein Bild:
  //   2  drei volle 6-gegen-6-Rennen, Mannschaft = gewonnene Rennen (bestes aus drei)
  //   3  EIN 6-gegen-6-Rennen ersetzt die sechs Duelle (Referenzpunkt; Rennen 1 ist Zeichen fuer
  //      Zeichen das Paket-1-Finale, das bei Flag 0 additiv hinter den Duellen laeuft)
  //   4  wie 2, aber Plan fuer jedes Team Staffel erzwungen (alle sechs tragen) — Diagnose: die
  //      fuer die Rangtreue guenstigste Sechser-Fassung, NICHT Chris' Lastenplan
  //   5  wie 3 (EIN Rennen), Plan Staffel erzwungen — dieselbe Diagnose im Sendezeit-Fenster
  // WIEDERVERWENDET, UNVERAENDERT: sandsackLastenplan() (Plan aus Persoenlichkeit),
  // sandsackZuteilung() (wer welche Station), sandsackWuerfe() (Falle 17), sandsackSeiteLauf()
  // (das Rennen: Paket-1b-Konstanten, volle Strecke, 15 Saecke, Zeitlimit 190 s) und
  // sandsackWegCMedley() (Laufsieger). Neu ist nur der Spielerwert: dieselbe Tragenote per
  // Inversion wie Stufe 2 (sandsackWegCNoteInvers), gemessen gegen die Paket-1-Stationen und
  // -Konstanten, ueber die eigenen Gaenge ALLER Rennen. Plan und Zuteilung haengen nicht am
  // Zufall — wer in Rennen 1 nichts traegt, traegt auch in Rennen 2 und 3 nichts und hat
  // keinen Spielerwert (summe 0, wie ein Heber ohne gueltigen Versuch).
  // Erschoepfung beginnt in jedem Rennen bei 0 (eigene Rennen mit Pause dazwischen).
  // =====================================================================================
  const SANDSACK_6V6_VARIANTEN={2:{laeufe:3,plan:null},3:{laeufe:1,plan:null},4:{laeufe:3,plan:"staffel"},5:{laeufe:1,plan:"staffel"}};
  function sandsack6v6RefLast(v,g){
    const station=SANDSACK_STATIONEN[g.stationIdx], prof=sandsackWegCRefProfil(v);
    return g.kgListe.reduce((a,kg)=>a+sandsackGang(prof,kg,station,0,1).dauer,0);
  }
  // Wie sandsackWegCNoteInvers(), nur mit sandsack6v6RefLast (Paket-1-Stationen/-Konstanten).
  function sandsack6v6Note(gaenge){
    let summe=0, gewicht=0;
    for(const g of gaenge){
      const eigen=g.gangDauer+g.pauseDauer;
      let lo=0, hi=100;
      if(sandsack6v6RefLast(hi,g)>=eigen)lo=hi;
      else if(sandsack6v6RefLast(lo,g)<=eigen)hi=lo;
      else for(let it=0;it<24;it++){ const m=(lo+hi)/2; if(sandsack6v6RefLast(m,g)>eigen)lo=m; else hi=m; }
      const v=(lo+hi)/2;
      const w=Math.log(sandsack6v6RefLast(40,g)/sandsack6v6RefLast(60,g));
      summe+=v*w; gewicht+=w;
    }
    return gewicht>0?summe/gewicht:null;
  }
  function baueSandsack6v6(art,mine,gegner,saat){
    const V=SANDSACK_6V6_VARIANTEN[ghSandsackFlag()]||SANDSACK_6V6_VARIANTEN[2];
    // Aufbau je Seite genau wie baueSandsackFinale(): Plan aus der Persoenlichkeit, Bahnen aus
    // sandsackZuteilung().
    const seitenDaten=[mine,gegner].map((spieler,side)=>{
      const u6=spieler.map(p=>TEILNEHMER.find(x=>x.side===side&&x.n===p.n)).filter(Boolean);
      const personenMitU=spieler.filter(p=>u6.some(u=>u.n===p.n));
      const lp=sandsackLastenplan(personenMitU.length?personenMitU:spieler);
      const plan=V.plan||lp.plan;
      return {u6, plan, teamScore:+lp.mittel.toFixed(3), bahnen:sandsackZuteilung(plan,u6)};
    });
    const leer={zeit:Infinity,fertig:false,abgeliefertKg:0,saecke:0,rutscherN:0,pausenN:0,doppeltN:0,protokoll:[],pausen:[]};
    const laeufe=[], gaengeVon=new Map();
    for(let nr=0;nr<V.laeufe;nr++){
      // Rennen 1 mit der rohen Saat (= Paket-1-Finale), Rennen 2/3 mit eingemischter Nummer.
      const saatLauf=nr===0?saat:((normalisiereSaat(saat)^Math.imul(nr,0x5BD1E995))>>>0);
      const ls=seitenDaten.map((S,side)=>S.u6.length?sandsackSeiteLauf(S.bahnen,sandsackWuerfe(saatLauf,side)):leer);
      let sieger=sandsackWegCMedley(ls[0],ls[1]);
      if(sieger==null)sieger=cypherHash(normalisiereSaat(saatLauf),977)%2;
      for(const L of ls)for(const e of L.protokoll){
        if(!gaengeVon.has(e.u))gaengeVon.set(e.u,[]);
        gaengeVon.get(e.u).push(e);
      }
      const zeit=ls.map(L=>L.zeit);
      laeufe.push({nr, sieger, plan:seitenDaten.map(S=>S.plan), teamScore:seitenDaten.map(S=>S.teamScore),
        // Ende im Bild: Sieger im Ziel (ohne Fertige: letzter begonnener Gang); endeBeide: bis auch
        // die Verlierer fertig sind (so zeigt es die Paket-2-Szene).
        ende:+(ls[sieger].fertig?zeit[sieger]:Math.max(...zeit)).toFixed(2),
        endeBeide:+Math.max(...zeit).toFixed(2),
        zeit:zeit.map(t=>+t.toFixed(2)), fertig:ls.map(L=>L.fertig),
        abgeliefertKg:ls.map(L=>L.abgeliefertKg), saecke:ls.map(L=>L.saecke),
        rutscher:ls.map(L=>L.rutscherN), pausen:ls.map(L=>L.pausenN), doppelt:ls.map(L=>L.doppeltN),
        traeger:ls.map(L=>[...new Set(L.protokoll.map(e=>e.u.n))])});
    }
    for(const u of TEILNEHMER){
      u.runden=[]; u.summe=0; u.aktuell=-1;
      u.lastKg=0; u.lastSaecke=0; u.lastRutscher=0; u.lastPausen=0; u.lastDoppelt=0;
      u.laufNr=null; u.laufGewonnen=false; u.tragenote=null;
    }
    for(const [u,gs] of gaengeVon){
      const note=sandsack6v6Note(gs);
      u.tragenote=note==null?null:+note.toFixed(2);
      u.summe=note==null?0:Math.round(note*10);
      u.lastKg=gs.reduce((a,g)=>a+g.kg,0); u.lastSaecke=gs.reduce((a,g)=>a+g.saecke,0);
      u.lastRutscher=gs.filter(g=>g.rutscher).length; u.lastPausen=gs.filter(g=>g.pauseDauer>0).length;
      u.lastDoppelt=gs.filter(g=>g.doppelt).length;
      // Diagnose (Sonde): an welchen Stationen dieser Spieler getragen hat.
      u.sandsack6v6Stationen=[...new Set(gs.map(g=>SANDSACK_STATIONEN[g.stationIdx].id))].join("+");
    }
    const seiten=[0,1].map(s=>laeufe.filter(L=>L.sieger===s).length);
    SANDSACK_WEGC={format:"6v6", variante:ghSandsackFlag(), laeufe, seiten,
      sendezeitSim:+laeufe.reduce((a,L)=>a+L.ende,0).toFixed(2),
      sendezeitBeide:+laeufe.reduce((a,L)=>a+L.endeBeide,0).toFixed(2),
      abgeliefertKg:[0,1].map(s=>laeufe.reduce((a,L)=>a+L.abgeliefertKg[s],0))};
    buehneQueue=[];
  }

  // =====================================================================================
  // WEG C PARALLEL — ALLE SECHS GLEICHZEITIG AN DEN STATIONEN (05.10., docs/design/
  // gewichtheben-sandsack-wegc-parallel-stationen-05-10.md). REINE MESSVARIANTE wie 2..5,
  // aktiv NUR bei BUEHNE_FLAGS.gewichthebenSandsack 6/7 (Messskripte, --flags=...), kein Bild.
  //
  // Chris' Korrektur zum sequentiellen Sechser-Bild (Flag 2..5), woertlich: "6v6 muss
  // funktionieren, ALLE sollen gleichzeitig aktiv sein! nicht nacheinander. Sie sollen sich
  // dann nur aufteilen auf die Stationen. Zb sind die schwersten Saecke in Station 3 und da
  // gehen zb die starken Spieler hin. Die leichten Saecke muessen vom Start also Station 1 bis
  // zur Endstation getragen werden, die schweren von Station 3 nur bis zur Endstation."
  //
  // UMSETZUNG (Annahmen im Dokument, Abschnitt 1, ausdruecklich als Annahmen markiert):
  //   * Eine gerade Bahn: Start = Station 1 — Station 2 — Station 3 — Silo (Endstation), je
  //     8 m Abstand. Tragestrecke also 24 / 16 / 8 m — genau die Paket-1-Strecken, die damit
  //     zum ersten Mal eine zusammenhaengende Geometrie bekommen.
  //   * JEDE Station hat EINE feste Sackklasse (SANDSACK_PAR_KONF.kg1..kg3), leicht/mittel/
  //     schwer; nichts steigt mit der Zeit.
  //   * Zwei Spieler je Station (bei sechs je Seite). Beide tragen GLEICHZEITIG, jeder auf
  //     eigener Spur vom eigenen Stapel — kein Warten, kein Wechsel, keine Staffel.
  //   * Eine SCHICHT mit festem Zeitfenster (SANDSACK_PAR_KONF.zeitfenster Sim-Sekunden):
  //     jeder traegt in Zyklen (holen -> zum Silo -> zurueck) bis zur Schlusshupe. Ein Sack
  //     zaehlt, wenn er VOR der Hupe im Silo liegt. Mannschaft: mehr kg im Silo gewinnt (dann
  //     mehr Saecke, dann Los aus cypherHash, kein rr()).
  //   * Am Silo wird jeder Sack gewuchtet (kante:true fuer alle drei Stationen — es ist
  //     derselbe Silo); Doppeln (zwei Saecke auf einmal, ANSAGE) nur an Station 1/2.
  //   * STATIONSZUTEILUNG (Team-Taktik):
  //       Flag 6  Standardregel: nach LAST sortiert (dasselbe Sub-Skill, das heute die
  //               Traglast K = 30 + 1,3*LAST bestimmt) — die zwei Staerksten an Station 3,
  //               die naechsten zwei an Station 2, der Rest an Station 1.
  //       Flag 7  "Manager rechnet": von allen 90 Aufteilungen 2/2/2 die mit der hoechsten
  //               erwarteten Silo-Menge (dieselbe Formel, ohne Rutscher) — die Obergrenze
  //               dessen, was eine Taktikwahl ueberhaupt herausholen kann.
  //
  // WIEDERVERWENDET, UNVERAENDERT: sandsackGang() (Gangzeit + Rutscher, mit eigenem
  // Konstantensatz `k` wie Weg C), die Paket-1b-Formeln fuer Pause, Erschoepfung, Doppeln,
  // die Medley-Logik (kg, dann Saecke) und der Spielerwert per Inversion (Stufe 2, 3.4):
  // Tragenote = die Stufe v, bei der ein Referenztraeger (alle fuenf Sub-Skills = v) fuer
  // GENAU DIESE Last an DIESER Station so lange braeuchte. Die Note haengt damit nicht daran,
  // WELCHE Station einer bekommen hat — sonst stuende der Rang schon mit der Zuteilung fest
  // (genau die Falle, die die 6v6-Messung bei "alle tragen" fand, Abschnitt 3 dort).
  // =====================================================================================
  // DIE HEBEL DIESER MESSVARIANTE (Startwerte = gemessener Stand, Doku Abschnitt 4).
  // Veraenderlich NUR ueber window.__arena.sandsackParKalib() bzw. window.__olySandsackParKalib
  // vor dem Laden (Messlaeufe), nie im Spiel:
  //   zeitfenster       Schichtlaenge in Sim-Sekunden (1:1-Wiedergabe = Sendezeit der Schicht)
  //   kg1/kg2/kg3       feste Sackklasse je Station
  //   d1/d2/d3          Tragestrecke Station -> Silo
  //   ermuedungFaktor   Erschoepfung je Gang mal Faktor (Paket-1b-Formel, die fuer EINEN Gang
  //                     je 15 Saecke gebaut war; hier traegt jeder ununterbrochen)
  //   pauseSchwelle     E-Schwelle der Pause bei NERVEN 50 (Paket 1: 50)
  //   rastK             Erholung auf dem Rueckweg: E -= rastK*ERHOLUNG/100*d/20 (Paket 1: 2)
  //   noteModus         0 Gang-Inversion (Stufe 2, je Gang gegen einen Referenz-Gang)
  //                     1 Schicht-Inversion: die Stufe v, bei der ein Referenztraeger an
  //                       DERSELBEN Station unter denselben Regeln (eigenes Doppeln, eigene
  //                       Pausen, eigene Ermuedung) seinen n-ten Sack im selben Moment im Silo
  //                       haette wie der Spieler (n = abgelieferte Saecke des Spielers)
  //   doppeln           1 Doppeln an Station 1/2 erlaubt (Paket-1-Regel), 0 nie
  //   zuteilungHeim/-Gast  0 wie das Flag (6 LAST, 7 Formel), 1 LAST, 2 Formel — je Seite, fuer
  //                     die Messung "bringt die Manager-Wahl im direkten Duell etwas?"
  const SANDSACK_PAR_KONF={zeitfenster:150, kg1:35, kg2:80, kg3:115, d1:24, d2:16, d3:8,
    noteModus:1, doppeln:1, zuteilungHeim:0, zuteilungGast:0,
    ermuedungFaktor:0.15, pauseSchwelle:SANDSACK_PAUSE_SCHWELLE_BASIS, rastK:SANDSACK_RUECKWEG_E_K,
    kLast:SANDSACK_K_LAST, wagnisFlex:SANDSACK_WAGNIS_FLEX, vleerTechnikK:SANDSACK_VLEER_TECHNIK_K,
    bissNervenK:SANDSACK_BISS_NERVEN_K, rutscherTechnikK:SANDSACK_RUTSCHER_TECHNIK_K,
    doppelnSchwelle:SANDSACK_DOPPELN_SCHWELLE, doppelnAnsageK:SANDSACK_DOPPELN_ANSAGE_K,
    // NUR Flag 8 (Kette mit Entscheidungen, Block "WEG C KETTE" unten) — Flag 6/7 lesen keinen
    // dieser Schluessel:
    ketteMarke:8, ketteFenster:1.5, rastSek:0.75, ablegenK:0.5, ermuedungFaktorKette:0.2,
    ablagePlaetze:1, rastRateModus:1, rastRateFaktor:3, noteKetteModus:3,
    entscheidModus:0, kiDirektReserve:0.35, kiDirektTeamK:0.3,
    kiDurchReserve:0.55, kiDurchMutK:0.4,
    // NUR Flag 9 (Kette auch an Station 3, Uebergabe am Rampenfuss) — Flag 6/7/8 lesen keinen
    // dieser Schluessel:
    //   ketteMarke3            RAMPENFUSS = Uebergabepunkt der Station-3-Kette, m nach dem
    //                          Station-3-Stapel (0 oder >= d3: keine Kette an Station 3). Stand 6:
    //                          6 m eben, die letzten 2 m sind die Rampe zum Silo. Die Mitte (4 m)
    //                          macht "normal" fast zum toten Knopf (Ablegen+Aufheben von 115 kg
    //                          kostet mehr, als die Rast bringt) und kostet Rangtreue (Doku 10.3).
    //   ermuedungFaktorKette3  Erschoepfungsfaktor der Station-3-Kette; -1 = ermuedungFaktorKette
    //   noteKetteMass3         Mass der Kontext-Inversion an Station 3: -1 wie noteKetteModus
    //                          (Arbeit je Bewegungssekunde), 0 Arbeit bis zur Hupe, 1 je aktiver Sek.
    //   entscheidModus3        -1 wie entscheidModus; 0 KI, 1/2/3 feste Wahl NUR an Station 3
    //                          (nur Messung: "kein Knopf ist immer besser" an Station 3)
    ketteMarke3:6, ermuedungFaktorKette3:-1, noteKetteMass3:-1, entscheidModus3:-1,
    // NUR Flag 10 (freie Stationswahl, Block "WEG C FREI" unten) — Flag 6..9 lesen keinen
    // dieser Schluessel:
    //   freiModus        0 KI nach awareness, 1 fest (kein Wechsel = Flag 9), 2 zufaellig
    //                    gleichverteilt je Entscheidung, 3 zufaellig mit Rate freiZufallRate,
    //                    4 perfekt (Vorschau ohne Rauschen und ohne Sturheit, fuer alle)
    //   freiHorizont     Vorschau der KI in Sekunden (Grenzbeitrag hier gegen dort)
    //   Vorteil, Rauschen und Schwellen sind EINHEITENFREI: Anteil dessen, was ein Referenz-
    //   traeger der Stufe 50 an der eigenen Station im Vorschaufenster schafft.
    //   freiRauschen     Wahrnehmungsfehler (Standardabweichung) bei awareness 0 (x (1 - aw/100))
    //   freiSchwelle     Mindestvorteil fuer einen Wechsel (auch bei awareness 100)
    //   freiStur         zusaetzliche Sturheit bei awareness 0 (x (1 - aw/100))
    //   freiZufallRate   Wechselwahrscheinlichkeit je Entscheidung im Modus 3
    //   freiMinBesetzung 1 = der Letzte an einer Station geht nicht weg, 0 = keine Regel
    //   freiPlaetze      hoechstens so viele arbeiten gleichzeitig an einer Station (0 = keine
    //                    Grenze). Ohne beide Regeln laeuft fast die ganze Mannschaft zu Station 3
    //                    (115 kg auf 8 m bringt je Sekunde mehr Silo-kg als 35 kg auf 24 m, fuer
    //                    jeden Spieler; Doku Abschnitt 3)
    //   freiRMax         niemand WECHSELT an eine Station, deren Sack ueber dem freiRMax-fachen
    //                    seiner Traglast K liegt (0 = keine Grenze). Die Startaufstellung ist davon
    //                    nicht betroffen (Mortal Sin stellt Traeger mit r ~ 1,23 an Station 3).
    //                    Ohne die Grenze helfen Schwache (LAST ~ 40, r ~ 1,4) an Station 3 aus und
    //                    tragen am Tempo-Boden SANDSACK_VLAST_MIN, wo die Note kaum trennt
    //   freiWertung      Waehrung der KI UND Mannschaftswertung (immer gemeinsam, damit die KI das
    //                    optimiert, wonach gewertet wird): 0 Silo-kg (A5 wie Flag 6..9), 1
    //                    ARBEITSWERT (jeder Sack zaehlt die Sekunden, die ein Referenztraeger der
    //                    Stufe 50 an seiner Station je Sack braucht; Diagnose aus dem Parallel-
    //                    Dokument, Abschnitt 6). Mit 1 waere jede Station fuer einen 50er gleich
    //                    viel wert, und die Wahl wuerde Staerke und Bedarf statt dem schwersten
    //                    Sack folgen — CHRIS' ENTSCHEIDUNG (Task #74): SILO-KG, nicht Arbeitswert.
    //                    Default deshalb 0; 1 bleibt nur als Messvariante erreichbar.
    //   freiWarten       1 = zweite Entscheidung nach Auffassungsgabe: wer leer vom Silo an den
    //                    Uebergabepunkt kommt und dort nichts vorfindet, waegt per Vorschau ab, ob
    //                    er auf den naechsten Beladenen seiner Station wartet (Direktuebergabe)
    //                    statt zum Stapel zu gehen — gegen das erzwungene "durch". 0 = aus (wie 9)
    //   freiNoteAw       0 = Referenz der Kontext-Inversion hat die awareness des Spielers
    //                    (awareness wirkt aufs Team, nicht auf die eigene Note; Matrixgewicht 0),
    //                    1 = Referenz hat awareness 50 (Gegenprobe)
    //   freiNoteMass     Mass der Kontext-Inversion, NUR fuer die interne Spielernote (u.summe,
    //                    Boxscore-Spalte "Note") -- beeinflusst NICHT die Mannschaftswertung
    //                    (freiWertung) und NICHT die KI-Stationswahl (sandsackFreiWertJeKg liest
    //                    freiWertung, nicht freiNoteMass): 0 kg x Meter je Bewegungssekunde (wie
    //                    Flag 8/9) -- ZWISCHEN STATIONEN NICHT VERGLEICHBAR (Doku freie
    //                    Stationswahl Abschnitt 6: Station 3 liefert jedem mehr kg·m/s als Station 1,
    //                    unabhaengig vom Koennen), misst also bei freier Stationswahl die falsche
    //                    Rangordnung, sobald zwei Spieler verschiedene Stationen laufen. 1 ARBEITSWERT
    //                    je Bewegungssekunde (jede Teilstrecke mit den Referenz-50-Sekunden je kg
    //                    ihrer Station gewichtet): stationsneutral, DESHALB DEFAULT, auch nachdem
    //                    freiWertung (die Mannschaftswertung, Chris' Entscheidung Task #74) auf
    //                    Silo-kg steht -- die Note ist ein internes Messdetail fuer die Rangtreue,
    //                    kein Teil der von Chris entschiedenen sichtbaren Wertung.
    //   freiNoteRef      0 = der Referenztraeger der Kontext-Inversion waehlt seine Stationen selbst
    //                    (mit awareness und Entscheidungs-Strom des Spielers), 1 = er FOLGT dem
    //                    Stationsverlauf des Spielers (zu jeder Entscheidung dorthin, wo der Spieler
    //                    zu dieser Zeit war): die Note misst dann nur das Tragen, die Stationswahl
    //                    wirkt nur aufs Team
    //   freiNoteSchritt  Rasterweite v der Kontext-Inversion
    //   freiAwFest       >= 0: alle Spieler mit dieser awareness (nur Messung), -1 echte Werte
    //   freiAwHeim/-Gast >= 0: nur diese Seite mit dieser awareness (nur Messung: "bringt hohe
    //                    Auffassungsgabe im direkten Duell etwas?"), -1 wie freiAwFest
    //   freiModusHeim/-Gast >= 0: freiModus nur fuer diese Seite (nur Messung), -1 wie freiModus
    //   freiOhneNote     1 = keine Kontext-Inversion und keine Knopf-Diagnose (nur Messung der
    //                    Mannschaftsebene, ~30x schneller); Spielerwerte sind dann 0
    freiModus:0, freiHorizont:45, freiRauschen:0.2, freiSchwelle:0.15, freiStur:0.3, freiZufallRate:0.05,
    freiMinBesetzung:1, freiPlaetze:3, freiRMax:1.3, freiWertung:0, freiWarten:0, freiNoteAw:0, freiNoteMass:1, freiNoteRef:1, freiNoteSchritt:4, freiAwFest:-1,
    freiAwHeim:-1, freiAwGast:-1, freiModusHeim:-1, freiModusGast:-1, freiOhneNote:0};
  try{
    const startKalib=window.__olySandsackParKalib;
    if(startKalib&&typeof startKalib==="object")
      for(const k of Object.keys(SANDSACK_PAR_KONF))
        if(Number.isFinite(Number(startKalib[k])))SANDSACK_PAR_KONF[k]=Number(startKalib[k]);
  }catch(e){}
  const SANDSACK_PAR_WUERFE=96; // feste Ziehungen je Spieler (Falle 17), mehr als je ein Spieler traegt
  const sandsackParStationen=()=>{
    const K=SANDSACK_PAR_KONF;
    return [
      {id:"station1", label:"Station 1", fableLabel:"Depot", kg:K.kg1, d:K.d1, steig:1, kante:true, doppelnErlaubt:true},
      {id:"station2", label:"Station 2", fableLabel:"Steg",  kg:K.kg2, d:K.d2, steig:1, kante:true, doppelnErlaubt:true},
      {id:"station3", label:"Station 3", fableLabel:"Rampe & Silo", kg:K.kg3, d:K.d3, steig:1, kante:true, doppelnErlaubt:false}
    ];
  };
  // EIGENER SAATSTROM JE SPIELER (Falle 17 wie Paket 1): feste Folge nach Sack-Index, je Seite
  // und Aufstellungsplatz eine eigene, kein Zugriff auf rr(). Doppeln verbraucht zwei Indizes.
  function sandsackParWuerfe(saat,seite,platz){
    let s=(normalisiereSaat(saat)^(seite===1?0x9E3779B1:0x2545F491)^Math.imul(platz+1,0x27D4EB2F)^0x50415241)>>>0;
    const z=[];
    for(let i=0;i<SANDSACK_PAR_WUERFE;i++){ s=(s*1664525+1013904223)>>>0; z.push(s/4294967296); }
    return z;
  }
  // EINE SCHICHT FUER EINEN TRAEGER an seiner Station, unabhaengig von allen anderen (eigene
  // Spur, eigener Stapel). Dieselbe Reihenfolge wie sandsackSeiteLauf(): Pause vor dem Gang ->
  // Doppeln -> Gang -> Erschoepfung danach. `ablieferung` = Zeitpunkt, an dem der Sack im Silo
  // liegt (Gang ohne den Rueckweg); nur Saecke mit ablieferung <= zeitfenster zaehlen.
  // `wurfVon(i)` liefert den Rutscher-Wurf je Sack-Index; ()=>1 = ohne Rutscher (Schaetzung).
  function sandsackParSchicht(u,station,wurfVon,zeitfenster,bisSaecke){
    const KO=SANDSACK_PAR_KONF;
    let t=0, E=0, sackIdx=0;
    const gaenge=[];
    for(let guard=0;guard<SANDSACK_PAR_WUERFE;guard++){
      if(bisSaecke!=null&&sackIdx>=bisSaecke)break;
      const gangStart=t;
      let eStand=E, pauseDauer=0;
      const schwelle=KO.pauseSchwelle+SANDSACK_PAUSE_SCHWELLE_NERVEN_K*(u.NERVEN-50);
      if(eStand>=schwelle){
        const ziel=Math.max(0,schwelle-SANDSACK_PAUSE_ZIEL_ABSTAND);
        const rate=SANDSACK_PAUSE_RATE_BASIS+SANDSACK_PAUSE_RATE_ERHOLUNG_K*u.ERHOLUNG/100;
        pauseDauer=(eStand-ziel)/rate; eStand=ziel;
      }
      let kgListe=[station.kg], doppelt=false;
      if(station.doppelnErlaubt&&KO.doppeln){
        const K=SANDSACK_K_BASIS+KO.kLast*u.LAST;
        const Kf=K*(1+KO.wagnisFlex*(u.ANSAGE-50));
        if(2*station.kg/Kf<=KO.doppelnSchwelle+KO.doppelnAnsageK*(u.ANSAGE-50)){ kgListe=[station.kg,station.kg]; doppelt=true; }
      }
      const kg=kgListe.reduce((a,b)=>a+b,0);
      const g=sandsackGang(u,kg,station,eStand,wurfVon(sackIdx),KO);
      // Rueckweg genau wie in sandsackGang() (letzter Summand dort) — abgezogen ergibt das den
      // Moment, in dem der Sack im Silo liegt.
      const vLeer=SANDSACK_VLEER_BASIS+KO.vleerTechnikK*u.TECHNIK;
      const rueck=station.d/(vLeer*Math.max(0.1,1-SANDSACK_RUECKWEG_ERMUEDUNG_K*eStand/100));
      const ablieferung=gangStart+pauseDauer+g.dauer-rueck;
      if(ablieferung>zeitfenster)break; // Hupe: Sack noch nicht im Silo
      t=gangStart+pauseDauer+g.dauer;
      let e2=eStand+KO.ermuedungFaktor*SANDSACK_ERMUEDUNG_K*g.r*g.r*(station.d*station.steig/20)
        *(SANDSACK_ERMUEDUNG_ERHOLUNG_BASIS-SANDSACK_ERMUEDUNG_ERHOLUNG_K*u.ERHOLUNG/100);
      if(g.rutscher)e2+=SANDSACK_RUTSCHER_E_ZUSCHLAG;
      e2-=KO.rastK*(u.ERHOLUNG/100)*(station.d/20);
      E=Math.max(0,e2);
      gaenge.push({u, kgListe, kg, saecke:kgListe.length, doppelt, rutscher:g.rutscher, eVor:eStand,
        pauseDauer, gangDauer:g.dauer, start:gangStart, ablieferung, ende:t, sackIdx});
      sackIdx+=kgListe.length;
    }
    return gaenge;
  }
  // Tragenote per Inversion (wie sandsackWegCNoteInvers), gegen die Parallel-Station. Alle Gaenge
  // eines Spielers liegen an derselben Station mit derselben Last; das Gewicht w_g bleibt trotzdem
  // drin (Doppel-Gaenge trennen anders als Einzel-Gaenge).
  function sandsackParRefLast(v,g,station){
    const prof=sandsackWegCRefProfil(v);
    return g.kgListe.reduce((a,kg)=>a+sandsackGang(prof,kg,station,0,1,SANDSACK_PAR_KONF).dauer,0);
  }
  // SCHICHT-INVERSION (noteModus 1): Zeitpunkt, an dem ein Referenztraeger der Stufe v an dieser
  // Station seinen n-ten Sack im Silo hat (frisch, ohne Rutscher, ohne Zeitfenster).
  function sandsackParRefSchicht(v,station,n){
    const gs=sandsackParSchicht(sandsackWegCRefProfil(v),station,()=>1,Infinity,n);
    return gs.length?gs[gs.length-1].ablieferung:0;
  }
  function sandsackParNoteSchicht(gaenge,station){
    if(!gaenge.length)return null;
    const n=gaenge.reduce((a,g)=>a+g.saecke,0), eigen=gaenge[gaenge.length-1].ablieferung;
    let lo=0, hi=100;
    if(sandsackParRefSchicht(hi,station,n)>=eigen)return 100;
    if(sandsackParRefSchicht(lo,station,n)<=eigen)return 0;
    for(let it=0;it<20;it++){ const m=(lo+hi)/2; if(sandsackParRefSchicht(m,station,n)>eigen)lo=m; else hi=m; }
    return (lo+hi)/2;
  }
  function sandsackParNote(gaenge,station){
    if(SANDSACK_PAR_KONF.noteModus===1)return sandsackParNoteSchicht(gaenge,station);
    let summe=0, gewicht=0;
    for(const g of gaenge){
      const eigen=g.gangDauer+g.pauseDauer;
      let lo=0, hi=100;
      if(sandsackParRefLast(hi,g,station)>=eigen)lo=hi;
      else if(sandsackParRefLast(lo,g,station)<=eigen)hi=lo;
      else for(let it=0;it<24;it++){ const m=(lo+hi)/2; if(sandsackParRefLast(m,g,station)>eigen)lo=m; else hi=m; }
      const v=(lo+hi)/2;
      const w=Math.log(sandsackParRefLast(40,g,station)/sandsackParRefLast(60,g,station));
      summe+=v*w; gewicht+=w;
    }
    return gewicht>0?summe/gewicht:null;
  }
  // STATIONSZUTEILUNG. Rueckgabe: Stationsindex (0..2) je Spieler in u6-Reihenfolge.
  // Plaetze je Station: n=6 -> 2/2/2; allgemein Rang i (nach LAST absteigend) -> Station
  // 2-floor(3i/n), damit bei kleineren Kadern (--je-seite) Station 3 zuerst besetzt wird.
  function sandsackParZuteilung(u6,modus){
    const n=u6.length;
    const rangStation=(i)=>2-Math.floor(3*i/n);
    const nachLast=u6.map((u,i)=>({u,i})).sort((a,b)=>b.u.LAST-a.u.LAST||a.i-b.i);
    const regel=new Array(n);
    nachLast.forEach((x,rang)=>{ regel[x.i]=rangStation(rang); });
    if(modus!=="formel"||n<2)return regel;
    // "Manager rechnet": alle Aufteilungen mit denselben Platzzahlen je Station, erwartete
    // Silo-kg ohne Rutscher (Schaetzung je Spieler und Station einmal vorab).
    const st=sandsackParStationen(), T=SANDSACK_PAR_KONF.zeitfenster;
    const kgVon=u6.map(u=>st.map(s=>sandsackParSchicht(u,s,()=>1,T).reduce((a,g)=>a+g.kg,0)));
    const plaetze=[0,0,0]; regel.forEach(s=>plaetze[s]++);
    let beste=null;
    const zut=new Array(n), frei=plaetze.slice();
    const suche=(i,summe)=>{
      if(i===n){ if(!beste||summe>beste.summe)beste={summe,zut:zut.slice()}; return; }
      for(let s=2;s>=0;s--){ if(!frei[s])continue; frei[s]--; zut[i]=s; suche(i+1,summe+kgVon[i][s]); frei[s]++; }
    };
    suche(0,0);
    return beste.zut;
  }
  function baueSandsackParallel(art,mine,gegner,saat){
    if(ghSandsackFlag()===10)return baueSandsackParallelFrei(art,mine,gegner,saat);
    if(ghSandsackFlag()===8||ghSandsackFlag()===9)return baueSandsackParallelKette(art,mine,gegner,saat);
    const modus=ghSandsackFlag()===7?"formel":"last";
    const st=sandsackParStationen(), T=SANDSACK_PAR_KONF.zeitfenster;
    for(const u of TEILNEHMER){
      u.runden=[]; u.summe=0; u.aktuell=-1;
      u.lastKg=0; u.lastSaecke=0; u.lastRutscher=0; u.lastPausen=0; u.lastDoppelt=0;
      u.laufNr=null; u.laufGewonnen=false; u.tragenote=null; u.parStation=null;
    }
    const seitenDaten=[mine,gegner].map((spieler,side)=>{
      const u6=spieler.map(p=>TEILNEHMER.find(x=>x.side===side&&x.n===p.n)).filter(Boolean);
      const wahl=side===0?SANDSACK_PAR_KONF.zuteilungHeim:SANDSACK_PAR_KONF.zuteilungGast;
      const zut=sandsackParZuteilung(u6,wahl===1?"last":(wahl===2?"formel":modus));
      const traeger=u6.map((u,platz)=>{
        const w=sandsackParWuerfe(saat,side,platz);
        const gaenge=sandsackParSchicht(u,st[zut[platz]],(i)=>w[i]??1,T);
        return {u, station:zut[platz], gaenge};
      });
      const alle=traeger.flatMap(t=>t.gaenge);
      return {u6, traeger,
        kg:alle.reduce((a,g)=>a+g.kg,0), saecke:alle.reduce((a,g)=>a+g.saecke,0),
        kgm:traeger.reduce((a,t)=>a+t.gaenge.reduce((b,g)=>b+g.kg*st[t.station].d,0),0),
        rutscher:alle.filter(g=>g.rutscher).length, pausen:alle.filter(g=>g.pauseDauer>0).length,
        doppelt:alle.filter(g=>g.doppelt).length};
    });
    // DIAGNOSE (nur Messung, keine Wertung): "Arbeitswert" je Seite — jeder Sack zaehlt so viele
    // Sekunden, wie ein Referenztraeger der Stufe 50 an dieser Station je Sack braucht. Damit
    // waere jede Station fuer die Mannschaft gleich viel wert (Silo-kg gewichtet Station 3 ~60 %).
    const sekJeSack=st.map(s=>{ const gs=sandsackParSchicht(sandsackWegCRefProfil(50),s,()=>1,T);
      const n=gs.reduce((a,g)=>a+g.saecke,0); return n?gs[gs.length-1].ablieferung/n:0; });
    for(const S of seitenDaten)S.arbeit=S.traeger.reduce((a,t)=>a+t.gaenge.reduce((b,g)=>b+g.saecke,0)*sekJeSack[t.station],0);
    const [A,B]=seitenDaten;
    let sieger=A.kg!==B.kg?(A.kg>B.kg?0:1):(A.saecke!==B.saecke?(A.saecke>B.saecke?0:1):null);
    if(sieger==null)sieger=cypherHash(normalisiereSaat(saat),977)%2;
    for(const S of seitenDaten)for(const t of S.traeger){
      const u=t.u, gs=t.gaenge;
      const note=sandsackParNote(gs,st[t.station]);
      u.tragenote=note==null?null:+note.toFixed(2);
      u.summe=note==null?0:Math.round(note*10);
      u.parStation=t.station+1;
      u.lastKg=gs.reduce((a,g)=>a+g.kg,0); u.lastSaecke=gs.reduce((a,g)=>a+g.saecke,0);
      u.lastRutscher=gs.filter(g=>g.rutscher).length; u.lastPausen=gs.filter(g=>g.pauseDauer>0).length;
      u.lastDoppelt=gs.filter(g=>g.doppelt).length;
      u.laufNr=0; u.laufGewonnen=sieger===u.side;
    }
    const lauf={nr:0, sieger, ende:T, endeBeide:T, zeit:[T,T], fertig:[false,false],
      abgeliefertKg:[A.kg,B.kg], saecke:[A.saecke,B.saecke], kgm:[A.kgm,B.kgm], arbeit:[A.arbeit,B.arbeit],
      rutscher:[A.rutscher,B.rutscher], pausen:[A.pausen,B.pausen], doppelt:[A.doppelt,B.doppelt],
      stationen:seitenDaten.map(S=>S.traeger.map(t=>({n:t.u.n, station:t.station+1}))),
      traeger:seitenDaten.map(S=>S.traeger.filter(t=>t.gaenge.length).map(t=>t.u.n))};
    SANDSACK_WEGC={format:"parallel", variante:ghSandsackFlag(), zuteilung:modus,
      laeufe:[lauf], seiten:[sieger===0?1:0, sieger===1?1:0],
      sendezeitSim:T, sendezeitBeide:T, abgeliefertKg:[A.kg,B.kg]};
    buehneQueue=[];
  }

  // =====================================================================================
  // WEG C KETTE — DAS PARALLELE FORMAT MIT ENTSCHEIDUNGEN JE TRAEGER (Flag 8, 05.10., docs/
  // design/gewichtheben-sandsack-wegc-parallel-entscheidungen-05-10.md). REINE MESSVARIANTE
  // wie 6/7, kein Bild, kein Spielpfad. Flag 6/7 laufen unveraendert durch
  // baueSandsackParallel(); nur Flag 8 springt hierher.
  //
  // Chris' Ergaenzungen, woertlich: "die Spieler können es an jeder Station am Start ablegen,
  // oder komplett durchpowern wenn sie sich fit fühlen. man kann wenn ein verbündeter da ist
  // auch direkt in die hand übergeben das ist schneller als wenn man es aufheben muss." und
  // "die Spieler sollen selber die entscheidung treffen, sie können auch ein paar schritte
  // weiter gehen und ihrem ally das überreichen. dann können die aber nicht kurz durchatmen und
  // bisschen ausdauer regenerieren, sonst müssen sie pause machen oder es rutscht ihnen aus der
  // hand."
  //
  // UMSETZUNG (alles Annahmen dieser Runde, im Dokument Abschnitt 1):
  //   * Stationen, Sackklassen, Zuteilung nach LAST, Schicht 150 s, Silo-kg: wie Flag 6.
  //   * Der VERBUENDETE ist der Stationspartner (gleicher Stapel, gleiche Sackklasse). Die
  //     beiden an Station 1 bzw. 2 bilden eine Zweier-Kette auf ihrer Strecke; die
  //     ZONENGRENZE (die Ablage) ist die naechste Station auf dem Weg zum Silo, 8 m nach dem
  //     Stapel (Station 1 -> Ablage an Station 2, Station 2 -> Ablage an Station 3).
  //     Station 3 hat keine Station mehr vor dem Silo und traegt wie Flag 6 (eigene Spur).
  //   * Wer beladen vom Stapel an der Ablage ankommt, entscheidet:
  //       normal  ablegen (ablegenK*(0,5+0,6r) s), RAST (rastSek s, E sinkt mit der
  //               Staffel-Ruherate SANDSACK_RAST_E_*), zurueck zum Stapel. Der Partner hebt
  //               den Sack vom Boden auf (0,5+0,6r s wie am Stapel) und traegt ihn zum Silo.
  //               Nur moeglich, wenn der Partner hinter der Ablage ist (er kommt vom Silo
  //               zurueck oder wartet) — sonst laege der Sack, bis keiner mehr kommt.
  //       durch   ueber die Ablage hinaus bis zum Silo, KEINE Rast. Steht E schon an der
  //               Pausenschwelle, erst die bestehende Zwangspause (Paket-1b-Formel).
  //       direkt  nur wenn der Partner an der Ablage wartet oder innerhalb von ketteFenster
  //               Sekunden dort ankaeme: beide gehen aufeinander zu (der Traeger "ein paar
  //               Schritte weiter"), Hand-zu-Hand in SANDSACK_WECHSEL_SEK (0,3 s), kein
  //               Ablegen, kein Aufheben, KEINE Rast.
  //     Wer auf die Rast verzichtet, baut E auf; die Folgen sind die BESTEHENDEN zwei
  //     Mechaniken: Zwangspause ab der Pausenschwelle und die E-abhaengige Rutscher-
  //     Wahrscheinlichkeit (SANDSACK_RUTSCHER_E_K) samt Zeitverlust und E-Zuschlag.
  //   * KI-Vorgabe deterministisch (kein Live-Eingriff), aus Ausdauer-Reserve und
  //     Persoenlichkeit (Haltung/Zielneigung -> Wagemut, Zusammenhalt/Bindung -> Teamsinn,
  //     dieselben Kanaele wie sandsackPersoenlichkeit()), s. sandsackKetteWahl().
  //   * Spielerwert: ARBEITS-Inversion. W = sum kg x getragene Meter bis zur Hupe (die laufende
  //     Strecke anteilig). Note = die Stufe v, bei der ein Referenzpaar (beide v, neutrale
  //     Persoenlichkeit, dieselben Regeln, ohne Rutscher) je Kopf genauso viel W haette.
  //     Station 3 behaelt die Schicht-Inversion aus Flag 6.
  // =====================================================================================
  const sandsackKetteKap=(u)=>{
    const KO=SANDSACK_PAR_KONF, K=SANDSACK_K_BASIS+KO.kLast*u.LAST;
    return {K, Kf:K*(1+KO.wagnisFlex*(u.ANSAGE-50))};
  };
  const sandsackKetteVLeer=(u,E)=>(SANDSACK_VLEER_BASIS+SANDSACK_PAR_KONF.vleerTechnikK*u.TECHNIK)
    *Math.max(0.1,1-SANDSACK_RUECKWEG_ERMUEDUNG_K*E/100);
  // Lasttempo genau wie in sandsackGang() (Biss, Last-Exponent, Ermuedung), ohne den Weg.
  function sandsackKetteVLast(u,kg,E){
    const KO=SANDSACK_PAR_KONF, {Kf}=sandsackKetteKap(u), rf=kg/Kf;
    const vLeer=SANDSACK_VLEER_BASIS+KO.vleerTechnikK*u.TECHNIK;
    const biss=rf>SANDSACK_BISS_SCHWELLE?1+KO.bissNervenK*(u.NERVEN-50):1;
    return vLeer*Math.max(SANDSACK_VLAST_MIN,1-SANDSACK_VLAST_FAKTOR*Math.pow(rf,SANDSACK_VLAST_EXPONENT))
      *Math.max(0.1,1-SANDSACK_VLAST_ERMUEDUNG_K*E/100)*biss;
  }
  // Erschoepfung je beladenem Meterstueck: die Paket-1b-Formel (r*r*d/20*...) mal
  // ermuedungFaktorKette statt ermuedungFaktor — die 0,15 aus Flag 6 war die Daempfung OHNE
  // Rastpunkte; mit echten Rastpunkten darf das Tragen wieder ermueden.
  // `f` (optional, nur Flag 9 an Station 3): eigener Faktor statt ermuedungFaktorKette.
  const sandsackKetteDE=(u,kg,len,f)=>{
    const {K}=sandsackKetteKap(u), r=kg/K;
    return (f!=null?f:SANDSACK_PAR_KONF.ermuedungFaktorKette)*SANDSACK_ERMUEDUNG_K*r*r*(len/20)
      *(SANDSACK_ERMUEDUNG_ERHOLUNG_BASIS-SANDSACK_ERMUEDUNG_ERHOLUNG_K*u.ERHOLUNG/100);
  };
  // Ruherate der RAST: rastRateModus 1 = dieselbe Atem-Rate wie die Zwangspause
  // (SANDSACK_PAUSE_RATE_*), 0 = die langsamere Ruherate des Staffel-Partners aus Paket 1
  // (SANDSACK_RAST_E_*). Mit 0 ist die Rast pro Sekunde schlechter als eine Zwangspause, und
  // "nie rasten, bei Bedarf pausieren" schlaegt "normal" immer (gemessen, Doku Abschnitt 4).
  const sandsackKetteRuheRate=(u)=>SANDSACK_PAR_KONF.rastRateModus===1
    ?SANDSACK_PAUSE_RATE_BASIS+SANDSACK_PAUSE_RATE_ERHOLUNG_K*u.ERHOLUNG/100
    :SANDSACK_RAST_E_BASIS+SANDSACK_RAST_E_ERHOLUNG_K*u.ERHOLUNG/100;
  // Die RAST (freiwillig, kurz, VOR der Erschoepfung) atmet um rastRateFaktor schneller als die
  // Zwangspause (die erst an der Schwelle kommt). Warten an der Ablage bleibt bei der Grundrate.
  const sandsackKetteRastRate=(u)=>SANDSACK_PAR_KONF.rastRateFaktor*sandsackKetteRuheRate(u);
  const sandsackKetteRegen=(u,len)=>SANDSACK_PAR_KONF.rastK*(u.ERHOLUNG/100)*(len/20);
  // Wagemut und Teamsinn aus der Persoenlichkeit (kein neues Trait-System): Wagemut aus der
  // Haltung (70 %) und der Zielneigung (30 %), Teamsinn = sandsackPersoenlichkeit().team.
  function sandsackKetteHaltung(p){
    if(!p)return {mut:0.5, team:0.5, pers:null};
    try{
      const pk=leitePers(p).key, def=PERSDEF[pk]||PERSDEF.duellant;
      const ego=0.7*(SANDSACK_HALTUNG_EGO[def.h]||0)+0.3*(SANDSACK_ZIEL_EGO[PERSZIEL[pk]]||0);
      return {mut:Math.max(0,Math.min(1,0.5+0.5*ego)), team:sandsackPersoenlichkeit(p).team, pers:pk};
    }catch(e){ return {mut:0.5, team:0.5, pers:null}; }
  }
  // DIE KI-VORGABE. Rueckgabe "normal" | "durch" | "direkt" | "erzwungen" (= durch, weil
  // niemand hinter der Ablage ist, der den Sack abholen koennte).
  //   reserve      = (Pausenschwelle - E) / Pausenschwelle — "wie fit fuehlt er sich"
  //   reserveNach  = dasselbe nach der Strecke Ablage -> Silo, die er bei "durch" zusaetzlich
  //                  traegt (E-Zuwachs exakt nach sandsackKetteDE)
  //   direkt       wenn moeglich und reserve >= kiDirektReserve - kiDirektTeamK*(team-0,5)
  //                (Teamsinn senkt die Huerde: wer fuer die Mannschaft denkt, uebergibt eher)
  //   durch        wenn reserveNach >= kiDurchReserve - kiDurchMutK*(mut-0,5)
  //                (Wagemut senkt die Huerde)
  //   sonst        normal (die sichere Standardoption)
  // entscheidModus (nur Messung): 0 KI, 1 immer normal, 2 immer durch, 3 direkt wo moeglich
  // sonst normal. "erzwungen" gilt in jedem Modus.
  function sandsackKetteWahl(a,ctx){
    const KO=SANDSACK_PAR_KONF, modus=a.modus!=null?a.modus:KO.entscheidModus;
    // normal nur mit Abholer und freier Ablage (ctx.nimmtAb); sonst bleibt durch (= erzwungen,
    // wenn auch direkt nicht moeglich oder nicht gewaehlt ist).
    if(!ctx.nimmtAb&&!ctx.direktMoeglich)return "erzwungen";
    if(modus===1)return ctx.nimmtAb?"normal":"erzwungen";
    if(modus===2)return "durch";
    if(modus===3)return ctx.direktMoeglich?"direkt":(ctx.nimmtAb?"normal":"erzwungen");
    const s=a.schwelle, reserve=(s-a.E)/s, reserveNach=(s-a.E-ctx.dELeg)/s;
    if(ctx.direktMoeglich&&reserve>=KO.kiDirektReserve-KO.kiDirektTeamK*(a.h.team-0.5))return "direkt";
    if(!ctx.nimmtAb)return "erzwungen";
    const noetig=KO.kiDurchReserve-KO.kiDurchMutK*(a.h.mut-0.5);
    return reserveNach>=noetig?"durch":"normal";
  }
  // EINE SCHICHT FUER EINE STATIONS-MANNSCHAFT (ein oder zwei Traeger) als Ereignis-Simulation.
  // crew[i] = {u, haltung, wurfVon(i), modus?}. Jeder Traeger hat seinen eigenen Wurfstrom
  // (Falle 17 wie Flag 6: fest nach Index, je beladener Teilstrecke ein Wurf; die Rutscher-
  // Wahrscheinlichkeit der Teilstrecke ist die Gang-Wahrscheinlichkeit mal Laenge/Strecke).
  // Zustaende: amStapel · anAblage (beladen, vom Stapel) · traegtAb (beladen, ab Ablage oder
  // Treffpunkt zum Silo) · zurueck (leer vom Silo zur Ablage, unterbrechbar) · wartet.
  // Flag 9: `station.ketteMarke` / `station.ermFaktor` (nur an der Station-3-Kopie gesetzt)
  // ersetzen ketteMarke / ermuedungFaktorKette; fehlen sie (Flag 8), gilt alles wie bisher.
  function sandsackKetteSchicht(crew,station,T){
    const KO=SANDSACK_PAR_KONF, D=station.d, m=station.ketteMarke!=null?station.ketteMarke:KO.ketteMarke;
    const fE=station.ermFaktor!=null?station.ermFaktor:null;
    const hatAblage=m>0&&m<D;
    const ag=crew.map(c=>({u:c.u, h:c.haltung||{mut:0.5,team:0.5}, wurfVon:c.wurfVon||(()=>1),
      modus:c.modus!=null?c.modus:null, t:0, E:0, pos:0, zustand:"amStapel", last:null, wIdx:0,
      legs:[], seg:[], pausen:0, pausenZeit:0, rutscher:0, doppelt:0, rastZeit:0, wartZeit:0, walk:null, wartetSeit:0,
      entsch:{normal:0,durch:0,direkt:0,erzwungen:0},
      schwelle:KO.pauseSchwelle+SANDSACK_PAUSE_SCHWELLE_NERVEN_K*(c.u.NERVEN-50)}));
    const haufen=[], lieferungen=[], protokoll=[];
    const partner=(a)=>ag.length===2?(a===ag[0]?ag[1]:ag[0]):null;
    const pause=(a)=>{
      if(a.E<a.schwelle)return;
      const ziel=Math.max(0,a.schwelle-SANDSACK_PAUSE_ZIEL_ABSTAND);
      const rate=SANDSACK_PAUSE_RATE_BASIS+SANDSACK_PAUSE_RATE_ERHOLUNG_K*a.u.ERHOLUNG/100;
      const d=(a.E-ziel)/rate; a.seg.push({start:a.t, ende:a.t+d}); a.t+=d; a.E=ziel; a.pausen++; a.pausenZeit+=d;
    };
    const ruhe=(a,sek)=>{ if(sek>0){ a.E=Math.max(0,a.E-sandsackKetteRuheRate(a.u)*sek); } };
    // Warten an der Ablage auf die Direktuebergabe ist Stehen = Ruhe; die Zeit wird fuer den
    // Spielerwert (noteKetteModus 1) wie die Rast aus der aktiven Zeit genommen.
    const warte=(a,bis)=>{ const sek=Math.max(0,Math.min(bis,T)-Math.min(a.wartetSeit,T)); ruhe(a,bis-a.wartetSeit); a.wartZeit+=sek; };
    const gehe=(a,len)=>{ const d=len/sandsackKetteVLeer(a.u,a.E); a.seg.push({start:a.t, ende:a.t+d}); a.t+=d; a.E=Math.max(0,a.E-sandsackKetteRegen(a.u,len)); };
    const leg=(a,von,bis,mitWurf)=>{
      const len=bis-von; if(len<=1e-9)return;
      const L=a.last, start=a.t, {K,Kf}=sandsackKetteKap(a.u), r=L.kg/K, rf=L.kg/Kf;
      let dauer=len/sandsackKetteVLast(a.u,L.kg,a.E), rut=false;
      if(mitWurf){
        const p=Math.min(SANDSACK_RUTSCHER_MAX,Math.max(SANDSACK_RUTSCHER_MIN,
          SANDSACK_RUTSCHER_BASIS+SANDSACK_RUTSCHER_RF_K*Math.max(0,rf-SANDSACK_RUTSCHER_RF_SCHWELLE)
          +SANDSACK_RUTSCHER_E_K*Math.pow(a.E/100,2)-KO.rutscherTechnikK*(a.u.TECHNIK-50)/50))*len/D;
        if(a.wurfVon(a.wIdx++)<p){
          rut=true; a.rutscher++;
          dauer+=(SANDSACK_RUTSCHER_ZEIT_BASIS+SANDSACK_RUTSCHER_ZEIT_R_K*r)*(SANDSACK_RUTSCHER_NERVEN_BASIS-SANDSACK_RUTSCHER_NERVEN_K*a.u.NERVEN/100);
        }
      }
      a.E=Math.max(0,a.E+sandsackKetteDE(a.u,L.kg,len,fE)+(rut?SANDSACK_RUTSCHER_E_ZUSCHLAG:0));
      a.t+=dauer;
      a.seg.push({start, ende:a.t});
      a.legs.push({kg:L.kg, saecke:L.saecke, kgListe:L.kgListe, len, start, ende:a.t, rutscher:rut});
    };
    const liefere=(a)=>{
      const L=a.last, r=L.kg/sandsackKetteKap(a.u).K;
      a.t+=station.kante?SANDSACK_KANTE_WUCHT_BASIS+SANDSACK_KANTE_WUCHT_R_K*Math.max(0,r-0.5):0;
      lieferungen.push({kg:L.kg, saecke:L.saecke, ablieferung:a.t, u:a.u});
      a.last=null; a.pos=D;
      if(hatAblage){ const v=sandsackKetteVLeer(a.u,a.E); a.walk={t0:a.t,E0:a.E,v}; a.zustand="zurueck"; a.t+=(D-m)/v; }
      else { gehe(a,D); a.pos=0; a.zustand="amStapel"; }
    };
    const nimmVomHaufen=(a)=>{
      const h=haufen.shift();
      a.t=Math.max(a.t,h.bereit); pause(a);
      a.last=h.last; a.t+=0.5+0.6*a.last.kg/sandsackKetteKap(a.u).K;
      a.pos=m; a.zustand="traegtAb";
    };
    const zumStapel=(a,von)=>{ gehe(a,von); a.pos=0; a.zustand="amStapel"; };
    for(let guard=0;guard<5000;guard++){
      let a=null;
      for(const x of ag)if(x.zustand!=="wartet"&&(!a||x.t<a.t))a=x;
      if(!a||a.t>T)break;
      if(a.zustand==="amStapel"){
        pause(a);
        let kgListe=[station.kg];
        if(station.doppelnErlaubt&&KO.doppeln){
          const {Kf}=sandsackKetteKap(a.u);
          if(2*station.kg/Kf<=KO.doppelnSchwelle+KO.doppelnAnsageK*(a.u.ANSAGE-50)){ kgListe=[station.kg,station.kg]; a.doppelt++; }
        }
        const kg=kgListe.reduce((x,y)=>x+y,0);
        a.last={kg, saecke:kgListe.length, kgListe};
        a.t+=0.5+0.6*kg/sandsackKetteKap(a.u).K;
        if(hatAblage){ leg(a,0,m,true); a.pos=m; a.zustand="anAblage"; }
        else { leg(a,0,D,true); liefere(a); }
      }else if(a.zustand==="anAblage"){
        const P=partner(a), t0=a.t;
        const direktMoeglich=!!P&&P.E<P.schwelle&&(P.zustand==="wartet"||(P.zustand==="zurueck"&&P.t-t0<=KO.ketteFenster));
        // Ablegen geht nur, wenn der Partner hinter der Ablage ist UND die Ablage frei ist
        // (ablagePlaetze, Annahme: ein Platz — man stapelt an der Uebergabe keine Saecke).
        const nimmtAb=!!P&&(P.zustand==="wartet"||P.zustand==="zurueck"||P.zustand==="traegtAb")
          &&(!KO.ablagePlaetze||haufen.length<KO.ablagePlaetze);
        const wahl=sandsackKetteWahl(a,{direktMoeglich, nimmtAb, haufen:haufen.length,
          dELeg:sandsackKetteDE(a.u,a.last.kg,D-m,fE)});
        a.entsch[wahl]++;
        protokoll.push({u:a.u, t:t0, wahl, E:a.E, schwelle:a.schwelle, haufen:haufen.length, direktMoeglich});
        if(wahl==="normal"){
          a.t+=KO.ablegenK*(0.5+0.6*a.last.kg/sandsackKetteKap(a.u).K);
          haufen.push({last:a.last, bereit:a.t}); a.last=null;
          a.E=Math.max(0,a.E-sandsackKetteRastRate(a.u)*KO.rastSek); a.rastZeit+=Math.max(0,Math.min(a.t+KO.rastSek,T)-Math.min(a.t,T)); a.t+=KO.rastSek;
          zumStapel(a,m);
          if(P&&P.zustand==="wartet"){ warte(P,haufen[0].bereit); P.t=P.wartetSeit; nimmVomHaufen(P); }
        }else if(wahl==="direkt"){
          let x=m;
          if(P.zustand==="zurueck"){
            const vA=sandsackKetteVLast(a.u,a.last.kg,a.E), gap=(P.t-t0)*P.walk.v, tau=gap/(vA+P.walk.v);
            x=m+vA*tau;
            leg(a,m,x,false);           // die "paar Schritte" (kein eigener Rutscher-Wurf)
            P.seg.push({start:P.walk.t0, ende:t0+tau});
            P.E=Math.max(0,P.walk.E0-sandsackKetteRegen(P.u,D-x));
          }else{
            warte(P,t0);
          }
          const tUeb=a.t+SANDSACK_WECHSEL_SEK;
          P.last=a.last; P.pos=x; P.t=tUeb; P.zustand="traegtAb"; P.walk=null;
          a.last=null; a.t=tUeb;
          zumStapel(a,x);
        }else{ // durch / erzwungen
          if(P&&P.zustand==="wartet"){ warte(P,t0); P.t=t0; zumStapel(P,m); }
          pause(a);                     // Zwangspause, wenn E an der Schwelle steht
          leg(a,m,D,true); liefere(a);
        }
      }else if(a.zustand==="traegtAb"){
        pause(a);
        leg(a,a.pos,D,true); liefere(a);
      }else if(a.zustand==="zurueck"){
        a.E=Math.max(0,a.walk.E0-sandsackKetteRegen(a.u,D-m)); a.seg.push({start:a.walk.t0, ende:a.t}); a.walk=null; a.pos=m;
        const P=partner(a);
        if(haufen.length)nimmVomHaufen(a);
        else if(P&&P.zustand==="anAblage"&&P.t-a.t<=KO.ketteFenster&&a.E<a.schwelle){
          a.zustand="wartet"; a.wartetSeit=a.t; a.t=Infinity;
        }else zumStapel(a,m);
      }
    }
    return {agenten:ag, lieferungen:lieferungen.filter(l=>l.ablieferung<=T), protokoll, haufenRest:haufen.length};
  }
  // Getragene Arbeit bis zur Hupe: kg x Meter, die laufende Teilstrecke anteilig nach Zeit.
  const sandsackKetteW=(legs,T)=>legs.reduce((s,l)=>s+l.kg*l.len*
    (l.ende<=T?1:(l.start>=T?0:(T-l.start)/(l.ende-l.start))),0);
  // Das Mass, das die Note invertiert. noteKetteModus 0: W (Arbeit bis zur Hupe). 1: W je
  // AKTIVER Sekunde (Schicht minus freiwillige Rast minus Warten auf die Uebergabe; Zwangs-
  // pausen bleiben drin, sie sind Folge der Ermuedung). Begruendung im Dokument, Abschnitt 3.
  // `km` (optional, nur Flag 9 an Station 3, noteKetteMass3) ersetzt noteKetteModus als Mass.
  const sandsackKetteMass=(A,T,km)=>{
    const w=sandsackKetteW(A.legs,T);
    const KM=km!=null?km:SANDSACK_PAR_KONF.noteKetteModus;
    if(KM===1)return w/Math.max(1,T-A.rastZeit-A.wartZeit);
    if(KM>=2)return w/Math.max(1,A.seg.reduce((s,g)=>s+Math.max(0,Math.min(g.ende,T)-Math.min(g.start,T)),0));
    return w;
  };
  // ARBEITS-INVERSION: Tabelle W je Kopf eines Referenzpaars (beide Stufe v, neutrale
  // Persoenlichkeit, ohne Rutscher), v = 0..100 in Zweierschritten, monoton gemacht, gecacht je
  // Station, Mannschaftsgroesse und Konfiguration.
  const sandsackKetteRefCache=new Map();
  function sandsackKetteRefTabelle(station,groesse){
    const KO=SANDSACK_PAR_KONF, key=station.id+"|"+(station.ketteMarke??"")+"|"+(station.ermFaktor??"")+"|"+(station.noteMass??"")+"|"+groesse+"|"+JSON.stringify(KO);
    let tab=sandsackKetteRefCache.get(key);
    if(tab)return tab;
    tab=[];
    for(let v=0;v<=100;v+=2){
      const prof=sandsackWegCRefProfil(v);
      const crew=Array.from({length:groesse},()=>({u:prof, haltung:{mut:0.5,team:0.5}, wurfVon:()=>1}));
      const erg=sandsackKetteSchicht(crew,station,KO.zeitfenster);
      tab.push({v, w:erg.agenten.reduce((s,x)=>s+sandsackKetteMass(x,KO.zeitfenster,station.noteMass),0)/groesse});
    }
    for(let i=1;i<tab.length;i++)tab[i].w=Math.max(tab[i].w,tab[i-1].w);
    if(sandsackKetteRefCache.size>64)sandsackKetteRefCache.clear();
    sandsackKetteRefCache.set(key,tab);
    return tab;
  }
  function sandsackKetteNote(w,station,groesse){
    const tab=sandsackKetteRefTabelle(station,groesse);
    if(w<=tab[0].w)return 0;
    if(w>=tab[tab.length-1].w)return 100;
    for(let i=0;i<tab.length-1;i++){
      const a=tab[i], b=tab[i+1];
      if(w>=a.w&&w<=b.w)return b.w>a.w?a.v+(b.v-a.v)*(w-a.w)/(b.w-a.w):a.v;
    }
    return 100;
  }
  // KONTEXT-INVERSION (noteKetteModus 3): die Stufe v, bei der ein Referenztraeger (alle fuenf
  // Sub-Skills = v, neutrale Persoenlichkeit) AN DIESER STELLE DIESER MANNSCHAFT — neben dem
  // echten Partner mit dessen Werten und dessen Persoenlichkeit, unter denselben Regeln, ohne
  // Rutscher — dieselbe Arbeitsrate haette. Haelt den Partner fest und nimmt damit die
  // Rollenverteilung der Kette (wer vorn rastet, wer hinten traegt) aus dem Vergleich, die sonst
  // vom Partner abhinge. Tabelle v = 0..100 in Viererschritten, monoton gemacht, linear.
  function sandsackKetteNoteKontext(crew,k,station,mass){
    const T=SANDSACK_PAR_KONF.zeitfenster, tab=[];
    for(let v=0;v<=100;v+=4){
      const c2=crew.map((c,j)=>j===k?{u:sandsackWegCRefProfil(v), haltung:{mut:0.5,team:0.5}, wurfVon:()=>1, modus:c.modus}
        :{u:c.u, haltung:c.haltung, wurfVon:()=>1, modus:c.modus});
      tab.push({v, w:sandsackKetteMass(sandsackKetteSchicht(c2,station,T).agenten[k],T,station.noteMass)});
    }
    for(let i=1;i<tab.length;i++)tab[i].w=Math.max(tab[i].w,tab[i-1].w);
    if(mass<=tab[0].w)return 0;
    if(mass>=tab[tab.length-1].w)return 100;
    for(let i=0;i<tab.length-1;i++){
      const a=tab[i], b=tab[i+1];
      if(mass>=a.w&&mass<=b.w)return b.w>a.w?a.v+(b.v-a.v)*(mass-a.w)/(b.w-a.w):a.v;
    }
    return 100;
  }
  // FLAG 9 (05.10., Fortsetzung): zusaetzlich Station 3 als eigene Zweier-Kette. Die
  // Uebergabe liegt am RAMPENFUSS, ketteMarke3 m nach dem Station-3-Stapel (Stand 6 von 8 m,
  // die letzten 2 m sind die Rampe). Sonst gelten an Station 3 dieselben Regeln, dieselbe
  // KI-Vorgabe, dieselbe Erschoepfung (0,2) und dieselbe Kontext-Inversion wie an Station 1/2.
  // Die beiden an Station 3 tauschen NUR ihre eigenen 115-kg-Saecke (eigener Stapel, eigene
  // Ablage, eigener Aufruf von sandsackKetteSchicht) — Station 1/2 bleiben genau wie Flag 8.
  // Die Sackklassen koennen sich damit strukturell nicht mischen; gemessen wird es trotzdem
  // (u.parSackKlassen, nur Flag 9, Doku ...-parallel-entscheidungen-05-10.md Abschnitt 10).
  function baueSandsackParallelKette(art,mine,gegner,saat){
    const KO=SANDSACK_PAR_KONF, T=KO.zeitfenster, alleDrei=ghSandsackFlag()===9;
    const st=sandsackParStationen();
    if(alleDrei)st[2]={...st[2], ketteMarke:KO.ketteMarke3,
      ...(KO.ermuedungFaktorKette3>=0?{ermFaktor:KO.ermuedungFaktorKette3}:{}),
      ...(KO.noteKetteMass3>=0?{noteMass:KO.noteKetteMass3}:{})};
    for(const u of TEILNEHMER){
      u.runden=[]; u.summe=0; u.aktuell=-1;
      u.lastKg=0; u.lastSaecke=0; u.lastRutscher=0; u.lastPausen=0; u.lastDoppelt=0;
      u.laufNr=null; u.laufGewonnen=false; u.tragenote=null; u.parStation=null;
      u.parEntsch=null; u.parHaltung=null; u.parOptionKg=null; u.parRolle=null;
      u.parSackKlassen=undefined;
    }
    const seitenDaten=[mine,gegner].map((spieler,side)=>{
      const u6=spieler.map(p=>TEILNEHMER.find(x=>x.side===side&&x.n===p.n)).filter(Boolean);
      const wahl=side===0?KO.zuteilungHeim:KO.zuteilungGast;
      const zut=sandsackParZuteilung(u6,wahl===2?"formel":"last");
      const wurf=u6.map((u,platz)=>{ const w=sandsackParWuerfe(saat,side,platz); return (i)=>w[i]??1; });
      const haltung=u6.map(u=>sandsackKetteHaltung(spieler.find(p=>p.n===u.n)));
      const spieler6=[];
      let kg=0, saecke=0, kgm=0, rutscher=0, pausen=0, doppelt=0, haufenRest=0;
      const entsch={normal:0,durch:0,direkt:0,erzwungen:0};
      for(let s=0;s<st.length;s++){
        const idx=u6.map((u,i)=>i).filter(i=>zut[i]===s);
        if(!idx.length)continue;
        const kette=s<2?(KO.ketteMarke>0&&KO.ketteMarke<st[s].d)
          :(alleDrei&&KO.ketteMarke3>0&&KO.ketteMarke3<st[s].d);
        if(!kette){
          for(const i of idx){
            const gs=sandsackParSchicht(u6[i],st[s],wurf[i],T);
            const note=sandsackParNote(gs,st[s]);
            kg+=gs.reduce((a,g)=>a+g.kg,0); saecke+=gs.reduce((a,g)=>a+g.saecke,0);
            kgm+=gs.reduce((a,g)=>a+g.kg*st[s].d,0);
            rutscher+=gs.filter(g=>g.rutscher).length; pausen+=gs.filter(g=>g.pauseDauer>0).length;
            doppelt+=gs.filter(g=>g.doppelt).length;
            spieler6.push({u:u6[i], station:s, note, kg:gs.reduce((a,g)=>a+g.kg,0),
              saecke:gs.reduce((a,g)=>a+g.saecke,0), rutscher:gs.filter(g=>g.rutscher).length,
              pausen:gs.filter(g=>g.pauseDauer>0).length, doppelt:gs.filter(g=>g.doppelt).length,
              entsch:null, haltung:haltung[i], rolle:"spur",
              sackKlassen:[...new Set(gs.flatMap(g=>g.kgListe))].sort((a,b)=>a-b)});
          }
          continue;
        }
        // entscheidModus3 (nur Messung, nur Flag 9): feste Wahl nur fuer die Station-3-Kette.
        const modus3=alleDrei&&s===2&&KO.entscheidModus3>=0?KO.entscheidModus3:undefined;
        const crew=idx.map(i=>({u:u6[i], haltung:haltung[i], wurfVon:wurf[i], ...(modus3!=null?{modus:modus3}:{})}));
        const erg=sandsackKetteSchicht(crew,st[s],T);
        kg+=erg.lieferungen.reduce((a,l)=>a+l.kg,0); saecke+=erg.lieferungen.reduce((a,l)=>a+l.saecke,0);
        haufenRest+=erg.haufenRest;
        // DIAGNOSE "kein toter Knopf": dieselbe Schicht mit denselben Wurfstroemen, einmal je
        // Traeger mit fester Wahl (1 normal, 2 durch, 3 direkt wo moeglich), Partner bleibt KI.
        // Gemessen wird die Silo-Menge der Stationsmannschaft.
        const optKg=crew.map((c,k)=>[1,2,3].map(mo=>sandsackKetteSchicht(crew.map((cc,j)=>j===k?{...cc,modus:mo}:cc),st[s],T)
          .lieferungen.reduce((a,l)=>a+l.kg,0)));
        const kiKg=erg.lieferungen.reduce((a,l)=>a+l.kg,0);
        erg.agenten.forEach((A,k)=>{
          const w=sandsackKetteW(A.legs,T);
          kgm+=w; rutscher+=A.rutscher; pausen+=A.pausen; doppelt+=A.doppelt;
          for(const e of Object.keys(entsch))entsch[e]+=A.entsch[e];
          const mass=sandsackKetteMass(A,T,st[s].noteMass);
          spieler6.push({u:A.u, station:s, note:KO.noteKetteModus===3&&crew.length>1
              ?sandsackKetteNoteKontext(crew,k,st[s],mass):sandsackKetteNote(mass,st[s],crew.length),
            kg:w/st[s].d, saecke:A.legs.reduce((a,l)=>a+l.saecke*l.len*(l.ende<=T?1:0),0)/st[s].d,
            rutscher:A.rutscher, pausen:A.pausen, doppelt:A.doppelt, entsch:{...A.entsch},
            haltung:A.h, rolle:"kette", optionKg:[...optKg[k],kiKg], E:A.E, rastZeit:A.rastZeit,
            pausenZeit:A.pausenZeit,
            sackKlassen:[...new Set(A.legs.flatMap(l=>l.kgListe))].sort((a,b)=>a-b)});
        });
      }
      return {u6, spieler6, kg, saecke, kgm, rutscher, pausen, doppelt, entsch, haufenRest};
    });
    const [A,B]=seitenDaten;
    let sieger=A.kg!==B.kg?(A.kg>B.kg?0:1):(A.saecke!==B.saecke?(A.saecke>B.saecke?0:1):null);
    if(sieger==null)sieger=cypherHash(normalisiereSaat(saat),977)%2;
    for(const S of seitenDaten)for(const x of S.spieler6){
      const u=x.u;
      u.tragenote=x.note==null?null:+x.note.toFixed(2);
      u.summe=x.note==null?0:Math.round(x.note*10);
      u.parStation=x.station+1;
      u.lastKg=Math.round(x.kg); u.lastSaecke=+x.saecke.toFixed(2);
      u.lastRutscher=x.rutscher; u.lastPausen=x.pausen; u.lastDoppelt=x.doppelt;
      u.parEntsch=x.entsch; u.parHaltung={mut:+x.haltung.mut.toFixed(3), team:+x.haltung.team.toFixed(3), pers:x.haltung.pers||null};
      u.parOptionKg=x.optionKg||null; u.parRolle=x.rolle;
      if(alleDrei)u.parSackKlassen=x.sackKlassen;
      u.laufNr=0; u.laufGewonnen=sieger===u.side;
    }
    const lauf={nr:0, sieger, ende:T, endeBeide:T, zeit:[T,T], fertig:[false,false],
      abgeliefertKg:[A.kg,B.kg], saecke:[A.saecke,B.saecke], kgm:[A.kgm,B.kgm], arbeit:[A.saecke,B.saecke],
      rutscher:[A.rutscher,B.rutscher], pausen:[A.pausen,B.pausen], doppelt:[A.doppelt,B.doppelt],
      entsch:[A.entsch,B.entsch], haufenRest:[A.haufenRest,B.haufenRest],
      stationen:seitenDaten.map(S=>S.spieler6.map(x=>({n:x.u.n, station:x.station+1}))),
      traeger:seitenDaten.map(S=>S.spieler6.map(x=>x.u.n))};
    SANDSACK_WEGC={format:"parallel-kette", variante:alleDrei?9:8, zuteilung:"last",
      laeufe:[lauf], seiten:[sieger===0?1:0, sieger===1?1:0],
      sendezeitSim:T, sendezeitBeide:T, abgeliefertKg:[A.kg,B.kg]};
    buehneQueue=[];
  }

  // =====================================================================================
  // WEG C FREI — FREIE STATIONSWAHL NACH AUFFASSUNGSGABE (Flag 10, 05.10., docs/design/
  // gewichtheben-sandsack-wegc-freie-stationswahl-05-10.md). REINE MESSVARIANTE wie 6..9, kein
  // Bild, kein Spielpfad. Flag 6..9 laufen unveraendert durch ihre eigenen Bloecke; nur Flag 10
  // springt hierher (erste Zeile von baueSandsackParallel()).
  //
  // Chris, woertlich: "JEDER SPIELER kann JEDE station betreten! das muss KI basiert sein und
  // auf der auffassungsgabe vom spieler basieren"
  //
  // UMSETZUNG (Annahmen im Dokument, Abschnitt 1):
  //   * Alles wie Flag 9 (drei Ketten, Ablage an der naechsten Station bzw. am Rampenfuss, KI
  //     normal/durch/direkt, Kontext-Inversion), aber die sechs eines Teams laufen in EINER
  //     Ereignis-Simulation ueber alle drei Stationen. Die Kettenlogik ist von "der eine
  //     Partner" auf "alle anderen, die gerade an dieser Station arbeiten" verallgemeinert. Bei
  //     genau zwei je Station ist es dieselbe Rechnung (freiModus 1 = Flag 9, gemessen).
  //   * Startaufstellung wie bisher nach LAST (2/2/2, die Staerksten an Station 3).
  //   * Nach jedem Zyklus (leer zurueck am Stapel) entscheidet jeder: bleiben oder wechseln. Ein
  //     Wechsel kostet den Fussweg zwischen den Stapeln (|d_s - d_s'|, 8 m je Stationsschritt) im
  //     Leertempo. Beladen wechselt niemand: ein Sack verlaesst seine Station nie und behaelt
  //     seine Klasse; wer wechselt, traegt dort die dortige Klasse.
  //   * DIE KI (sandsackFreiWahl): kurze Vorschau (freiHorizont s, ohne Wuerfel) des eigenen
  //     GRENZBEITRAGS je Station = Arbeit der Station mit mir minus ohne mich, Arbeit in Silo-kg-
  //     Aequivalenten (kg x getragene Meter / Stationsstrecke). Wechsel lohnt, wenn der
  //     Grenzbeitrag dort den hiesigen uebersteigt. Das erfasst "wo bringe ich selbst am
  //     meisten" (eigenes Tempo bei dieser Last, eigene Ermuedung, Fussweg) UND "wo werde ich
  //     gebraucht" (einer Kette ohne Abholer hilft ein Dritter; eine Kette, die ich verlasse,
  //     bricht, und mein Partner muss durchpowern).
  //   * AUFFASSUNGSGABE = awareness (Anzeige "Gespuer"). Sie bestimmt, wie GENAU der Spieler den
  //     Grenzbeitrag wahrnimmt (Normalrauschen freiRauschen x (1 - aw/100)) und wie STUR er an
  //     seiner Station klebt (Schwelle freiSchwelle + freiStur x (1 - aw/100)). Das Rauschen
  //     kommt aus einem eigenen Entscheidungs-Strom je Seite und Platz (Falle 17); die Rutscher-
  //     Stroeme aus sandsackParWuerfe() bleiben unberuehrt.
  //   * Spielerwert: Kontext-Inversion wie Flag 8/9, aber ueber die GANZE Mannschaft: der
  //     Referenztraeger (alle fuenf Sub-Skills = v, neutrale Persoenlichkeit, ohne Rutscher)
  //     startet an der Startstation des Spielers und entscheidet selbst, mit DESSEN awareness
  //     und DESSEN Entscheidungs-Strom (freiNoteAw 0). awareness hat in der Gewichtheben-Matrix
  //     das Gewicht 0: Die Auffassungsgabe soll das Mannschaftsergebnis tragen, nicht die
  //     eigene Note (Matrix gesperrt, CLAUDE.md).
  // =====================================================================================
  const sandsackFreiStationen=()=>{
    const KO=SANDSACK_PAR_KONF, st=sandsackParStationen();
    st[2]={...st[2], ketteMarke:KO.ketteMarke3,
      ...(KO.ermuedungFaktorKette3>=0?{ermFaktor:KO.ermuedungFaktorKette3}:{})};
    return st;
  };
  // WERT JE KG je Station in der Waehrung von freiWertung: Silo-kg (1 je kg) oder Arbeitswert
  // (Referenz-50-Sekunden je Sack / kg je Sack, dieselbe Groesse wie `sekJeSack` in
  // baueSandsackParallel()). Gecacht je Konfiguration.
  const sandsackFreiSekCache=new Map();
  function sandsackFreiSekJeKg(st){
    const KO=SANDSACK_PAR_KONF, key=JSON.stringify(KO);
    let w=sandsackFreiSekCache.get(key);
    if(w)return w;
    const T=KO.zeitfenster;
    w=st.map(s=>{ const gs=sandsackParSchicht(sandsackWegCRefProfil(50),s,()=>1,T);
      const n=gs.reduce((a,g)=>a+g.saecke,0); return n?gs[gs.length-1].ablieferung/n/s.kg:0; });
    if(sandsackFreiSekCache.size>32)sandsackFreiSekCache.clear();
    sandsackFreiSekCache.set(key,w);
    return w;
  }
  const sandsackFreiWertJeKg=(st)=>SANDSACK_PAR_KONF.freiWertung===1?sandsackFreiSekJeKg(st):[1,1,1];
  // Fussweg zwischen zwei Stapeln (alle Stapel liegen auf derselben Bahn, d1 - d Meter nach dem
  // Start: 0 / 8 / 16 m).
  const sandsackFreiWeg=(st,s1,s2)=>Math.abs(st[s1].d-st[s2].d);
  // EIGENER ENTSCHEIDUNGS-STROM je Seite und Aufstellungsplatz (Falle 17), unabhaengig von den
  // Rutscher-Wuerfen.
  const SANDSACK_FREI_WUERFE=256;
  function sandsackFreiWuerfe(saat,seite,platz){
    let s=(normalisiereSaat(saat)^(seite===1?0x7F4A7C15:0x1B873593)^Math.imul(platz+1,0x85EBCA6B)^0x46524549)>>>0;
    const z=[];
    for(let i=0;i<SANDSACK_FREI_WUERFE;i++){ s=(s*1664525+1013904223)>>>0; z.push(s/4294967296); }
    return z;
  }
  // team[i] = {u, haltung, wurfVon, entVon, aw, s (Startstation 0..2), frei (Modus oder null =
  // kein Wechsel), modus? (feste Kettenwahl, nur Messung)}.
  // VERLETZUNG IN DER SCHICHT: Liegezeit in Schicht-Sekunden; `ab` = Anteil der Schicht (0 = schon angeschlagen an den Start).
  const SANDSACK_VM_HALT=4, SANDSACK_VM_KANAELE=Object.freeze(["LAST","TECHNIK","NERVEN","ERHOLUNG","ANSAGE"]);
  function sandsackFreiSchwaechen(u,faktor){ for(const k of SANDSACK_VM_KANAELE)if(typeof u[k]==="number")u[k]=Math.round(Math.max(0,Math.min(100,u[k]*faktor))*100)/100; }
  function sandsackFreiStart(team){
    const KO=SANDSACK_PAR_KONF;
    const leerEntsch=()=>({normal:0,durch:0,direkt:0,erzwungen:0});
    return {ag:team.map((c,i)=>({i, u:c.u, h:c.haltung||{mut:0.5,team:0.5}, wurfVon:c.wurfVon||(()=>1),
        modus:c.modus!=null?c.modus:null, frei:c.frei!=null?c.frei:null, aw:c.aw!=null?c.aw:50,
        entVon:c.entVon||(()=>0.5), eIdx:0, s:c.s, bereit:false, pfad:c.pfad||[], pfadStart:c.s,
        t:0, E:0, pos:0, zustand:"amStapel", last:null, wIdx:0,
        legs:[], seg:[], pausen:0, pausenZeit:0, rutscher:0, doppelt:0, rastZeit:0, wartZeit:0, walk:null,
        wartetSeit:0, wartetAuf:-1, entsch:leerEntsch(), entschSt:[leerEntsch(),leerEntsch(),leerEntsch()],
        wechsel:[], warten:0,
        vm:c.vm||null, vmDone:false, bz:c.bz||null,
        schwelle:KO.pauseSchwelle+SANDSACK_PAUSE_SCHWELLE_NERVEN_K*(c.u.NERVEN-50)})),
      haufen:[[],[],[]], lieferungen:[], protokoll:null, entscheidungen:null, verstoesse:0, sozGesehen:new Set()};
  }
  // DIE EREIGNIS-SIMULATION. Dieselben Schritte wie sandsackKetteSchicht() (Rechnung Zeichen fuer
  // Zeichen uebernommen), mit drei Unterschieden: (1) die Station haengt am Traeger (a.s), (2)
  // "Partner" heisst jeder andere an derselben Station, und wer an der Ablage wartet, merkt sich,
  // auf wen (wartetAuf), (3) am Stapel nach einem Zyklus die Stationswahl (nur mitWechsel).
  // Laeuft bis zum ersten Ereignis nach tStop (Schicht: T; Vorschau der KI: a.t + Horizont).
  function sandsackFreiLauf(Z,st,T,tStop,mitWechsel){
    const KO=SANDSACK_PAR_KONF, ag=Z.ag;
    const markeVon=(S)=>S.ketteMarke!=null?S.ketteMarke:KO.ketteMarke;
    const fEVon=(S)=>S.ermFaktor!=null?S.ermFaktor:null;
    // FILM (Stufe 3 des parallelen Formats, 06.10., reine Anzeige): NUR im Hauptlauf von
    // baueSandsackParallelFrei() gesetzt (sandsackFreiSchicht mit protokoll), nie in einer
    // Vorschau der KI und nie in der Kontext-Inversion. `rec` schreibt AUSSCHLIESSLICH in
    // Z.film — jede Rechnung oben und unten bleibt Zeichen fuer Zeichen dieselbe (gemessen:
    // scripts/pruefe-sandsack-wegc-isolation.mjs, Flag 0..10 bit-identisch). Ein Eintrag je
    // Abschnitt eines Traegers: typ (pause/auf/trag/wucht/geh/ablegen/rast/wartet/uebergabe/
    // wechsel), Zeit t0..t1, Station s, Position x0 -> x1 in Metern ab dem eigenen Stapel, E am
    // Ende des Abschnitts (Puste-Ring) und bei Lasten die Sack-Referenz (dieselbe Objekt-
    // Identitaet ueber Ablage und Direktuebergabe hinweg, fuer den Beitrag je Spieler).
    const F=Z.film||null;
    const rec=(a,typ,t0,t1,x0,x1,o)=>{ F.spuren[a.i].push({typ,t0,t1,s:a.s,x0,x1,E:a.E,...(o||{})}); };
    const pause=(a)=>{
      if(a.E<a.schwelle)return;
      const ziel=Math.max(0,a.schwelle-SANDSACK_PAUSE_ZIEL_ABSTAND);
      const rate=SANDSACK_PAUSE_RATE_BASIS+SANDSACK_PAUSE_RATE_ERHOLUNG_K*a.u.ERHOLUNG/100;
      const d=(a.E-ziel)/rate; a.seg.push({start:a.t, ende:a.t+d}); a.t+=d; a.E=ziel; a.pausen++; a.pausenZeit+=d;
      if(F)rec(a,"pause",a.t-d,a.t,a.pos,a.pos,{kg:a.last?a.last.kg:0, saecke:a.last?a.last.saecke:0, sack:a.last||null});
    };
    const ruhe=(a,sek)=>{ if(sek>0){ a.E=Math.max(0,a.E-sandsackKetteRuheRate(a.u)*sek); } };
    const warte=(a,bis)=>{ const sek=Math.max(0,Math.min(bis,T)-Math.min(a.wartetSeit,T)); ruhe(a,bis-a.wartetSeit); a.wartZeit+=sek; };
    const gehe=(a,len)=>{ const d=len/sandsackKetteVLeer(a.u,a.E); a.seg.push({start:a.t, ende:a.t+d}); a.t+=d; a.E=Math.max(0,a.E-sandsackKetteRegen(a.u,len)); };
    const leg=(a,von,bis,mitWurf)=>{
      const S=st[a.s], D=S.d, fE=fEVon(S);
      const len=bis-von; if(len<=1e-9)return;
      const L=a.last, start=a.t, {K,Kf}=sandsackKetteKap(a.u), r=L.kg/K, rf=L.kg/Kf;
      let dauer=len/sandsackKetteVLast(a.u,L.kg,a.E), rut=false, rutZeit=0;
      if(mitWurf){
        const p=Math.min(SANDSACK_RUTSCHER_MAX,Math.max(SANDSACK_RUTSCHER_MIN,
          SANDSACK_RUTSCHER_BASIS+SANDSACK_RUTSCHER_RF_K*Math.max(0,rf-SANDSACK_RUTSCHER_RF_SCHWELLE)
          +SANDSACK_RUTSCHER_E_K*Math.pow(a.E/100,2)-KO.rutscherTechnikK*(a.u.TECHNIK-50)/50))*len/D;
        if(a.wurfVon(a.wIdx++)<p){
          rut=true; a.rutscher++;
          // (zuerst ausgerechnet, dann addiert: dieselbe Gleitkomma-Rechnung wie vorher
          // `dauer+=(…)*(…)`, der Film braucht den Zeitverlust des Rutschers einzeln)
          rutZeit=(SANDSACK_RUTSCHER_ZEIT_BASIS+SANDSACK_RUTSCHER_ZEIT_R_K*r)*(SANDSACK_RUTSCHER_NERVEN_BASIS-SANDSACK_RUTSCHER_NERVEN_K*a.u.NERVEN/100);
          dauer+=rutZeit;
        }
      }
      a.E=Math.max(0,a.E+sandsackKetteDE(a.u,L.kg,len,fE)+(rut?SANDSACK_RUTSCHER_E_ZUSCHLAG:0));
      a.t+=dauer;
      a.seg.push({start, ende:a.t});
      // ISOLATION: der Sack gehoert zu der Station, an der er aufgehoben wurde, und hat deren
      // Klasse. Strukturell garantiert (Wechsel nur leer), hier trotzdem gezaehlt.
      if(L.s!==a.s||L.kgListe.some(k=>k!==S.kg))Z.verstoesse++;
      a.legs.push({kg:L.kg, saecke:L.saecke, kgListe:L.kgListe, len, start, ende:a.t, rutscher:rut, s:a.s});
      if(F)rec(a,"trag",start,a.t,von,bis,{kg:L.kg, saecke:L.saecke, sack:L, rut, rutZeit, len, D, mitWurf});
    };
    const liefere=(a)=>{
      const S=st[a.s], D=S.d, m=markeVon(S), hatAblage=m>0&&m<D;
      const L=a.last, r=L.kg/sandsackKetteKap(a.u).K;
      const tW=a.t;
      a.t+=S.kante?SANDSACK_KANTE_WUCHT_BASIS+SANDSACK_KANTE_WUCHT_R_K*Math.max(0,r-0.5):0;
      Z.lieferungen.push({kg:L.kg, saecke:L.saecke, ablieferung:a.t, u:a.u, s:a.s, quelle:L.s, kgListe:L.kgListe});
      if(F)rec(a,"wucht",tW,a.t,D,D,{kg:L.kg, saecke:L.saecke, sack:L});
      a.last=null; a.pos=D;
      if(hatAblage){ const v=sandsackKetteVLeer(a.u,a.E); a.walk={t0:a.t,E0:a.E,v}; a.zustand="zurueck"; a.t+=(D-m)/v; }
      else { const tG=a.t; gehe(a,D); if(F)rec(a,"geh",tG,a.t,D,0); a.pos=0; a.zustand="amStapel"; a.bereit=true; }
    };
    const nimmVomHaufen=(a)=>{
      const m=markeVon(st[a.s]);
      const h=Z.haufen[a.s].shift();
      const tVor=a.t;
      a.t=Math.max(a.t,h.bereit);
      if(F&&a.t>tVor)rec(a,"wartet",tVor,a.t,m,m);
      pause(a);
      a.last=h.last;
      const tA=a.t;
      a.t+=0.5+0.6*a.last.kg/sandsackKetteKap(a.u).K;
      if(F){ if(h.film)h.film.t1=tA; rec(a,"auf",tA,a.t,m,m,{kg:a.last.kg, saecke:a.last.saecke, sack:a.last, vomBoden:true}); }
      a.pos=m; a.zustand="traegtAb";
    };
    const zumStapel=(a,von)=>{ const tG=a.t; gehe(a,von); if(F)rec(a,"geh",tG,a.t,von,0); a.pos=0; a.zustand="amStapel"; a.bereit=true; };
    // Wer auf einen anderen gewartet hat: der Warte-Abschnitt endet jetzt (nur Film).
    const warteEnde=(y,bis)=>{ if(F&&bis>y.wartetSeit)rec(y,"wartet",y.wartetSeit,bis,y.pos,y.pos,{auf:y.wartetAuf}); };
    const andere=(a)=>ag.filter(x=>x!==a&&x.s===a.s);
    const wartetAufA=(a)=>{ for(const x of ag)if(x.zustand==="wartet"&&x.wartetAuf===a.i&&x.s===a.s)return x; return null; };
    // VERLETZUNG: an einer Entscheidung des Traegers (nie mitten auf einer Strecke) knickt er ein: liegt kurz und traegt danach mit
    // halber Kraft weiter, oder scheidet aus (Sack bleibt liegen, wer auf ihn wartete, geht zum Stapel). Ohne `vm` passiert nichts.
    const verletzt=(a)=>{
      a.vmDone=true;
      const raus=a.vm.faktor<=0, halt=a.vm.ab<=0?0:SANDSACK_VM_HALT, x=a.pos, tV=a.t;
      if(F&&halt){ rec(a,"verletzt",tV,raus?1e9:tV+halt,x,x,{kg:a.last?a.last.kg:0, saecke:a.last?a.last.saecke:0, raus}); }
      if(F)F.vorfall.push({i:a.i, s:a.s, t:tV, raus, start:!halt});
      if(raus){
        for(const y of ag)if(y.zustand==="wartet"&&y.wartetAuf===a.i){ warte(y,a.t); warteEnde(y,a.t); y.t=a.t; y.wartetAuf=-1; zumStapel(y,markeVon(st[y.s])); }
        a.last=null; a.zustand="raus"; a.t=Infinity;
      }else{ sandsackFreiSchwaechen(a.u,a.vm.faktor); a.t+=halt; }
    };
    for(let guard=0;guard<40000;guard++){
      let a=null;
      for(const x of ag)if(x.zustand!=="wartet"&&(!a||x.t<a.t))a=x;
      if(!a||a.t>tStop)break;
      if(a.vm&&!a.vmDone&&a.zustand!=="zurueck"&&a.t>=(a.vm.ab<=0?0:Math.min(0.82,Math.max(0.05,a.vm.ab))*T)){ verletzt(a); continue; }
      const S=st[a.s], D=S.d, m=markeVon(S), fE=fEVon(S), hatAblage=m>0&&m<D, haufen=Z.haufen[a.s];
      if(a.zustand==="amStapel"){
        if(a.bereit){
          a.bereit=false;
          if(mitWechsel&&a.frei!=null){
            const ziel=sandsackFreiWahl(Z,st,T,a);
            if(ziel!==a.s){
              const von=a.s, tLos=a.t;
              // Wer auf a gewartet hat (freiWarten), geht jetzt doch zum Stapel.
              for(const y of ag)if(y.zustand==="wartet"&&y.wartetAuf===a.i){
                warte(y,a.t); warteEnde(y,a.t); y.t=a.t; y.wartetAuf=-1; zumStapel(y,markeVon(st[y.s]));
              }
              gehe(a,sandsackFreiWeg(st,von,ziel));
              a.s=ziel;
              a.wechsel.push({t:tLos, ankunft:a.t, von, nach:ziel});
              if(F)rec(a,"wechsel",tLos,a.t,0,0,{s:von, nach:ziel});
              continue;
            }
          }
        }
        pause(a);
        let kgListe=[S.kg];
        if(S.doppelnErlaubt&&KO.doppeln){
          const {Kf}=sandsackKetteKap(a.u);
          if(2*S.kg/Kf<=KO.doppelnSchwelle+KO.doppelnAnsageK*(a.u.ANSAGE-50)){ kgListe=[S.kg,S.kg]; a.doppelt++; }
        }
        const kg=kgListe.reduce((x,y)=>x+y,0);
        a.last={kg, saecke:kgListe.length, kgListe, s:a.s};
        const tA=a.t;
        a.t+=0.5+0.6*kg/sandsackKetteKap(a.u).K;
        if(F)rec(a,"auf",tA,a.t,0,0,{kg, saecke:kgListe.length, sack:a.last});
        if(hatAblage){ leg(a,0,m,true); a.pos=m; a.zustand="anAblage"; }
        else { leg(a,0,D,true); liefere(a); }
      }else if(a.zustand==="anAblage"){
        const t0=a.t, W=wartetAufA(a);
        // Direktuebergabe an den, der auf a wartet, sonst an den, der gerade vom Silo kommt und
        // binnen ketteFenster an der Ablage waere (der fruehste). Bei zwei je Station ist das
        // genau der Partner aus sandsackKetteSchicht().
        let P=null;
        if(W&&W.E<W.schwelle)P=W;
        else for(const x of andere(a))
          if(x.zustand==="zurueck"&&x.E<x.schwelle&&x.t-t0<=KO.ketteFenster&&(!P||x.t<P.t))P=x;
        const direktMoeglich=!!P;
        const nimmtAb=andere(a).some(x=>x.zustand==="wartet"||x.zustand==="zurueck"||x.zustand==="traegtAb")
          &&(!KO.ablagePlaetze||haufen.length<KO.ablagePlaetze);
        const wahl=sandsackKetteWahl(a,{direktMoeglich, nimmtAb, haufen:haufen.length,
          dELeg:sandsackKetteDE(a.u,a.last.kg,D-m,fE)});
        a.entsch[wahl]++; a.entschSt[a.s][wahl]++;
        if(Z.protokoll)Z.protokoll.push({i:a.i, s:a.s, t:t0, wahl, E:a.E, schwelle:a.schwelle, haufen:haufen.length, direktMoeglich});
        if(F)F.entsch.push({i:a.i, s:a.s, t:t0, wahl, an:wahl==="direkt"?P.i:(wahl==="normal"&&W?W.i:-1), kg:a.last.kg});
        if(wahl==="normal"){
          const tL=a.t;
          a.t+=KO.ablegenK*(0.5+0.6*a.last.kg/sandsackKetteKap(a.u).K);
          if(F)rec(a,"ablegen",tL,a.t,m,m,{kg:a.last.kg, saecke:a.last.saecke, sack:a.last});
          const hf=F?{s:a.s, kg:a.last.kg, saecke:a.last.saecke, x:m, t0:a.t, t1:Infinity, von:a.i}:null;
          if(hf)F.haufen.push(hf);
          haufen.push({last:a.last, bereit:a.t, ...(hf?{film:hf}:{})}); a.last=null;
          a.E=Math.max(0,a.E-sandsackKetteRastRate(a.u)*KO.rastSek); a.rastZeit+=Math.max(0,Math.min(a.t+KO.rastSek,T)-Math.min(a.t,T)); a.t+=KO.rastSek;
          if(F)rec(a,"rast",a.t-KO.rastSek,a.t,m,m);
          zumStapel(a,m);
          if(W){ warte(W,haufen[0].bereit); W.t=W.wartetSeit; W.wartetAuf=-1; nimmVomHaufen(W); }
        }else if(wahl==="direkt"){
          let x=m;
          if(P.zustand==="zurueck"){
            const vA=sandsackKetteVLast(a.u,a.last.kg,a.E), gap=(P.t-t0)*P.walk.v, tau=gap/(vA+P.walk.v);
            x=m+vA*tau;
            leg(a,m,x,false);
            P.seg.push({start:P.walk.t0, ende:t0+tau});
            P.E=Math.max(0,P.walk.E0-sandsackKetteRegen(P.u,D-x));
            if(F)rec(P,"geh",P.walk.t0,t0+tau,D,x);
          }else{
            warte(P,t0);
            warteEnde(P,t0);
          }
          // FREUND UND RIVALE: die Uebergabe von Hand zu Hand (beide stehen beieinander) laeuft unter Freunden ein wenig flotter, unter Rivalen zaeher.
          let tUeb=a.t+SANDSACK_WECHSEL_SEK;
          if(sozAn()){
            const wA=sozWertVon(a,P.u.n)||sozWertVon(P,a.u.n);
            tUeb=a.t+SANDSACK_WECHSEL_SEK*(1-sozNeigung(wA,"helfen"));
            const paar=Math.min(a.i,P.i)+"|"+Math.max(a.i,P.i);
            if(F&&Math.abs(wA)>=SOZ.schwelle&&!Z.sozGesehen.has(paar)){ Z.sozGesehen.add(paar); F.soz.push({t:a.t, i:a.i, an:P.i, s:a.s, w:wA}); }
          }
          if(F){ rec(a,"uebergabe",a.t,tUeb,x,x,{kg:a.last.kg, saecke:a.last.saecke, sack:a.last, rolle:"gibt", an:P.i});
            rec(P,"uebergabe",a.t,tUeb,x,x,{kg:a.last.kg, saecke:a.last.saecke, sack:a.last, rolle:"nimmt", von:a.i}); }
          P.last=a.last; P.pos=x; P.t=tUeb; P.zustand="traegtAb"; P.walk=null; P.wartetAuf=-1;
          a.last=null; a.t=tUeb;
          zumStapel(a,x);
        }else{ // durch / erzwungen
          if(W){ warte(W,t0); warteEnde(W,t0); W.t=t0; W.wartetAuf=-1; zumStapel(W,m); }
          pause(a);
          leg(a,m,D,true); liefere(a);
        }
      }else if(a.zustand==="traegtAb"){
        pause(a);
        leg(a,a.pos,D,true); liefere(a);
      }else if(a.zustand==="zurueck"){
        a.E=Math.max(0,a.walk.E0-sandsackKetteRegen(a.u,D-m)); a.seg.push({start:a.walk.t0, ende:a.t});
        if(F)rec(a,"geh",a.walk.t0,a.t,D,m);
        a.walk=null; a.pos=m;
        if(haufen.length)nimmVomHaufen(a);
        else{
          let Q=null;
          for(const x of andere(a))
            if(x.zustand==="anAblage"&&x.t-a.t<=KO.ketteFenster&&!wartetAufA(x)&&(!Q||x.t<Q.t))Q=x;
          if(Q&&a.E<a.schwelle){ a.zustand="wartet"; a.wartetSeit=a.t; a.wartetAuf=Q.i; a.t=Infinity; }
          else{
            // FLAG 10, freiWarten: kommt bald ein Beladener (am Stapel oder auf dem Weg zur
            // Ablage, noch von niemandem erwartet), waegt a ab, ob er wartet.
            let R=null;
            if(mitWechsel&&KO.freiWarten&&a.frei!=null&&a.E<a.schwelle)
              for(const x of andere(a))
                if((x.zustand==="amStapel"||x.zustand==="anAblage")&&!wartetAufA(x)&&(!R||x.t<R.t))R=x;
            if(R&&sandsackFreiWarteWahl(Z,st,T,a,R)){ a.zustand="wartet"; a.wartetSeit=a.t; a.wartetAuf=R.i; a.t=Infinity; a.warten++; }
            else zumStapel(a,m);
          }
        }
      }
    }
    // FILM: was bei der Schlusshupe noch offen ist (Rueckweg vom Silo, Warten an der Ablage).
    if(F)for(const a of ag){
      if(a.zustand==="zurueck"&&a.walk){ const S=st[a.s]; rec(a,"geh",a.walk.t0,a.t,S.d,markeVon(S)); }
      else if(a.zustand==="wartet")rec(a,"wartet",a.wartetSeit,Infinity,a.pos,a.pos,{auf:a.wartetAuf});
    }
    return Z;
  }
  function sandsackFreiSchicht(team,st,T,protokoll){
    const Z=sandsackFreiStart(team);
    // FILM (Stufe 3, reine Anzeige) nur im Hauptlauf — derselbe Schalter wie das Protokoll.
    if(protokoll){ Z.protokoll=[]; Z.entscheidungen=[]; Z.warteEntscheidungen=[];
      Z.film={spuren:Z.ag.map(()=>[]), haufen:[], entsch:[], vorfall:[], soz:[]}; }
    // Eine Verletzung aendert die Heberwerte nur fuer diesen Durchlauf; danach stehen sie wieder wie vorher (die Gegenrechnungen starten frisch).
    const vorher=Z.ag.filter(a=>a.vm).map(a=>[a.u,Object.fromEntries(SANDSACK_VM_KANAELE.map(k=>[k,a.u[k]]))]);
    sandsackFreiLauf(Z,st,T,T,true);
    for(const [u,alt] of vorher)Object.assign(u,alt);
    return {agenten:Z.ag, lieferungen:Z.lieferungen.filter(l=>l.ablieferung<=T), protokoll:Z.protokoll,
      entscheidungen:Z.entscheidungen, warteEntscheidungen:Z.warteEntscheidungen, haufenRest:Z.haufen.reduce((s,h)=>s+h.length,0), verstoesse:Z.verstoesse,
      film:Z.film||null};
  }
  // VORSCHAU DER KI: Arbeit (Silo-kg-Aequivalente) an Station x von jetzt (a.t) bis tEnd, mit
  // oder ohne Traeger a, alle anderen dort im jetzigen Zustand, ohne Wuerfel, ohne weitere
  // Wechsel. Mit a an einer anderen Station: a kommt erst nach dem Fussweg dort an.
  function sandsackFreiVorschau(Z,st,T,a,x,mitA,tEnd,aufbau){
    const leer=()=>({normal:0,durch:0,direkt:0,erzwungen:0});
    const kl=(y)=>({...y, wurfVon:()=>1, legs:[], seg:[], walk:y.walk?{...y.walk}:null, entsch:leer(),
      entschSt:[leer(),leer(),leer()], wechsel:[], frei:null, bereit:false, vm:null});
    const ag=[];
    for(const y of Z.ag)if(y!==a&&y.s===x)ag.push(kl(y));
    if(mitA&&aufbau){ const c=kl(a); aufbau(c); ag.push(c); }
    else if(mitA){
      const c=kl(a);
      if(x!==a.s){
        const len=sandsackFreiWeg(st,a.s,x);
        c.t+=len/sandsackKetteVLeer(c.u,c.E); c.E=Math.max(0,c.E-sandsackKetteRegen(c.u,len)); c.s=x;
      }
      ag.push(c);
    }
    if(!ag.length)return 0;
    const V={ag, haufen:[0,1,2].map(j=>j===x?Z.haufen[x].slice():[]), lieferungen:[], protokoll:null,
      entscheidungen:null, verstoesse:0};
    sandsackFreiLauf(V,st,T,tEnd,false);
    const t0=a.t, D=st[x].d, wk=sandsackFreiWertJeKg(st)[x];
    let w=0;
    for(const y of ag)for(const l of y.legs){
      const lo=Math.max(l.start,t0), hi=Math.min(l.ende,tEnd);
      if(hi<=lo)continue;
      w+=wk*l.kg*l.len/D*(l.ende>l.start?(hi-lo)/(l.ende-l.start):1);
    }
    return w;
  }
  // DIE STATIONSWAHL. Rueckgabe: Zielstation (a.s = bleiben).
  //   a.frei 0  KI nach awareness: wahrgenommener Vorteil = delta + Rauschen - Schwelle, das
  //             Maximum gewinnt, wenn es > 0 ist.
  //          2  zufaellig gleichverteilt unter den drei Stationen (schlechtester Fall)
  //          3  zufaellig: mit freiZufallRate wechseln, Ziel gleichverteilt unter den zwei anderen
  //          4  perfekt: delta ohne Rauschen und ohne Sturheit (nur freiSchwelle)
  // delta[x] = Grenzbeitrag an x minus Grenzbeitrag hier (Vorschau, s.o.). Bei Protokoll wird je
  // Entscheidung auch die Orakel-Wahl (perfekt) und das Bedauern (delta Orakel - delta Wahl)
  // notiert — damit laesst sich messen, ob hohe awareness wirklich besser entscheidet.
  function sandsackFreiWahl(Z,st,T,a){
    const KO=SANDSACK_PAR_KONF, r=()=>a.entVon(a.eIdx++);
    // freiNoteRef 1 (nur Referenztraeger der Kontext-Inversion): dorthin, wo der Spieler zu
    // dieser Zeit war (bei einem Wechsel unterwegs: sein Ziel). Keine Formatregeln, denn die
    // Referenz steht an der Stelle des Spielers, der sie schon eingehalten hat.
    if(a.frei===5){ let z=a.pfadStart; for(const w of a.pfad)if(w.t<=a.t)z=w.nach; return z; }
    // FORMATREGELN (gelten fuer KI UND Zufall): der Letzte an einer Station geht nicht weg
    // (freiMinBesetzung), und eine volle Station nimmt niemanden mehr auf (freiPlaetze; wer
    // gerade dorthin unterwegs ist, zaehlt schon mit).
    const kopf=[0,0,0];
    for(const y of Z.ag)kopf[y.s]++;
    if(KO.freiMinBesetzung>=1&&kopf[a.s]<=KO.freiMinBesetzung)return a.s;
    const offen=(x)=>x!==a.s&&(!KO.freiPlaetze||kopf[x]<KO.freiPlaetze)
      &&(!(KO.freiRMax>0)||st[x].kg/sandsackKetteKap(a.u).K<=KO.freiRMax);
    const ziele=[0,1,2].filter(offen);
    if(!ziele.length)return a.s;
    const braucheDelta=a.frei===0||a.frei===4||!!Z.entscheidungen;
    const delta=[0,0,0];
    if(braucheDelta){
      const tEnd=Math.min(T,a.t+KO.freiHorizont);
      const hier=sandsackFreiVorschau(Z,st,T,a,a.s,true,tEnd)-sandsackFreiVorschau(Z,st,T,a,a.s,false,tEnd);
      // EINHEITENFREI: Vorteil als Anteil dessen, was ein Referenztraeger der Stufe 50 an MEINER
      // Station im Vorschaufenster schafft (in der Waehrung von freiWertung). Rauschen und
      // Schwellen gelten damit fuer Silo-kg und Arbeitswert gleich.
      const basis=Math.max(1e-6,(tEnd-a.t)*sandsackFreiWertJeKg(st)[a.s]/Math.max(1e-9,sandsackFreiSekJeKg(st)[a.s]));
      for(const x of ziele)
        delta[x]=(sandsackFreiVorschau(Z,st,T,a,x,true,tEnd)-sandsackFreiVorschau(Z,st,T,a,x,false,tEnd)-hier)/basis;
    }
    let orakel=a.s, obest=0;
    for(const x of ziele)if(delta[x]-KO.freiSchwelle>obest){ obest=delta[x]-KO.freiSchwelle; orakel=x; }
    let ziel=a.s;
    if(a.frei===2){ const w=[a.s,...ziele]; ziel=w[Math.min(w.length-1,Math.floor(r()*w.length))]; }
    else if(a.frei===3){ const u1=r(), u2=r(); if(u1<KO.freiZufallRate)ziel=ziele[Math.min(ziele.length-1,Math.floor(u2*ziele.length))]; }
    else{
      const perfekt=a.frei===4, aw=Math.max(0,Math.min(100,a.aw))/100;
      const sig=perfekt?0:KO.freiRauschen*(1-aw), thr=KO.freiSchwelle+(perfekt?0:KO.freiStur*(1-aw));
      let best=0;
      for(const x of ziele){
        const u1=Math.max(1e-12,r()), u2=r(), z=Math.sqrt(-2*Math.log(u1))*Math.cos(2*Math.PI*u2);
        const p=delta[x]+sig*z-thr;
        if(p>best){ best=p; ziel=x; }
      }
    }
    if(Z.entscheidungen)Z.entscheidungen.push({i:a.i, t:a.t, s:a.s, ziel, orakel, delta:delta.slice(),
      aw:a.aw, bedauern:delta[orakel]-delta[ziel]});
    return ziel;
  }
  // WARTEN AM UEBERGABEPUNKT (freiWarten 1): Vorschau der eigenen Station mit a wartend auf R
  // gegen a zurueck zum Stapel, dieselbe Einheit, dasselbe Rauschen, dieselbe Sturheit wie die
  // Stationswahl (die Gewohnheit ist "zurueck zum Stapel"). Rueckgabe true = warten.
  function sandsackFreiWarteWahl(Z,st,T,a,R){
    const KO=SANDSACK_PAR_KONF, r=()=>a.entVon(a.eIdx++);
    const tEnd=Math.min(T,a.t+KO.freiHorizont), m=st[a.s].ketteMarke!=null?st[a.s].ketteMarke:KO.ketteMarke;
    const vWarte=sandsackFreiVorschau(Z,st,T,a,a.s,true,tEnd,(c)=>{ c.zustand="wartet"; c.wartetSeit=a.t; c.wartetAuf=R.i; c.t=Infinity; });
    const vGehe=sandsackFreiVorschau(Z,st,T,a,a.s,true,tEnd,(c)=>{
      c.t+=m/sandsackKetteVLeer(c.u,c.E); c.E=Math.max(0,c.E-sandsackKetteRegen(c.u,m)); c.pos=0; c.zustand="amStapel"; });
    const basis=Math.max(1e-6,(tEnd-a.t)*sandsackFreiWertJeKg(st)[a.s]/Math.max(1e-9,sandsackFreiSekJeKg(st)[a.s]));
    const d=(vWarte-vGehe)/basis;
    const u1=Math.max(1e-12,r()), u2=r(), z=Math.sqrt(-2*Math.log(u1))*Math.cos(2*Math.PI*u2);
    if(a.frei===2||a.frei===3)return u1<0.5;
    const perfekt=a.frei===4, aw=Math.max(0,Math.min(100,a.aw))/100;
    const sig=perfekt?0:KO.freiRauschen*(1-aw), thr=KO.freiSchwelle+(perfekt?0:KO.freiStur*(1-aw));
    if(Z.warteEntscheidungen)Z.warteEntscheidungen.push({i:a.i, d, aw:a.aw});
    return d+sig*z-thr>0;
  }
  // DAS MASS DER NOTE (freiNoteMass): Arbeit je Bewegungssekunde wie sandsackKetteMass() mit
  // noteKetteModus >= 2, die Arbeit aber je Teilstrecke in der Waehrung der Station.
  function sandsackFreiMass(A,T,st){
    if(SANDSACK_PAR_KONF.freiNoteMass!==1)return sandsackKetteMass(A,T);
    const sek=sandsackFreiSekJeKg(st);
    const w=A.legs.reduce((s,l)=>s+sek[l.s]*l.kg*l.len/st[l.s].d*
      (l.ende<=T?1:(l.start>=T?0:(T-l.start)/(l.ende-l.start))),0);
    return w/Math.max(1,A.seg.reduce((s,g)=>s+Math.max(0,Math.min(g.ende,T)-Math.min(g.start,T)),0));
  }
  // KONTEXT-INVERSION UEBER DIE MANNSCHAFT: wie sandsackKetteNoteKontext(), nur dass der
  // Referenztraeger in der ganzen Mannschaft steht (Startstation des Spielers) und selbst
  // die Stationen waehlt. freiNoteAw 0: mit der awareness des Spielers, 1: mit awareness 50.
  function sandsackFreiNoteKontext(team,k,st,mass,pfad){
    const KO=SANDSACK_PAR_KONF, T=KO.zeitfenster, tab=[], schritt=Math.max(1,KO.freiNoteSchritt);
    const folgt=KO.freiNoteRef===1&&team[k].frei!=null;
    for(let v=0;v<=100+1e-9;v+=schritt){
      const t2=team.map((c,j)=>j===k?{...c, vm:null, u:sandsackWegCRefProfil(v), haltung:{mut:0.5,team:0.5}, wurfVon:()=>1,
          aw:KO.freiNoteAw===1?50:c.aw, ...(folgt?{frei:5, pfad:pfad||[]}:{})}
        :{...c, wurfVon:()=>1});
      tab.push({v, w:sandsackFreiMass(sandsackFreiSchicht(t2,st,T,false).agenten[k],T,st)});
    }
    for(let i=1;i<tab.length;i++)tab[i].w=Math.max(tab[i].w,tab[i-1].w);
    if(mass<=tab[0].w)return 0;
    if(mass>=tab[tab.length-1].w)return tab[tab.length-1].v;
    for(let i=0;i<tab.length-1;i++){
      const a=tab[i], b=tab[i+1];
      if(mass>=a.w&&mass<=b.w)return b.w>a.w?a.v+(b.v-a.v)*(mass-a.w)/(b.w-a.w):a.v;
    }
    return tab[tab.length-1].v;
  }
  // Zeit je Station in der Schicht (Index 3 = unterwegs zwischen zwei Stapeln).
  function sandsackFreiStationZeit(A,start,T){
    const z=[0,0,0,0];
    let s=start, t=0;
    for(const w of A.wechsel){
      const t1=Math.min(w.t,T), t2=Math.min(w.ankunft,T);
      z[s]+=Math.max(0,t1-t); z[3]+=Math.max(0,t2-t1); s=w.nach; t=t2;
    }
    z[s]+=Math.max(0,T-t);
    return z;
  }
  function baueSandsackParallelFrei(art,mine,gegner,saat){
    const KO=SANDSACK_PAR_KONF, T=KO.zeitfenster, st=sandsackFreiStationen();
    const freiVon=(side)=>{ const m=side===0?KO.freiModusHeim:KO.freiModusGast; const mo=m>=0?m:KO.freiModus; return mo===1?null:mo; };
    for(const u of TEILNEHMER){
      u.runden=[]; u.summe=0; u.aktuell=-1;
      u.lastKg=0; u.lastSaecke=0; u.lastRutscher=0; u.lastPausen=0; u.lastDoppelt=0;
      u.laufNr=null; u.laufGewonnen=false; u.tragenote=null; u.parStation=null;
      u.parEntsch=null; u.parHaltung=null; u.parOptionKg=null; u.parRolle=null;
      u.parSackKlassen=undefined; u.parFrei=undefined;
    }
    const awVon=(u)=>{
      const seitenFest=u.side===0?KO.freiAwHeim:KO.freiAwGast;
      if(seitenFest>=0)return seitenFest;
      return KO.freiAwFest>=0?KO.freiAwFest:Math.max(0,Math.min(100,Number(u.attr&&u.attr.awareness)||0));
    };
    const seitenDaten=[mine,gegner].map((spieler,side)=>{
      const u6=spieler.map(p=>TEILNEHMER.find(x=>x.side===side&&x.n===p.n)).filter(Boolean);
      const wahl=side===0?KO.zuteilungHeim:KO.zuteilungGast;
      const zut=sandsackParZuteilung(u6,wahl===2?"formel":"last");
      const team=u6.map((u,i)=>{
        const w=sandsackParWuerfe(saat,side,i), e=sandsackFreiWuerfe(saat,side,i);
        const plan=buehnePlan.get(u);
        return {u, haltung:sandsackKetteHaltung(spieler.find(p=>p.n===u.n)), wurfVon:(j)=>w[j]??1,
          entVon:(j)=>e[j]??0.5, aw:awVon(u), s:zut[i], frei:freiVon(side), vm:plan?plan.vm:null, bz:plan?plan.bz:null};
      });
      const erg=sandsackFreiSchicht(team,st,T,true);
      // Verletzungen und Begegnungen dieses Hauptlaufs fuer die App (`r.verletzungen`/`r.begegnungen`).
      if(erg.film){
        for(const v of erg.film.vorfall){ const c=team[v.i]; buehneVorfaelle.push(vmVorfall(c.u.n,null,v.start?"angeschlagen":"sturz",Math.round(v.t),v.t/T,c.vm,null)); c.vm.gemeldet=true; }
        for(const q of erg.film.soz)buehneSozListe.push({art:"hilfe", a:team[q.i].u.n, b:team[q.an].u.n, abstandM:0.5});
      }
      const kgVon=(e)=>e.lieferungen.reduce((a,l)=>a+l.kg,0);
      const kg=kgVon(erg), saecke=erg.lieferungen.reduce((a,l)=>a+l.saecke,0);
      // Arbeitswert (immer berechnet; Mannschaftswertung nur bei freiWertung 1) und kg je Station
      const sekJeKg=sandsackFreiSekJeKg(st);
      const arbeit=erg.lieferungen.reduce((a,l)=>a+l.kg*sekJeKg[l.s],0);
      const kgJeStation=[0,1,2].map(j=>erg.lieferungen.filter(l=>l.s===j).reduce((a,l)=>a+l.kg,0));
      // DIAGNOSE "kein toter Knopf" wie Flag 8/9: ein Traeger mit fester Kettenwahl (1 normal,
      // 2 durch, 3 direkt wo moeglich), alle anderen KI, gleiche Wuerfe; Silo-kg der MANNSCHAFT.
      const optKg=KO.freiOhneNote?team.map(()=>[0,0,0]):team.map((c,k)=>[1,2,3].map(mo=>kgVon(sandsackFreiSchicht(team.map((cc,j)=>j===k?{...cc,modus:mo}:cc),st,T,false))));
      const entsch={normal:0,durch:0,direkt:0,erzwungen:0};
      let kgm=0, rutscher=0, pausen=0, doppelt=0, wechsel=0;
      const spieler6=erg.agenten.map((A,k)=>{
        const w=sandsackKetteW(A.legs,T);
        kgm+=w; rutscher+=A.rutscher; pausen+=A.pausen; doppelt+=A.doppelt; wechsel+=A.wechsel.length;
        for(const x of Object.keys(entsch))entsch[x]+=A.entsch[x];
        const mass=sandsackFreiMass(A,T,st);
        const anteil=(l)=>l.ende<=T?1:(l.start>=T?0:(T-l.start)/(l.ende-l.start));
        const ents=(erg.entscheidungen||[]).filter(x=>x.i===k);
        const klassen={1:[],2:[],3:[]};
        for(const l of A.legs)for(const kgS of l.kgListe)if(!klassen[l.s+1].includes(kgS))klassen[l.s+1].push(kgS);
        return {u:A.u, station:team[k].s, note:KO.freiOhneNote?null:sandsackFreiNoteKontext(team,k,st,mass,A.wechsel),
          kg:A.legs.reduce((a,l)=>a+l.kg*l.len*anteil(l)/st[l.s].d,0),
          saecke:A.legs.reduce((a,l)=>a+l.saecke*l.len*(l.ende<=T?1:0)/st[l.s].d,0),
          rutscher:A.rutscher, pausen:A.pausen, doppelt:A.doppelt, entsch:{...A.entsch}, haltung:A.h,
          optionKg:[...optKg[k],kg],
          frei:{aw:team[k].aw, wechsel:A.wechsel.length,
            pfad:A.wechsel.map(x=>[x.von+1,x.nach+1,+x.t.toFixed(1)]),
            zeit:sandsackFreiStationZeit(A,team[k].s,T).map(x=>+x.toFixed(1)),
            entschSt:A.entschSt.map(x=>({...x})),
            entscheidungen:ents.length, bedauern:ents.length?+(ents.reduce((a,x)=>a+x.bedauern,0)/ents.length).toFixed(4):0,
            orakelTreffer:ents.filter(x=>x.ziel===x.orakel).length,
            orakelWechsel:ents.filter(x=>x.orakel!==x.s).length, warten:A.warten,
            klassen}};
      });
      return {u6, spieler6, kg, saecke, arbeit, kgJeStation, kgm, rutscher, pausen, doppelt, entsch, wechsel,
        haufenRest:erg.haufenRest, verstoesse:erg.verstoesse,
        quelleOk:erg.lieferungen.every(l=>l.quelle===l.s&&l.kgListe.every(x=>x===st[l.s].kg)),
        // nur fuer SANDSACK_PAR_FILM (Stufe 3, Anzeige) — geht in keine Wertung
        film:erg.film, filmTeam:team, filmAgenten:erg.agenten, filmLieferungen:erg.lieferungen};
    });
    const [A,B]=seitenDaten;
    // Mannschaft: freiWertung 0 mehr Silo-kg (dann Saecke), 1 mehr Arbeitswert (dann Silo-kg).
    let sieger=KO.freiWertung===1
      ?(A.arbeit!==B.arbeit?(A.arbeit>B.arbeit?0:1):(A.kg!==B.kg?(A.kg>B.kg?0:1):null))
      :(A.kg!==B.kg?(A.kg>B.kg?0:1):(A.saecke!==B.saecke?(A.saecke>B.saecke?0:1):null));
    if(sieger==null)sieger=cypherHash(normalisiereSaat(saat),977)%2;
    for(const S of seitenDaten)for(const x of S.spieler6){
      const u=x.u;
      u.tragenote=x.note==null?null:+x.note.toFixed(2);
      u.summe=x.note==null?0:Math.round(x.note*10);
      u.parStation=x.station+1;
      u.lastKg=Math.round(x.kg); u.lastSaecke=+x.saecke.toFixed(2);
      u.lastRutscher=x.rutscher; u.lastPausen=x.pausen; u.lastDoppelt=x.doppelt;
      u.parEntsch=x.entsch; u.parHaltung={mut:+x.haltung.mut.toFixed(3), team:+x.haltung.team.toFixed(3), pers:x.haltung.pers||null};
      u.parOptionKg=x.optionKg; u.parRolle="kette"; u.parFrei=x.frei;
      u.laufNr=0; u.laufGewonnen=sieger===u.side;
    }
    const lauf={nr:0, sieger, ende:T, endeBeide:T, zeit:[T,T], fertig:[false,false],
      abgeliefertKg:[A.kg,B.kg], saecke:[A.saecke,B.saecke], kgm:[A.kgm,B.kgm], arbeit:[A.arbeit,B.arbeit],
      kgJeStation:[A.kgJeStation,B.kgJeStation], wertung:KO.freiWertung===1?"arbeitswert":"silo-kg",
      rutscher:[A.rutscher,B.rutscher], pausen:[A.pausen,B.pausen], doppelt:[A.doppelt,B.doppelt],
      entsch:[A.entsch,B.entsch], haufenRest:[A.haufenRest,B.haufenRest],
      wechsel:[A.wechsel,B.wechsel], verstoesse:[A.verstoesse,B.verstoesse], quelleOk:[A.quelleOk,B.quelleOk],
      stationen:seitenDaten.map(S=>S.spieler6.map(x=>({n:x.u.n, station:x.station+1}))),
      traeger:seitenDaten.map(S=>S.spieler6.map(x=>x.u.n))};
    SANDSACK_WEGC={format:"parallel-frei", variante:10, zuteilung:"last", freiModus:KO.freiModus,
      laeufe:[lauf], seiten:[sieger===0?1:0, sieger===1?1:0],
      sendezeitSim:T, sendezeitBeide:T, abgeliefertKg:[A.kg,B.kg]};
    // STUFE 3 (Sichtbarkeit, 06.10.): der Film der Schicht fuer das Buehnenbild — eigener
    // Global, NICHT in SANDSACK_WEGC (das die Messskripte ausgeben und hashen). Nur Lesestoff fuer
    // sandsackParSzeneBauen(); kein Feld hiervon geht in Wertung, Spielerwert oder Sieger.
    SANDSACK_PAR_FILM={T, sieger, wertung:lauf.wertung, sekJeKg:sandsackFreiSekJeKg(st),
      stationen:st.map(s=>({id:s.id, label:s.label, fable:s.fableLabel, kg:s.kg, d:s.d,
        marke:s.ketteMarke!=null?s.ketteMarke:KO.ketteMarke})),
      seiten:seitenDaten.map((S,side)=>({side, arbeit:S.arbeit, kg:S.kg, saecke:S.saecke,
        spuren:S.film?S.film.spuren:[], haufen:S.film?S.film.haufen:[], entsch:S.film?S.film.entsch:[], soz:S.film?S.film.soz:[],
        lieferungen:S.filmLieferungen.map(l=>({t:l.ablieferung, kg:l.kg, saecke:l.saecke, s:l.s, n:l.u.n})),
        traeger:S.filmTeam.map((c,i)=>({u:c.u, start:c.s, aw:c.aw, schwelle:S.filmAgenten[i].schwelle}))}))};
    buehneQueue=[];
  }

