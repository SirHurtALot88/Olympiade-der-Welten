  // ============================ GELAENDE (Zeitfahren, K5) ============================
  // Chris' Auftrag woertlich: "manchmal wirds auch etwas huegelig oder so wo dann andere
  // stats noch rein spielen". Ersetzt die neun Kurven-Huerden mit Sturzrisiko
  // (docs/design/zeitfahren-recherche-06-09.md Abschnitt 3.1) durch ein STETIGES
  // Streckenprofil: eine Zone kostet (oder schenkt) Tempo an ihrem Rand nichts und in
  // ihrer Mitte am meisten, OHNE rr()-Aufruf und ohne Sturz/Ausscheiden — ein echtes
  // Hoehenprofil statt einer Falle. Nur aktiv, wenn `BA().gelaende` gesetzt ist (heute
  // nur Time-Trial); jede andere Bahn bleibt bit-identisch, weil `gelaendeAn` dort sofort
  // `null` liefert und `gelaendeFaktor`/`gelaendeZehrFaktor` dann 1 zurueckgeben.
  function skillLesen(u,name){ return u[name]||0; }
  function gelaendeAn(pos){
    const zn=BA().gelaende; if(!zn)return null;
    for(const z of zn){ if(pos>=z.von&&pos<=z.bis){
      const mitte=(z.von+z.bis)/2, halb=(z.bis-z.von)/2||1;
      return {art:z.art, staerke:1-Math.abs(pos-mitte)/halb};
    }}
    return null;
  }
  function gelaendeFaktor(u){
    const z=gelaendeAn(u.pos); if(!z)return 1;
    const A=BA();
    // STEIGUNG: kostet Tempo, abgefedert durch die Bergfaehigkeit (ENDTEMPO — "wer hinten
    // noch Reserven hat, holt am Berg etwas raus", genau Chris' Fiktion).
    //
    // NEBENWEG WUCHT (Pp-Fix, 23.09., zweiter Kalibrierschritt nach der kurveSkill-Aenderung
    // oben). WUCHT (torment:40,dexterity:32,awareness:28) hatte in Time-Trial ueberhaupt
    // keinen Kanal: sein einziger Leser war der Huerden-Sturz-Zweig in stepSpurt, und der
    // laeuft nie, weil `hindernisse:[]` (K5) die Schleife auf null Durchlaeufe setzt — genau
    // dieselbe Lehre wie bei TECHNIK oben, nur beim naechsten toten Sub-Skill. Torment liest
    // dadurch seit K5 durchgaengig 0 %, wo die Matrix 3 sagt.
    // Statt eines dritten, eigenen Gelaende-Zweigs (Time-Trial hat nur drei Zonenarten, s.
    // BAHN_ART["time-trial"].gelaende) bekommt WUCHT hier einen NEBENWEG im BESTEHENDEN
    // Steigungs-Kanal — dasselbe Primaer-/Nebenweg-Muster, das Chris am 21.09. fuer I-Spy
    // eingefuehrt und ausdruecklich verallgemeinert hat ("auf genau diese Art und Weise
    // kannst du auch Attribute in allen moeglichen Disziplinen nutzen"). ENDTEMPO bleibt der
    // Primaerweg (volles Gewicht); WUCHT zieht als Nebenweg mit, moderat gewichtet
    // (`bergNebenAnteil`, nur time-trial setzt sie) — wer den Huegel eher mit Kraft und
    // Robustheit als mit Renntempo nimmt, kommt trotzdem etwas voran. Ohne `bergNebenSkill`
    // (jede andere Bahn) bleibt die Zeile exakt die alte Formel, bit-identisch.
    if(z.art==="steigung"){
      const primaer=skillLesen(u,A.bergSkill||"ENDTEMPO");
      const nebenName=A.bergNebenSkill, nebenAnteil=nebenName?(A.bergNebenAnteil??0):0;
      const skill=nebenAnteil?primaer*(1-nebenAnteil)+skillLesen(u,nebenName)*nebenAnteil:primaer;
      return 1-Math.max(0,(A.bergKosten??0.16)*z.staerke*(1-skill/100));
    }
    // ABFAHRT: schenkt Tempo, mehr fuer wendige Laeufer — dieselbe Faehigkeit wie die
    // Kurve, weil eine Abfahrt technisch genau das ist: eine lange, offene Kurve.
    if(z.art==="abfahrt"){ const skill=skillLesen(u,A.abfahrtSkill||"WENDIGKEIT");
      return 1+(A.abfahrtBonus??0.08)*z.staerke*(skill/100); }
    // KURVE: technischer Streckenabschnitt, kostet Tempo, abgefedert durch WENDIGKEIT —
    // ersetzt die alte Sturz-Huerde, aber STETIG statt binaer.
    if(z.art==="kurve"){ const skill=skillLesen(u,A.kurveSkill||"WENDIGKEIT");
      return 1-Math.max(0,(A.kurveKosten??0.10)*z.staerke*(1-skill/100)); }
    return 1;
  }
  // Reserve-Mehrverbrauch am Anstieg, dieselbe Idee wie `steigung` beim Klettern, nur
  // ZONAL statt ueber die ganze Strecke — eine Wand ist durchgehend steil, ein Zeitfahren
  // nur an den Huegeln.
  function gelaendeZehrFaktor(pos){
    const z=gelaendeAn(pos); if(!z||z.art!=="steigung")return 1;
    return 1+((BA().bergZehr??1)-1)*z.staerke;
  }

