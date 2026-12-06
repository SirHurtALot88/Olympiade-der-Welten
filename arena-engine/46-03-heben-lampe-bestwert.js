  // ================== GEWICHTHEBEN: EIGENES BUEHNENBILD (Plan S2) ==================
  // Zwei Heber mittig, eine Hantel mit der angesagten Last, gueltig/ungueltig als Geste,
  // Duellstand gross, Gesamtlast klein, die wartenden Paare klein am Rand — genau die
  // Liste aus Plan Abschnitt 7. Kein neues Sprite-Rendering: zeichneSprite() von den
  // Auftritts-Disziplinen wird nur GROESSER und MITTIGER platziert.
  //
  // LAMPEN-GRENZE, NICHT ENTHUELLUNGS-GRENZE (Folgefund zu PR #1091, Task #35, 01.10.): die
  // hoechste Runden-Nummer, die ein Leser auf dieser Buehne ansehen darf, OHNE dem laufenden
  // Versuch vorzugreifen -- dieselbe Formel wie in hebenSichtbareSumme() (s. dort),
  // hier ausgelagert, weil bestBisher()/die Versuchstafel (zeichneHeben(), "besteIdx"-Block
  // unten) sie jetzt BEIDE brauchen, statt sie je fuer sich zu wiederholen. Waehrend
  // "antritt"/"zug" steht das Urteil des laufenden Versuchs im Motor zwar schon fest
  // (`u.runden[u.aktuell].gueltig`), ist aber erst am Uebergang zu "hoch"/"ablage" GEZEIGT
  // (Kampfrichterlampen/Versuchstafel/Team-Feier/Ticker schalten dort um, s.
  // hebenFeierAmUrteil()/hebenTickerAmUrteil()) -- bis dahin zaehlt nur der VORHERIGE Versuch.
  // Nach `done` gilt wie dort nur die Enthuellung (dann ist ohnehin alles gezeigt).
  function hebenLampenIndex(u){
    if(!u)return -1;
    const n=u.aktuell==null?-1:u.aktuell;
    return (n>=0&&!done&&(u.vizPhase==="antritt"||u.vizPhase==="zug"))?n-1:n;
  }
  // BESTES GUELTIGES GEWICHT BIS ZUR LAMPE (nicht bis zur Enthuellung): vor dem Folgefund
  // zaehlte diese Funktion `i<=u.aktuell`, also auch den gerade erst enthuellten, noch nicht
  // lampen-entschiedenen Versuch -- die Wertungstabelle (Reiss/Stoss/Zwei), die Zweikampf-
  // Zeile unter jedem Heber und die Bedarfszeile ("braucht X kg") sprangen dadurch schon
  // waehrend "antritt"/"zug" auf den neuen Wert, bis zu ANTRITT_T+ZUG_T (~2s) vor der Lampe --
  // derselbe Fehlertyp wie `u.summe` in PR #1091, hier nur eine Enthuellung statt des ganzen
  // Duells zu frueh. Alle sechs Aufrufstellen lesen ausschliesslich diese eine Funktion, kein
  // rr(), kein Schreibzugriff.
  function bestBisher(u,uebung){
    const n=hebenLampenIndex(u);
    let m=0;
    for(let i=0;i<=n;i++){const r=u.runden[i];
      if(r&&r.uebung===uebung&&r.gueltig)m=Math.max(m,r.kg);}
    return m;
  }

