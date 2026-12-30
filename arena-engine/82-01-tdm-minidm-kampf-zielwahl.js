  // ===================================================================================
  // TDM-GEFECHT — SEIT 11.11. DER ECHTE WERTUNGSPFAD (Verdrahtung, s.
  // lib/battle/arena-headless-runner.ts "ARENA_KAMPF_DISCIPLINE_IDS" und
  // lib/battle/arena-resolved-disciplines.ts "TDM_GEFECHT_VORLAUF_AKTIV").
  //
  // Chris woertlich: „Das was auf dem Feld passiert soll auch das in den Stats sein! Und
  // das in jeder Disziplin!" TDM lief bis zu dieser Verdrahtung produktiv ueber die
  // PPS-Duell-Bruecke (s. Kopfkommentar lib/battle/arena-resolved-disciplines.ts) — der echte
  // Zweikampf (build()/stepSim(), ARENA_ART.tdm) misst rho je Spiel nur 0,324-0,404 (s.
  // Kommentar bei ARENA_ART.tdm oben), weit unter der CLAUDE.md-Schranke. Dieser Block entstand
  // 10.11. als reiner Mess-/Prototyp-Schritt (additiv, an nichts angeschlossen) und ist seit
  // 11.11. der tatsaechliche Wertungspfad: `spieleTdmGefecht()` (s.u.) ist der Headless-
  // Einstiegspunkt fuer die Buchung, `build()`s TDM-Zweig (s. dort, tdmReplayStarten) spielt
  // GENAU DASSELBE Gefecht fuer die Live-Anzeige ab — "gezeigt = gebucht" durch dieselbe
  // Berechnung auf beiden Seiten, nicht durch einen Tick-Taktabgleich (TDM braucht den
  // Anzeige-Treue-Fix aus PR #1372/`anzeigeSechzigstel()` deshalb NICHT: `tdmGefecht()`
  // entscheidet synchron VOR dem ersten Tick, ruft `stepSim()`/`anzeigeSechzigstel()` nie).
  // Nach demselben Vorbild wie bfffaGefecht() (Battlefield-Pod, 02.11., bestand rho
  // 0,861-0,923 / Pp 4,8-20,2 bei k=2..6). Jede Zeile des urspruenglichen Prototyp-Blocks blieb
  // additiv: kein bestehender Bezeichner wird gelesen UM GEAENDERT ZU WERDEN, nur aufgerufen
  // (slotAufschlag, mitAufschlag, betroffeneAttribute, gewichtet, formVon, stufenWert,
  // eigHebung, eigMutator, gehoben, mdffaZufall, mdffaFormkartenFuer, bfPodPlatzierungAus,
  // normalisiereSaat — alle schon vorher da). Neu durch die Verdrahtung kommen NUR
  // `spieleTdmGefecht()`, `tdmReplayStarten()`/`tdmReplaySchritt()`/`tdmReplayEreignis()` und die
  // EINE Zeile in `stepSim()` dazu, die bei aktivem Replay frueh zurueckkehrt (s. dort) — exakt
  // das Muster, mit dem `KP.pod.replay` dort schon Battlefield abfaengt.
  // `node scripts/pruefe-wertung-fingerabdruck.mjs` zeigt deshalb ab dieser PR eine Aenderung
  // NUR in den TDM-Zeilen (s. docs/design/tdm-gefecht-abnahme-10-11.md fuer die Abnahmezahlen).
  //
  // ANDERS ALS BATTLEFIELD: TDM ist "reines Deathmatch" (ARENA_ART.tdm-Kommentar sagt das
  // ausdruecklich, ebenso der Kommentar bei ARENA_DOMINATION oben: "TDM und Mini-DM bleiben
  // reines Deathmatch"), kein Kontrollpunkt-Gefecht — also kein `orte`, kein Erobern, keine
  // Rotation. Die Rollen sind ebenfalls FEST (SLOTS_JE_DISC.tdm, sechs Stueck, unabhaengig von
  // der Kadergroesse k — derselbe feste Pfad, den Mini-DM vor seiner Sechs-Rollen-Erweiterung
  // hatte), nicht wie Battlefields BATTLEFIELD_SLOTS_JE_K.
  //
  // JEDES der neun TDM-Matrixgewichte (BASIS_JE_DISC.tdm, bit-identisch zur gesperrten Matrix
  // — TDM hat KEINEN Eintrag in spiel-eignung-overrides.ts) bekommt einen eigenen, benannten
  // Kanal — Budget-Methode, CLAUDE.md:
  //   health 20         STAND: die Lebenspunkte.
  //   power 28, torment 2  WUCHT: Schadenshoehe je Treffer (der dominante Kanal, wie die
  //                      Matrix es vorgibt — Power ist mit Abstand das schwerste Attribut).
  //   awareness 2        TREFFER: Chance, dass ein Schlag ueberhaupt landet.
  //   stamina 14         AUSDAUER: wie wenig die Wucht im spaeten Gefecht nachlaesst.
  //   spirit 12          DECKUNG: mindert jeden erlittenen Treffer.
  //   intelligence 6     SCHWACHSTELLE: Zielwahl trifft den angeschlagensten Gegner statt
  //                      zufaellig.
  //   determination 6    LETZTER ATEM: ein toedlicher Treffer laesst einmal stehen.
  //   charisma 10        BEFEHL: eigener Wucht-Multiplikator — ein Anfuehrer schlaegt mit mehr
  //                      Nachdruck zu (es gibt in TDM keine Eroberung, auf die Charisma sonst
  //                      ginge, vgl. Battlefield/`erobern`).
  // ===================================================================================
  // KAMPF-ZIELWAHL UND LAUFWEGE (28.11., docs/design/kampf-tdm-minidm-28-11.md) -- fuer TDM-Gefecht und Mini-DM-FFA.
  //
  // Chris 26.11.: „die spieler sollen sich wie beim basketball dynamisch bewegen und wirklich DIREKT angreifen und kaempfen
  // -- ihre supportive stats die mit rein fliessen sollen dafuer sorgen dass sie mehr oder weniger intelligent ihre gegner
  // waehlen genauso wie ihre persoenlichkeit“.
  //
  // Bis hierher waehlten beide Gefechte ihr Ziel gleichverteilt unter ALLEN lebenden Gegnern (TDM) bzw. allen drei anderen
  // (Mini-DM), quer ueber das Feld; die Anzeige liess die Figuren stehen und nur kurz anruckeln. Neu ("neu", Stempel
  // `seasonState.kampfRegel`, lib/resolve/kampf-regel.ts; "alt" ist das Verhalten davor Zeichen fuer Zeichen):
  //   * ORT IM PROTOKOLL: jeder Kaempfer hat eine Position (Leinwandpunkte, 1240x470). Je Takt laeuft er auf sein Ziel zu
  //     (hoechstens `schritt`), nimmt einen Platz im Kreis um das Ziel ein (FLANKE: mehrere Angreifer verteilen sich um den
  //     Gegner statt aufeinander zu stehen), zwei, die sich gegenseitig angehen, treffen sich in der Mitte. Zuschlagen kann
  //     nur, wer danach in Reichweite steht -- sonst laeuft er an ("anlauf"). Tempo ist fuer alle gleich: Speed steht in
  //     keiner der beiden Matrizen.
  //   * ZIELWAHL ALS ABWAEGUNG: Naehe (keine Ziele quer ueber das Feld), Bindung an das bisherige Ziel, und -- je kluger,
  //     desto staerker -- angeschlagene Gegner und Fokusfeuer (dorthin, wo die eigenen Leute schon schlagen). KLUGHEIT kommt
  //     aus den unterstuetzenden Attributen der Matrix: TDM Intelligence + Awareness (6 + 2), Mini-DM Dexterity + Will
  //     (10 + 14; die Mini-DM-Matrix fuehrt kein Kopf-Attribut). Wer wenig davon hat, waehlt lauter (mehr Zufall).
  //   * PERSOENLICHKEIT (leitePers(): Klasse, Rasse, Unterklassen, Traits) gibt die Neigung: Bollwerk nimmt, was auf ihn
  //     zukommt (der Naechste, wer ihn angeht), Draufgaenger den Staerksten, Duellant den Gefaehrlichsten (wer ihn angeht,
  //     sonst den Staerksten), Schleicher den Vereinzelten, Beschuetzer den, der an den eigenen Leuten haengt, Opportunist
  //     den Schwaechsten.
  //   * SCHWACHSTELLE (TDM: Intelligence wie bisher; Mini-DM: wie bisher fuer alle gleich) liest nur noch einen Gegner in
  //     der Naehe, der WIRKLICH angeschlagen ist -- vorher griff sie im ersten Takt, wo alle voll stehen, den mit dem
  //     kleinsten Stand an (Befund Mini-DM Spieltag 12: Aeon Flux nach einem Takt K.o., Wertung 2).
  // Wertung, Kanaele, Schaden, K.o.-Regeln und Rundenpunkte bleiben unveraendert. Alles Wuerfeln ueber mdffaZufall() mit
  // eigenen Zweck-Nummern -- die Wuerfe der alten Regel verschieben sich nicht.
  const KZW_KONSTANTE=Object.freeze({
    tdm:Object.freeze({reichweite:72, toleranz:34, schritt:240, abstand:60, naehe:640, nahFenster:220,
      gew:Object.freeze({naehe:1.1, schwach:1.3, schwaeche:0.6, fokus:0.8, bindung:0.35, pers:0.6, rauschen:0.9}), hebelKlug:6,
      feld:Object.freeze({x0:60, x1:1180, y0:150, y1:390, mitteX:620, mitteY:270, zug:0.35})}),
    "mini-dm":Object.freeze({reichweite:60, toleranz:30, schritt:240, abstand:44, naehe:420, nahFenster:160,
      gew:Object.freeze({naehe:0.9, schwach:1.3, schwaeche:0.6, fokus:0, bindung:0.35, pers:0.6, rauschen:0.9}), hebelKlug:4,
      // Mini-DM rechnet auf einem Kreis (isotrop, keine Ecke ist naeher als eine andere); die Buehne staucht ihn zur Ellipse.
      ring:Object.freeze({r:150, rMax:200})})
  });
  let KZW=JSON.parse(JSON.stringify(KZW_KONSTANTE));
  let KZW_EXPLIZIT=null;
  // Gilt die neue Regel? Messhebel (`window.__arena.kampfRegel`) vor dem Kader-Umschlag (`formatByDisciplineId.kampf`,
  // lib/resolve/kampf-regel.ts) vor der Vorgabe "neu". Mini-DM bekommt die Regel zusaetzlich als Option des Events.
  function kampfZwNeu(){
    if(KZW_EXPLIZIT!=null)return KZW_EXPLIZIT;
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.kampf;
    return f!=="alt";
  }
  // Zweck-Nummern der neuen Wuerfe (eigene Bereiche, s. mdffaZufall()).
  const KZW_ZWECK={rauschen:40, schwach:41, lage:42};
  const KZW_HOCH=1.6;
  const kzwDist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const kzwKlemme=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
  // KLUGHEIT 0..1 eines Kaempfers aus den unterstuetzenden Attributen -- derselbe Kanalbau wie die uebrigen Wege (E + kappa(a-E),
  // gewichtet mit der Matrix), damit jedes Attribut mit seinem Gewicht ankommt (Pp-Abnahme).
  function kzwKlugheit(art,E,attr,kappa,W,S){
    const R=50, g=(at)=>(W[at]||0)/100;
    const atts=art==="tdm"?["intelligence","awareness"]:["dexterity","will"];
    const dv=(at)=>(E+kappa*((attr[at]||0)-E)-R)/R;
    return kzwKlemme(0.5+S*KZW[art].hebelKlug*atts.reduce((s,at)=>s+g(at)*dv(at),0),0,1);
  }
  // P8e: die gemalte Arena ist ein Rechteck 28 x 18 m mit abgerundeten Ecken (Radius 2,8 m, 61-10): im groesseren Feld stuenden Figuren in den Ecken sonst ausserhalb des Bodens (in der Tribuene).
  // Das Feld (Leinwandpunkte 1240 x 470 = 28 x 18 m) bekommt dieselben Rundungen (`ecke` Meter Radius); wer in einer Ecke ausserhalb liegt, wird auf den Kreisbogen gesetzt.
  function kzwEckenKlemme(k){
    const E=KZW_KOERPER.flaeche.ecke, F=KZW.tdm.feld, FH=KZW_KOERPER.flaeche, mx=28/1240, my=18/470;
    const xa=F.x0*mx, xb=F.x1*mx, ya=FH.y0*my, yb=FH.y1*my, cx=(xa+xb)/2, cy=(ya+yb)/2, hw=(xb-xa)/2-E, hh=(yb-ya)/2-E;
    const gx=k.x*mx, gy=k.y*my, qx=Math.abs(gx-cx)-hw, qy=Math.abs(gy-cy)-hh;
    if(qx<=0||qy<=0)return;
    const d=Math.hypot(qx,qy); if(d<=E)return;
    const f=E/d;
    k.x=(cx+Math.sign(gx-cx)*(hw+qx*f))/mx; k.y=(cy+Math.sign(gy-cy)*(hh+qy*f))/my;
  }
  // Startaufstellung. TDM: zwei Linien, die sich auf Armlaenge gegenueberstehen (der Anmarsch dorthin ist Anzeige, s.
  // tdmReplayStarten); Mini-DM: vier Plaetze auf einem Kreis (oben, rechts, unten, links wie die Buehne).
  // `variante` (01.12., Best of 3, TDM_SERIE): 0 = Linien (die Startaufstellung seit 28.11., bit-gleich), 1 = Weite Linien (mehr Anlauf, breiter
  // gefaechert), 2 = Keil (die Mitte vorn, die Aussen zurueck). Beide Seiten stellen sich gleich auf.
  function kzwStartTdm(kaempfer,N,variante){
    const MITTE_X=KZW.tdm.feld.mitteX, MITTE_Y=KZW.tdm.feld.mitteY, v=variante|0;
    for(let s=0;s<N;s++){
      const eigene=kaempfer.filter(k=>k.side===s), n=eigene.length, reihen=Math.ceil(n/2);
      const richtung=s%2===0?-1:1;
      eigene.forEach((k,i)=>{
        if(v===1){
          const spalte=i%2, reihe=Math.floor(i/2), versatz=(reihe-(reihen-1)/2)*118+spalte*34-17;
          k.x=MITTE_X+richtung*(210+spalte*100); k.y=kzwKlemme(MITTE_Y+versatz,KZW.tdm.feld.y0,KZW.tdm.feld.y1);
        }else if(v===2){
          const m=i-(n-1)/2;
          k.x=MITTE_X+richtung*(90+Math.abs(m)*58+(i%2)*14); k.y=kzwKlemme(MITTE_Y+m*72,KZW.tdm.feld.y0,KZW.tdm.feld.y1);
        }else{
          const spalte=i%2, reihe=Math.floor(i/2), versatz=(reihe-(reihen-1)/2)*96+spalte*30-15;
          k.x=MITTE_X+richtung*(90+spalte*90); k.y=kzwKlemme(MITTE_Y+versatz,KZW.tdm.feld.y0,KZW.tdm.feld.y1);
        }
      });
    }
  }
  // TDM-BENCHMARK P8a (15.12., docs/design/tdm-benchmark-bau-13-12.md): KOERPER NACH ROLLE -- nur im Format "respawn", Messhebel `tdmKoerper("alt")` rechnet den Stand davor.
  // Chris 14.12.: die Figuren stehen dynamisch nach Rolle: Fernkaempfer und Magier halten Abstand und schiessen ueber eine sichtbare Schusslinie, Heiler bleiben hinten bei ihren
  // Leuten, Nahkaempfer gehen vorn rein, Assassinen laufen aussen herum und kommen von der Flanke. Kein Knaeuel in der Mitte. Die Rolle steht am Kaempfer (`k.rolle`, aus
  // kampfrollen.json ueber kampfRolle(p)); wer sie nicht hat, verhaelt sich wie bisher (Nahkampf). Wertung der Kanaele, Schaden und K.o. bleiben gleich; geaendert sind NUR Ort
  // und Reichweite (wer wen erreicht). Heilen, Abfangen und Support kommen erst in P8b.
  const KZW_KOERPER=Object.freeze({
    nah:Object.freeze({ring:58, abstand:58, leine:230, vorstoss:170}), // Nahkampf: Abstand zum Ziel = Schlagdistanz (66 Punkte = 1,5 m), Mindestabstand untereinander; FRONT: nur ein Ziel innerhalb `leine` loest einen Nahkaempfer aus der Linie, sonst ruecken alle `vorstoss` je Takt gemeinsam vor              // Nahkampf und Assassine: Abstand zum Ziel und Mindestabstand untereinander (mehr Luft, kein Knaeuel; bisher 65 und 60)
    fern:Object.freeze({halt:230, reich:290, hinter:110}),            // Fernkampf und Magie: Abstand zum Ziel (Leinwandpunkte) und Reichweite der Schusslinie
    heiler:Object.freeze({ruecken:150, reich:210, spreiz:76}), // Heiler: so weit hinter den eigenen Leuten, Reichweite, Abstand untereinander
    assassine:Object.freeze({winkel:1.2}),                // Assassine: Winkel zur Rueckseite des Ziels (aussen herum)
    rempler:Object.freeze({abstand:68, lauf:150, quer:38, warte:40, wartePaar:30, max:1}), // Rempler: ein Nahkaempfer laeuft auf seinem Weg in einen ANDEREN Gegner (Weg mindestens `lauf`, Gegner hoechstens `quer` neben dem Weg), danach `warte` Takte Pause
    ziel:Object.freeze({fokusMind:0.8, jagd:0.9, bedroht:0.5, naheHeiler:0.4, fern:312, fernStraf:0.8, nichtRan:1.4, nichtRanAb:25}), // Zielwahl nach Rolle (Gewichte in der Abwaegung von kzwWahl) und Neubewertung
    breiter:45,                                           // das Feld ist im Koerper-Modus oben und unten um so viel breiter (Platz fuer eine Front statt eines Haufens)
    start:Object.freeze({x0:340, reihe:95, zeile:92}),    // Startreihen je Rolle: vorn Nahkampf, dann Fern/Magie, ganz hinten Heiler
    // P8b (15.12.): HEILEN, ABFANGEN, SUPPORT -- nur im Format "respawn" (Hebel `tdmSupport("alt")` rechnet den Stand davor).
    // HEILEN: ein Heiler (Rolle "heiler") heilt im SELBEN MASS, wie er Schaden machen wuerde (Wucht x Muedigkeit x Befehl x Trefferchance x (1 - Grunddeckung)), und schlaegt in dem Takt nicht selbst zu.
    //   `reich`: Abstand zum Patienten (Leinwandpunkte, 88 = 2 m, wie die 2-m-Regel der Kontakte), `ring`: so weit hinter dem Patienten (zur eigenen Seite) steht er, `ab`: ab so viel fehlendem Leben ist einer Patient,
    //   `wert`: Gutschrift im Impact je geheilter Lebenseinheit (1 = wie Schaden).
    heilen:Object.freeze({reich:88, ring:72, ab:0.12, faktor:1, wert:1}),
    // ABFANGEN: ein Nahkaempfer stellt sich zwischen einen bedrohten Mitspieler (Schuetzling) und den Angreifer (`platz` Punkte vom Schuetzling zum Angreifer hin) und faengt einen Treffer auf ihn
    //   mit Chance `p` (+ Klugheit) ab (hoechstens einen je Takt); der Schaden trifft ihn mit SEINER Deckung. `reich`: Abstand zum Schuetzling beim Abfangen (2 m), `schlag`: so nah muss er am Gegner
    //   sein, um selbst zuzuschlagen, `wert`: Gutschrift im Impact je abgefangener Schadenseinheit (Haelfte, er zahlt mit dem Treffer), `warte`: nach einem Abfangen steht er so viele Takte (inkl. dem naechsten) nicht wieder bereit.
    schutz:Object.freeze({platz:62, reich:88, schlag:92, p:0.3, pKlug:0.3, wert:0.5, warte:4}),
    // WER MACHT WAS (7.1 des Konzepts kampfsystem-leicht): Nutzen = Lage x Neigung + Dranbleiben - Risiko (+ Beziehung, hoechstens +-0,3, bisher ohne Daten = 0). Alles Gewichte, keine Quoten.
    lage:Object.freeze({angriff:0.7, angriffHeiler:0.3, dran:0.15, risiko:0.07, rauschen:0.5, beziehungMax:0.3, doppelt:0.8, robustMin:0.8, robustMax:1.25}),
    neigung:Object.freeze({
      heilen:Object.freeze({beschuetzer:1.3, bollwerk:1.1, opportunist:0.95, schleicher:0.85, duellant:0.8, draufgaenger:0.75}),
      schuetzen:Object.freeze({beschuetzer:1.5, bollwerk:1.3, duellant:0.8, draufgaenger:0.6, opportunist:0.6, schleicher:0.5}),
      angreifen:Object.freeze({draufgaenger:1.4, duellant:1.2, opportunist:1.1, schleicher:1.1, bollwerk:0.9, beschuetzer:0.8})
    }),
    weich:Object.freeze({heiler:0.5, fern:0.4, assassine:0.15, nah:0.15}),   // wie schutzbeduerftig eine Rolle ist (Teil der Lage "Schutz")
    // P8c (15.12.): FRONT-LINIE UND RUECKZUG -- nur im Format "respawn" (Hebel `tdmFront("alt")` rechnet den Stand von P8b).
    // LINIE: die Nahkaempfer verteilen sich auf Bahnen quer zum Feld (`zeile` Punkte Abstand, `laneZug` Anteil des Weges zur Bahn je Takt) statt in der Mitte zu klumpen; Verbuendete halten `abstand` Punkte Mindestabstand (P8a: 58).
    // HEILER: stehen mindestens `hinter` Punkte hinter dem Schwerpunkt der eigenen Nahkaempfer (auch beim Heilen), und weichen aus, wenn ein Gegner naeher als `flucht` kommt.
    // RUECKZUG: wer unter `rueckAb` seines Lebens faellt und einen lebenden Heiler hat, zieht sich zu ihm zurueck (schlaegt dabei nicht), bis `rueckBis` oder hoechstens `rueckMax` Takte, danach `rueckWarte` Takte Pause; der Heiler sieht ihn bevorzugt (`rueckLage`).
    // AUSWEICHEN (Kiting): ein Fernkaempfer/Magier (oder ein Heiler, der nicht heilt), dem ein gegnerischer Nahkaempfer naeher als `gefahr` kommt, weicht `weg` Punkte aus (weniger als ein Normalschritt) und zielt in dem Takt nicht; danach `warte` Takte Pause.
    front:Object.freeze({zeile:84, laneZug:0.7, abstand:72, hinter:90, flucht:110, rueckAb:0.35, rueckBis:0.6, rueckMax:8, rueckWarte:10, rueckLage:0.25, rueckPlatz:58, gefahr:150, weg:140, warte:3, wand:80, meldeAlle:3}),
    ziel2:Object.freeze({hinterFront:0.8, hinterAb:60}),   // P8c: ein Nahkaempfer nimmt lieber die gegnerische Front als einen Fernkaempfer/Heiler hinter ihr (Abzug, wenn das Ziel mindestens `hinterAb` Punkte hinter dem Schwerpunkt der gegnerischen Nahkaempfer steht)
    // P8d (15.12.): ZWEIKAEMPFE STATT KNAEUEL -- nur im Format "respawn" und nur mit Front (Hebel `tdmPaare("alt")` rechnet den Stand von P8c).
    // Ein Nahkaempfer nimmt lieber den Gegner SEINER Bahn (jede Bahn ist `quer` Punkte je 100 Punkte seitlichen Abstand teurer, erst ab `querAb`) und ungern einen, den schon Mitspieler angehen
    // (`zweiter` fuer den zweiten Angreifer, `dritter` zusaetzlich ab dem dritten): so entstehen Paarungen ueber die Bahnen und Kleingruppen (zwei auf einen) statt eines Haufens in der Mitte.
    // Ein angeschlagener Gegner bleibt Ziel (Schwachstelle) und ein Ziel, das schon fast tot ist (unter `schlussAb` Leben), zaehlt nicht als ueberlaufen.
    paar:Object.freeze({zweiter:0.5, dritter:1.2, quer:0.8, querAb:40, schlussAb:0.25}),
    beziehung:0.3,   // Zielwahl: Freund/Rivale hoechstens +-0,3 (Haken `kzwBeziehung`; B4 15.12.: Datenquelle = Spieler-Beziehungen, nur hinter dem Stempel spielerBeziehungenRegel; ohne Daten 0). P8c hatte 0,2 (ohne Daten wirkungslos).
    // P8e (15.12.): GROESSERE KAMPFFLAECHE -- nur im Format "respawn" und nur mit Front (Hebel `tdmFlaeche("alt")` rechnet den Stand von P8d).
    // Im Koerper-Modus nutzt das Feld die ganze gemalte Tiefe der Arena (y `y0` bis `y1` statt 105 bis 435; die Arena ist 18 m tief, die Leinwand 470 Punkte) und haelt seine Mitte bei `mitteY`;
    // die Bahnen der Nahkaempfer liegen dadurch weiter auseinander (bei sechs Nahkaempfern etwa 70 statt 55 Punkte). `zeileMax`: so weit liegen zwei Bahnen hoechstens auseinander.
    // REVIER: ein Zweikampf (zwei Nahkaempfer gehen sich gegenseitig an) trifft sich nicht mehr in der Mitte zwischen den beiden, sondern wandert je Takt um `revierZug` zum Revier seiner Bahn
    // (y = Mittel der beiden Bahnen, x = Feldmitte, je Bahn um `versatz` Punkte nach hinten versetzt: eine schraege Linie, die in der Iso-Ansicht quer durchs Bild laeuft): die Zweikaempfe liegen verteilt ueber das Feld statt aufeinander.
    flaeche:Object.freeze({y0:36, y1:452, mitteY:244, zeileMax:96, revierZug:0.8, versatz:130, quer:2.4, hinterFront:3.2, nahMax:86, ecke:3.4})
  });
  // P8c: Messhebel `window.__arena.tdmFront("alt"|"neu"|null)`; ohne Hebel gilt "neu" (im Format respawn).
  let TDM_FRONT_EXPLIZIT=null;
  const tdmFrontAktiv=()=>TDM_FRONT_EXPLIZIT!=="alt";
  // P8d: Messhebel `window.__arena.tdmPaare("alt"|"neu"|null)`; ohne Hebel gilt "neu" (im Format respawn, mit Front).
  let TDM_PAARE_EXPLIZIT=null;
  const tdmPaareAktiv=()=>TDM_PAARE_EXPLIZIT!=="alt"&&tdmFrontAktiv();
  // P8e: Messhebel `window.__arena.tdmFlaeche("alt"|"neu"|null)`; ohne Hebel gilt "neu" (im Format respawn, mit Front).
  let TDM_FLAECHE_EXPLIZIT=null;
  const tdmFlaecheAktiv=()=>TDM_FLAECHE_EXPLIZIT!=="alt"&&tdmFrontAktiv();
  // P8f (18.12., Benchmark-Runde 1, Befund M10 "Knaeuel in der Mitte, Heiler mittendrin"): ROLLEN-ABSTAENDE IN ALLEN PHASEN -- nur im Format "respawn" und nur mit der Flaeche von P8e
  // (Hebel `tdmKnaeuel("alt")` rechnet den Stand von P8e Zeichen fuer Zeichen). Chris 14.12.: Fernkaempfer halten Abstand, Heiler bleiben hinten bei ihren Leuten (hinter der eigenen Front, nicht im Pulk),
  // Nahkaempfer gehen vorn rein, kein Knaeuel, sichtbar wer wen trifft; die Buehnenmitte darf nicht zum Magneten werden.
  //   ZIELWAHL (Gedraenge): ein Ziel, um das schon `dichteAb` oder mehr andere Figuren (beider Seiten, ausser dem Waehler) in `dichteR` Punkten stehen, wird um `dichte` je weitere Figur abgewertet
  //     (nur bei Waehlern mit Rolle): jeder nimmt lieber einen Gegner im Freien als einen mitten im Pulk.
  //   ABSTAND: Verbuendete halten `eigen` Punkte Mindestabstand (P8c: 72); Heiler stehen `heilerSpreiz` (P8a: 76) auseinander und weichen schon einem Gegner in `heilerFlucht` (P8c: 110) Punkten aus; wer hinter der gegnerischen Front steht (Heiler, Fernkaempfer), kostet als Ziel `hinterFront` (P8e: 3,2), sonst waere er im Pulk-Abzug das freie Ziel.
  const KZW_KNAEUEL=Object.freeze({dichteR:100, dichteAb:2, dichte:1.2, eigen:100, heilerSpreiz:140, heilerFlucht:180, versatz:150, hinterFront:7});
  // P8f: Messhebel `window.__arena.tdmKnaeuel("alt"|"neu"|null)`; ohne Hebel gilt "neu" (im Format respawn, mit Flaeche).
  let TDM_KNAEUEL_EXPLIZIT=null;
  const tdmKnaeuelAktiv=()=>TDM_KNAEUEL_EXPLIZIT!=="alt"&&tdmFlaecheAktiv();
  // K2 (19.12., kampfsystem-leicht Abschnitt 7 und 13, Chris 14.12.: die Figuren stehen dynamisch nach Rolle, kein Knaeuel, sichtbar wer wen trifft): VERHALTEN -- nur im Format "respawn" UND nur mit dem Stempel
  // `kampfLeicht` ("an", Umschlag/Hebel; Server-Standard bis zur Abnahme aus), Messhebel `tdmVerhalten("alt")` rechnet den Stand von K4 Zeichen fuer Zeichen. Alles Gewichte, keine Quoten (7.1):
  //   HALT: eine getroffene Zielwahl gilt mindestens `halt` Takte (gegen Flackern), ausser das Ziel ist weg oder man kommt nicht an es heran.
  //   WER SCHIESST, STEHT: ein Fernkaempfer/Magier, dessen Ziel zu Taktbeginn in Schussweite (`fern.reich` minus `stehPuffer`) steht, bleibt stehen und schiesst von seinem Platz; er laeuft nur, wenn er nicht schiessen kann.
  //   V2 ERREICHBARKEIT: ein Ziel, das mehr als `erreich.takte` Takte entfernt ist (Abstand bis Nahmax durch den Nettoschritt, ein ausweichendes Ziel zieht `front.weg` davon ab), verliert je weiterem Takt `erreich.abzug`.
  //   LAGE-BEWERTUNG (7.1) fuer Nahkaempfer und Assassinen: Nutzen = Lage x Neigung + Dranbleiben - Risiko fuer LUECKE SCHLIESSEN (ein gegnerischer Nahkaempfer ist an der eigenen Linie vorbei oder dicht an den eigenen
  //   Schuetzen/Heilern und kein Mitspieler geht ihn an), JAGEN (ein Fernkaempfer/Magier/Heiler des Gegners steht ungedeckt: kein gegnerischer Nahkaempfer in `jagd.deckung` Punkten) und die bisherige Zielwahl (FRONT). Wer am
  //   staerksten zu etwas neigt, entscheidet zuerst; die Naechsten sehen das (die Lage sinkt). Dieselbe Figur handelt in beiden Lagen verschieden (Pruefszene 6).
  const KZW_VERH=Object.freeze({
    halt:2, stehPuffer:40, bindungPlus:0.5,
    erreich:Object.freeze({takte:3, abzug:0.6}),
    luecke:Object.freeze({r:230, ab:60, je:0.55, takte:3}),
    jagd:Object.freeze({deckung:170, lage:0.9, daempf:0.55, takte:3, risiko:0.12}),
    neigung:Object.freeze({
      luecke:Object.freeze({bollwerk:1.4, beschuetzer:1.3, duellant:0.95, opportunist:0.8, draufgaenger:0.7, schleicher:0.6}),
      jagen:Object.freeze({schleicher:1.4, opportunist:1.2, draufgaenger:1.1, duellant:0.9, bollwerk:0.5, beschuetzer:0.5})
    }),
    assassine:1.1,   // Assassinen neigen staerker zur Jagd (V4), schwaecher zur Luecke
  });
  let TDM_VERHALTEN_EXPLIZIT=null;   // Messhebel `window.__arena.tdmVerhalten("alt"|"neu"|null)`
  const tdmVerhaltenAktiv=()=>TDM_VERHALTEN_EXPLIZIT!=="alt";
  let KZW_VERH_AN=false;   // wird zu Beginn jedes Respawn-Gefechts gesetzt (kampfLeicht an, Koerper, Hebel) und am Ende zurueckgenommen
  // K3 (19.12., kampfsystem-leicht Abschnitt 4 und 20, Chris 15.12.): PUSTE UND RUECKZUG -- nur im Format "respawn" UND nur mit dem Stempel `kampfLeicht` (Messhebel `tdmPuste("alt")` rechnet den Stand von K2 Zeichen fuer Zeichen).
  //   Die Puste selbst rechnet 82-02 (Vorrat, Kosten, Erholung); hier stehen nur die Teile, die den Weg betreffen: wer unter `schwelle` Puste hat, laeuft um `malus` langsamer (`KZW_PUSTE_LEER`), und der RUECKZUG (V5) hat je Persoenlichkeit
  //   seine eigene Schwelle (mutig frueh nicht, vorsichtig frueh) und geht ohne Heiler WEG VOM GEGNER (`x.weg` = der naechste Gegner), mit Heiler wie bisher zu ihm (P8c).
  const KZW_PUSTE=Object.freeze({
    vorrat:100, schwelle:30, erholt:50, malus:0.25,
    kosten:Object.freeze({schlag:4, sprint:6, lauf:2}), laufAnteil:0.3,
    ruhe:Object.freeze({grund:4, spanne:8}), kampfErholung:0.1,
    rueckAb:Object.freeze({draufgaenger:0.25, duellant:0.28, bollwerk:0.30, beschuetzer:0.35, opportunist:0.40, schleicher:0.45}),
    wegAbstand:230, wegNah:300
  });
  // T1a (19.12., Benchmark-Runde 3): RUECKZUG OHNE HEILER SELTENER, VERFOLGER FOLGEN DEM ZIEL. Gemessen nach K3: 23 Rueckzuege je Spiel ohne Heiler (der Schwellenwert lag bei 25 bis 45 % Leben, danach nur 10 Takte Pause) und Verfolger, die an den ALTEN
  // Ort des Fliehenden liefen. Jetzt: Schwelle je Persoenlichkeit deutlich tiefer (`rueckAb`), laengere Pause (`rueckWarte`) und nur, wenn der Gegner ganz nah ist (`wegNah`); wer einem Fliehenden folgt, laeuft an dessen ORT NACH DEM SCHRITT (nicht zum alten Platz).
  // Die 2-m-Regel fuer Schlaege bleibt unveraendert. Messhebel `tdmRueckzug("alt")` rechnet den Stand von K3 Zeichen fuer Zeichen.
  const KZW_RUECK2=Object.freeze({
    rueckAb:Object.freeze({draufgaenger:0, duellant:0, bollwerk:0, beschuetzer:0.14, opportunist:0.18, schleicher:0.22}),
    rueckWarte:30, wegNah:170
  });
  let TDM_RUECK_EXPLIZIT=null;   // Messhebel `window.__arena.tdmRueckzug("alt"|"neu"|null)`
  const tdmRueckAktiv=()=>TDM_RUECK_EXPLIZIT!=="alt";
  // T2 (20.12., Chris 14.12.: Figuren stehen nach Rolle, Fernkaempfer halten Abstand, Heiler bleiben hinten bei ihren Leuten, Nahkaempfer gehen vorn rein, kein Knaeuel, sichtbar wer wen trifft): ROLLEN-STAFFEL --
  // nur im Format "respawn", nur mit Koerper und Front UND nur mit dem Stempel `tdmRollen` ("an", Umschlag `formatByDisciplineId.tdmRollen`, Server `OLY_TDM_ROLLEN`, Hebel `tdmRollen("an"|"alt"|null)`); ohne Stempel rechnet jeder Takt
  // Zeichen fuer Zeichen wie vorher. Gemessen (Befund PR #2758, 12 Gefechte mit Rollen-Kadern): mit kampfLeicht standen in 39 % der Takte fuenf oder mehr Figuren in 100 Punkten (zwei Heiler mittendrin), ein Heiler war in 28 % der Takte
  // naeher als 70 Punkte an einem Gegner, ein Fernkaempfer in 46 % naeher als 100. Ursache: die Reihen standen nur 90 bis 150 Punkte hinter der eigenen Front, und die Zweikaempfe liegen so dicht, dass die Gegner dort schon waren.
  // Gemessen mit Stempel (24 Gefechte, Node, keine Wertungsmessung): fuenf oder mehr in 100 Punkten 41 -> 22 % der Takte, Heiler mit drei oder mehr Figuren um sich 13 -> 7 %, Schlaege je Spiel 241 -> 226, Heilungen 8,3 -> 6,9, Ausschaltungen 37,4 -> 34,1.
  // Jetzt eine Staffel von vorn nach hinten: Nahkampf (Front) - Fernkampf/Magie `fernHinter` hinter dem Schwerpunkt der eigenen Nahkaempfer - Heiler `heilerRuecken`; ein heilender Heiler bleibt `heilerHinter` hinter ihnen;
  // Heiler und Fernkaempfer weichen frueher aus (`heilerFlucht`, `fernGefahr`) und warten kuerzer (`warte`); die Reviere der Zweikaempfe liegen weiter auseinander (`versatz`, hoechstens `breite` Punkte in der Breite).
  // Alles Gewichte und Abstaende, keine Quoten, kein Deckel; Schaden, Reichweiten und die 2-m-Regel der Schlaege bleiben unveraendert.
  // T2b (20.12.): Verfolger brechen die Jagd an der gegnerischen Hinterreihe ab (`hinterZone` um einen Heiler/Fernkaempfer, `tiefe` hinter dem Schwerpunkt der gegnerischen Nahkaempfer) und gehen dafuer den naechsten Gegner an der Front an;
  // Assassinen jagen Heiler/Fernkaempfer gezielt, aber hoechstens `jagdMax` Takte am Stueck, dann `jagdWarte` Takte Pause.
  const KZW_ROLLEN=Object.freeze({heilerRuecken:280, heilerHinter:220, fernHinter:220, heilerFlucht:250, fernGefahr:220, warte:2, versatz:300, breite:1000, hinterZone:190, tiefe:400, jagdMax:10, jagdWarte:20, lastGewicht:200});
  const KZW_JAGD_ASS=new Map();   // T2b: je Assassine {n: Takte am Stueck auf Heiler/Fernkaempfer, warte: Pause}; wird zu Beginn jedes Gefechts geleert
  let TDM_ROLLEN_EXPLIZIT=null;   // Messhebel `window.__arena.tdmRollen("an"|"alt"|null)`; null = der Kader-Umschlag gilt (Standard: aus)
  function tdmRollenAktiv(){
    if(TDM_ROLLEN_EXPLIZIT!=null)return TDM_ROLLEN_EXPLIZIT==="an";
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.tdmRollen;
    return f==="an";
  }
  // T3 (21.12., Chris 14.12.: Nahkaempfer gehen vorn rein, kein Knaeuel, sichtbar wer wen trifft; Befund nach T2: in 31 % der Takte stehen fuenf oder mehr Figuren in 100 Punkten, meist drei Angreifer auf EINEM Gegner):
  // ZIEL-VERTEILUNG UND 140 -- nur im Format "respawn", nur mit Koerper und Front, nur mit `kampfLeicht` UND Stempel `tdmRollen` ("an"); Hebel `window.__arena.tdmVerteilung("alt")` rechnet den Stand von T2 Zeichen fuer Zeichen.
  // Zielwahl der Nahkaempfer und Assassinen: der NAECHSTE erreichbare Gegner der Front, aber verteilt -- jeder Mitspieler (Nahkampf, Assassine), der das Ziel schon angeht (Stand vom letzten Takt), kostet `last`;
  // ein Gegner, der weiter weg steht als der naechste Gegner, kostet `weit` je 100 Punkte (ab `weitAb`). Wer mehr Luft hat, schlaegt: Verbuendete halten `luft` Punkte Mindestabstand (T2: 100), alle Figuren (auch Gegner) `luftAlle`
  // (Schlagweite bleibt `nahMax`). Alles Gewichte und Abstaende, keine Quoten, kein Deckel; Schaden, Reichweite und die 2-m-Regel der Schlaege bleiben unveraendert.
  const KZW_VERT=Object.freeze({last:4, weit:1.2, weitAb:60, luft:132, luftAlle:68});
  let TDM_VERTEILUNG_EXPLIZIT=null;   // Messhebel `window.__arena.tdmVerteilung("an"|"alt"|null)`; null = mit der Rollen-Staffel an
  let KZW_VERT_AN=false;   // wird zu Beginn jedes Respawn-Gefechts gesetzt (Rollen-Staffel an und Hebel nicht "alt") und am Ende zurueckgenommen
  let KZW_ROLLEN_AN=false;   // wird zu Beginn jedes Respawn-Gefechts gesetzt (kampfLeicht an, Koerper, Stempel) und am Ende zurueckgenommen
  let TDM_PUSTE_EXPLIZIT=null;   // Messhebel `window.__arena.tdmPuste("alt"|"neu"|null)`
  const tdmPusteAktiv=()=>TDM_PUSTE_EXPLIZIT!=="alt";
  let KZW_PUSTE_AN=false;   // wie KZW_VERH_AN: gilt nur im laufenden Respawn-Gefecht mit kampfLeicht
  const KZW_PUSTE_LEER=new Set();   // Kaempfer, die in diesem Takt unter der Puste-Schwelle sind (Tempo -25 %); 82-02 fuellt sie zu Taktbeginn
  // P9 (15.12., Chris 14.12.: benutzbare Hindernisse und Fallen, z. B. durch eine Pappwand brechen): HINDERNISSE IM GEFECHT -- nur im Format "respawn" und nur mit der Flaeche von P8e
  // (Hebel `tdmHindernis("alt")` rechnet den Stand von P8e Zeichen fuer Zeichen; der Rueckweg des ganzen Formats bleibt `tdmFormat` alt).
  // PAPPWAND (zwei, punktsymmetrisch zur Feldmitte): drei Pappen (Segmente) nebeneinander in der Tiefe (y), `dick` Punkte dick. Ein Segment haelt `hp` Schaden und bricht dann; ein gebrochenes Segment ist ein
  // DURCHGANG. Intakte Segmente sperren Wege (wer drueberlaufen wuerde, bleibt davor stehen und umgeht die Wand, wenn das Ende hoechstens `umweg` Punkte entfernt ist, sonst schlaegt er die Wand ein) und
  // DECKEN: jeder Schlag und Schuss, dessen Linie ein intaktes Segment kreuzt, trifft die Wand statt des Ziels (Schaden = Wucht x Muedigkeit x Befehl, ohne Trefferwurf: Pappe weicht nicht aus).
  // STACHELFALLE (eine, Mitte): feste Uhr, jeden `periode`-ten Takt (ab `phase`), im Takt davor die Vorwarnung (rote Platten). Wer am Ende des Auslose-Taktes in der Ellipse steht, kann mit Chance
  // `ausweich` + `ausweichKlug` x Klugheit ueber die Stacheln springen (bleibt stehen, kein Schaden), sonst trifft ihn `schaden` x Stand (Schutz nach der Rueckkehr mindert wie bei Schlaegen). ALLE treffen, auch das eigene Team; kein Schuetze,
  // also kein K.o.-Punkt fuer jemanden (`wer` leer).
  const KZW_HIND=Object.freeze({
    wand:Object.freeze({l:117, seg:3, hp:30, dick:9, rand:10, umweg:64, gleit:80}),
    waende:Object.freeze([Object.freeze({x:560,y:120}), Object.freeze({x:680,y:368})]),
    falle:Object.freeze({x:620, y:244, rx:84, ry:52, periode:9, phase:6, schaden:0.14, ausweich:0.25, ausweichKlug:0.4})
  });
  let TDM_HINDERNIS_EXPLIZIT=null;
  const tdmHindernisAktiv=()=>TDM_HINDERNIS_EXPLIZIT!=="alt"&&tdmFlaecheAktiv();
  let KZW_HIND_STAND=null;   // der Stand des laufenden Gefechts (null = keine Hindernisse); wird zu Beginn jedes Respawn-Gefechts gesetzt
  const KZW_ZWECK_FALLE=43;
  function kzwHindernisNeu(){
    const W=KZW_HIND.wand, n=W.seg;
    return {waende:KZW_HIND.waende.map(w=>({x:w.x, y:w.y, seg:Array.from({length:n},()=>({hp:W.hp, hp0:W.hp, bruch:null}))})), falle:Object.assign({},KZW_HIND.falle)};
  }
  // Das Protokoll-Abbild (Anzeige liest daraus die Lage; nichts davon rechnet).
  function kzwHindernisBeschreibung(H){
    const W=KZW_HIND.wand;
    return {l:W.l, dick:W.dick, seg:W.seg, hp0:W.hp, waende:H.waende.map(w=>({x:w.x,y:w.y})), falle:Object.assign({},H.falle)};
  }
  // y-Bereich eines Segments: Segment 0 liegt im Bild links unten (grosses y), Segment `seg-1` rechts oben.
  function kzwWandSegY(w,j){ const W=KZW_HIND.wand, s=W.l/W.seg, y0=w.y-W.l/2+(W.seg-1-j)*s; return {y0,y1:y0+s,yc:y0+s/2}; }
  function kzwWandSegVon(w,y){ const W=KZW_HIND.wand, s=W.l/W.seg; return Math.max(0,Math.min(W.seg-1,W.seg-1-Math.floor((y-(w.y-W.l/2))/s))); }
  const kzwWandIntakt=(w,j)=>w.seg[j].hp>0;
  // Liegt y im Bereich der Wand (mit `rand` Punkten Koerperbreite)?
  function kzwWandImBereich(w,y){ const W=KZW_HIND.wand; return y>=w.y-W.l/2-W.rand&&y<=w.y+W.l/2+W.rand; }
  // Die erste intakte Wand-Pappe, die die Linie a->b kreuzt (nach Naehe zu a), sonst null. Kreuzen = beide Enden auf verschiedenen Seiten der Wandebene x = w.x.
  function kzwWandKreuzung(H,a,b){
    let best=null, bd=Infinity;
    for(let wi=0;wi<H.waende.length;wi++){
      const w=H.waende[wi], da=a.x-w.x, db=b.x-w.x;
      if(!(da*db<0))continue;
      const u=da/(da-db), y=a.y+(b.y-a.y)*u;
      if(!kzwWandImBereich(w,y))continue;
      const j=kzwWandSegVon(w,y); if(!kzwWandIntakt(w,j))continue;
      if(u<bd){ bd=u; best={wi,j,y}; }
    }
    return best;
  }
  // Wege sperren: wer in diesem Takt durch eine intakte Pappe liefe, bleibt davor stehen (Seite, von der er kam). Danach: liegt das naechste Ende/der naechste Durchgang hoechstens `umweg` entfernt, gleitet er dorthin
  // (`gleit` je Takt), sonst steht er und schlaegt die Wand ein (x.wandSchlag). Setzt k.x/k.y; `alt` = Orte vom Taktbeginn.
  function kzwWandStoss(H,angriffe,alle,alt){
    const W=KZW_HIND.wand, xa=new Map(angriffe.map(x=>[x.A,x]));
    for(const k of alle){
      if(k.raus)continue;
      const a=alt.get(k); if(!a)continue;
      for(let wi=0;wi<H.waende.length;wi++){
        const w=H.waende[wi];
        const seite=a.x<w.x?-1:1, innen=Math.abs(k.x-w.x)<W.dick+W.rand*0.5;
        const quer=(a.x-w.x)*(k.x-w.x)<0;
        if(!quer&&!innen)continue;
        let y=k.y, j=null;
        // gesperrt, wenn der Weg die Ebene in einer intakten Pappe kreuzt ODER der Endpunkt in der Pappe steht
        if(quer){ const u=(a.x-w.x)/((a.x-w.x)-(k.x-w.x)), yq=a.y+(k.y-a.y)*u; if(kzwWandImBereich(w,yq)&&kzwWandIntakt(w,kzwWandSegVon(w,yq))){ y=yq; j=kzwWandSegVon(w,yq); } }
        if(j==null&&innen&&kzwWandImBereich(w,k.y)&&kzwWandIntakt(w,kzwWandSegVon(w,k.y)))j=kzwWandSegVon(w,k.y);
        if(j==null)continue;
        k.x=w.x+seite*(W.dick+W.rand); k.y=y;
        const x=xa.get(k); if(!x)continue;
        // Weg ums Ende oder durch den naechsten Durchgang: Rand eines intakten Abschnitts, der am naechsten liegt
        let ziel=null, dd=Infinity;
        const kand=[w.y-W.l/2-W.rand-8, w.y+W.l/2+W.rand+8];
        for(let s=0;s<W.seg;s++)if(!kzwWandIntakt(w,s))kand.push(kzwWandSegY(w,s).yc);
        for(const c of kand){ const d=Math.abs(c-y); if(d<dd){ dd=d; ziel=c; } }
        if(dd<=W.umweg){ const s=Math.sign(ziel-y)||1; k.y=y+s*Math.min(dd,W.gleit); x.wandUmweg=true; }
        else x.wandSchlag={wi,j};
      }
    }
  }
  // Schaden an einer Pappe; true, wenn sie dabei bricht.
  function kzwWandSchaden(H,wi,j,dmg,t){
    const sg=H.waende[wi].seg[j]; if(sg.hp<=0)return false;
    sg.hp-=dmg; if(sg.hp<=0){ sg.hp=0; sg.bruch=t; return true; }
    return false;
  }
  // Die Falle: zeitlich bestimmt, ohne Wuerfel. Auslosetakt: t >= phase und (t-phase) % periode == 0.
  const kzwFalleAuslosen=(t)=>{ const F=KZW_HIND.falle; return t>=F.phase&&(t-F.phase)%F.periode===0; };
  const kzwFalleDrin=(F,k)=>{ const dx=(k.x-F.x)/F.rx, dy=(k.y-F.y)/F.ry; return dx*dx+dy*dy<=1; };
  // Die Senkrechte Ausdehnung des Feldes: {lo, hi, mitte}. Ohne Koerper-Modus (oder mit Hebel "alt") bleibt es beim Feld von P8d/P8c (y0/y1 plus `breiter`).
  function kzwFeldHoehe(koerper){
    const K=KZW.tdm.feld, KK=KZW_KOERPER;
    if(koerper&&tdmFlaecheAktiv())return {lo:KK.flaeche.y0,hi:KK.flaeche.y1,mitte:KK.flaeche.mitteY,neu:true};
    const br=koerper?KK.breiter:0;
    return {lo:K.y0-br,hi:K.y1+br,mitte:K.mitteY,neu:false};
  }
  // Rollengruppe: "nah" (Nahkampf und alles ohne Rolle), "assassine", "fern" (Fernkampf, Magie), "heiler".
  function kzwKoerperArt(k){
    const r=k&&k.rolle;
    return r==="assassine"?"assassine":(r==="fernkampf"||r==="magie")?"fern":r==="heiler"?"heiler":"nah";
  }
  const kzwKoerperNah=(k)=>{ const a=kzwKoerperArt(k); return a==="nah"||a==="assassine"; };
  // Startaufstellung nach Rolle: Reihen von vorn nach hinten (Nahkampf mit den Assassinen aussen, Fern/Magie, Heiler), je Seite gespiegelt. Leere Reihen entfallen.
  function kzwStartTdmKoerper(kaempfer,N){
    const MITTE_X=KZW.tdm.feld.mitteX, S=KZW_KOERPER.start;
    for(let s=0;s<N;s++){
      const eigene=kaempfer.filter(k=>k.side===s), richtung=s%2===0?-1:1;
      const nahA=eigene.filter(k=>kzwKoerperArt(k)==="nah"), ass=eigene.filter(k=>kzwKoerperArt(k)==="assassine");
      // Assassinen aussen: abwechselnd an das obere und untere Ende der vorderen Reihe.
      const vorn=nahA.slice(); ass.forEach((k,i)=>{ if(i%2===0)vorn.unshift(k); else vorn.push(k); });
      const reihen=[vorn, eigene.filter(k=>kzwKoerperArt(k)==="fern"), eigene.filter(k=>kzwKoerperArt(k)==="heiler")].filter(r=>r.length);
      reihen.forEach((reihe,ri)=>reihe.forEach((k,i)=>{
        k.x=MITTE_X+richtung*(S.x0+ri*S.reihe);
        const FH=kzwFeldHoehe(true), zl=Math.min(S.zeile,(FH.hi-FH.lo)/Math.max(1,reihe.length));
        k.y=kzwKlemme(FH.mitte+(i-(reihe.length-1)/2)*zl,FH.lo,FH.hi);
      }));
    }
  }
  function kzwStartMiniDm(kaempfer,duell){
    const r=KZW["mini-dm"].ring.r;
    // FINALE (01.12.): zwei Kaempfer stehen sich links und rechts gegenueber (Seite 0 links), sonst die vier Plaetze auf dem Kreis.
    kaempfer.forEach((k)=>{ const w=duell?Math.PI*(1-k.side):-Math.PI/2+k.side*Math.PI/2; k.x=Math.round(Math.cos(w)*r); k.y=Math.round(Math.sin(w)*r); k.startX=k.x; k.startY=k.y; });
  }
  // DIE WAHL. `A` greift an, `feinde` sind die erlaubten Ziele (lebend, nicht verbuendet), `alle` alle Kaempfer (Index
  // = kzwI), `wurf(wer,takt,zweck)` der Wuerfel des Gefechts. Rueckgabe {ziel, schwach}.
  function kzwWahl(art,A,feinde,alle,t,wurf,schwachChance,zusatz){
    const K=KZW[art], G=K.gew, q=A.klug!=null?A.klug:0.5;
    const d=feinde.map(B=>kzwDist(A,B)), dMin=Math.min(...d);
    const nah=feinde.filter((B,i)=>d[i]<=dMin+K.nahFenster);
    // SCHWACHSTELLE: nur ein wirklich angeschlagener Gegner in der Naehe.
    const angeschlagen=nah.filter(B=>B.stand<B.stand0*0.999);
    if(angeschlagen.length&&wurf(A.kzwI,t,KZW_ZWECK.schwach)<schwachChance){
      const z=angeschlagen.slice().sort((x,y)=>x.stand/x.stand0-y.stand/y.stand0||x.stand-y.stand||x.kzwI-y.kzwI)[0];
      return {ziel:z, schwach:true};
    }
    const eig=feinde.map(B=>B.eig), eMin=Math.min(...eig), eMax=Math.max(...eig);
    const standMax=Math.max(...feinde.map(B=>B.stand))||1;
    const verbuendete=alle.filter(C=>C!==A&&!C.raus&&C.side===A.side);
    let best=null, bestWert=-Infinity;
    // NEUN WERTE (20-10): Anfuehrer der eigenen Seite in Hoerweite; sein Ziel vom letzten Takt ist der Zuruf.
    const chn=chaNeunVon(A), fuehrer=chn?chaNeunFuehrer(verbuendete):null, hoert=fuehrer&&kzwDist(A,fuehrer)<=CHN.fuehrerNah;
    let ohne=null, ohneWert=-Infinity, teileBest=null, teileOhne=null;
    feinde.forEach((B,i)=>{
      const naehe=1-Math.min(1,d[i]/K.naehe);
      const ang=1-B.stand/Math.max(1e-9,B.stand0);
      const fokus=verbuendete.length?Math.min(1,verbuendete.filter(C=>C.kzwZiel===B.kzwI).length/2):0;
      const staerke=eMax>eMin?(B.eig-eMin)/(eMax-eMin):0.5;
      const bedroht=B.kzwZiel===A.kzwI?1:0;
      const schild=B.kzwZiel!=null&&B.kzwZiel!==A.kzwI&&alle[B.kzwZiel]&&alle[B.kzwZiel].side===A.side?1:0;
      const umB=alle.filter(C=>C!==B&&!C.raus&&C.side===B.side&&kzwDist(B,C)<140).length;
      const vereinzelt=1/(1+umB);
      let p=0;
      switch(A.pers){
        case "bollwerk": p=0.6*naehe+0.4*bedroht; break;
        case "draufgaenger": p=0.7*staerke+0.3*naehe; break;
        case "duellant": p=bedroht?1:0.6*staerke; break;
        case "schleicher": p=0.9*vereinzelt; break;
        case "beschuetzer": p=schild?1:0.3*bedroht; break;
        case "opportunist": p=0.9*(1-B.stand/standMax); break;
        default: p=0.5*naehe;
      }
      const w=G.naehe*naehe+q*(G.schwach*ang+(G.schwaeche||0)*(1-staerke)+G.fokus*fokus)+G.pers*p+(A.kzwZiel===B.kzwI?G.bindung:0)
        +G.rauschen*(1-q)*(wurf(A.kzwI*16+B.kzwI,t,KZW_ZWECK.rauschen)-0.5);
      let wk=w;
      if(A.rolle!=null){
        // P8a ZIELWAHL NACH ROLLE: Assassine jagt Fernkaempfer, Magier und Heiler; Fernkaempfer/Magier wehren den ab, der sie angeht; Heiler nehmen den Naechsten.
        // NEUBEWERTUNG: ein Ziel, das ausser Reichweite eines Schritts liegt, wird abgewertet; ein Ziel, dem A schon nachlaeuft, ohne ranzukommen (letzter Takt nicht
        // erreicht und dem Ziel kaum naeher), wird stark abgewertet (er laeuft zu schnell weg) -- A priorisiert um.
        const KK=KZW_KOERPER.ziel, ra=kzwKoerperArt(A), rb=B.rolle;
        wk-=KZW_KOERPER.beziehung*kzwBeziehung(A,B);   // P8c/B4: Freund als Gegner weniger gern, Rivale lieber (hoechstens +-0,3)
        wk-=KK.fokusMind*q*G.fokus*fokus;   // weniger Fokusfeuer: jeder nimmt eher den Gegner seiner Bahn, so entsteht eine Front statt eines Haufens
        if(ra==="assassine"&&(rb==="fernkampf"||rb==="magie"||rb==="heiler"))wk+=KK.jagd;
        if(ra==="fern"&&bedroht)wk+=KK.bedroht;
        if(ra==="heiler")wk+=KK.naheHeiler*naehe;
        if((ra==="nah"||ra==="assassine")&&d[i]>KK.fern)wk-=KK.fernStraf;
        if(ra==="nah"&&(rb==="heiler"||rb==="fernkampf"||rb==="magie")&&tdmFrontAktiv()){
          // P8c: echte Front -- wer hinter der gegnerischen Linie steht, wird erst nach ihr gewaehlt (Assassinen jagen ihn trotzdem)
          const nahB=alle.filter(C=>!C.raus&&C.side===B.side&&kzwKoerperNah(C));
          if(nahB.length){ const richt=B.side%2===0?1:-1, cx=nahB.reduce((q,C)=>q+C.x,0)/nahB.length; if((cx-B.x)*richt>=KZW_KOERPER.ziel2.hinterAb)wk-=tdmKnaeuelAktiv()?KZW_KNAEUEL.hinterFront:tdmFlaecheAktiv()?KZW_KOERPER.flaeche.hinterFront:KZW_KOERPER.ziel2.hinterFront; }   // P8e: im groesseren Feld bleibt die Front staerker vor
        }
        if(ra==="nah"&&tdmPaareAktiv()){
          // P8d: Zweikampf statt Knaeuel -- der Gegner der eigenen Bahn, und nicht der, den schon zwei Mitspieler angehen
          const PP=KZW_KOERPER.paar, dy=Math.abs(A.y-B.y), anz=verbuendete.filter(C=>C.kzwZiel===B.kzwI&&kzwKoerperNah(C)).length;
          wk-=(tdmFlaecheAktiv()&&kzwKoerperNah(B)?KZW_KOERPER.flaeche.quer:PP.quer)*Math.max(0,dy-PP.querAb)/100;   // P8e: mit der groesseren Flaeche zaehlt die Bahn gegen Nahkaempfer staerker (Heiler/Fernkaempfer nicht: sonst wuerden sie oefter angegriffen)
          if(B.stand>=B.stand0*PP.schlussAb){ if(anz>=1)wk-=PP.zweiter; if(anz>=2)wk-=PP.dritter; }
        }
        if(tdmKnaeuelAktiv()){   // P8f: ein Ziel mitten im Pulk ist weniger gefragt als eines im Freien
          const KN=KZW_KNAEUEL, nb=alle.filter(C=>C!==A&&C!==B&&!C.raus&&kzwDist(B,C)<KN.dichteR).length;
          if(nb>=KN.dichteAb)wk-=KN.dichte*(nb-KN.dichteAb+1);
        }
        if(KZW_VERT_AN&&(ra==="nah"||ra==="assassine")&&!(B.rolle==="heiler"||B.rolle==="fernkampf"||B.rolle==="magie")){
          // T3: verteilt statt gestapelt -- jeder Mitspieler der Front, der B schon angeht, kostet; ein weit entfernter Gegner kostet, wenn ein naeherer da ist
          const schon=verbuendete.filter(C=>C.kzwZiel===B.kzwI&&kzwKoerperNah(C)).length;
          wk-=KZW_VERT.last*schon;
          if(d[i]>dMin+KZW_VERT.weitAb)wk-=KZW_VERT.weit*(d[i]-dMin-KZW_VERT.weitAb)/100;
        }
        if(KZW_VERH_AN&&A.kzwZiel===B.kzwI)wk+=KZW_VERH.bindungPlus;   // K2: wer ein Ziel hat, bleibt eher dabei (gegen Flackern)
        if(KZW_VERH_AN&&(ra==="nah"||ra==="assassine")){   // K2/V2: komme ich in drei Takten ran? Ein weit entferntes oder ausweichendes Ziel verliert an Wert
          const V=KZW_VERH.erreich, netto=Math.max(60,K.schritt-(B.kzwKiteWarte>0||(KZW_PUSTE_AN&&B.kzwRueck>0)?KZW_KOERPER.front.weg:0)), tk=Math.ceil(Math.max(0,d[i]-KZW_KOERPER.flaeche.nahMax)/netto);
          if(tk>V.takte)wk-=V.abzug*(tk-V.takte);
        }
        if((ra==="nah"||ra==="assassine")&&A.kzwZiel===B.kzwI&&A.kzwKomme===false&&A.kzwAbst0!=null&&(A.kzwAbst0-d[i])<KK.nichtRanAb)wk-=KK.nichtRan;
      }
      if(art==="mini-dm"&&A.rolle==null&&A.beziehung)wk-=KZW_KOERPER.beziehung*kzwBeziehung(A,B);   // Sozial-Baustein: Freund als Gegner weniger gern, Rivale lieber (nur mit Stempel gesetzt)
      if(zusatz)wk+=zusatz(B,d[i]);   // Kampf-Rollen in Mini-DM (82-06); TDM uebergibt nichts
      wk+=chaZiel(A,B,d[i],alle);   // Charakter-Baustein (20-06): Anweisung, der gefolgt wird; ohne Stempel 0
      let z=null;
      if(chn){
        z=chaNeunZiel(A,{angeschlagen:ang, stern:staerke, meute:verbuendete.filter(C=>C.kzwZiel===B.kzwI).length, wankt:B.stand<B.stand0*0.3, gerufen:!!hoert&&fuehrer.kzwZiel===B.kzwI});
        if(wk>ohneWert){ ohneWert=wk; ohne=B; teileOhne=z.teile; }
        wk+=z.u;
      }
      if(wk>bestWert){ bestWert=wk; best=B; teileBest=z&&z.teile; }
    });
    let grund=null;
    if(chn&&best!==ohne&&teileBest){   // der Charakter hat die Wahl gedreht: der groesste Anteil ist der Anlass
      let art=null, mw=0; for(const k in teileBest){ const d2=teileBest[k]-teileOhne[k]; if(d2>mw){ mw=d2; art=k; } }
      if(art==="fair"&&chn.z.FAI<0)art="meute";
      if(art)grund={art, fuehrer:art==="fuehrt"?fuehrer:null};
    }
    return grund?{ziel:best, schwach:false, grund}:{ziel:best, schwach:false};
  }
  // CHARAKTER UND ANWEISUNGEN (23.12.): Zuschlag auf die Zielwahl (TDM). Ohne Stempel (kein Eintrag) 0.
  function chaZiel(A,B,d,alle){
    const e=chaStand.get(A); if(!e||!e.folgt)return 0;
    const Z=CHA.ziel;
    if(e.an==="angriff")return Z.angriffNah*(1-Math.min(1,d/KZW.tdm.naehe));
    if(e.an==="halten")return d>KZW_KOERPER.nah.leine?-Z.haltenFern:Z.haltenNah;
    if(e.an==="jagd")return e.beute===B?Z.jagdBeute:0;
    const Ziel=B.kzwZiel!=null?alle[B.kzwZiel]:null;   // schutz: wer einen Mitspieler angeht
    return Ziel&&Ziel!==A&&Ziel.side===A.side?Z.schutzAngreifer:0;
  }
  // P8b UNTERSTUETZUNG (15.12.): wer heilt, wer schuetzt, wer greift an? Jede Figur bewertet in jedem Takt neu: Nutzen = Lage x Neigung + Dranbleiben - Risiko (+ Beziehung). Die Persoenlichkeit
  // ist nur ein Gewicht (Neigung), nie ein Schalter; die Figuren sehen einander (wer schon schuetzt, senkt die Lage fuer den Naechsten); Klugheit steuert, wie genau die Lage gelesen wird
  // (kluge lesen sie richtig, die anderen verschaetzen sich mit einem festen Wurf, `KZW_ZWECK.lage`, kein neuer Wurf an alten Stellen). Keine Quoten: wie viele heilen oder schuetzen, ergibt sich aus der Lage.
  // `angriffe` = [{A, ziel}] dieses Taktes (nur Stehende, Ziele schon gewaehlt). Aendert die Eintraege: {heilen:true, patient:P} bzw. {schutz:Z, ziel:T}, immer mit `bez` (der Mitspieler, an dem die Figur klebt).
  // Beziehung (Freund in Gefahr zieht an, Rivale als Ziel zieht an, hoechstens +-0,3): `kzwBeziehung(A,B)`.
  // P8c/B4: Freund (+) und Rivale (-) je Kaempfer als Zahl -1..1, aus `A.beziehung[<Name von B>]` (optional am Kaempfer, aus dem Spielerobjekt `beziehungen`; die App fuellt es aus
  // `seasonState.spielerBeziehungen` NUR bei aktivem Stempel spielerBeziehungenRegel, `lib/foundation/battle-arena/arena-kader-adapter.ts`). Die Zahl ist die Staerke der Stufe / 0,3
  // (Rivale/Freund ab Wert 30: 0,33; Erzfeind/Bund ab 60: 1); die Posten oben multiplizieren sie mit `beziehungMax`/`beziehung` (hoechstens 0,3). Ohne Daten 0, dann rechnet nichts anders.
  const kzwBeziehung=(A,B)=>sozStaerke(A&&A.beziehung,B&&B.n);   // Sozial-Baustein (20-05)
  function kzwUnterstuetzung(angriffe,alle,t,wurf){
    const KK=KZW_KOERPER, L=KK.lage, N=KK.neigung, Z=KZW_ZWECK, K=KZW.tdm;
    const neig=(tab,A)=>(N[tab][A.pers]||1)*chaNeig(A,tab);
    const rausch=(A,B)=>(wurf(A.kzwI*16+B.kzwI,t,Z.lage)-0.5)*(1-(A.klug!=null?A.klug:0.5))*L.rauschen;
    const seite=(s)=>alle.filter(k=>!k.raus&&k.side===s);
    for(const k of alle)if(k.kzwAbfangWarte>0)k.kzwAbfangWarte--;
    const mittelStand=new Map(); for(const s of new Set(alle.map(k=>k.side))){ const l=seite(s); mittelStand.set(s,l.length?l.reduce((a,k)=>a+k.stand0,0)/l.length:1); }
    const robust=(A)=>kzwKlemme(A.stand0/mittelStand.get(A.side),L.robustMin,L.robustMax);
    const feindeAuf=(P)=>angriffe.filter(x=>x.A.side!==P.side&&x.ziel===P&&!x.heilen);   // wer geht P in diesem Takt an
    const patientenZahl=new Map(), schuetzlingZahl=new Map();
    // 1) HEILER (reine Heiler): Patient waehlen oder weiter angreifen.
    for(const x of angriffe){
      const H=x.A; if(kzwKoerperArt(H)!=="heiler")continue;
      const reichw=K.schritt+KK.heilen.reich;
      let best=null, bestU=-Infinity;
      for(const P of seite(H.side)){
        if(P===H||P.stand<=0)continue;
        const fehl=1-P.stand/P.stand0; if(fehl<KK.heilen.ab)continue;
        const d=kzwDist(H,P); if(d>reichw)continue;
        const bedroht=Math.min(1,0.5*feindeAuf(P).length);
        const nah=alle.filter(k=>!k.raus&&k.side!==H.side&&kzwDist(k,P)<140).length;
        const lage=kzwKlemme(0.85*fehl+0.2*bedroht+(P.kzwRueck>0?KK.front.rueckLage:0),0,1)*(1-0.35*d/reichw)/(1+L.doppelt*(patientenZahl.get(P)||0));   // P8c: wer sich zurueckzieht, wird bevorzugt
        const u=lage*neig("heilen",H)+(H.kzwHeilFuer===P.kzwI?L.dran:0)-L.risiko*nah*(1.3-(neig("angreifen",H)-0.8))+rausch(H,P)+L.beziehungMax*kzwBeziehung(H,P);
        if(u>bestU){ bestU=u; best=P; }
      }
      const uAng=L.angriffHeiler*neig("angreifen",H)+(H.kzwHeilFuer==null?L.dran:0);
      if(best&&bestU>uAng){ x.heilen=true; x.patient=best; x.bez=best; x.ziel=best; patientenZahl.set(best,(patientenZahl.get(best)||0)+1); H.kzwHeilFuer=best.kzwI; }
      else H.kzwHeilFuer=null;
    }
    // 2) SCHUETZER (Nahkaempfer): einen bedrohten Mitspieler decken oder angreifen. Wer am staerksten dazu neigt, entscheidet zuerst, die Naechsten sehen das.
    const schuetzer=angriffe.filter(x=>!x.heilen&&!x.rueck&&!x.weg&&kzwKoerperArt(x.A)==="nah").sort((a,b)=>neig("schuetzen",b.A)*robust(b.A)-neig("schuetzen",a.A)*robust(a.A)||a.A.kzwI-b.A.kzwI);
    for(const x of schuetzer){
      const D=x.A;
      if(D.kzwAbfangWarte>0){ D.kzwSchutzFuer=null; continue; }   // gerade abgefangen: noch nicht wieder bereit
      const reichw=K.schritt+KK.schutz.reich;
      let best=null, bestU=-Infinity, bestT=null;
      for(const W of seite(D.side)){
        if(W===D||W.stand<=0)continue;
        const E=feindeAuf(W); if(!E.length)continue;
        const d=kzwDist(D,W); if(d>reichw)continue;
        const vul=kzwKlemme(KK.weich[kzwKoerperArt(W)]+0.6*(1-W.stand/W.stand0),0,1);
        const bedrohung=Math.min(1,0.6*E.length);
        const lage=bedrohung*vul*(1-0.4*d/reichw)/(1+L.doppelt*(schuetzlingZahl.get(W)||0));
        const risiko=L.risiko*(1-D.stand/D.stand0)*4;
        const u=lage*neig("schuetzen",D)*chaNeunSchutz(D,kzwBeziehung(D,W)>0)*robust(D)+(D.kzwSchutzFuer===W.kzwI?L.dran:0)-risiko+rausch(D,W)+L.beziehungMax*kzwBeziehung(D,W);
        if(u>bestU){ bestU=u; best=W; bestT=E.slice().sort((p,q)=>kzwDist(p.A,W)-kzwDist(q.A,W)||p.A.kzwI-q.A.kzwI)[0].A; }
      }
      const uAng=L.angriff*neig("angreifen",D)*(kzwDist(D,x.ziel)<=KK.nah.leine?1:0.6)+(D.kzwSchutzFuer==null?L.dran:0);
      if(best&&bestU>uAng){ if(chaNeunVon(D)&&chaNeunVon(D).z.LOY>=CHN.auffaellig)x.treu=true; x.schutz=best; x.bez=best; x.ziel=bestT; x.schwach=false; schuetzlingZahl.set(best,(schuetzlingZahl.get(best)||0)+1); D.kzwSchutzFuer=best.kzwI; }
      else D.kzwSchutzFuer=null;
    }
  }
  // K2 EINSATZ (7.1 des Konzepts): HALT und LAGE-BEWERTUNG fuer Nahkaempfer/Assassinen. Laeuft nach der Zielwahl (Eintraege `angriffe` = [{A, ziel, schwach}]) und vor Rueckzug/Unterstuetzung, auf dem Stand vom Taktbeginn.
  // Setzt `x.ziel` (und `x.schwach=false`, wenn das Ziel sich aendert), `x.einsatz` ("luecke"|"jagd") fuer die Anzeige und merkt sich je Figur `kzwHaltBis` (Takt, bis zu dem das Ziel gilt) und `kzwEinsatz`.
  function kzwEinsatz(angriffe,alle,t,wurf){
    const KK=KZW_KOERPER, V=KZW_VERH, L=KK.lage, Z=KZW_ZWECK, K=KZW.tdm;
    const rausch=(A,B)=>(wurf(A.kzwI*16+B.kzwI,t,Z.lage)-0.5)*(1-(A.klug!=null?A.klug:0.5))*L.rauschen;
    const lebend=(s)=>alle.filter(k=>!k.raus&&k.side===s);
    const mittelStand=new Map(); for(const s of new Set(alle.map(k=>k.side))){ const l=lebend(s); mittelStand.set(s,l.length?l.reduce((a,k)=>a+k.stand0,0)/l.length:1); }
    const robust=(A)=>kzwKlemme(A.stand0/mittelStand.get(A.side),L.robustMin,L.robustMax);
    const deckt=new Map();   // Gegner -> wie viele Nahkaempfer/Assassinen ihn in diesem Takt angehen
    const zaehle=(B,d)=>deckt.set(B,Math.max(0,(deckt.get(B)||0)+d));
    // 1) HALT: eine getroffene Entscheidung gilt mindestens `halt` Takte; wer nicht an sein Ziel herankommt (naeher als nichtRanAb in einem Takt), darf wechseln.
    const frei=[];
    for(const x of angriffe){
      const A=x.A, alt=A.kzwZiel!=null?alle[A.kzwZiel]:null;
      const nichtRan=alt&&kzwKoerperNah(A)&&A.kzwKomme===false&&A.kzwAbst0!=null&&(A.kzwAbst0-kzwDist(A,alt))<KK.ziel.nichtRanAb;
      if(alt&&alt!==x.ziel&&!alt.raus&&alt.side!==A.side&&A.kzwHaltBis>=t&&!nichtRan){ x.ziel=alt; x.schwach=false; x.gehalten=true; }
      if(kzwKoerperNah(x.A))zaehle(x.ziel,1);
      if(!x.gehalten&&A.rolle!=null&&kzwKoerperNah(A))frei.push(x);
    }
    // 2) LAGE: Wer nicht gehalten ist, bewertet Luecke, Jagd und die bisherige Zielwahl.
    const mitte=new Map();   // Schwerpunkt der Nahkaempfer je Seite (x)
    for(const s of new Set(alle.map(k=>k.side))){ const l=lebend(s).filter(kzwKoerperNah); mitte.set(s,l.length?l.reduce((a,k)=>a+k.x,0)/l.length:null); }
    const weiche=(s)=>lebend(s).filter(k=>{ const r=kzwKoerperArt(k); return r==="fern"||r==="heiler"; });
    const neigMax=(x)=>Math.max((V.neigung.luecke[x.A.pers]||1)*robust(x.A)*(kzwKoerperArt(x.A)==="assassine"?1/V.assassine:1),(V.neigung.jagen[x.A.pers]||1)*(kzwKoerperArt(x.A)==="assassine"?V.assassine:1));
    frei.sort((p,q)=>neigMax(q)-neigMax(p)||p.A.kzwI-q.A.kzwI);
    for(const x of frei){
      const A=x.A, ass=kzwKoerperArt(A)==="assassine", feindSeite=(k)=>k.side!==A.side;
      const eigW=weiche(A.side), cx=mitte.get(A.side), richt=A.side%2===0?1:-1;
      // Luecke: gegnerische Nahkaempfer, die an der eigenen Linie vorbei oder dicht an den eigenen Schuetzen/Heilern sind, und die kein Mitspieler angeht.
      const durch=alle.filter(B=>!B.raus&&feindSeite(B)&&kzwKoerperNah(B)&&((cx!=null&&(cx-B.x)*richt>=V.luecke.ab)||eigW.some(W=>kzwDist(B,W)<V.luecke.r)));
      const offen=durch.filter(B=>(deckt.get(B)||0)-(x.ziel===B?1:0)<=0&&kzwDist(A,B)<=V.luecke.takte*K.schritt);
      let uLuecke=-Infinity, zLuecke=null, lueckeLage=0;
      if(offen.length){
        zLuecke=offen.slice().sort((p,q)=>kzwDist(A,p)-kzwDist(A,q)||p.kzwI-q.kzwI)[0];
        const lage=Math.min(1,V.luecke.je*offen.length); lueckeLage=lage;
        uLuecke=lage*(V.neigung.luecke[A.pers]||1)*chaNeig(A,"luecke")*robust(A)*(ass?1/V.assassine:1)+(A.kzwEinsatz==="luecke"?L.dran:0)+rausch(A,zLuecke)+L.beziehungMax*kzwBeziehung(A,zLuecke);
      }
      // Jagd: ein ungedeckter Fernkaempfer/Magier/Heiler des Gegners (kein gegnerischer Nahkaempfer nah dran), in drei Takten erreichbar.
      let uJagd=-Infinity, zJagd=null;
      for(const B of alle){
        if(B.raus||!feindSeite(B))continue; const r=kzwKoerperArt(B); if(r!=="fern"&&r!=="heiler")continue;
        if(kzwDist(A,B)>V.jagd.takte*K.schritt)continue;
        const schutz=alle.filter(C=>!C.raus&&C.side===B.side&&kzwKoerperNah(C)&&kzwDist(C,B)<V.jagd.deckung).length;
        if(schutz>0)continue;
        const nahA=alle.filter(C=>!C.raus&&feindSeite(C)&&C!==B&&kzwDist(C,B)<V.jagd.deckung*1.3).length;
        const u=V.jagd.lage*(1-V.jagd.daempf*lueckeLage)*(V.neigung.jagen[A.pers]||1)*chaNeig(A,"jagen")*(ass?V.assassine:1)-L.risiko*nahA*V.jagd.risiko*10*(1.3-((KK.neigung.angreifen[A.pers]||1)-0.8))+(A.kzwEinsatz==="jagd"?L.dran:0)+rausch(A,B)+L.beziehungMax*kzwBeziehung(A,B);
        if(u>uJagd){ uJagd=u; zJagd=B; }
      }
      // Bisherige Zielwahl (FRONT) als Vergleich.
      const uFront=L.angriff*(KK.neigung.angreifen[A.pers]||1)*chaNeig(A,"angreifen")*(kzwDist(A,x.ziel)<=KK.nah.leine?1:0.6)+(A.kzwEinsatz==="front"||A.kzwEinsatz==null?L.dran:0);
      let art="front";
      if(uLuecke>uFront&&uLuecke>=uJagd){ art="luecke"; }
      else if(uJagd>uFront&&uJagd>uLuecke){ art="jagd"; }
      const z=art==="luecke"?zLuecke:art==="jagd"?zJagd:null;
      if(z&&z!==x.ziel){ zaehle(x.ziel,-1); zaehle(z,1); x.ziel=z; x.schwach=false; }
      x.einsatz=art==="front"?null:art; A.kzwEinsatz=art;
    }
    // Halt merken: ein neues Ziel gilt mindestens `halt` Takte.
    for(const x of angriffe){ const A=x.A, alt=A.kzwZiel!=null?alle[A.kzwZiel]:null; if(alt!==x.ziel)A.kzwHaltBis=t+V.halt-1; }
  }
  // T2b ROLLEN-ZIELE (nur mit Stempel tdmRollen): nach der Zielwahl und dem Einsatz. Nahkaempfer (nicht die Assassine), die auf eine weiche Figur der Gegner zielen, einem Gegner in dessen Hinterreihe nachlaufen oder schon weit hinter der gegnerischen
  // Front stehen, brechen ab und gehen den naechsten Gegner der Front an (`x.abbruch`, laeuft in kzwBewegen ohne Leine zum neuen Ziel zurueck). Assassinen duerfen Heiler/Fernkaempfer gezielt jagen, aber nur `jagdMax` Takte am Stueck, dann `jagdWarte` Takte Pause.
  function kzwRollenZiele(angriffe,alle){
    const RO=KZW_ROLLEN, weich=(k)=>{ const a=kzwKoerperArt(k); return a==="fern"||a==="heiler"; };
    const info=new Map();
    for(const s of new Set(alle.map(k=>k.side))){ const l=alle.filter(k=>!k.raus&&k.side===s), nah=l.filter(kzwKoerperNah); info.set(s,{hinter:l.filter(weich), cx:nah.length?nah.reduce((a,k)=>a+k.x,0)/nah.length:null}); }
    for(const [k,j] of KZW_JAGD_ASS)if(j.warte>0)j.warte--;
    for(const x of angriffe){
      const A=x.A, B=x.ziel, art=chaFolgt(x.A,"jagd")&&kzwKoerperArt(x.A)==="nah"?"assassine":kzwKoerperArt(x.A); if(art==="heiler"||art==="fern"||!B)continue;
      const F=info.get(B.side); let weg=false;
      if(art==="assassine"){
        let j=KZW_JAGD_ASS.get(A); if(!j){ j={n:0,warte:0}; KZW_JAGD_ASS.set(A,j); }
        if(weich(B)){ if(j.warte>0)weg=true; else if(++j.n>RO.jagdMax){ j.n=0; j.warte=RO.jagdWarte; weg=true; } }
        else j.n=0;
      }else{
        const richtE=B.side%2===0?1:-1;
        weg=weich(B)||F.hinter.some(W=>kzwDist(B,W)<RO.hinterZone)||(F.cx!=null&&(F.cx-A.x)*richtE>RO.tiefe);
      }
      if(!weg)continue;
      const last=(k)=>angriffe.filter(y=>y!==x&&y.ziel===k).length*RO.lastGewicht;   // wer schon von anderen angegangen wird, ist weniger gefragt (kein gemeinsamer Pulk auf einem Gegner)
      const alt=alle.filter(k=>!k.raus&&k.side!==A.side&&kzwKoerperNah(k)&&!F.hinter.some(W=>kzwDist(k,W)<RO.hinterZone)).sort((p,q)=>kzwDist(A,p)+last(p)-kzwDist(A,q)-last(q)||p.kzwI-q.kzwI)[0];
      if(alt&&alt!==B){ x.ziel=alt; x.schwach=false; if(art!=="assassine")x.abbruch=true; }
    }
  }
  // P8c RUECKZUG: wer angeschlagen ist und einen lebenden Heiler hat, zieht sich zu ihm zurueck (Eintrag `x.rueck` = der Heiler, `x.rueckStart` im ersten Takt). Haelt hoechstens `rueckMax` Takte, danach `rueckWarte` Takte Pause.
  // Entscheidung auf dem Stand vom Taktbeginn, vor kzwUnterstuetzung (wer sich zurueckzieht, deckt niemanden).
  function kzwRueckzug(angriffe,alle){
    const F=KZW_KOERPER.front;
    for(const k of alle)if(k.kzwRueckWarte>0)k.kzwRueckWarte--;
    for(const x of angriffe){
      const A=x.A; if(kzwKoerperArt(A)==="heiler")continue;
      const H=alle.filter(h=>!h.raus&&h.side===A.side&&h!==A&&kzwKoerperArt(h)==="heiler").sort((p,q)=>kzwDist(p,A)-kzwDist(q,A)||p.kzwI-q.kzwI)[0];
      const anteil=A.stand/A.stand0;
      // K3 (V5): Schwelle je Persoenlichkeit; ohne Heiler weg vom naechsten Gegner
      const E=KZW_PUSTE_AN?alle.filter(e=>!e.raus&&e.side!==A.side).sort((p,q)=>kzwDist(p,A)-kzwDist(q,A)||p.kzwI-q.kzwI)[0]:null;
      const T1=KZW_PUSTE_AN&&tdmRueckAktiv();   // T1a: seltener ohne Heiler
      const ab=KZW_PUSTE_AN?(T1&&!H&&A.pers in KZW_RUECK2.rueckAb?KZW_RUECK2.rueckAb[A.pers]:(KZW_PUSTE.rueckAb[A.pers]||F.rueckAb)):F.rueckAb, ohne=KZW_PUSTE_AN&&!H&&!!E&&kzwDist(A,E)<=(T1?KZW_RUECK2.wegNah:KZW_PUSTE.wegNah);
      let aktiv=A.kzwRueck>0;
      if(aktiv){ A.kzwRueck--; if((!H&&!ohne)||anteil>=F.rueckBis||A.kzwRueck<=0){ aktiv=false; A.kzwRueck=0; A.kzwRueckWarte=T1&&!H?KZW_RUECK2.rueckWarte:F.rueckWarte; } }
      else if((H||ohne)&&!(A.kzwRueckWarte>0)){
        const ab0=ab*chaNeig(A,"rueckzug"), kamerad=chaNeunVon(A)&&alle.some(k=>k!==A&&!k.raus&&k.side===A.side&&kzwDist(A,k)<=CHN.fuehrerNah), ab1=ab0*chaNeunRueckzug(A,kamerad);
        if(anteil<ab1){ aktiv=true; A.kzwRueck=F.rueckMax; x.rueckStart=true; if(anteil>=ab0)x.nervoes=true; }
        else if(anteil<ab0&&kamerad)x.bleibt=true;
      }
      if(aktiv){ if(H)x.rueck=H; else x.weg=E; }
    }
  }
  // DIE LAUFWEGE EINES TAKTES. `angriffe` = [{A, ziel}] (nur aktive Angreifer). Zwei, die sich gegenseitig angehen, treffen
  // sich in der Mitte; wer jemanden angeht, der selbst steht oder schon gebunden ist, laeuft an einen Platz im Kreis um dessen
  // NEUEN Ort (FLANKE: der Naechste vorn, weitere seitlich versetzt, kein Stapeln). Ketten (A auf B, B auf C) loesen sich in
  // Reihenfolge auf, ein Kreis ohne Anker nimmt den Ort vom Taktbeginn. Hoechstens `schritt` je Takt; zuschlagen kann nur,
  // wer seinen Platz erreicht hat (`x.reicht`) -- sonst laeuft er an. Setzt k.x/k.y.
  // T1a: der Ort, an dem ein Fliehender nach SEINEM Schritt dieses Taktes steht (hoechstens `schritt`, ausser Atem 25 % weniger) -- dorthin laeuft sein Verfolger, nicht zum alten Platz.
  function kzwFliehOrt(k,alt,neuOrt,K){
    const a=alt.get(k), z=neuOrt.get(k)||a, dx=z.x-a.x, dy=z.y-a.y, dd=Math.hypot(dx,dy), sch=(KZW_PUSTE_LEER.has(k)?K.schritt*(1-KZW_PUSTE.malus):K.schritt)*tdmTempoFaktor(k), f=dd>sch?sch/dd:1;
    return {x:a.x+dx*f, y:a.y+dy*f};
  }
  function kzwBewegen(art,angriffe,alle,koerper,verh){
    const K=KZW[art], KK=KZW_KOERPER;
    const front=!!koerper&&tdmFrontAktiv(), FF=KK.front;   // P8c
    const R=KZW_ROLLEN_AN&&front, RO=KZW_ROLLEN;   // T2: Rollen-Staffel
    const alt=new Map(alle.map(k=>[k,{x:k.x,y:k.y}]));
    const zielVon=new Map(angriffe.map(x=>[x.A,x.ziel]));
    const neuOrt=new Map();
    const flieht=new Set(angriffe.filter(x=>x.weg).map(x=>x.A));   // K3: Rueckzug ohne Heiler (weg vom Gegner)
    for(const k of alle)if(!k.raus&&!zielVon.has(k))neuOrt.set(k,alt.get(k));
    let bahnAnz=0; const bahn=new Map(), bahnNr=new Map();   // P8c: Bahn (y) je Nahkaempfer der Front, nach der Reihenfolge von oben nach unten (bahnNr: ihre Nummer, P8e)
    if(front){
      for(const k of alle)if(k.kzwKiteWarte>0)k.kzwKiteWarte--;
      const FH=kzwFeldHoehe(true), hoehe=FH.hi-FH.lo, zeileMax=FH.neu?KK.flaeche.zeileMax:FF.zeile;   // P8e: groesseres Feld, Bahnen weiter auseinander
      for(const s of new Set(alle.map(k=>k.side))){
        const l=alle.filter(k=>!k.raus&&k.side===s&&kzwKoerperArt(k)==="nah").sort((p,q)=>alt.get(p).y-alt.get(q).y||p.kzwI-q.kzwI), zl=Math.min(zeileMax,hoehe/Math.max(1,l.length));
        bahnAnz=Math.max(bahnAnz,l.length); l.forEach((k,i)=>{ bahn.set(k,FH.mitte+(i-(l.length-1)/2)*zl); bahnNr.set(k,i); });
      }
      // RUECKZUG: ein Platz bei dem Heiler, auf der Seite zur Front (je weiterer Figur am selben Heiler versetzt); AUSWEICHEN: ein Schritt vom naechsten gegnerischen Nahkaempfer weg.
      const bei=new Map();
      for(const x of angriffe){
        const A=x.A, a=alt.get(A), richt=A.side%2===0?1:-1;
        if(x.rueck){
          const H=x.rueck, h=alt.get(H), j=bei.get(H)||0; bei.set(H,j+1);
          neuOrt.set(A,{x:h.x+richt*FF.rueckPlatz, y:h.y+(j%2?1:-1)*Math.ceil(j/2)*46});
        }else if(x.weg){   // K3: ohne Heiler weg vom Gegner (ein Stueck zur eigenen Seite, nie in die Ecke gedrueckt: die Klemme am Feldrand fangt es ab)
          const e=alt.get(x.weg), dd=Math.hypot(a.x-e.x,a.y-e.y)||1, L=KZW_PUSTE.wegAbstand, ux=(a.x-e.x)/dd, uy=(a.y-e.y)/dd, FHw=kzwFeldHoehe(true);
          let tx=a.x+ux*L-richt*30, ty=a.y+uy*L*0.6;
          const cx=kzwKlemme(tx,K.feld.x0+30,K.feld.x1-30), cy=kzwKlemme(ty,FHw.lo+20,FHw.hi-20);
          if(Math.hypot(cx-a.x,cy-a.y)<L*0.6){   // am Feldrand: an der Kante entlang ausweichen (nie in die Ecke laufen, wo ihn der Gegner einholt)
            if(cy!==ty)tx=a.x+(ux>=0?1:-1)*L*0.85, ty=a.y; else ty=a.y+(a.y<=FHw.mitte?1:-1)*L*0.6, tx=a.x;
          }
          neuOrt.set(A,{x:tx,y:ty});
        }else if(!x.heilen&&!x.bez&&A.kzwKiteWarte<=0&&(kzwKoerperArt(A)==="fern"||kzwKoerperArt(A)==="heiler")){
          const wand=A.side%2===0?K.feld.x0:K.feld.x1;
          const E=alle.filter(k=>!k.raus&&k.side!==A.side&&kzwKoerperNah(k)).sort((p,q)=>kzwDist(a,alt.get(p))-kzwDist(a,alt.get(q))||p.kzwI-q.kzwI)[0];
          if(E&&kzwDist(a,alt.get(E))<(kzwKoerperArt(A)==="heiler"?(R?RO.heilerFlucht:tdmKnaeuelAktiv()?KZW_KNAEUEL.heilerFlucht:FF.flucht):(R?RO.fernGefahr:FF.gefahr))&&Math.abs(a.x-wand)>FF.wand){
            const e=alt.get(E), dd=Math.hypot(a.x-e.x,a.y-e.y)||1;
            neuOrt.set(A,{x:a.x+(a.x-e.x)/dd*FF.weg, y:a.y+(a.y-e.y)/dd*FF.weg*0.6}); x.kite=E; A.kzwKiteWarte=R?RO.warte:FF.warte;
          }
        }
      }
    }
    for(const x of angriffe){
      const A=x.A, B=x.ziel;
      if(zielVon.get(B)===A&&!x.bez&&!neuOrt.has(A)&&(!front||!neuOrt.has(B))&&(!koerper||(kzwKoerperNah(A)&&kzwKoerperNah(B)&&kzwDist(alt.get(A),alt.get(B))<=KK.nah.leine))){
        const a=alt.get(A), b=alt.get(B), dx=b.x-a.x, dy=b.y-a.y, dd=Math.hypot(dx,dy)||1;
        let mx=(a.x+b.x)/2, my=(a.y+b.y)/2; const h=K.reichweite*0.45;
        if(front&&kzwFeldHoehe(true).neu&&bahn.has(A)&&bahn.has(B)){   // P8e: der Zweikampf wandert zum Revier seiner Bahn
          const RV=KK.flaeche, ry=(bahn.get(A)+bahn.get(B))/2, rx=K.feld.mitteX+((bahnAnz-1)/2-(bahnNr.get(A)+bahnNr.get(B))/2)*(R?Math.min(RO.versatz,RO.breite/Math.max(1,bahnAnz-1)):tdmKnaeuelAktiv()?KZW_KNAEUEL.versatz:RV.versatz);   // schraege Linie: in der Iso-Ansicht liegen die Zweikaempfe nebeneinander im Bild, nicht hintereinander
          mx+=(rx-mx)*RV.revierZug; my+=(ry-my)*RV.revierZug;
        }
        neuOrt.set(A,{x:mx-dx/dd*h, y:my-dy/dd*h}); neuOrt.set(B,{x:mx+dx/dd*h, y:my+dy/dd*h});
      }
    }
    // P8a: Heiler bleiben hinten bei ihren Leuten -- ein Platz hinter dem Schwerpunkt der eigenen Kaempfer (ohne Heiler), zur Seite des eigenen Tors, untereinander gefaechert.
    if(koerper){
      const heiler=angriffe.filter(x=>kzwKoerperArt(x.A)==="heiler"&&!x.heilen&&!x.kite).map(x=>x.A);   // P8c: wer ausweicht, hat seinen Platz schon   // P8b: wer gerade heilt, geht zu seinem Patienten (unten)
      heiler.forEach((H,j)=>{
        let eig=alle.filter(k=>!k.raus&&k.side===H.side&&kzwKoerperNah(k));
        if(!eig.length)eig=alle.filter(k=>!k.raus&&k.side===H.side&&kzwKoerperArt(k)!=="heiler");
        if(!eig.length)eig=alle.filter(k=>!k.raus&&k.side===H.side&&k!==H);
        if(!eig.length)return;
        const cx=eig.reduce((a,k)=>a+alt.get(k).x,0)/eig.length, cy=eig.reduce((a,k)=>a+alt.get(k).y,0)/eig.length;
        neuOrt.set(H,{x:cx+(H.side%2===0?-1:1)*(R?RO.heilerRuecken:KK.heiler.ruecken), y:cy+(j-(heiler.length-1)/2)*(front&&tdmKnaeuelAktiv()?KZW_KNAEUEL.heilerSpreiz:KK.heiler.spreiz)});
      });
    }
    const VERSATZ=[0,0.95,-0.95,1.9,-1.9,Math.PI];
    const platzIndex=new Map(); // je Ziel: wie viele Plaetze schon vergeben sind
    for(const [k,o] of neuOrt){ const z=zielVon.get(k); if(z&&zielVon.get(z)===k)platzIndex.set(z,(platzIndex.get(z)||0)+1); }
    const offen=angriffe.filter(x=>!neuOrt.has(x.A)).sort((u,v)=>kzwDist(alt.get(u.A),alt.get(u.ziel))-kzwDist(alt.get(v.A),alt.get(v.ziel))||u.A.kzwI-v.A.kzwI);
    for(let runde=0;offen.length&&runde<=alle.length;runde++){
      for(let i=0;i<offen.length;i++){
        const x=offen[i];
        const dep=x.bez||x.ziel;   // P8b: wer heilt oder schuetzt, haengt am Mitspieler (Patient bzw. Schuetzling), sonst am Ziel
        const zOrt=flieht.has(dep)?(tdmRueckAktiv()?kzwFliehOrt(dep,alt,neuOrt,K):alt.get(dep)):(neuOrt.get(dep)||(runde===alle.length?alt.get(dep):null));   // K3: wer vor einem Fliehenden herlaeuft, laeuft an dessen alten Ort (er holt ihn nicht ein, ein Nahkampf-Schlag auf ihn scheitert an der 2-m-Regel)
        if(!zOrt)continue;
        const a=alt.get(x.A), basis=Math.atan2(a.y-zOrt.y,a.x-zOrt.x);
        // P8a FRONT: ein Nahkaempfer (nicht die Assassine) verlaesst die Linie nur fuer ein Ziel in Reichweite (`leine`); sonst rueckt er mit seinem Team vor und haelt seine Bahn (y), er schlaegt dabei nicht.
        if(koerper&&!x.bez&&!x.abbruch&&kzwKoerperArt(x.A)==="nah"&&kzwDist(a,zOrt)>KK.nah.leine){
          const richt=x.A.side%2===0?1:-1, vor=Math.min(KK.nah.vorstoss,Math.max(0,(zOrt.x-a.x)*richt-KK.nah.ring)); // nie ueber das Ziel hinaus: wer neben seinem Ziel steht, laeuft quer statt durch die Gegner
          // P8c: mit Front-Linie nimmt er seine Bahn (gleichmaessig ueber das Feld verteilt) statt auf das Ziel zu zielen
          const yZiel=front&&bahn.has(x.A)?a.y+(bahn.get(x.A)-a.y)*FF.laneZug:a.y+(zOrt.y-a.y)*(vor<KK.nah.vorstoss?0.6:0.2);
          neuOrt.set(x.A,{x:a.x+richt*vor, y:yZiel}); x.linie=true;
          offen.splice(i,1); i--; continue;
        }
        if(verh&&!x.bez&&!x.heilen&&kzwKoerperArt(x.A)==="fern"){   // K2: wer schiesst, steht -- das Ziel ist zu Taktbeginn in Schussweite, also bleibt der Schuetze auf seinem Platz
          const ta=alt.get(x.ziel);
          if(ta&&kzwDist(a,ta)<=KK.fern.reich-KZW_VERH.stehPuffer){ neuOrt.set(x.A,{x:a.x,y:a.y}); x.steht=true; offen.splice(i,1); i--; continue; }
        }
        const j=platzIndex.get(dep)||0; platzIndex.set(dep,j+1);
        let w=basis+VERSATZ[j%VERSATZ.length], rad=K.reichweite*0.9;
        if(koerper){
          rad=KK.nah.ring;
          const ra=kzwKoerperArt(x.A);
          if(x.heilen){ w=(x.A.side%2===0?Math.PI:0)+VERSATZ[j%VERSATZ.length]*0.35; rad=KK.heilen.ring; }                    // P8b: hinter dem Patienten (zur eigenen Seite), nah genug fuer die 2-m-Regel
          else if(x.schutz){ const tp=alt.get(x.ziel); w=Math.atan2(tp.y-zOrt.y,tp.x-zOrt.x)+VERSATZ[j%VERSATZ.length]*0.5; rad=KK.schutz.platz; }   // P8b: zwischen Schuetzling und Angreifer
          else if(ra==="fern"){ w=basis+VERSATZ[j%VERSATZ.length]*0.4; rad=KK.fern.halt; }                                    // Abstand halten, leicht gefaechert
          else if(ra==="assassine"){                                                                                      // aussen herum zur Rueckseite des Ziels
            const flanke=(a.y-zOrt.y)>=0?1:-1, rueck=x.ziel.side%2===0?Math.PI:0;
            w=rueck+flanke*(KK.assassine.winkel+(j%3)*0.45);
          }
        }
        let px=zOrt.x+Math.cos(w)*rad, py=zOrt.y+Math.sin(w)*rad;
        if(front&&x.heilen){
          // P8c: auch beim Heilen bleibt der Heiler hinter der eigenen Front (der Patient kommt zu ihm, s. Rueckzug)
          const nahE=alle.filter(k=>!k.raus&&k.side===x.A.side&&kzwKoerperNah(k));
          if(nahE.length){ const richt=x.A.side%2===0?1:-1, cx=nahE.reduce((q,k)=>q+alt.get(k).x,0)/nahE.length; const hi=R?RO.heilerHinter:FF.hinter; if((px-cx)*richt>-hi)px=cx-richt*hi; }
        }
        if(koerper&&kzwKoerperArt(x.A)==="fern"){
          // Fernkaempfer bleiben hinter den eigenen Nahkaempfern: nie weiter vorn als deren Schwerpunkt (minus ein Stueck).
          const nah=alle.filter(k=>!k.raus&&k.side===x.A.side&&kzwKoerperNah(k));
          if(nah.length){
            const richt=x.A.side%2===0?1:-1, front=nah.reduce((q,k)=>q+alt.get(k).x,0)/nah.length*richt-(R?RO.fernHinter:KK.fern.hinter);
            if(px*richt>front)px=front*richt;
          }
        }
        neuOrt.set(x.A,{x:px, y:py});
        offen.splice(i,1); i--;
      }
    }
    // Schritt: hoechstens `schritt` auf den Platz zu.
    const platz=new Map();
    for(const k of alle){
      if(k.raus)continue;
      const z=neuOrt.get(k)||alt.get(k); platz.set(k,z);
      const a=alt.get(k), dx=z.x-a.x, dy=z.y-a.y, dd=Math.hypot(dx,dy);
      const sch=(KZW_PUSTE_AN&&KZW_PUSTE_LEER.has(k)?K.schritt*(1-KZW_PUSTE.malus):K.schritt)*tdmTempoFaktor(k);   // K3: ausser Atem = 25 % langsamer; TDM-Lauftempo (82-11)
      const f=dd>sch?sch/dd:1;
      k.x=a.x+dx*f; k.y=a.y+dy*f;
    }
    for(const x of angriffe)x.reicht=kzwDist(x.A,platz.get(x.A))<=K.toleranz&&!x.linie;
    // Abstand halten (kein Stapeln): vier Durchgaenge, feste Reihenfolge.
    const stehend=alle.filter(k=>!k.raus);
    const abstandPass=(durchgaenge)=>{
    for(let it=0;it<durchgaenge;it++)for(let i=0;i<stehend.length;i++)for(let j=i+1;j<stehend.length;j++){
      // Hoch gemessen staerker (Figuren sind hoeher als breit): uebereinander brauchen sie mehr Platz als nebeneinander.
      const p=stehend[i], o=stehend[j], dx=o.x-p.x, dy=(o.y-p.y)*KZW_HOCH, dd=Math.hypot(dx,dy);
      let mind=koerper?(front?FF.abstand:KK.nah.abstand):K.abstand;
      if(front&&p.side===o.side&&tdmKnaeuelAktiv())mind=Math.max(mind,KZW_KNAEUEL.eigen);   // P8f: Verbuendete halten mehr Luft
      if(KZW_VERT_AN&&front){ mind=Math.max(mind,p.side===o.side?(kzwKoerperNah(p)&&kzwKoerperNah(o)?KZW_VERT.luft:KZW_KNAEUEL.eigen):KZW_VERT.luftAlle); }   // T3: Nahkaempfer derselben Seite stehen weiter auseinander, kein Stapel
      if(dd>=mind)continue;
      const ux=dd>1e-6?dx/dd:Math.cos(i+j), uy=dd>1e-6?dy/dd:Math.sin(i+j), schub=(mind-dd)/2;
      p.x-=ux*schub; p.y-=uy*schub/KZW_HOCH; o.x+=ux*schub; o.y+=uy*schub/KZW_HOCH;
    }
    };
    abstandPass(4);
    // Das Getuemmel bleibt in der Feldmitte: alle Stehenden zusammen ein Stueck (`zug`) zur Mitte verschoben -- eine reine
    // Verschiebung, Abstaende (und damit Zielwahl und Reichweite) bleiben gleich; sie haelt den Kampf aus den Raendern unter
    // Anzeigetafel und Bedienleiste.
    if(art==="tdm"&&stehend.length){
      const cx=stehend.reduce((a,k)=>a+k.x,0)/stehend.length, cy=stehend.reduce((a,k)=>a+k.y,0)/stehend.length;
      const FHz=kzwFeldHoehe(koerper), vx=(K.feld.mitteX-cx)*K.feld.zug, vy=(FHz.mitte-cy)*K.feld.zug;
      for(const k of stehend){ k.x+=vx; k.y+=vy; }
    }
    for(const k of stehend){
      if(art==="tdm"){ const FHk=kzwFeldHoehe(koerper); k.x=kzwKlemme(k.x,K.feld.x0,K.feld.x1); k.y=kzwKlemme(k.y,FHk.lo,FHk.hi); if(FHk.neu)kzwEckenKlemme(k); }   // P8e: die Ecken der Arena sind abgerundet
      else { const r=Math.hypot(k.x,k.y), rm=K.ring.rMax; if(r>rm){ k.x*=rm/r; k.y*=rm/r; } }
      k.x=Math.round(k.x*10)/10; k.y=Math.round(k.y*10)/10;
    }
    if(KZW_VERT_AN&&front&&art==="tdm"){   // T3: nach Mitte, Feldrand und Wand noch einmal Luft schaffen (sonst bleibt am Rand und an der Pappwand ein Stapel), danach wieder aufs Feld
      abstandPass(3);
      const FHv=kzwFeldHoehe(koerper);
      for(const k of stehend){ k.x=kzwKlemme(k.x,K.feld.x0,K.feld.x1); k.y=kzwKlemme(k.y,FHv.lo,FHv.hi); if(FHv.neu)kzwEckenKlemme(k); k.x=Math.round(k.x*10)/10; k.y=Math.round(k.y*10)/10; }
    }
    if(koerper&&KZW_HIND_STAND){
      // P9: intakte Pappen sperren Wege (zuletzt, nach Abstand, Mitte und Klemme: nichts steht danach in einer Wand); danach wieder auf das Feld und runden
      kzwWandStoss(KZW_HIND_STAND,angriffe,alle,alt);
      const FHw=kzwFeldHoehe(true);
      for(const k of stehend){ k.y=kzwKlemme(k.y,FHw.lo,FHw.hi); k.x=Math.round(k.x*10)/10; k.y=Math.round(k.y*10)/10; }
    }
    if(koerper){
      // P8a: Reichweite je Rolle (Fernkampf/Magie schiessen aus Abstand, Heiler aus der zweiten Reihe); Nahkampf und Assassine bleiben bei der alten Regel (Platz erreicht).
      for(const x of angriffe){
        const ra=kzwKoerperArt(x.A);
        if(x.heilen)x.reicht=kzwDist(x.A,x.patient)<=KK.heilen.reich;                // P8b: heilen nur auf 2 m
        else if(x.schutz)x.reicht=kzwDist(x.A,x.ziel)<=(tdmFlaecheAktiv()?Math.min(KK.schutz.schlag,KK.flaeche.nahMax):KK.schutz.schlag);   // P8e: auch der Beschuetzer schlaegt nur bis `nahMax`            // P8b: wer schuetzt, schlaegt nur zu, wenn der Angreifer dicht dran steht
        else if(ra==="fern")x.reicht=kzwDist(x.A,x.ziel)<=KK.fern.reich;
        else if(ra==="heiler")x.reicht=kzwDist(x.A,x.ziel)<=KK.heiler.reich;
        else if(tdmFlaecheAktiv()&&x.reicht)x.reicht=kzwDist(x.A,x.ziel)<=KK.flaeche.nahMax;   // P8e: harte Regel "Treffer nur bei echter Naehe": ein Nahkampf-Schlag zaehlt nur, wenn beide am Takt-Ende hoechstens `nahMax` (2 m) auseinander stehen, sonst laeuft er an
        if(front&&(x.rueck||x.kite||x.weg))x.reicht=false;   // P8c: wer sich zurueckzieht oder ausweicht, schlaegt/zielt in dem Takt nicht
      }
      // REMPLER: ein Nahkaempfer, der auf seinem Weg (mindestens `lauf` in diesem Takt) neben einen ANDEREN gegnerischen Nahkaempfer als sein Ziel gerät: der steht im Weg und wird angerempelt.
      // Hoechstens `max` je Takt, danach `warte` Takte Pause je Figur. Reine Anzeige-Angabe, keine Wirkung auf Schaden oder Reichweite.
      let n=0;
      for(const k of alle)if(k.remplerWarte>0)k.remplerWarte--;
      const kopf=alle[0]; if(kopf.remplerAlle>0)kopf.remplerAlle--;   // `wartePaar`: auch im ganzen Gefecht selten
      for(const x of angriffe){
        if(n>=KK.rempler.max||kopf.remplerAlle>0)break;
        const A=x.A; if(!kzwKoerperNah(A)||A.remplerWarte>0)continue;
        const a0=alt.get(A), dx=A.x-a0.x, dy=A.y-a0.y, len=Math.hypot(dx,dy); if(len<KK.rempler.lauf)continue;
        const B=stehend.filter(k=>k.side!==A.side&&k!==x.ziel&&kzwKoerperNah(k)).filter(k=>{
          const u=((k.x-a0.x)*dx+(k.y-a0.y)*dy)/(len*len); if(u<0.3||u>1.05)return false;
          return Math.hypot(k.x-(a0.x+dx*u),k.y-(a0.y+dy*u))<=KK.rempler.quer&&kzwDist(A,k)<=KK.rempler.abstand+22;
        }).sort((p,q)=>kzwDist(A,p)-kzwDist(A,q)||p.kzwI-q.kzwI)[0];
        if(B){ x.rempler=B; A.remplerWarte=KK.rempler.warte; kopf.remplerAlle=KK.rempler.wartePaar; n++; }
      }
    }
  }

