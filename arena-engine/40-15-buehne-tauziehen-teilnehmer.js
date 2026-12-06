  // TAUZIEH-VERSATZ FUER BUEHNEN-DUELL-BAHNEN (Chris, 22.09., zu einem Screenshot einer
  // Fechten-Uebersicht mit mehreren Bahnen nebeneinander: "hier sollte der gewinnende
  // spieler den anderen immer weiter zurück drängen damit man auch optisch besseres
  // feedback hat wer nun führt!"). EINE Funktion fuer alle Buehnen-Disziplinen, die zwei
  // Duellanten Kopf an Kopf auf einer eigenen Bahn zeigen — Fechten (zeichneFechten() unten)
  // und Speed-Schach (die zwei Spieler neben dem fokussierten Brett in zeichneSchach()
  // unten) — statt sie in jeder der beiden eigenen Zeichenfunktionen einzeln nachzubauen:
  // beide teilen dieselbe Geometrie-Konvention, dass die Heim-Seite (side 0) bei der
  // KLEINEREN x-Koordinate steht und "nach rechts" fuer beide Seiten "in Richtung Gegner"
  // bedeutet. Ein einziger additiver Versatz auf BEIDE x-Koordinaten reicht deshalb: bei
  // positivem Vorteil (Heim fuehrt) wandert Heims x nach rechts (vor, Richtung Gegner) UND
  // Gasts x ebenfalls nach rechts (zurueck, weil Gast schon rechts von Heim steht) —
  // symmetrisch umgekehrt bei negativem Vorteil. Tennis teilt diese Kopf-an-Kopf-Bahn NICHT
  // (zeichneTennis() zeigt zwei Team-Reihen ohne eigene Bahn je Paar, s. dortiger
  // "wortgleich aus dem generischen Zweig"-Kommentar) und bleibt deshalb aussen vor — kein
  // Bahn-Versatz ohne Bahn.
  //
  // REIN VISUELL: `v` ist der bereits vorhandene laufende Vorteil (dieselbe Zahl, die als
  // "+X Vorteil" ohnehin angezeigt wird, bzw. die Bewertungsbalken-Zahl bei Schach) — diese
  // Funktion LIEST ihn nur, schreibt nichts auf TEILNEHMER und aendert weder Sortierung noch
  // wert()/rezept/rho (nachgemessen fuer fechten UND speed-schach mit
  // scripts/miss-alle-disziplinen.mjs, s. PR-Beschreibung). `maxPx` begrenzt den Versatz,
  // damit Namen/Sprites erkennbar bleiben und sich Nachbarbahnen/Nachbarelemente (Zugliste,
  // Bewertungsbalken) nie ueberlappen — je Aufrufstelle so gewaehlt, dass selbst der volle
  // Versatz plus die groesste ueberlagerte Animation (Fechten: Ausfallschritt) innerhalb der
  // vorhandenen Geometrie bleibt, s. Kommentare an den beiden Aufrufstellen.
  const buehneTauziehVersatz=(v,maxV,maxPx)=>maxV>0?maxPx*Math.max(-1,Math.min(1,v/maxV)):0;

  let TEILNEHMER=[], buehneT=0, buehneUhrAbzug=0, buehneZeiger=0, buehneQueue=[], buehneAkt=0;
