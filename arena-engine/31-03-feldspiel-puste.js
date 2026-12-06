  // ============================== PUSTE (Feldspiel) ==============================
  // Rezept und Begruendung stehen an FELDSPIEL_ART.hockey.puste. Hier nur die drei
  // Funktionen, die sie bewegen. Eine Disziplin OHNE `art.puste` (Basketball, Football)
  // laeuft durch jede von ihnen mit `pusteMax === 0` und damit Zeichen fuer Zeichen wie
  // vorher: `pusteAnteil` gibt 1, `pusteFaktor` gibt 1, `pusteTick` kehrt sofort um.
  const pusteAnteil=(u)=>u&&u.pusteMax>0?Math.max(0,Math.min(1,u.puste/u.pusteMax)):1;
  const pusteFaktor=(u,min)=>min+(1-min)*pusteAnteil(u);
  // NETTO STATT SPERRKLINKE. Der gemessene Fehler auf der Bahn (u.reserve kennt fuenf
  // Abzuege und keine einzige Gutschrift, u.leer wird nie geloescht) ist derselbe Ratchet,
  // den docs/design/fatigue-saisonlaenge-plan.md B.2 fuer die Saison-Fatigue beschreibt.
  // Hier wird er von vornherein vermieden: `regen` laeuft IMMER, der Verbrauch haengt an
  // der tatsaechlich gelaufenen Strecke. Wer steht, gewinnt; wer sprintet, verliert; wer im
  // Normaltempo unterwegs ist, haelt ungefaehr. Das ist gleichzeitig die woertliche
  // Uebersetzung von Chris' „man laedt in pausen etwas auf oder wenn man weniger rennt":
  // „weniger rennen" ist im Motor keine Absichtserklaerung, sondern `hypot(vx,vy)`.
  //
  // `u.vx/u.vy` sind der im LETZTEN Tick tatsaechlich gegangene Schritt (bewegeSpielerLive
  // schreibt sie dort, s. Opus-Review-Fund #12) — ein Tick Verzug, der bei 1/60 s keine
  // Rolle spielt, dafuer ist es die ehrlichste verfuegbare Bewegungsgroesse: sie enthaelt
  // Fastbreak-Zuschlag, Taumel-Bremse, Deckungsvorsprung und Strafbank-Marsch schon fertig.
  // Der Vorrat eines Spielers, aus seinen schon gerechneten Sub-Skills (R2 in bauSpieler).
  // 0, wo die Disziplin kein Puste-Rezept fuehrt — dann bleibt die ganze Mechanik still.
  function pusteMaxVon(R2){
    const P=FB().puste;
    // BASKETBALL-REGEL "DEFENSE" (B5): Vorrat flacher (jeAusdauer 1,42 -> 1,1), Wirkung unter 30 % steiler (s. bbMuede).
    if(P&&bbR)return Math.round(bbR.pusteBasis+(R2.AUSDAUER||50)*bbR.pusteJeAusdauer);
    return P?Math.round(P.basis+(R2.AUSDAUER||50)*P.jeAusdauer):0;
  }
  function pusteTick(u,dt){
    if(!(u.pusteMax>0))return;
    const weg=Math.hypot(u.vx||0,u.vy||0);
    u.weg=(u.weg||0)+weg;
    const P=FB().puste;
    const regen=P.regen*(aufDemEis(u)?1:(P.strafbankRegen??1));
    // Ballfuehrung kostet (nur Basketball-Rezept: `ballJeSek` fehlt bei Hockey, dort ist die Zeile rechnerisch nicht da).
    const ball=(P.ballJeSek&&u.hatBall)?P.ballJeSek*dt:0;
    // BASKETBALL-REGEL "DEFENSE" (B5): Sprints im Konter und Druck-Deckung kosten zusaetzlich; wer ausser Puste im
    // eigenen Angriff ohne Ball steht, parkt und erholt sich schneller (Verschnaufen, automatisch).
    let extra=0, regenMul=1;
    if(bbR&&fsLive){
      if(fsLive.fastbreak&&fsT<fsLive.fastbreak.bis)extra+=bbR.konterJeSek*dt;
      const t=fsLive.ball&&fsLive.ball.traeger;
      if(t&&u.deckt===t&&dist(u,t)<BEDRAENGT_RADIUS)extra+=bbR.druckJeSek*dt;
      if(fsLive.amBall===u.side&&!u.hatBall&&u.puste/u.pusteMax<bbR.schwelle)regenMul=bbR.parkRegenMul;
    }
    u.puste=Math.max(0,Math.min(u.pusteMax,u.puste+regen*regenMul*dt-weg*P.jePx-ball-extra));
    if(u.puste<u.pusteMin)u.pusteMin=u.puste;
    // Ticker-Hinweis (nur Anzeige): einmal, wenn die Puste unter 25 % (Regel "defense": 30 %) faellt; erst nach der Erholung ueber 55 % wieder.
    if(P.ballJeSek!=null){
      const anteil=u.puste/u.pusteMax;
      if(anteil<(bbR?bbR.schwelle:0.25)&&!BB_PUSTE_MUEDE.has(u)){ BB_PUSTE_MUEDE.add(u); feedRoutine(u.side,u.n+" ist außer Puste."); }
      else if(anteil>0.55)BB_PUSTE_MUEDE.delete(u);
    }
  }
  // SCHUSSWEITEN. Basketballs Staffel (dunk 42 / nah 94 / mit 112,8 / fern 170) kommt aus
  // der Geometrie eines Courts und passt auf dem Eis nirgends hin: die Hockey-Slots liegen
  // bei 78 (Netfront), 165 (Half-Wall) und 295 px (Point, blaue Linie). Mit Basketballs
  // Deckel bei 170 gab `klassifiziereWurfdistanz` fuer BEIDE Verteidiger `null` zurueck —
  // sie konnten von ihrer eigenen Position aus nie schiessen, nur die Schussuhr brachte
  // sie ueberhaupt zum Abschluss.
  //
  // DER MASSSTAB, an dem die vier Zahlen haengen: der Point-Slot bei 295 px IST die blaue
  // Linie, real 19,5 m bzw. 64 Fuss von der Torlinie. Das sind 4,6 px je Fuss. Damit
  // uebersetzen sich die realen Schusszonen (Quellen in
  // docs/design/hockey-torwart-puck-tore-recherche-fable.md, Abschnitt xG-Faktoren, dort
  // "Tore peak around 10 feet") eins zu eins:
  //   Abstauber/Direktabnahme im Torraum   bis 12 Fuss   ->  58 px
  //   Slot                                 bis 30 Fuss   -> 140 px
  //   hoher Slot / Bullykreise             bis 47 Fuss   -> 215 px
  //   blaue Linie                          bis 72 Fuss   -> 330 px
  // Jeder der drei Feldslots liegt damit in einer eigenen Stufe: Netfront (78) schiesst
  // "nah", Half-Wall (165) "mit", Point (295) "fern".
  const HK_RADIUS_ABSTAUBER=58, HK_RADIUS_SLOT=140, HK_RADIUS_HOCHSLOT=215, HK_RADIUS_MAX=330;
  // Wunschdistanz des Puckfuehrers (s. bewegeSpielerLive). Basketball faehrt hier
  // DREIER_RADIUS+18 = 130,8 als weitesten Punkt; wer im Hockey den Puck bekam, fuhr
  // deshalb IMMER bis auf 131 px an das Tor heran, auch der Verteidiger, der gerade an der
  // blauen Linie stand. 295 ist genau der Point-Slot: ein reiner Distanzschuetze bleibt
  // dort stehen, wo ihn die Aufstellung ohnehin hinstellt, statt seinen Posten zu verlassen.
  const HK_WUNSCH_MAX=295;
