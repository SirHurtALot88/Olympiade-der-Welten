  // ===== BUEHNE MEHR INHALT (29.11., docs/design/buehne-mehr-inhalt-29-11.md) =====
  // Chris 29.11. („bau das, alles mit deinen Empfehlungen“): Showcase, Wettessen und Speed-Schach sind vom INHALT her zu kurz
  // (60-62 s bei 1x, Band 180-360 s). Mehr Inhalt statt Dehnung -- je Disziplin derselbe Block DREIMAL:
  //   showcase       drei Auftrittsrunden (je 5 Durchgaenge), gewertet als Summe; Runde 2/3 aufsteigend nach Zwischenstand.
  //   wettessen      drei Gaenge (Vorspeise, Hauptgang, Nachtisch) zu je 10 Minuten, gewertet als Summe; Mauer je Gang.
  //   speed-schach   drei Partien je Brett (je 10 Zuege, eigene Uhr je Partie); das Brett gewinnt, wer mehr Partiepunkte hat
  //                  (Sieg 1, Remis ½); Gleichstand = Remis (ein Mass, kein verdeckter Tiebreak). Alle drei Partien werden gespielt.
  // JEDER BLOCK RECHNET WIE DER BISHERIGE EINZELBLOCK (Ermuedung, Uhr, Mauer, Haltungs-Minuten und Ansage block-lokal), also
  // dasselbe Rezept je Ereignis -- Pp wie vorher, rho waechst nur ueber die Verlaesslichkeit (Spearman-Brown).
  //   alt   ein Block (bit-gleich zu vorher, Fingerabdruck-Schutzsumme `BUEHNE-INHALT-ALT`).
  // GEZEIGT = GEBUCHT: die Regel steht je Saison im Spielstand (`seasonState.showcaseFormat` / `wettessenFormat` /
  // `speedSchachFormat`, lib/resolve/buehne-inhalt.ts) und reist im Kader-Umschlag als `formatByDisciplineId.showcase` /
  // `.wettessen` / `.speedSchach` ("alt" | "neu") zu Host, Chromium-Runner und Node-Motor. Ohne Umschlag "neu". Messhebel
  // `window.__arena.buehneInhalt({showcase:"alt",...}|"alt"|"neu"|null)`.
  const BUEHNE_INHALT_BLOECKE=Object.freeze({alt:1, neu:3});
  const BUEHNE_INHALT_UMSCHLAG=Object.freeze({showcase:"showcase", wettessen:"wettessen", "speed-schach":"speedSchach"});
  // Pause zwischen zwei Bloecken (Sim-s): kurze Zwischenstand-Einblendung, keine Punkte, kein rr().
  const BUEHNE_BLOCK_PAUSE=3;
  let BUEHNE_INHALT_EXPLIZIT=null;
  function buehneInhaltRegel(d){
    if(!BUEHNE_INHALT_UMSCHLAG[d])return null;
    if(BUEHNE_INHALT_EXPLIZIT!=null){
      const e=typeof BUEHNE_INHALT_EXPLIZIT==="string"?BUEHNE_INHALT_EXPLIZIT:BUEHNE_INHALT_EXPLIZIT[d];
      if(e==="alt"||e==="neu")return e;
    }
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId[BUEHNE_INHALT_UMSCHLAG[d]];
    return f==="alt"?"alt":"neu";
  }
  // Setzt rundenN/bloecke/blockN der Disziplin auf die Regel (einmal je bauBuehne(); M.zurueck() stellt den Stand wieder her).
  function buehneInhaltAnwenden(d,bloeckeVorgabe){
    const art=BUEHNE_ART[d]; if(!art||art.rundenNBasis==null)return;
    const dz=(bloeckeVorgabe!=null||(BUEHNE_INHALT_UMSCHLAG[d]&&buehneInhaltRegel(d)==='alt'))?null:dauerBloeckeFuer(d);
    const b=bloeckeVorgabe!=null?bloeckeVorgabe:(dz?dz[0]:(BUEHNE_INHALT_BLOECKE[buehneInhaltRegel(d)]??1));
    // Ein Block hat bei der Dauer-Regel ggf. weniger Durchgaenge als der Einzelblock (Block kuerzen statt ueber 300 s).
    const bn=dz&&dz[1]?dz[1]:art.rundenNBasis;
    art.bloecke=b; art.blockN=bn; art.rundenN=bn*b;
  }
  // ===== DAUER (30.11., docs/design/dauer-nach-kadergroesse-30-11.md) =====
  // Chris 30.11.: jede Disziplin dauert beim VOLLEN Kader (6) 3 bis 5 Minuten (Ziel 4), bei natuerlicher Abspielgeschwindigkeit -- also mehr
  // INHALT, keine Zeitlupe. Mit weniger Spielern ist ein Spiel entsprechend kuerzer und wird NICHT gestreckt (Korrektur 30.11.): die Blockzahl
  // ist fuer jedes k die des vollen Kaders. Die Bloecke rechnen wie der Einzelblock (Budget je Attribut gleich, Pp wie vorher), gewertet wird
  // die Summe; vor jedem neuen Block haelt die Buehne mit einer Zwischenstand-Tafel an.
  //   neu  Bloecke nach DAUER_BLOECKE[d] (Standard fuer neue Saisons)
  //   alt  Stand vor dem 30.11. (Bloecke nach BUEHNE_INHALT_BLOECKE bzw. ein Block, bit-gleich, Fingerabdruck `DAUER-ALT`)
  // GEZEIGT = GEBUCHT: die Regel steht je Saison im Spielstand (`seasonState.dauerRegel`, lib/resolve/dauer-nach-kadergroesse.ts) und reist
  // im Kader-Umschlag als `formatByDisciplineId.dauer` ("alt"|"neu"). Messhebel `window.__arena.dauerBloecke("alt"|"neu"|null)`.
  const DAUER_BLOECKE=Object.freeze({
    // Chris 30.11. (Korrektur): das Band 3-5 Minuten gilt beim VOLLEN Kader (6); mit weniger Spielern ist ein Spiel entsprechend kuerzer und
    // wird NICHT gestreckt. Die Blockzahl ist deshalb fuer jedes k die des vollen Kaders: [Bloecke] bzw. [Bloecke, Durchgaenge je Block].
    showcase:Object.freeze([4]),
    "speed-schach":Object.freeze([3]),
    eiskunstlauf:Object.freeze([3]),
    fechten:Object.freeze([2]),
    tennis:Object.freeze([3,4]),
  });
  // DAUER BREAKING UND I-SPY (01.12., docs/design/dauer-breaking-ispy-01-12.md): Regel "neu2" = "neu" (die fuenf Disziplinen oben) plus I-Spy
  // (zwei Hallen zu je 20 Zuegen) sowie Breaking (Tag-Team: mehr Umlaeufe bei weiter steigender Eskalation, Gauntlet: laengere Duelle).
  // "neu" bleibt fuer Saisons, die vor dem 01.12. so gestempelt wurden (gebuchte Spieltage bleiben unveraendert).
  const DAUER_BLOECKE_NEU2=Object.freeze({...DAUER_BLOECKE, "i-spy":Object.freeze([2,22])});
  // Breaking unter "neu2" (01.12.): zwei Runden. Tag-Team: zwei volle Kaempfe hintereinander (alle wieder bei vollen HP), in Runde 2 sind Schaden und
  // Gutschrift je Anschlag um 20 % hoeher (`eskalFaktor`: die Geraete schlagen haerter zu); gewertet wird die Summe, der Seitenstand sind die Lebenden
  // beider Kaempfe. Gauntlet: zwei Ketten (alle wieder bei vollen HP, Runde 2 legt die Geraete-Leiter drei Stufen hoeher an), HP 400 -> 450.
  // GEMESSEN: ein laengerer Kampf (HP x2,5) verschob das Budget je Attribut (Pp 10 -> 21) und senkte beim Gauntlet die Rangtreue (0,86 -> 0,70); ein
  // Versatz der Eskalations-Stufen in Runde 2 hob die Pp auf 21-32. Gleichmaessig 20 % mehr Schaden in Runde 2 bleibt bei Pp 13.
  const DAUER_BREAKING_TAGTEAM=Object.freeze({runden:2, hpFaktor:1.05, eskalVersatz:0, eskalFaktor:1.2});
  const DAUER_BREAKING_GAUNTLET=Object.freeze({hpMax:450, maxAnschlaege:600, runden:2, rundeHaerter:3});
  let DAUER_EXPLIZIT=null;
  // DREI STUFEN (01.12., docs/design/dauer-tdm-minidm-01-12.md): "alt" Stand vor dem 30.11.; "neu" die fuenf Buehnen-Disziplinen (Stand 30.11., TDM/Mini-DM
  // unveraendert); "neu2" = "neu" plus TDM (Best of 3 Gefechte, `TDM_SERIE`) plus Breaking (zwei Runden) und I-Spy (zwei Hallen, `DAUER_BLOECKE_NEU2`) -- Vorgabe ohne Umschlag. Wer nur "es gilt ueberhaupt eine neue Regel" fragt, nimmt `!=="alt"`.
  function dauerRegel(){
    if(DAUER_EXPLIZIT==="alt"||DAUER_EXPLIZIT==="neu"||DAUER_EXPLIZIT==="neu2")return DAUER_EXPLIZIT;
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.dauer;
    return f==="alt"?"alt":(f==="neu"?"neu":"neu2");
  }
  // WURFSTREUUNG JE DAUER-REGEL (07.12., docs/design/tennis-rho-sym-07-12.md): die Stauchung des Wurfs je Durchgang
  // (art.wurfStreuung, heute nur Tennis) gilt nur unter "neu2"; "alt"/"neu" bekommen null = ungestaucht, bit-gleich zum Stand davor.
  function buehneWurfStreuung(art){ return (art&&art.wurfStreuung!=null&&dauerRegel()==="neu2")?art.wurfStreuung:null; }
  // ===== I SPY RUHIG (27.12., docs/regeln/ispy-ruhig.md) =====
  // Chris 27.12.: "i spy sachen muessen etwas laenger dauern und ggf. auch mal fehlschlagen damit die punkte sich nicht krass
  // ueberschlagen sondern man dem geschehen auch mal folgen kann". Nur neue Spiele (Stempel `seasonState.ispyRuhe`, Umschlag
  // `formatByDisciplineId.ispyRuhe="ruhig"`); ohne Feld rechnet die Schatzsuche Zeichen fuer Zeichen wie bisher.
  // `zuege` [Hallen, Zuege je Halle], `aufwand` und `mindest` (Zuege mindestens) je Stufe, ab Stufe `ansetzen` ein eigener
  // Ansatz-Zug vor dem Ergebnis, `chance` je Stufe + `steil` je Punkt Koennen ueber 50, `nerven` Anteil NERVEN am Koennen,
  // `rueckfall` Balkenstand nach einem Fehlversuch, `spur` Punkteanteil eines Fehlversuchs, `stoss` Abzug beim Gerempelt-Werden.
  const ISPY_RUHE={
    zuege:[2,16], aufwand:{1:2,2:3.2,3:5}, ansetzen:2,
    chance:{1:0.88,2:0.76,3:0.64}, steil:0.022, min:0.12, max:0.95, nerven:0.35, rueckfall:0.5, spur:0.9, stoss:0.15, teil:0.85, ueber:1
  };
  let ISPY_RUHE_EXPLIZIT=null;
  function ispyRuhig(){
    if(ISPY_RUHE_EXPLIZIT!=null)return ISPY_RUHE_EXPLIZIT;
    const f=echterKader&&echterKader.formatByDisciplineId;
    return !!f&&f.ispyRuhe==="ruhig";
  }
  // ===== I SPY GEMEINSAM (27.12., docs/regeln/ispy-gemeinsam.md, Motor in 42-02) =====
  // Jedes Raetsel gibt es nur einmal, beide Teams duerfen ran. Umschlag `formatByDisciplineId.ispyGemeinsam="an"`, gilt nur
  // zusammen mit der ruhigen Schatzsuche. Fassung 3 ("Tueftel-Fassung", Konzept Abschnitt 10): was du erarbeitet hast, bleibt
  // deins; weniger, groessere Raetsel; Zeichen statt Tempo-Wuerfel.
  // `arbeit` Anteil des Werts in der Arbeit (Rest im Oeffnen), `dieb` Anteil der fremden Vorarbeit fuer den Oeffner, `liegen`
  // Anteil bis Hallenende liegengebliebener Vorarbeit, `helferTempo` Tempo des Zweiten, `helferLust` Gewicht in der Wahl,
  // `helferAbStufe` zu zweit erst ab dieser Stufe, `lauerLust` Schleicher auf halbfertige Gegner-Truhen, `aufgebenNach`
  // Fehlversuche, `offenBleiben` Zuege zusaetzlich offen, `tempoRest` Anteil ueberschuessigen Tempos fuers naechste Oeffnen,
  // `rueckfall` Balken nach Fehlversuch, `spur` Rest des Guthabens nach Fehlversuch, `bleiben` Bonus fuers Dranbleiben,
  // `aufwand`/`punktFaktor` Groesse und Wert eines Raetsels, `halleAb`/`halleK` ab so vielen je Seite nur 2+2*halleK Raetsel,
  // `zufallBreite` Tempo-Wuerfel je Zug, `z...` Zeichen: Chance `zP` +/- `zKoennen`*(Koennen-`zMitte`)/100, haelt `zDauer`
  // Zuege, Tempofaktor `zLangsam` (Fragezeichen, Chance `zPFrage`-...) bzw. `zSchnell` (Ausrufezeichen, `zP`+...). Fragezeichen nur
  // bei Einzelnen. `hilfRuf` Hilferuf: es hebt den Wert fuers Helfen um 1+hilfRuf*(TEAMGEIST-rufMitte)/rufSpann*(1-Weg*rufWeit);
  // `starkRuf` dasselbe fuer den Staerkeren (er uebernimmt die Fuehrung), `treu`/`treuZuege` halten beide zusammen,
  // `dehnung` Abspieltempo (Zeitfaktor, nur
  // Anzeige; ein Zug etwa 5 s bei 6 gegen 6).
  const ISPY_GEMEINSAM={
    abJeSeite:3, arbeit:0.92, dieb:0, liegen:1, helferTempo:0.8, helferLust:0.2, helferAbStufe:1, lauerLust:1, aufgebenNach:2,
    offenBleiben:0, tempoRest:1, rueckfall:0.85, spur:1, bleiben:0.1,
    aufwand:{1:4,2:6.4,3:10}, punktFaktor:2, halleAb:5, halleK:3, zufallBreite:0,
    zP:0.05, zPFrage:0.2, zKoennen:1.4, zMitte:57, zDauer:2, zLangsam:0.6, zSchnell:1.6, hilfRuf:20, starkRuf:1, rufMitte:60, rufSpann:20, rufWeit:0.5, treu:2, treuZuege:2, dehnung:2.67
  };
  let ISPY_GEMEINSAM_EXPLIZIT=null;
  function ispyGemeinsam(){
    if(ISPY_GEMEINSAM_EXPLIZIT!=null)return ISPY_GEMEINSAM_EXPLIZIT;
    const f=echterKader&&echterKader.formatByDisciplineId;
    return !!f&&f.ispyGemeinsam==="an";
  }
  // [Bloecke(, Durchgaenge je Block)] der Disziplin bei Kadergroesse k nach der Dauer-Regel; `null` = Regel "alt" oder ohne Eintrag.
  function dauerBloeckeFuer(d){
    const r=dauerRegel(); if(r==="alt")return null;
    if(d==="i-spy"&&r==="neu2"&&ispyRuhig())return ISPY_RUHE.zuege;
    const t=(r==="neu2"?DAUER_BLOECKE_NEU2:DAUER_BLOECKE)[d]; if(!t)return null;
    return t;
  }
  // Block-Hilfen: bei einem Block (alle anderen Buehnen, Regel "alt") genau die alten Groessen.
  const bnBloecke=(art)=>(art&&art.bloecke>1)?art.bloecke:1;
  const bnBlockN=(art)=>bnBloecke(art)>1?art.blockN:art.rundenN;
  const bnBlockVon=(art,ri)=>bnBloecke(art)>1?Math.floor(Math.max(0,ri)/art.blockN):0;
  const bnLokal=(art,ri)=>bnBloecke(art)>1?ri%art.blockN:ri;
  // Zwischenstand-Pause: Warteschlangen-Indizes, an denen ein neuer Block beginnt (ohne 0), und die laufende Einblendung.
  let buehneBlockGrenzen=null, buehneBlockPauseBis=-Infinity, buehneBlockPauseGedient=null, buehneZwischenstand=null;
  for(const d of [...new Set([...Object.keys(BUEHNE_INHALT_UMSCHLAG),...Object.keys(DAUER_BLOECKE_NEU2)])]){
    const a=BUEHNE_ART[d]; if(!a)continue;
    a.rundenNBasis=a.rundenN; a.bloecke=1; a.blockN=a.rundenN;
    buehneInhaltAnwenden(d);
  }
  // Wort fuer einen Block je Disziplin (Anzeige).
  const bnBlockWort=(art)=>art.schach?"Partie":art.wettessen?"Gang":art.duett?"Programm":art.schatzsuche?"Halle":"Runde";
  const bnBlockWortPl=(art)=>art.schach?"Partien":art.wettessen?"Gänge":art.duett?"Programme":art.schatzsuche?"Hallen":"Runden";
  const WETTESSEN_GANG_NAMEN=["Vorspeise","Hauptgang","Nachtisch"];
  // WEG C (Stufe 2): Ergebnis der drei Sandsack-Laeufe, die bei BUEHNE_FLAGS.gewichthebenSandsack
  // die sechs Hantel-Duelle ersetzen. NULL bei Flag aus, ausserhalb von Gewichtheben und vor
  // jedem bauBuehne()-Aufruf (Reset dort).
  let SANDSACK_WEGC=null;
  // WEG C PARALLEL, STUFE 3 (06.10., docs/design/gewichtheben-sandsack-wegc-parallel-stufe3-
  // sichtbarkeit-06-10.md): der Film der Flag-10-Schicht (baueSandsackParallelFrei(), reine
  // Anzeige-Ausgabe) und die daraus gebaute Szene. Die Szene baut NUR build() (Live-Pfad), nie
  // MOTOREN[bd].bau() — die Messung sieht sie nie. Beide NULL bei Flag != 10 und in bauBuehne()
  // zurueckgesetzt.
  let SANDSACK_PAR_FILM=null, SANDSACK_PAR_SZENE=null;
  // FUEHRUNG IM BILD -- EISKUNSTLAUF (Broadcast-Praesentation Runde 2, 22.09., Vorschlag 2a,
  // umgesetzt 26.09.). Merkt sich nur, WELCHE Seite zuletzt fuehrte und SEIT WANN (in
  // buehneT-Zeit), damit das Bandenlicht in bodenEis() beim Fuehrungswechsel kurz aufhellen
  // kann statt abrupt umzuspringen -- rein zeichnerisch, kein Einfluss auf `wert()`/stepBuehne.
  let eisBandeSide=null, eisBandeSeit=-999;
  // EIS-HALO (E-B2, Broadcast-Optik Buehne-Auftritt 27.09., Runde-2-Vorschlag 2b): merkt sich
  // nur, ob das aktive Paar zuletzt UEBER oder UNTER der L/C-Referenz lag und seit wann, damit
  // der Halo am Kufenpunkt beim Ueberqueren kurz aufblinkt statt hart umzuspringen --
  // dasselbe Muster wie eisBandeSide/-Seit direkt darueber, rein zeichnerisch.
  let kuerHaloUeber=null, kuerHaloSeit=-999;
  // WETTESSEN: ALLE GLEICHZEITIG (Coney-Island-Tafel, S3, 23.09.). >1 NUR bei art.wettessen
  // (s. bauBuehne()/stepBuehne() unten) -- traegt die Anzahl Esser BEIDER Seiten in EINER
  // Runde, also wie viele zusammenhaengende buehneQueue-Eintraege ein einziger Enthuellungs-
  // Tick abdeckt. Bleibt 1 fuer jede andere Buehnen-Disziplin (unveraendertes Verhalten).
  let buehneGruppenGroesse=1;
  // S2 (Buehnenbild Gewichtheben): der zuletzt enthuellte Versuch, fuer die grosse
  // Last-Anzeige auf der Buehne (zeichneHeben liest nur das, kein zweites Protokoll).
  let letzterHebenZug=null;
  // DIE FALLAKTE (I-5, Task #42, docs/design/fable-ideen-arena-ispy-30-09.md Abschnitt
  // "I-5 · Die Fallakte — A, klein"): reine Anzeige, rein additiv, GENAU dieselbe Kategorie
  // wie letzterHebenZug direkt darueber -- gesetzt/gelesen ausschliesslich an der
  // ENTHUELLUNG (stepBuehne(), BB().schatzsuche-Zweig), NIE in baueSchatzsuche()/
  // ispySeiteTick() (dem rr()-verbrauchenden Gameplay-Rechner selbst). Kein rr()-Aufruf,
  // kein Einfluss auf u.summe/MOTOREN["i-spy"].wert() -- die Abnahme (miss-alle-
  // disziplinen.mjs/messe-arena-einfluss.mjs) ruft M.lauf() mit `stumm=true`, feed() kehrt
  // dort sofort zurueck (s. Kopf von feed()), die Set-/Objekt-Schreibzugriffe hier bleiben
  // folgenlos fuer jede gemessene Zahl. {0:{gefunden:Set<fundortIdx>, kategorien:{Wer/Wo/
  // Womit: Hinweistext}, gesamt:Zahl aktiver Fundorte}, 1:{...}} -- je Seite, neu gesetzt
  // in baueSchatzsuche() (s. dort).
  let ispyFallakte={0:null,1:null};
  // LAMPEN-FASSUNG VON letzterHebenZug (Folgefund zu PR #1091, Task #35, 01.10.): die
  // "Zuletzt: ..."-Zeile in zeichneHeben() las bislang `letzterHebenZug.r.ereignis` direkt --
  // dasselbe woertliche "gueltig"/"ungueltig" im Text, schon bei der Enthuellung sichtbar,
  // ANTRITT_T+ZUG_T vor der Lampe (s. hebenTickerAmUrteil()-Kommentar). Diese Variable wird
  // NUR in hebenTickerAmUrteil() (stepHeben(), Lampen-Moment) gesetzt, nie an der Enthuellung,
  // und ist damit fuer diese eine Zeile das, was letzterHebenZug fuer den Rest der Buehne ist.
  let letzterHebenLampenZug=null;
  // G1 (Fable-Ideen 30.09., Paket 2): einmal je Duell ein Ticker-Banner, wenn `teamLage`
  // "entscheidend" oder "entschieden" ist -- reiner Anzeige-Dedup (a und b enthuellen ihren
  // ersten Versuch unabhaengig voneinander, dieses Set verhindert die doppelte Zeile), kein
  // Einfluss auf hebeUebung()/baueHebenDuelle() selbst.
  const hebenTeamBannerGezeigt=new Set();
  // BROADCAST-SENDUNGSRHYTHMUS PAKET B (06.10.), B2/B3/B4 — rein praesentationale
  // Zustaende, GENAU dieselbe Kategorie wie letzterHebenZug/hebenTeamBannerGezeigt oben:
  // Wandzeit-Timer (jetztMs(), NICHT rr()-Simulationszeit, s. CLAUDE.md-Auftrag) bzw. ein
  // Simulationszeit-Stempel (buehneT, fuer B4), die NUR steuern, WAS zeichneHeben() gerade
  // zeichnet. Kein rr(), kein Schreibzugriff auf TEILNEHMER/u.summe, keine Wirkung auf
  // MOTOREN["gewichtheben"].wert() -- disziplinProbe()/miss-alle-disziplinen.mjs rufen diese
  // Variablen nie ab (sie lesen nur den Simulationszustand, nicht den Zeichenpfad).
  //
  // B2 (Duell-Bauchbinde): `hebenLetzteAktivNr` merkt sich das zuletzt gezeigte aktive Duell
  // (zeichneHeben()s `aktivNr`) -- aendert es sich, startet ein 2,5s-Wandzeit-Fenster
  // (`hebenBauchbindeSeitMs`/-BisMs), waehrenddessen die Unterzeile eingeblendet bleibt.
  let hebenLetzteAktivNr=null, hebenBauchbindeSeitMs=0, hebenBauchbindeBisMs=0;
  // B3 (Zwischenstand nach dem Reissen): `hebenZwischenstandGezeigt` verhindert die doppelte
  // Tafel je Duell (dasselbe Dedup-Muster wie hebenTeamBannerGezeigt direkt darueber),
  // `hebenZwischenstandDuell`/-SeitMs/-BisMs sind das Wandzeit-Fenster der GERADE sichtbaren
  // Tafel.
  const hebenZwischenstandGezeigt=new Set();
  let hebenZwischenstandDuell=null, hebenZwischenstandSeitMs=0, hebenZwischenstandBisMs=0;
  // B4 (Kreidewolke): Simulationszeit-Stempel (buehneT), bis wann der groessere "Knall"-Ring
  // nach einer tatsaechlichen Ansage-Aenderung noch zu sehen ist (s. stepBuehne(), derselbe
  // Moment wie der vorhandene sfx("gewichtheben","kreide")-Aufruf). -Infinity statt 0, damit
  // `buehneT<hebenKreideKnallBisT` vor dem allerersten Versuch nicht faelschlich zutrifft.
  let hebenKreideKnallBisT=-Infinity;
  // KETTENLEISTE (B1, Broadcast-Optik-Recherche 27.09., Klasse A): dasselbe Muster wie
  // letzterHebenZug oben, nur fuer den Gauntlet. `letzterGauntletZug` haelt den zuletzt
  // ENTHUELLTEN Anschlag fest (reveal-gegatet, s. Aufruf in stepBuehne unten) -- exakt das,
  // was `gauntletZugJetzt()` je Teilnehmer schon einzeln liest, hier nur GLOBAL fuer die
  // ganze Kette (die aktuelle Kampf-Nummer haengt an BEIDEN Seiten gemeinsam, nicht an
  // einem Teilnehmer). `gauntletReihen` haelt die feste Kampfreihenfolge je Team
  // ({0:[...],1:[...]}, Team-Slot-Reihenfolge aus baueGauntlet()) -- rein strukturell,
  // keine Zufallszahl, dieselbe Kategorie wie u.duellNr beim Gewichtheben.
  let letzterGauntletZug=null, gauntletReihen=null;
  // B5 (Broadcast-Optik-Recherche 27.09., Klasse A): DER MOMENT „GEBROCHEN". Anders als
  // `letzterGauntletZug` (jeder Anschlag, ueberschrieben beim naechsten Anschlag desselben
  // oder eines neuen Bouts) haelt `letzterGauntletBruch` NUR den zuletzt enthuellten K.O.-
  // Anschlag fest, zusammen mit dem Buehnen-Zeitstempel `bruchT` -- ohne das wuerde der
  // Stempel schon 0,35s spaeter (der naechste Anschlag des naechsten Bouts) wieder
  // verschwinden, bevor er ueberhaupt zu lesen war. Reine Lese-/Merk-Struktur, kein rr(),
  // gesetzt nur reveal-gegatet in stepBuehne (s. dort), gelesen nur in zeichneBreaking().
  let letzterGauntletBruch=null;
  // B6 (Broadcast-Optik-Recherche 27.09., Klasse A): STANDZEIT. Buehnen-Zeitstempel, an dem
  // der aktuell laufende Bout (r.bout) zum ersten Mal enthuellt wurde -- "wie lange steht
  // dieser Kampf schon" (Doku: "Standzeit in Zuschauerzeit seit Beginn des Kampfes", nach
  // Survivor-Vorbild). Reveal-gegatet wie `letzterGauntletBruch`: gesetzt nur, wenn sich
  // `r.bout` gegenueber dem zuletzt enthuellten Zug aendert (s. stepBuehne).
  let gauntletBoutStartT=null;
  // S-Schach (Buehnenbild Speed-Schach): welches Brett gerade im Fokus steht.
  // schachPin!=null haelt es fest (Klick auf ein Mini-Brett/den Kadernamen) und
  // schaltet die Regie-Automatik ab; schachMiniRects sind die zuletzt gezeichneten
  // Mini-Brett-Rechtecke, fuer den Klick-Trefftest (s. verdrahteSchachPin).
  // schachFokusRect ist das Rechteck des GROSSEN Bretts. Opus-Review-Fund (06.09.): ohne
  // das war "ein zweiter Klick loest" (Plan A.5 Regel 2) unerreichbar — ein gepinntes
  // Brett IST immer das Fokus-Brett, und das Fokus-Brett wird aus der Mini-Reihe
  // herausgenommen (`if(i===fb)continue`). Damit stand sein Rechteck nie in
  // schachMiniRects, der Zweig `schachPin===i` in schachPinUmschalten war toter Code, und
  // der Pin liess sich nur noch VERSCHIEBEN, nie loesen. Der Plan sah als zweiten Weg die
  // Kaderleiste vor; die ist bewusst nicht gebaut, also nimmt jetzt das Fokus-Brett
  // selbst den Loese-Klick.
  let schachFokus=0, schachPin=null, schachMiniRects=[], schachFokusRect=null;
  // TENNIS/FECHTEN-NAHANSICHT (26.09., Audit-Empfehlung 3,
  // docs/design/ui-bewegungs-audit-26-09.md): welches Brett gerade in der grossen
  // Nahansicht steht -- dieselbe Rolle wie schachFokus oben, ueber duellFokusWaehlen()
  // (s. dort, direkt vor zeichneTennis()). KEIN Pin: anders als Schach gibt es hier
  // keinen Klick-Handler dafuer, das war nicht Teil des Auftrags.
  let tennisFokus=0, fechtenFokus=0;
  // DUELLE NACHEINANDER (Auftrag s, 28.11., docs/design/duelle-nacheinander-hockey2v2-28-11.md). Chris (27.11.): "du musst
  // aufhoeren wenn spieler nacheinander dran sind immer hin und her zu springen wie bei tennis [...] es soll duell fuer duell
  // gespielt werden! sonst verliert man den ueberblick". Tennis und Speed-Schach enthuellten ihre vorab fertig gerechneten
  // Ballwechsel/Zuege bisher Runde fuer Runde ueber ALLE Plaetze/Bretter (Platz 1, 2, ... 6, dann wieder Platz 1) -- die
  // Kamera und der Ticker sprangen bei jedem Schritt auf einen anderen Platz. Jetzt laeuft ein Duell (ein Platz, ein Brett,
  // das Doppel als ein Rubber) vollstaendig durch, dann das naechste -- dasselbe Muster wie die Fechtstaffel (F-F1) und die
  // Heber-Duelle. REINE ANZEIGE: `buehneQueue` traegt dieselben Eintraege in anderer Reihenfolge, kein rr(), dieselbe
  // Gesamtdauer. Die einzige reihenfolgeabhaengige Buchung (Speed-Schach S-F1, Remis als Mannschaftstaktik: liest den Stand
  // der UEBRIGEN Bretter) wird vorab auf der parallelen Zeitachse entschieden (schachRemisVorab()), damit die Wertung
  // bit-gleich bleibt. Messhebel: window.__arena.duellReihenfolge("parallel"|"nacheinander").
  let duellNacheinander=true;
  // Pro Spiel: laeuft die Warteschlange gerade Duell fuer Duell (Fechten immer, Tennis/Schach mit duellNacheinander)?
  let duellQueueNacheinander=false;
  // SCHACH ZWEI BRETTER (23.12., Chris 15.12.: „bei 6 Spielern zwei Bretter zugleich“): die Wellen des laufenden Spiels als Brett-
  // Schluessel, z. B. [[0,1],[2,3],[4]]; null = ein Duell nach dem anderen (alte 2D-Ansicht, alle anderen Disziplinen).
  let schachWellen=null;
  // Takt je Enthuellung als Vielfaches von rundenDauer: in der Welle zieht abwechselnd links und rechts, jedes Brett also alle
  // 2,2 x 0,5 s; das allein stehende letzte Brett zieht im selben ruhigen Abstand. Sechs gegen sechs dauert damit so lang wie vorher.
  const SCHACH_WELLEN_TAKT=1.1;
  // Speed-Schach: Brett -> Zugindex, an dem das Remis (S-F1) auf der parallelen Zeitachse fiel; null = live rechnen.
  let schachRemisPlan=null;
  // T-N1 DRUCKMESSER (s. tennisDruckStand() oben): reiner Anzeige-Zustand je Platz, von
  // tennisDruckRunde() in stepBuehne() fortgeschrieben, von zeichneTennis() (Spannungsleiste,
  // Siegchance im Kopf) gelesen. Modulzustand wie tennisFokus, NICHT auf TEILNEHMER --
  // nichts davon fliesst in summe/vorteil/verlauf/wert()/rr(). Je Platz:
  //   {v, k, w, imp, minW:[heim,gast], mb:Seite|null, mbZahl:[heim,gast]}
  let tennisDruck=[];
  // "matt"-Ton (Ziel 5, A4) darf nur EINMAL je Spiel feuern, sobald das Duell entschieden
  // ist (alleFertig && siegSeite!=null, s. zeichneSchach) — sonst spielt jeder weitere
  // Frame nach dem Sieg den Ton erneut ab. Reset hier statt in reset() (s. Kommentar dort
  // fuer den Loop-N1-Fix): bauBuehne() laeuft garantiert bei JEDEM neuen Buehnen-Match,
  // ob ueber reset() oder einen frischen setDisc().
  let schachMattGehoert=false;
  // ENDSTAND-OVERLAY-WAECHTER (Buehnen-Endstand-Nachtrag, 27.09.): dasselbe
  // Einmal-Melden-Muster wie `bahnEndeGemeldet` (s. dort) -- ohne diese Bremse wuerde
  // updateHudBuehne() das #endstand-Overlay bei JEDEM Frame nach `done` erneut aufbauen
  // und die Feed-/Callout-Zeile erneut feuern (buehnenBewegung() laeuft ja bewusst
  // WEITER, s. stepBuehne()s "N-Fix"-Kommentar oben). Reset hier statt in reset(),
  // aus demselben Grund wie schachMattGehoert direkt darueber: bauBuehne() laeuft
  // garantiert bei jedem neuen Buehnen-Match.
  let buehneEndeGemeldet=false;

  // WAGNIS IST EIN WAGNIS (26.09., Befund B aus docs/design/buehne-auftritt-opus-konzeptreview-
  // 26-09.md Abschnitt 1.3). Vorher stand WAGNIS im generischen Auftritt-Rechner unten in
  // genau EINEM Term: als Multiplikator auf den Bonus BEI ERFOLG (0,4+WAGNIS*0,006). In der
  // Erfolgschance stand es nicht — mehr Wagnis brachte also ausschliesslich mehr Punkte und
  // nie einen Fehlschlag mehr (d erfolg/d WAGNIS = 0). Derselbe Fehler, den Gewichtheben am
  // 06.09. mit HEBEN_WAGNIS_ANSAGE_FLEX behoben hat.
  //
  // Jetzt ein echter Trade-off, symmetrisch um den Mittelwert 50 (Muster `(u.ANSAGE-50)` im
  // Heben): wer mehr wagt, trifft SELTENER (RISIKO senkt die Erfolgschance) und holt bei
  // Gelingen MEHR (ERTRAG hebt den Spitzenmoment-Bonus steiler als vorher). Wer wenig wagt,
  // spielt sicherer und kleiner. Bei WAGNIS 50 ist beides exakt der alte Wert (Chance
  // unveraendert, Bonusfaktor 0,4+50*0,006 = 0,7) — ein durchschnittlicher Teilnehmer
  // merkt nichts, die Erfolgsquoten verschieben sich nur an den Raendern.
  //
  // Die Staerke ist bewusst klein gehalten: RISIKO 0,0015 heisst bei WAGNIS 80 rund 4,5
  // Prozentpunkte weniger Erfolg, bei WAGNIS 20 ebenso viel mehr (im Kader liegt WAGNIS
  // zwischen etwa 5 und 99, also hoechstens rund 7 Prozentpunkte Verschiebung; die mittlere
  // Erfolgsquote je Disziplin bewegt sich um weniger als einen Prozentpunkt). ERTRAG ist so
  // gewaehlt, dass die ERWARTUNG je Durchgang mit WAGNIS weiterhin steigt (die
  // Matrixattribute hinter WAGNIS sollen ihr Gewicht behalten, s. Pp-Abnahme in CLAUDE.md) —
  // was sich aendert, ist die STREUUNG: der Mutige faellt oefter und glaenzt hoeher, und
  // das Wagnis zahlt sich umso mehr aus, je sicherer seine TECHNIK/NERVEN sind.
  // Kalibriert ueber ein Raster (RISIKO 0,0008-0,002, ERTRAG 0,009-0,018) gegen alle sechs
  // Disziplinen, die diesen Block durchlaufen (Speed-Schach, Tennis, Fechten, Showcase,
  // Eiskunstlauf, Wettessen): rho je Spiel kaderfest ueberall ueber 0,80, Pp gegenueber
  // vorher bei fuenf von sechs gleich oder besser, s. PR-Beschreibung.
  //
  // NICHT betroffen: Gewichtheben (eigenes Risiko ueber HEBEN_WAGNIS_*), I-Spy (eigener
  // Rechner), Breaking (gauntletRunde() fuehrt die alte Formel bewusst weiter, eigene
  // Abnahme noetig, bevor sie mitzieht).
  const BUEHNE_WAGNIS_RISIKO=0.0015; // je Punkt WAGNIS ueber 50: weniger Erfolgschance
  const BUEHNE_WAGNIS_ERTRAG=0.014;  // je Punkt WAGNIS ueber 50: mehr Bonusfaktor (vorher 0,006)
  const buehneErfolgschance=(L)=>Math.max(0.05,Math.min(0.94,
    0.15+L.TECHNIK*0.0055+L.NERVEN*0.0035-(L.WAGNIS-50)*BUEHNE_WAGNIS_RISIKO));
  const buehneWagnisFaktor=(L)=>Math.max(0,0.7+(L.WAGNIS-50)*BUEHNE_WAGNIS_ERTRAG);

  // FEATURE-FLAGS DER BUEHNEN-NACHTKONZEPTE (04.10., Klasse B) — speedSchachUhr/wettessenMauer
  // leben seit dem Zusammenfuehren mit dem Gewichtheben-Weg-C-Zweig (s. BUEHNE_FLAGS/der erste
  // try-Block weiter oben) in GENAU DEMSELBEN BUEHNE_FLAGS-Objekt wie gewichthebenSandsack —
  // zwei unabhaengig entstandene Schalterbloecke, eine Menge. Kein zweiter `const`/`try` mehr
  // hier, sonst ueberschriebe die zweite Deklaration lautlos die erste (genau der Fehler, den
  // der Merge hier aufgedeckt hat).
  // PAUSCHALE HALTUNG JE SEITE — NUR fuer Messungen ("alle rechnen", "Heim blitzen, Gast KI"
  // usw., Messpflicht der Konsultation 02.10. Regel 5: KI-Regel beidseitig plus Extremfaelle).
  // null = keine Vorgabe (Aufstellung bzw. KI-Vorgabe gilt). Gesetzt nur ueber
  // window.__arena.buehneHaltungTest(), nie im Spiel.
  let buehneHaltungTest={0:null,1:null};
  // WOHER EINE HALTUNG KOMMT, in Prioritaet: (1) Messvorgabe je Seite, (2) die Aufstellung
  // (`place[n].haltung`, das neue dritte Feld der Uebergabe {d,slot,haltung} — s.
  // echterKader.aufstellung weiter unten und lib/foundation/battle-arena/arena-aufstellung-
  // adapter.ts), (3) null = die KI-Vorgabe der jeweiligen Disziplin entscheidet. Nur Werte aus
  // `erlaubt` werden angenommen; alles andere faellt still auf die KI zurueck (alte Aufrufer,
  // Tippfehler, Haltung einer anderen Disziplin).
  function buehneHaltungVon(p,seite,erlaubt){
    const t=buehneHaltungTest[seite];
    if(t&&erlaubt.includes(t))return t;
    const e=place[p.n];
    if(e&&e.d===buehneDisc&&erlaubt.includes(e.haltung))return e.haltung;
    return null;
  }

  // ============ STRATEGIE-VORLAGEN JE TEAM (Pilot Wettessen, 17.11.) ============
  // docs/design/strategie-templates-16-11.md (Abschnitte 1.3, 3.2, 3.3, 6.1, 7 Schritt 1), von Chris am
  // 17.11. mit den fuenf Empfehlungen aus Abschnitt 8 freigegeben. Eine Vorlage aendert, WAS die
  // Spieler einer Mannschaft tun, nie WIE GUT: keine Stat, kein Rezept-Gewicht, keine Eignungsmatrix,
  // keine Erfolgschance ausserhalb der laengst abgenommenen Haltungs-Mechanik.
  //
  // NEUTRAL = FELD FEHLT. Ohne Eintrag liest der Motor KEINE neue Stelle ausser dieser einen
  // Nachschlage-Funktion, zieht KEINEN zusaetzlichen rr()-Wurf und schreibt KEIN neues Feld an
  // TEILNEHMER/Laeufer (Zuordnung Vorlage <-> Esser in der WeakMap `strategieVorlageKF`, Muster
  // kontaktZaehlerMap) -- bit-identisch, nachweisbar ueber scripts/pruefe-wertung-fingerabdruck.mjs.
  //
  // Quellen, in Prioritaet: (1) Messvorgabe `strategieTest[d]` (nur window.__arena.strategieVorlagen(),
  // nie im Spiel), (2) der Umschlag `echterKader.strategieByDisciplineId[d]` = [Heim, Gast] (Host und
  // Vorlauf/Buchung bauen ihn mit DERSELBEN Funktion, lib/foundation/battle-arena/arena-strategie-
  // adapter.ts, und nur hinter der Flagge OLY_STRATEGIE_VORLAGEN). Nur Kennungen aus STRATEGIE_VORLAGEN[d]
  // werden angenommen; alles andere ist still neutral (Muster buehneHaltungVon). Der Katalog mit Texten
  // steht in lib/lineups/strategie-vorlagen.ts; tests/strategie-vorlagen-wettessen.test.ts haelt beide
  // Kennungslisten deckungsgleich. Wert = Richtung der Verschiebung in Stufen (-1 defensiv, +1 offensiv).
  const STRATEGIE_VORLAGEN={wettessen:{kontrolliert:-1, reinhauen:1}};
  let strategieTest={};
  const strategieVorlageKF=new WeakMap();   // TEILNEHMER -> {vorlage, ki} (nur bei aktiver Vorlage)
  function strategieVorlageVon(d,seite){
    const kat=Object.prototype.hasOwnProperty.call(STRATEGIE_VORLAGEN,d)?STRATEGIE_VORLAGEN[d]:null;
    if(!kat)return null;
    const quelle=Object.prototype.hasOwnProperty.call(strategieTest,d)?strategieTest[d]
      :(echterKader&&echterKader.strategieByDisciplineId?echterKader.strategieByDisciplineId[d]:null);
    if(!Array.isArray(quelle))return null;
    const v=quelle[seite];
    return (typeof v==="string"&&Object.prototype.hasOwnProperty.call(kat,v))?v:null;
  }

