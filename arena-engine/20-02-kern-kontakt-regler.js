  // ===================================================================================
  // KONTAKT-REGLER, SCHRITT 0 (16.11., docs/design/kontakt-persoenlichkeit-16-11.md,
  // Abschnitte 2, 3.5, 6.5, 10). Chris: Schubsen/Wegdraengen/Haengenbleiben sind normale
  // Aktionen mit Stats, von der Persoenlichkeit getrieben. Schritt 0 baut NUR die Schicht
  // darunter -- BIT-IDENTISCH zum heutigen Spiel (GESAMT e80babacb68c):
  //   - kontaktProfil(p): vier Regler 5..95 (Kontaktbereitschaft kb, Haerte ha, Disziplin di,
  //     Ausweichneigung aw) plus Auswahlschwelle pMin, aus der Persoenlichkeit (leitePers(),
  //     sechs Typen) und den echten Traits (p.tp/p.tn, Namen aus CANONICAL_*_TRAITS).
  //     Persoenlichkeit bestimmt die VERTEILUNG, nicht die Bilanz: kein Regler geht in eig,
  //     ein Rezept oder einen Sub-Skill.
  //   - Flag-Geruest: BAHN_ART/FELDSPIEL_ART/ARENA_ART/BUEHNE_ART[d].kontakt, Standard null
  //     (Ausnahme seit 17.11.: BAHN_ART.spurt.kontakt={stufe:3}, Spurt klassisch scharf),
  //     NICHT aufzaehlbar (sonst taucht der Schluessel ueber eine Rohreferenz im Fingerabdruck
  //     auf). Gesetzt nur ueber window.__arena.kontaktFlags({<disziplin>:{...}}) bzw.
  //     bahnFlags({kontakt:{...}})/buehneFlags({kontakt:{...}}) oder, fuer Chromium-Headless-Laeufe,
  //     window.__olyKontaktFlags vor dem Laden (seit Schritt 1 reicht auch der Node-Runner sie durch: DuellAuftrag.kontaktFlags in arena-node-motor.mjs). Die echte App setzt nichts davon.
  //     In Schritt 0 hatte ein gesetztes Flag KEINE Wirkung (seit Schritt 1 wirken {stufe:1..3} im
  //     Spurt klassisch, s. KONTAKT_BAHN/kontaktBahnVersuch; {stufe:0} bleibt wirkungslos): {stufe:0} schaltet nur die
  //     Schatten-Buchhaltung (Profil je Laeufer, Schatten-Zaehler, Ziehung aus dem eigenen
  //     Strom) ein -- der Nachweis, dass die Schicht im Sim-Pfad laeuft, ohne rr() anzufassen.
  //   - Eigener Zufallsstrom kontaktRr(): mulberry32, je bau*()-Aufruf aus der Spiel-Saat
  //     (eigener Versatz) neu gesaet, zieht NIE aus rr() (Muster kickoffRr, Abschnitt 3.5).
  //   - Zaehler in einer WeakMap je Einheit (keine Felder an Laeufer/Spieler: neue Felder
  //     verschieben den Fingerabdruck). Lesbar ueber window.__arena.kontaktZaehler().
  //   - Kontrafaktik "alle ein Typ" (Abnahme-Kriterium N, Abschnitt 6.3): window.__arena.
  //     kontaktPersZwang("bollwerk"|{typ,traits}|null). Wirkt NUR auf die Kontakt-Schicht
  //     (Profil und die Rempel-Haeufigkeit in willTackeln), nicht auf persOf/Kampf/Befehle.
  //     Standard null; kein echtes Spiel ruft das auf.
  // NICHT in Schritt 0: keine Kosten, keine neue Wirkung, keine Posen (Stufen 1-4, Abschnitt 6.4).
  // ===================================================================================
  // Basis je Persoenlichkeit (Abschnitt 2.2). kb ist Zeichen fuer Zeichen die alte
  // willTackeln-Tabelle mal 100 (90/100===0.9 usw., in Node nachgeprueft); `beschuetzer` stand
  // dort nicht und fiel auf `?? 0.5` zurueck -- hier ausdruecklich 50. Der dort gefuehrte Typ
  // `taktiker` existiert nicht (leitePers() kennt ihn nicht, u.pers ist immer persOf[..] oder
  // "duellant") und entfaellt ohne Verhaltensaenderung.
  const KONTAKT_BASIS={
    draufgaenger:{kb:90,ha:85,di:30,aw:20,neigung:null},
    opportunist:{kb:70,ha:45,di:40,aw:65,neigung:"angeschlagene"},
    duellant:{kb:55,ha:60,di:60,aw:40,neigung:"staerkster"},
    schleicher:{kb:50,ha:35,di:55,aw:90,neigung:"vonHinten"},
    beschuetzer:{kb:50,ha:55,di:70,aw:30,neigung:"schutz"},
    bollwerk:{kb:25,ha:60,di:75,aw:15,neigung:"dagegenhalten"}
  };
  // pMin (ab welcher geschaetzten Erfolgsaussicht er zulangt) haengt an der vorhandenen
  // Haltung PERSDEF.h -- dieselbe Stelle, an der spaeter die Strategie-Vorlagen ansetzen
  // (Abschnitt 7). "offensiv" hat heute keinen Typ; 0,375 ist die Mitte zwischen den Nachbarn.
  const KONTAKT_PMIN_JE_HALTUNG={defensiv:0.60,vorsichtig:0.55,ausgewogen:0.45,offensiv:0.375,wild:0.30};
  // Trait-Verschiebungen (Abschnitt 2.3), additiv, je Regler auf +-30 gedeckelt, dann 5..95.
  // Nur Namen, die es in lib/training/class-progression-config.ts wirklich gibt.
  const KONTAKT_TRAIT={
    Fearless:{kb:10,aw:-15}, FiredUp:{kb:10,ha:10,di:-5}, Feisty:{kb:10,di:-15,revanche:true},
    Vindictive:{ha:5,di:-10,revanche:true}, Cruel:{ha:15,di:-10}, Renegade:{ha:5,di:-20},
    Cheater:{di:-25}, Gambler:{ha:10,pMin:-0.10}, ColdBlooded:{ha:10,di:10,keineRevanche:true},
    Egomaniac:{di:-5,keinSchutz:true}, Diva:{kb:-5,aw:10}, Disciplined:{di:25},
    Fair:{ha:-10,di:20}, Cool:{di:10,aw:10}, Resourceful:{aw:10}, Paranoid:{aw:15},
    Relaxed:{kb:-10}, Lazy:{kb:-10}, Timid:{kb:-20,aw:20}, FaintHearted:{kb:-15,aw:15},
    Loyal:{schutz:true}, Caring:{schutz:true}, Altruistic:{schutz:true}, Obsessive:{haftet:true}
  };
  const KONTAKT_REGLER=["kb","ha","di","aw"];
  const kontaktKlemme=(v)=>Math.max(5,Math.min(95,v));
  const kontaktHat=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  // Kontrafaktik-Zustand (s. Kopfkommentar). null = echte Persoenlichkeiten.
  let kontaktZwang=null;
  // Reine Funktion: dasselbe p (und derselbe Zwang) gibt immer dasselbe Profil. persKey
  // optional (sonst leitePers(p).key); Optionen {traits:false} rechnet nur die Basis.
  // Ist der Zwang gesetzt, gilt SEIN Typ fuer alle, und Traits nur bei {traits:true}.
  function kontaktProfil(p,persKey,opt){
    p=p||{};
    let key=kontaktZwang?kontaktZwang.typ:(persKey||leitePers(p).key);
    if(!kontaktHat(KONTAKT_BASIS,key))key="duellant";
    const mitTraits=kontaktZwang?kontaktZwang.traits:!(opt&&opt.traits===false);
    const B=KONTAKT_BASIS[key], d={kb:0,ha:0,di:0,aw:0}, warum=[];
    let pMinD=0, revanche=false, keineRevanche=false, schutz=key==="beschuetzer", keinSchutz=false, haftet=false;
    if(mitTraits){
      // Doppelte Eintraege zaehlen einmal; die Summe ist reihenfolgeunabhaengig.
      const traits=[...new Set([...(p.tp||[]),...(p.tn||[])])];
      for(const t of traits){
        if(!kontaktHat(KONTAKT_TRAIT,t))continue;
        const T=KONTAKT_TRAIT[t];
        for(const r of KONTAKT_REGLER)if(T[r])d[r]+=T[r];
        if(T.pMin)pMinD+=T.pMin;
        if(T.revanche)revanche=true;
        if(T.keineRevanche)keineRevanche=true;
        if(T.schutz)schutz=true;
        if(T.keinSchutz)keinSchutz=true;
        if(T.haftet)haftet=true;
        warum.push(t);
      }
    }
    const o={pers:key};
    for(const r of KONTAKT_REGLER)o[r]=kontaktKlemme(B[r]+Math.max(-30,Math.min(30,d[r])));
    const h=(PERSDEF[key]||{}).h;
    o.pMin=+Math.max(0.05,Math.min(0.95,(KONTAKT_PMIN_JE_HALTUNG[h]??0.45)+pMinD)).toFixed(3);
    o.neigung=B.neigung;
    o.revanche=revanche&&!keineRevanche;
    o.schutz=schutz&&!keinSchutz;
    o.haftet=haftet;
    o.warum=warum;
    return o;
  }
  // Heutige Rempel-Neigung der Bahn (Spurt/Takeshi, `willTackeln` in stepSpurt): NUR die
  // Basis-kb der Persoenlichkeit, ohne Traits -- Traits sind Stufe 3. Ohne Zwang ist das
  // fuer jedes u.pers derselbe Wert wie die alte Tabelle (Rueckfall 0,5 wie `?? 0.5`).
  function kontaktBereitschaftBahn(u){
    const key=(kontaktZwang&&kontaktZwang.typ)||u.pers;
    return kontaktHat(KONTAKT_BASIS,key)?KONTAKT_BASIS[key].kb/100:0.5;
  }
  // Tooltip-Text "Tendenzen" (Abschnitt 2.4): Worte statt Zahlen, nur Anzeige.
  function kontaktTendenzText(pr){
    const teile=[];
    teile.push(pr.kb>=70?"sucht den Zweikampf":pr.kb>=45?"nimmt Zweikämpfe mit, wenn sie kommen":"meidet Zweikämpfe");
    if(pr.pMin<=0.35)teile.push("auch bei schlechter Aussicht");
    else if(pr.pMin>=0.55)teile.push("nur wenn es sitzt");
    if(pr.ha>=70)teile.push("geht voll rein");else if(pr.ha<=40)teile.push("bleibt kontrolliert");
    if(pr.di<=35)teile.push("riskiert Fouls");else if(pr.di>=70)teile.push("bleibt sauber");
    if(pr.aw>=65)teile.push("weicht als Ziel lieber aus");else if(pr.aw<=30)teile.push("hält als Ziel dagegen");
    if(pr.schutz)teile.push("springt für Mitspieler ein");
    if(pr.revanche)teile.push("sinnt auf Revanche");
    const s=teile.join(", ");
    return "Tendenzen im Zweikampf: "+s.charAt(0).toUpperCase()+s.slice(1)+
      ". Das ist die Grundtendenz der Persönlichkeit; sie wirkt bisher als Rempel-Häufigkeit in Spurt und Takeshi's Castle und in I-Spy beim Schubsen am Fundort und darin, wie lange jemand an einer angefangenen Truhe festhält.";
  }
  // EIGENER ZUFALLSSTROM (Abschnitt 3.5). mulberry32 statt der rr()-LCG mit Versatz: eine
  // andere Startzahl derselben Vollperioden-LCG laege auf demselben Zyklus wie rr().
  let kontaktSeed=0x6b6f6e74;
  const kontaktRr=()=>{
    kontaktSeed=(kontaktSeed+0x6D2B79F5)>>>0;
    let z=kontaktSeed;
    z=Math.imul(z^(z>>>15),z|1);
    z^=z+Math.imul(z^(z>>>7),z|61);
    return ((z^(z>>>14))>>>0)/4294967296;
  };
  // Aus bauSpurt/bauFeldspiel/bauBuehne/build gerufen, direkt neben `seed=normalisiereSaat(..)`.
  // Liest die Saat, zieht nichts aus rr().
  function kontaktStromSaeen(saat){ kontaktSeed=(normalisiereSaat(saat)^0x4b4f4e54)>>>0; }
  // ZAEHLER je Einheit (Laeufer/Spieler-Objekt des laufenden Spiels). WeakMap statt Feld:
  // nichts davon wird aufzaehlbar, nichts landet im Ergebnis oder in wert().
  const kontaktZaehlerMap=new WeakMap();
  // Spieler-Rohdaten (p mit tp/tn) je Einheit, fuer das Profil bei gesetztem Flag. Derselbe
  // Uebergabeweg wie u.pers (bauSpurt liest persOf[p.n] aus demselben p), nur ohne Feld.
  const kontaktSpielerMap=new WeakMap();
  // Die Laeufer des zuletzt GEBAUTEN Rennens: spieleDisziplin() stellt LAEUFER nach der Messung
  // zurueck (M.sichern()), die Zaehler sollen aber das gerechnete Rennen zeigen.
  // SCHRITT 1: kontaktLetzteBahn gehoert seitdem zum Renn-Zustand (MOTOREN[bahn].sichern()/zurueck()
  // nehmen ihn mit, ebenso kontaktSeed), damit eine Mess-Sonde mitten in einem sichtbaren Rennen
  // dessen Strom und Laeuferliste nicht stehen laesst. Was die Mess-Schnittstelle kontaktZaehler()
  // zeigt (das zuletzt GERECHNETE Rennen), steht getrennt in kontaktLetzteMessung -- die wird NICHT
  // zurueckgestellt.
  let kontaktLetzteBahn=[], kontaktLetzteMessung=[];
  // `menge` (Schritt 1): Zeit-Konten ("zeitZugefuegt"/"zeitBezahlt", Sekunden) buchen Bruchteile.
  function kontaktZaehle(einheit,art,menge){
    if(!einheit||typeof einheit!=="object")return;
    let z=kontaktZaehlerMap.get(einheit);
    if(!z){ z={}; kontaktZaehlerMap.set(einheit,z); }
    z[art]=(z[art]||0)+(menge==null?1:menge);
  }
  const kontaktZaehlerVon=(einheit)=>({...(kontaktZaehlerMap.get(einheit)||{})});
  function kontaktProfilEinheit(einheit){
    const p=kontaktSpielerMap.get(einheit)||{};
    return kontaktProfil(p,einheit.pers||persOf[p.n]||null);
  }
  // FLAG-GERUEST: `kontakt` je Disziplin, Standard null, nicht aufzaehlbar.
  // AUSNAHME I-SPY (17.11., Knack-Motor V2): dort gilt null als "Standard" = ISPY_KONTAKT_STANDARD
  // ({stufe:3}, scharf in Produktion); {"i-spy":{stufe:0}} schaltet das Schubsen ab. Das Flag-Feld
  // selbst bleibt null, kontaktFlags() meldet fuer I-Spy also weiter nichts.
  function kontaktFlagFeld(tab){
    for(const d of Object.keys(tab))
      if(tab[d]&&typeof tab[d]==="object"&&!kontaktHat(tab[d],"kontakt"))
        Object.defineProperty(tab[d],"kontakt",{value:null,writable:true,enumerable:false,configurable:true});
  }
  // Setzt/liest die Flags ueber alle vier Chassis. {spurt:{stufe:0}} schaltet ein, {spurt:null}
  // aus; unbekannte Disziplinen und Nicht-Objekte werden ignoriert. `nurIn` begrenzt auf eine
  // Tabelle (bahnFlags/buehneFlags). Ohne Argument nur lesen.
  function kontaktFlagsSetzen(neu,nurIn){
    const tabellen=nurIn?[nurIn]:[ARENA_ART,FELDSPIEL_ART,BUEHNE_ART,BAHN_ART];
    if(neu&&typeof neu==="object")
      for(const d of Object.keys(neu))
        for(const tab of tabellen){
          if(!kontaktHat(tab,d))continue;
          const w=neu[d];
          if(w===null||w===false)tab[d].kontakt=null;
          else if(w&&typeof w==="object"&&!Array.isArray(w))tab[d].kontakt=Object.freeze({...w});
        }
    const aus={};
    for(const tab of [ARENA_ART,FELDSPIEL_ART,BUEHNE_ART,BAHN_ART])
      for(const d of Object.keys(tab))if(tab[d]&&tab[d].kontakt)aus[d]={...tab[d].kontakt};
    return aus;
  }
  function kontaktZwangSetzen(neu){
    if(neu===null||neu===undefined||neu===false||neu==="")kontaktZwang=null;
    else if(typeof neu==="string"&&kontaktHat(KONTAKT_BASIS,neu))kontaktZwang={typ:neu,traits:false};
    else if(neu&&typeof neu==="object"&&kontaktHat(KONTAKT_BASIS,neu.typ))kontaktZwang={typ:neu.typ,traits:!!neu.traits};
    return kontaktZwang?{...kontaktZwang}:null;
  }
  // ===================================================================================
  // KONTAKT, SCHRITT 1 -- PILOT SPURT KLASSISCH (16.11., Konzept Abschnitte 3.1-3.4, 4.1, 6.4).
  // Alles hinter BAHN_ART.spurt.kontakt (bis 17.11. Standard null, seither {stufe:3} = SCHARF, s. bei
  // kontaktFlagFeld weiter unten). Mit {spurt:null} oder {stufe:0} laeuft der
  // Rempler-Block in stepSpurt Zeichen fuer Zeichen wie vorher (Fingerabdruck e80babacb68c).
  // Flag-Form: {stufe:N} schaltet die Stufen 1..N ein; {nur:[1,3]} genau diese Stufen;
  // {dosis:x} skaliert die Kosten der Stufe 1 (Dosis-Stufen, Abschnitt 6.4; Standard 1);
  // {schutz:false} nimmt die Schutzregeln heraus (nur Diagnose); {foul:false}/{haenger:false}
  // nehmen diese beiden Bausteine aus Stufe 3 heraus.
  //   Stufe 1  KOSTEN DES VERSUCHS. Taeter: Grundpreis T_a0 (u.kraft 0,26 s bei 82 % Tempo, ~0,05 s)
  //            bei JEDEM Versuch; beim Fehlschlag Mini-Stun (u.stolper 0,45 s bei 35 % Tempo,
  //            ~0,29 s -- dasselbe Feld wie jedes Stolpern, kein neuer Zustand, ein weicher Deckel,
  //            kein Stopp), Puste u.reserve -10, Abklingzeit 1,8 -> 2,6 s. Das Opfer zahlt beim
  //            Treffer wie bisher (0,55+0,9p s Stolpern, Reserve -18).
  //   Stufe 2  AUSWAHL. pMin aus kontaktProfilEinheit(u): unter der Schwelle laesst er die
  //            Gelegenheit verstreichen (Abklingzeit wie ein Versuch, damit er nicht jedes Bild neu
  //            ueberlegt). Das Ziel waehlt nach `aw` (Wurf aus kontaktRr): ausweichen (TECHNIK gegen
  //            WUCHT, gelungen kostet es ~0,08 s Linie) oder dagegenhalten (ROBUST gegen WUCHT).
  //   Stufe 3  TRAITS UND HAERTE. kb/pMin/aw/ha/di mit Traits (heute nur Grundtyp); Haertefaktor
  //            h=0,75+ha/200 multipliziert Treffer-Wirkung UND Fehlschlag-Preis; Foul (Wurf aus
  //            kontaktRr) mit Zeitstrafe fuer den Taeter und Gutschrift fuer das Opfer; Haenger
  //            beim ausgeglichenen abgewehrten Duell (|p-0,5|<0,06): beide 0,4 s auf 60 % gebremst (17.11.).
  //   Schutzregeln (3.4), an, sobald eine Stufe an ist: (1) nur Zeit/Puste als Waehrung; (2) der
  //            Ausgang liest Sub-Skills; (3) Schonfrist 3 s nach einem Treffer und hoechstens zwei
  //            volle Stuerze je Opfer und Rennen, danach halbe Dauer; (4) Ziel nach Naehe, nicht nach
  //            Platzierung; (5) Foul-Gutschrift (Stufe 3); (6) kein Kontakt auf den letzten 5 %.
  // ZUFALL: Die bestehenden Wuerfe (Gelegenheit, Duell) bleiben rr() und fallen in genau denselben
  // Faellen wie ohne Flag -- auch beim Verzicht wird der Duell-Wurf gezogen und verworfen, damit
  // die Zufallsfolge mit Flag aus deckungsgleich bleibt, bis sich Positionen unterscheiden
  // (Hockey-Lehre, Abschnitt 3.5). NEUE Wuerfe (Ausweich-Wahl, Foul) ziehen nur aus kontaktRr().
  // Zustand je Laeufer (Schonfrist, Sturzzahl, Profil) in einer WeakMap: kein neues Feld am Laeufer.
  // ===================================================================================
  const KONTAKT_BAHN={
    grundKraft:0.26,       // T_a0: u.kraft-Dauer (82 % Tempo), wie das alte tackleKosten
    missStolper:0.45,      // T_miss: u.stolper-Dauer (35 % Tempo)
    missReserve:10,        // P_miss: Puste
    missCd:2.6,            // Abklingzeit nach Fehlschlag (Treffer/Versuch: tackleCd 1,8)
    ausweichStolper:0.12,  // T_aus: gelungenes Ausweichen, ~0,08 s
    schonfrist:3.0, sturzDeckel:2, sperreAb:0.95,
    // Haenger (17.11., Chris: "Und das bremsen machst du auf 60%"): beide 0,4 s auf 60 % Tempo,
    // Zeitverlust 0,4*(1-0,6)=0,16 s je Laeufer. haengerKraft bleibt die u.kraft-Dauer (Pose,
    // Puste-Mehrverbrauch wie bisher); das Tempo liest waehrend des Haengers 0,6 statt 0,82.
    haengerFenster:0.06, haengerKraft:0.4, haengerDauer:0.4, haengerTempo:0.6,
    foulBasis:0.04, foulStolper:0.77,   // Foul: 0,5 s Zeitstrafe = 0,77 s bei 35 % Tempo
    // Zeitverlust je Sekunde Zustand, nur fuer die Zeit-Konten (Anzeige/Messung, nie Wertung).
    verlustStolper:0.65, verlustKraft:0.18
  };
  // HAENGER-BREMSE (17.11.): bis wann ein Laeufer im Haenger steckt (Rennuhr rennT), in einer
  // eigenen WeakMap -- kein Feld am Laeufer, nichts im Fingerabdruck. Die Rennuhr wird von
  // MOTOREN[bahn].sichern()/zurueck() mitgenommen, die Laeufer-Objekte einer Mess-Sonde sind
  // eigene Objekte: ein sichtbares Rennen behaelt seine Haenger, ohne dass hier etwas zu sichern
  // ist. `kontaktHaengerJe` ist nur eine Abkuerzung fuer tempoVon (ohne Flag nie true, dann
  // wird die WeakMap nicht einmal gelesen); sie wird nie zurueckgesetzt, weil eine Mess-Sonde
  // mitten im sichtbaren Rennen dessen laufende Haenger sonst abschalten wuerde.
  const kontaktHaengerMap=new WeakMap();
  let kontaktHaengerJe=false;
  function kontaktHaengerBremse(u){
    if(!kontaktHaengerJe)return 0;
    const bis=kontaktHaengerMap.get(u);
    return bis!=null&&rennT<bis?KONTAKT_BAHN.haengerTempo:0;
  }
  const kontaktStufenCache=new WeakMap();
  // Liest ein Flag-Objekt in die Stufen-Schalter. Ohne Flag oder mit {stufe:0}: aktiv=false.
  function kontaktStufenVon(flag){
    if(!flag||typeof flag!=="object")return null;
    let K=kontaktStufenCache.get(flag);
    if(K)return K;
    const nur=Array.isArray(flag.nur)?flag.nur.map(Number):null;
    const st=Number(flag.stufe)||0;
    const an=(s)=>nur?nur.includes(s):st>=s;
    const dosis=Number.isFinite(Number(flag.dosis))?Math.max(0,Number(flag.dosis)):1;
    K={s1:an(1), s2:an(2), s3:an(3), dosis};
    K.aktiv=K.s1||K.s2||K.s3;
    K.schutz=K.aktiv&&flag.schutz!==false;
    K.foul=K.s3&&flag.foul!==false;
    K.haenger=K.s3&&flag.haenger!==false;
    kontaktStufenCache.set(flag,K);
    return K;
  }
  // Zustand je Einheit fuer den laufenden Wettkampf (Schonfrist, Sturzzahl, zwischengespeichertes
  // Profil). WeakMap wie die Zaehler; neue Laeufer-Objekte je Rennen starten leer.
  const kontaktZustandMap=new WeakMap();
  function kontaktZustandVon(einheit){
    let z=kontaktZustandMap.get(einheit);
    if(!z){ z={schonBis:-1, stuerze:0, profil:null, profilMitTraits:null}; kontaktZustandMap.set(einheit,z); }
    return z;
  }
  // Profil fuer die Bahn: Stufe 3 mit Traits, sonst nur die Grundtendenz der Persoenlichkeit.
  // Mit Zwang (Kontrafaktik) entscheidet kontaktProfil() selbst ueber die Traits.
  function kontaktProfilBahn(u,K){
    const z=kontaktZustandVon(u), mit=!!(K&&K.s3);
    if(mit?z.profilMitTraits:z.profil)return mit?z.profilMitTraits:z.profil;
    const p=kontaktSpielerMap.get(u)||{};
    const pr=kontaktProfil(p,u.pers||persOf[p.n]||null,mit?undefined:{traits:false});
    if(mit)z.profilMitTraits=pr; else z.profil=pr;
    return pr;
  }
  // Sind fuer diese Bahn Kontakt-Stufen eingeschaltet? (Takeshi: eigener Pilot, hier immer nein.)
  function kontaktBahnAktiv(bd){
    const art=BAHN_ART[bd];
    if(!art||!art.kontakt||!art.spurt||art.takeshi||art.tackleAusweichen||bahnHatzAktiv||bahnHyroxAktiv)return false;
    const K=kontaktStufenVon(art.kontakt);
    return !!(K&&K.aktiv);
  }
  // Boxscore-Zeile "Kont"/"±Zeit" (Konzept 5.1) aus den Zaehlern eines Laeufers.
  function kontaktBoxscore(u){
    const z=kontaktZaehlerVon(u), r2=(v)=>Math.round((v||0)*100)/100;
    // versuche: jede Gelegenheit mit Ziel (Zaehler `versuch`, auch ohne Flag gefuehrt) minus Verzicht.
    return {versuche:(z.versuch||0)-(z.verzichtet||0), treffer:z.treffer||0, verzichtet:z.verzichtet||0,
      insLeere:(z.abgeprallt||0)+(z.insLeere||0), ministun:z.ministun||0, getroffen:z.getroffen||0,
      gestanden:z.gehalten||0, ausgewichen:z.ausgewichen||0, haenger:z.haenger||0,
      fouls:z.foul||0, gefoult:z.gefoult||0,
      zeitZugefuegt:r2(z.zeitZugefuegt), zeitBezahlt:r2(z.zeitBezahlt)};
  }
  // Ein Rempelversuch mit eingeschalteten Stufen (aus stepSpurt, nachdem Gelegenheit und Ziel
  // feststehen). Gibt nichts zurueck; schreibt nur u/o (stolper, kraft, reserve, tackleCd,
  // getackelt, tackles, lungeVis -- alles Felder, die der Rempler schon heute setzt) und die Zaehler.
  function kontaktBahnVersuch(u,o,TA,K){
    const KB=KONTAKT_BAHN, pr=kontaktProfilBahn(u,K), po=kontaktProfilBahn(o,K);
    const p=u.WUCHT/((u.WUCHT+(o.ROBUST||0))||1);
    // STUFE 2: AUSWAHLSCHWELLE. Die geschaetzte Aussicht ist dieselbe Zahl p, die danach
    // gewuerfelt wuerde -- kein Zusatzwert. Darunter laesst er es bleiben.
    if(K.s2 && p<pr.pMin){
      u.tackleCd=TA.tackleCd??1.8;
      rr();   // Duell-Wurf ziehen und verwerfen: Zufallsfolge bleibt deckungsgleich mit Flag aus
      kontaktZaehle(u,"verzichtet");
      return;
    }
    kontaktZaehle(u,"versucht");
    const h=K.s3?0.75+pr.ha/200:1;
    u.tackleCd=TA.tackleCd??1.8; u.tackles++; u.lungeVis=0.26;
    // STUFE 1: Grundpreis. Ohne Stufe 1 bleibt es der alte Wert (tackleKosten, Spurt 0).
    if(K.s1){
      const g=KB.grundKraft*K.dosis;
      if(g>0){ u.kraft=Math.max(u.kraft||0,g); kontaktZaehle(u,"zeitBezahlt",g*KB.verlustKraft); }
    } else u.kraft=TA.tackleKosten??0.26;
    // STUFE 2: VERTEIDIGER-WAHL (eigener Strom). Ausweichen liest TECHNIK statt ROBUST.
    const weicht=K.s2 && kontaktRr()<po.aw/100;
    const pTreffer=weicht?u.WUCHT/((u.WUCHT+(o.TECHNIK||0))||1):p;
    const r=rr();   // der bestehende Duell-Wurf, nur anders gelesen
    if(r<pTreffer){
      // FOUL (Stufe 3): Treffer UND Wurf aus dem eigenen Strom gegen Haerte und fehlende Disziplin.
      if(K.foul && kontaktRr()<KB.foulBasis*(pr.ha/50)*((100-pr.di)/50)){
        u.stolper=Math.max(u.stolper||0,KB.foulStolper);
        kontaktZaehle(u,"foul"); kontaktZaehle(o,"gefoult");
        kontaktZaehle(u,"zeitBezahlt",KB.foulStolper*KB.verlustStolper);
        schwebe({x:camX(o.pos),y:bahnY(o.bahnZ)-20,txt:"Foul — Zeit gutgeschrieben",life:1,crit:false,_laeufer:o.id});
        schwebe({x:camX(u.pos),y:bahnY(u.bahnZ)-20,txt:"Zeitstrafe",life:1,crit:false,_laeufer:u.id});
        feed(u.seite,u.n+" rempelt "+o.n+" regelwidrig — Zeitstrafe, "+o.n+" bekommt die Zeit gutgeschrieben.");
        return;
      }
      const zo=kontaktZustandVon(o);
      let st=(0.55+pTreffer*0.9)*h;
      if(K.schutz && zo.stuerze>=KB.sturzDeckel)st*=0.5;   // Schutzregel 3: Deckel je Opfer
      o.stolper=st; o.reserve=Math.max(0,o.reserve-18*h); o.getackelt++;
      zo.stuerze++;
      if(K.schutz)zo.schonBis=rennT+KB.schonfrist;          // Schutzregel 3: Schonfrist
      kontaktZaehle(u,"treffer"); kontaktZaehle(o,"getroffen");
      kontaktZaehle(u,"zeitZugefuegt",st*KB.verlustStolper); kontaktZaehle(o,"zeitBezahlt",st*KB.verlustStolper);
      { const po2=laeuferXY(o), pu=laeuferXY(u);
        effekt({typ:"hieb",x:po2.x,y:po2.y,ux:pu.x,uy:pu.y,seite:u.seite,schwer:true,dauer:.42}); }
      schwebe({x:camX(o.pos),y:bahnY(o.bahnZ)-20,txt:"getackelt",life:1,crit:true,_laeufer:o.id});
      feed(u.seite,u.n+" räumt "+o.n+" von der Bahn.",true,undefined,"rempler");
      return;
    }
    // ABGEWEHRT. Haenger (Stufe 3): das ausgeglichene Duell beim Dagegenhalten -- beide gebremst,
    // kein eigener Wurf. Bremse seit 17.11. auf 60 % fuer 0,4 s (kontaktHaengerBremse in tempoVon,
    // ersetzt dort die 82 % von u.kraft); u.kraft bleibt fuer Pose und Puste-Mehrverbrauch gesetzt.
    if(K.haenger && !weicht && Math.abs(p-0.5)<KB.haengerFenster){
      u.kraft=Math.max(u.kraft||0,KB.haengerKraft); o.kraft=Math.max(o.kraft||0,KB.haengerKraft);
      const bis=rennT+KB.haengerDauer;
      kontaktHaengerJe=true;
      kontaktHaengerMap.set(u,Math.max(kontaktHaengerMap.get(u)??-1,bis));
      kontaktHaengerMap.set(o,Math.max(kontaktHaengerMap.get(o)??-1,bis));
      const verlust=KB.haengerDauer*(1-KB.haengerTempo);
      kontaktZaehle(u,"haenger"); kontaktZaehle(o,"haenger");
      kontaktZaehle(u,"zeitBezahlt",verlust); kontaktZaehle(o,"zeitBezahlt",verlust);
      schwebe({x:camX(o.pos),y:bahnY(o.bahnZ)-20,txt:"verhakt",life:.9,crit:false,_laeufer:o.id});
      feedRoutine(o.seite,u.n+" und "+o.n+" verhaken sich.");
      return;
    }
    if(weicht){
      o.stolper=Math.max(o.stolper||0,KB.ausweichStolper);
      kontaktZaehle(o,"ausgewichen"); kontaktZaehle(u,"insLeere");
      kontaktZaehle(o,"zeitBezahlt",KB.ausweichStolper*KB.verlustStolper);
      { const p2=laeuferXY(o); effekt({typ:"spur",x:p2.x-10,y:p2.y,x2:p2.x+16,y2:p2.y-16,seite:o.seite,dauer:.4}); }
      schwebe({x:camX(o.pos),y:bahnY(o.bahnZ)-20,txt:"weicht aus",life:.9,crit:false,_laeufer:o.id});
    } else {
      kontaktZaehle(u,"abgeprallt"); kontaktZaehle(o,"gehalten");
      schwebe({x:camX(o.pos),y:bahnY(o.bahnZ)-20,txt:"hält stand",life:.9,crit:false,_laeufer:o.id});
    }
    // STUFE 1: MINI-STUN beim Fehlschlag (weicher Deckel: 35 % Tempo, kein Stopp), Puste, Abklingzeit.
    if(K.s1 && K.dosis>0){
      const s=KB.missStolper*h*K.dosis;
      u.stolper=Math.max(u.stolper||0,s);
      u.reserve=Math.max(0,u.reserve-KB.missReserve*h*K.dosis);
      u.tackleCd=Math.max(u.tackleCd,(TA.tackleCd??1.8)+(KB.missCd-(TA.tackleCd??1.8))*K.dosis);
      kontaktZaehle(u,"ministun"); kontaktZaehle(u,"zeitBezahlt",s*KB.verlustStolper);
      schwebe({x:camX(u.pos),y:bahnY(u.bahnZ)-34,txt:"ins Leere!",life:.9,crit:false,_laeufer:u.id});
    }
    feedRoutine(o.seite,weicht?o.n+" sieht "+u.n+" kommen und lässt den Angriff ins Leere laufen."
                               :o.n+" steckt den Rempler weg."+(K.s1?" "+u.n+" kommt aus dem Tritt.":""));
  }
    const clamp=(v)=>Math.max(0,Math.min(100,Math.round(v)));
  // "natürlich" heisst: die Persoenlichkeit entscheidet. Genau der Kniff aus dem Vorbild —
  // man stellt nur ein, was einen wirklich stoert, der Rest bleibt Charakter.
  const takt={};
  // PERSOENLICHKEIT WAEHLT ZIEL UND MUT, DAS HANDWERK IST FUER ALLE GLEICH (P1, 07.10.,
  // docs/design/arena-zielwahl-opus-empfehlung-02-10.md Abschnitt 4.1, von Chris freigegeben).
  //
  // "Persoenlichkeit" steuert in der Arena vier Kanaele: Zielneigung (PERSZIEL), Haltung (h),
  // Zusammenhalt (z) und Bindung (b). Die kontrafaktische Zerlegung (dort Abschnitt 2) zeigt:
  // die eignungsfremde Fehlordnung tragen NICHT Zielneigung und Haltung, sondern z und b —
  // der Draufgaenger ("eigen"/"opportun") lief allein ueber das Feld, zielte staendig um und
  // liess sich von jedem Abfaenger stellen, und verlor damit Menge statt nur Stil.
  //
  // Eine Disziplin erklaert ueber `ARENA_ART[d].persHandwerk` (Liste aus "z"/"b"), welche dieser
  // Skalen bei ihr Handwerk sind; die stehen dann fuer alle sechs Persoenlichkeiten auf der
  // Skalenmitte "ausgewogen" (gemessen V9 bzw. V5 — "zielstrebig" als Mitte waere messbar
  // schlechter, Dokument 2.1). Zielneigung und Haltung bleiben Charakter, die manuellen
  // Taktik-Regler (`takt`) gehen weiter vor. Fehlt das Feld (jede Nicht-Arena-Disziplin, oder
  // eine Arena-Disziplin mit `[]`), liefert persDefVon() exakt PERSDEF — bit-identisch.
  // PERSDEF selbst bleibt unveraendert (das Sandsack-Finale liest es direkt).
  //
  // BEWUSST NICHT K1 (arena-zielwahl-umsetzung.md, zweimal gescheitert): die Zielvielfalt
  // bleibt vollstaendig erhalten, und an keiner Stelle wird die Eignung gelesen.
  const HANDWERK_MITTE={z:"ausgewogen",b:"ausgewogen"};
  function persDefVon(pk,dId){
    const def=PERSDEF[pk]||PERSDEF.duellant;
    const frei=(dId&&ARENA_ART[dId]&&ARENA_ART[dId].persHandwerk)||[];
    if(!frei.length)return def;
    return {h:def.h,
            z:frei.includes("z")?HANDWERK_MITTE.z:def.z,
            b:frei.includes("b")?HANDWERK_MITTE.b:def.b};
  }
  function behav(name,dId){
    const pk=persOf[name]||"duellant",def=persDefVon(pk,dId),t=takt[name]||{};
    const h=t.h||def.h, z=t.z||def.z, b=t.b||def.b;
    return{
      h,z,b,
      // Formationstreue steigt mit "Zusammenhalt", Opportunismus faellt mit "Bindung",
      // Selbsterhaltung faellt mit "Haltung".
      form:Math.round(SK(ZUSAMMEN,z)*100),
      opp:Math.round((1-SK(BINDUNG,b))*100),
      selb:Math.round((1-SK(HALTUNG,h))*100),
      ziel:PERS[pk].ziel
    };
  }
  // Beschreibende Neigungen — wie „Composed · Map-aware" bei Eslabong, nur abgeleitet.
  function neigungen(b){
    const o=[];
    o.push(b.form>=70?"Linientreu":b.form<=30?"Eigenmächtig":"Beweglich");
    o.push(b.opp>=70?"Wechselhaft":b.opp<=25?"Tunnelblick":"Aufmerksam");
    o.push(b.selb>=70?"Vorsichtig":b.selb<=20?"Todesmutig":"Besonnen");
    return o.join(" · ");
  }
