  // SANDSACK-FINALE (Paket 1, Opus-Konzept 03.10., docs/design/gewichtheben-sandsack-rennen-
  // opus-konzept-03-10.md): das Ergebnis des siebten Mannschaftspunkts nach den sechs Hantel-
  // Duellen. NULL ausserhalb von Gewichtheben und vor jedem bauBuehne()-Aufruf (Reset dort).
  // Schreibt NIE in TEILNEHMER.summe/.zweikampf/.runden/.duellGewonnen oder buehneQueue — nur
  // additive Felder (s. baueSandsackFinale unten) und dieses eigene Objekt.
  let LASTEN_FINALE=null;
  // NACHT-PAKET-SCHALTER FUER DIE BUEHNE (Muster der Nachtpakete 04./05.10., gleicher Name und
  // gleiche Schnittstelle wie auf den Speed-Schach-/Wettessen-Zweigen, damit ein spaeteres
  // Zusammenfuehren nur diese eine Objektzeile vereinen muss). Alle Schalter stehen
  // STANDARDMAESSIG AUF 0: dann laeuft jede Zeile der Buehne bit-identisch zu vorher.
  //
  //   gewichthebenSandsack  0 aus (sechs Hantel-Duelle wie bisher)
  //                         1 Weg C „Rennen ist das neue Gewichtheben": drei Sandsack-Laeufe
  //                           ERSETZEN die sechs Duelle (docs/design/gewichtheben-sandsack-
  //                           finale-wegc-format-05-10.md). Mechanik headless; Boxscore/HUD/
  //                           Kaderbildschirm/Sonden-Skripte (Stufe 3) sind NICHT verdrahtet.
  //                       2..5 Sechser-Bild sequentiell (Messvariante, s. baueSandsack6v6)
  //                       6/7  Sechser-Bild PARALLEL an drei Stationen (Messvariante, s.
  //                            baueSandsackParallel): 6 Zuteilung nach LAST, 7 per Formel
  //                       8    wie 6, an Station 1/2 aber als Zweier-Kette mit Entscheidung je
  //                            Traeger (ablegen+Rast / durchpowern / Direktuebergabe), s.
  //                            baueSandsackParallelKette (Messvariante, 05.10.)
  //                       9    wie 8, zusaetzlich Station 3 als eigene Zweier-Kette mit
  //                            Uebergabe am RAMPENFUSS (SANDSACK_PAR_KONF.ketteMarke3); die
  //                            115-kg-Saecke wechseln nur zwischen den beiden an Station 3
  //                            (Messvariante, 05.10.)
  //                       10   wie 9, aber FREIE STATIONSWAHL: jeder der sechs kann nach jedem
  //                            Zyklus an jede Station wechseln (Fussweg zwischen den Stapeln),
  //                            KI-Entscheidung nach awareness ("Auffassungsgabe"), s.
  //                            baueSandsackParallelFrei() (Messvariante, 05.10.)
  //
  //   speedSchachUhr  0 aus · 1 Stufe 1 „Das Blaettchen faellt" · 2 Stufe 1+2 „Tempo-Ansage"
  //                   (docs/design/speed-schach-nachtkonzept-03-10.md Abschnitt 3.2/3.3)
  //   wettessenMauer  0 aus · 1 K1 „Mauer als Fuellstand" · 2 K1+K2 „Haltung"
  //                   (docs/design/wettessen-nachtkonzept-03-10.md Abschnitt 3, K1/K2)
  //
  // Gesetzt nur ueber window.__arena.buehneFlags({...}) (Messskripte: --flags=...) oder, fuer
  // den Headless-Runner, ueber window.__olyBuehneFlags vor dem Laden. Die echte App setzt
  // beides nie.
  const BUEHNE_FLAGS={gewichthebenSandsack:0, speedSchachUhr:2, wettessenMauer:2};
  try{
    const startFlags=window.__olyBuehneFlags;
    if(startFlags&&typeof startFlags==="object")
      for(const k of Object.keys(BUEHNE_FLAGS))
        if(Number.isFinite(Number(startFlags[k])))BUEHNE_FLAGS[k]=Number(startFlags[k]);
  }catch(e){}
  // ===== GEWICHTHEBEN „DIE SCHICHT“ ALS ZWEITES FORMAT (29.11., docs/design/gewichtheben-schicht-bau-29-11.md) =====
  // Chris 29.11.: die besprochenen Format-Varianten spielbar machen. Die Sandsack-Schicht (Flag 10, 05.10., Sichtbarkeit 06.10.) lag
  // seit Oktober hinter BUEHNE_FLAGS.gewichthebenSandsack, den die App nie setzt. Jetzt waehlt sie der Kader-Umschlag
  // `formatByDisciplineId.gewichthebenFormat = "schicht"` (Messhebel `window.__arena.gewichthebenFormat("schicht"|"standard"|obj|null)`).
  // `ghSandsackFlag()` ist die EINE Stelle, die den wirksamen Flag-Wert liefert: ein gesetzter Messflag (BUEHNE_FLAGS, > 0) gilt
  // wie bisher; sonst 10, wenn die Schicht gewaehlt ist; sonst 0 = sechs Hantel-Duelle, Zeichen fuer Zeichen wie vorher.
  // Wertung (EIN MASS, Chris 28.11.): Team-Score = Silo-kg je Seite; Solo-Duelle = Slot i gegen Slot i nach dem eigenen Beitrag
  // zum Silo-kg (der Boxscore-Spalte), Gleichstand = Remis. Modus aus `formatByDisciplineId.wertungsModus.gewichtheben` (fehlt er,
  // gilt wie im Hantel-Duell der Modus von heute: solo), Messhebel `wertung:"team"|"solo"`.
  let GH_FORMAT_EXPLIZIT=null, GH_WM_EXPLIZIT=null, GH_JE_SEITE_VORHER=null;
  function ghSchichtGewaehlt(){
    if(GH_FORMAT_EXPLIZIT!=null)return GH_FORMAT_EXPLIZIT==="schicht";
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.gewichthebenFormat;
    return f==="schicht";
  }
  // DAS SEIL / TAUZIEHEN (30.12.): gezogen ueber den Umschlag `gewichthebenFormat:"seil"` (nur neue Spiele, lib/resolve/tauziehen.ts)
  // oder ueber den Messhebel `gewichthebenFormat("seil")`.
  function ghSeilGewaehlt(){
    if(GH_FORMAT_EXPLIZIT!=null)return GH_FORMAT_EXPLIZIT==="seil";
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.gewichthebenFormat;
    return f==="seil";
  }
  function ghSandsackFlag(){
    const f=BUEHNE_FLAGS.gewichthebenSandsack;
    if(f>0)return f;
    return ghSchichtGewaehlt()?10:0;
  }
