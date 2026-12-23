  // ===================================================================================
  // VEREINE — Name und Kuerzel beider Seiten (Score-Bug, Ansagen, Endstand).
  //
  // Kommt der Kader aus der App, stehen hier die echten Vereine (`echteVereine`, Host-Umschlag
  // meta.heimName/gastName/heimKurz/gastKurz); das Kuerzel entscheidet zugleich, welches Wappen
  // unter /team-logos/<Kuerzel>.jpg geladen wird (bbugWappenHtml unten). Ohne Host (Standalone/
  // Artefakt) bleiben die beiden Beispielteams.
  // Die alte Einlauf-Vorstellung (#einlauf, Wappen/Tabellenplatz/Aufstellung vor dem Anpfiff) ist
  // seit 07.12. entfernt (Chris: „der ist alt und kann weg“); die Vorstellung vor dem Spiel zeigt
  // die App selbst (ArenaVorstellungAusSpielstand), danach steht das HUD direkt auf ANPFIFF.
  const VEREIN=echteVereine?{0:echteVereine[0],1:echteVereine[1]}:{
    0:{name:"Vigilante Wranglers",  kurz:"V-W"},
    1:{name:"Armageddon Aftermath", kurz:"A-A"}
  };

  // C2 (Fable-Ideen-Broadcast-Praesentation 30.09., Abschnitt 4, C2; Reihenfolge Abschnitt
  // 7, Reihe 2) -- das Vereinswappen im Score-Bug. Diese Funktion baut eine HTML-STRING-Kachel
  // statt eines DOM-Knotens:
  // aktualisiereBbug() setzt #bbugL/#bbugR per `innerHTML=` NEU bei JEDEM Tick (bis zu 60x/
  // Sekunde, solange running) -- ein per appendChild() eingehaengter Bild-Knoten wuerde
  // dabei bei jedem einzelnen Frame zerstoert und durch ein frisches `new Image()` ersetzt
  // (staendiges Neuladen/Neu-Decodieren, nur um danach doch dasselbe Bild zu zeigen). Diese
  // Variante probiert das Logo deshalb GENAU EINMAL je Seite und merkt sich das Ergebnis
  // (Bild-Tag oder Monogramm) in `bbugWappenCache` -- aktualisiereBbug() liest danach nur
  // noch den fertigen String. Der Cache wird in reset() geleert, damit ein Team-/
  // Disziplinwechsel nicht das Wappen des vorigen Spiels zeigt.
  let bbugWappenCache=[null,null];
  function bbugWappenHtml(seite){
    if(bbugWappenCache[seite]!=null)return bbugWappenCache[seite];
    const v=VEREIN[seite];
    const kurz=((v&&v.kurz)||"").replace(/[^A-Za-z0-9\-_]/g,"");
    const monogramm="<i class=\"bbugwappen mono\">"+(kurz||"?")+"</i>";
    bbugWappenCache[seite]=monogramm; // Platzhalter, bis die Probe unten geantwortet hat
    if(!kurz)return monogramm;
    const probe=new Image();
    probe.onload=()=>{ bbugWappenCache[seite]="<img class=\"bbugwappen\" src=\"/team-logos/"+kurz+".jpg\" alt=\"\">"; aktualisiereBbug(); };
    probe.onerror=()=>{ /* bleibt beim Monogramm-Platzhalter oben */ };
    probe.src="/team-logos/"+kurz+".jpg";
    return monogramm;
  }

  // Woraus sich der Wert eines Spielers zusammensetzt — dieselbe Aufschluesselung, die
  // das Scoring an anderer Stelle auch zeigt. Wer eine Zahl sieht, soll sie nachrechnen
  // koennen, ohne den Code zu lesen.
  function aufschluesselung(p,dId,istGegner){
    const sl=(!istGegner&&place[p.n])?place[p.n].slot:null;
    // Chris' Fund (25.08.): p.d haelt nur "tdm"/"spurt" vorberechnet — fuer jede neuere
    // Disziplin (Basketball eingeschlossen) fiel das auf 0 zurueck. gewichtet(p.a,...) ist
    // dieselbe Formel, mit der p.d.tdm ueberhaupt erst entstanden ist (s. bauSpieler).
    const basis=(p.d&&p.d[dId]!=null)?p.d[dId]:(p.a?gewichtet(p.a,BASIS_JE_DISC[dId]||{}):0);
    const teile=[["Basis",basis,"Der Disziplinwert aus den zwölf Attributen."]];
    // UNTERZAHL/LUECKEN-FIX (Produktivierungswelle 1, 06.09.): `SLOTVON[sl]` kann fehlen --
    // nachgemessen fuer Speed-Schachs "endgame"/"gambit" (matchday-slot-roles.ts fuehrt SECHS
    // Rollen fuer speed-schach, `SLOTS_JE_DISC["speed-schach"]" hier im Motor nur VIER; die
    // Luecke ist eigenstaendig und aelter als diese Aenderung -- s. Produktivierungs-Bericht).
    // `slotAufschlag()` behandelt eine fehlende `SLOTVON[sl]` bereits defensiv (`if(!s2)return
    // 0`, s. dort); diese Zeile bekommt jetzt denselben Schutz, den drei andere Stellen in
    // dieser Datei fuer genau diesen Fall schon haben (Zeilen ~12052/12055/16916:
    // `SLOTVON[x]?SLOTVON[x].label:x`) -- vorher fehlte er hier und liess JEDE Seite mit einem
    // in "endgame"/"gambit" gesetzten Spieler crashen (damals in der inzwischen entfernten
    // Einlauf-Vorstellung, die `aufschluesselung()` fuer JEDEN gesetzten Spieler rief). Nie zuvor
    // erreichbar, weil vor dieser Welle keine echte Aufstellung fuer Speed-Schach je durch die
    // Arena-Bruecke lief.
    if(sl){
      const slotDef=SLOTVON[sl];
      teile.push(["Slot",slotAufschlag(p,sl,dId),
        "Passung zum Profil von "+(slotDef?slotDef.label:sl)+" (+"+(slotDef?slotDef.gross:"?")+" +"+(slotDef?slotDef.klein:"?")+")."]);
    }
    const fe=formEchtVon(p.n,dId), fk=fe?fe.form:formVon(p.n);
    if(fk)teile.push(["Form",fk,fe?"Gespielte Formkarte (Einsatzliste).":"Formkarte des Spieltags."]);
    if(!istGegner){
      const tr=traitTreffer(p);
      if(tr.netto)teile.push(["Mutator",tr.netto,
        [...tr.pos.map(t=>"+"+traitDe(t)),...tr.neg.map(t=>"+"+traitDe(t))].join(", ")+
        " — +"+MUTATOR_REGEL.jeTreffer+" auf jedes Attribut je Treffer"]);
      const ivStufe=fe?fe.int:STUFE, iv=fe?INTENSITAET[fe.int].wert:stufenWert();
      if(iv)teile.push(["Intensität",iv,INTENSITAET[ivStufe].label]);
    }
    const summe=teile.reduce((a,[,v])=>a+v,0);
    return {teile,summe};
  }

