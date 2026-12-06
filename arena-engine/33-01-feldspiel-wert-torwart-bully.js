  function hkWertTeile(u){
    if(!hkR||u.torwart)return null;
    const d=HK_DEF.get(u)||hkDef(u);
    const a=hkR.xaAnteil, s=hkR.xStealAnteil, b=hkR.blockXAnteil;
    // HOCKEY KUERZER (01.12.): unter der Spielzeit-Regel "kurz" eigene Gewichte (`hkK.wert`), sonst Zeichen fuer Zeichen die alten.
    const kw=hkK&&hkK.wert;
    const off=kw
      ?u.punkte*kw.punkte+u.xg*kw.xg+kw.xa*((1-a)*(u.assists1*2+u.assists2*1.5)+a*(d.xa1*2+d.xa2*1.5))+u.feldwuerfe*kw.fw+u.rebounds*kw.reb
      :u.punkte*HK_TOR_GEWICHT.punkte+u.xg*HK_TOR_GEWICHT.xg
      +(1-a)*(u.assists1*2+u.assists2*1.5)+a*(d.xa1*2+d.xa2*1.5)+u.feldwuerfe*0.3+u.rebounds*0.2;
    const def=(1-s)*u.steals*0.5+s*d.xsteal*0.5+(1-b)*u.bloecke*0.5+b*d.xblock*0.5
      +d.xgv*hkR.xgv+((1-s)*u.checks+s*d.xcheck)*hkR.checkWert;
    const minus=u.verluste*0.2+u.strafminuten*0.2;
    return {off,def,minus,xgv:d.xgv,xa:d.xa1+d.xa2,gest:d.gest,linie:d.linie};
  }

  // H5 (Hockey-Opus-Review Abschnitt 3.3/6, 02.10.): das Verhaeltnis in
  // `punkte*1.5+xg*1.5` wurde beim Einbau (K3) nie gegen Alternativen gesweept — nur
  // "ganz statt halb" wurde verglichen (0,649, schlechter). "Ein Sweep ueber das
  // Verhaeltnis (etwa 1,0/2,0 und 2,0/1,0) ist billig, ohne rr()-Risiko und ohne
  // Rezeptberuehrung." Als MUTIERBARE Konstante statt zweier Literale, exakt dasselbe
  // Muster wie MUTATOR_ORGANISCH/MUTATOR_REGEL weiter unten: die Spielkonstante ist fix,
  // `window.__arena.hockeyTorGewicht(r)` darf sie NUR fuer eine Messung umstellen.
  const HK_TOR_GEWICHT_KONSTANTE={punkte:1.5, xg:1.5};
  let HK_TOR_GEWICHT={...HK_TOR_GEWICHT_KONSTANTE};

  // H2 (Hockey-Opus-Review Abschnitt 2.3/6, 02.10.): "Der beste Torwart-Posten der echten
  // Analytik [...] Bauform identisch zu K3: ein Zaehler, eine Zeile, kein neuer rr()."
  // GSAx (erwartete Gegentore laut Schusslage MINUS tatsaechliche Gegentore, s.
  // `tw.xgGegen` in hockeySchussAusgang) ersetzt GSAA (erwartete Gegentore laut
  // LIGA-FANGQUOTE minus tatsaechliche) als Torwart-Posten. Als MESSHEBEL hinter der
  // Spielkonstante "gsaa" (unveraendertes Verhalten), damit die Umstellung erst nach
  // gemessenem Vorzeichen/Groessenordnung (docs/design/hockey-h4-h5-messung-02-10.md)
  // zur neuen Spielkonstante wird, nicht vorher.
  const HK_TORWART_FORMEL_KONSTANTE="gsaa";
  let HK_TORWART_FORMEL=HK_TORWART_FORMEL_KONSTANTE;
  // GSAx braucht eine EIGENE Spreizungskonstante (nicht zwingend 2,0 wie HK_TW_GSAA_K,
  // s. dessen Herleitung oben): GSAx wird aus `technik*HK_TOR_SKALA` je Schuss aufsummiert,
  // GSAA aus der Liga-Fangquote mal Schusszahl — beide in "Toren", aber nicht notwendig
  // mit derselben Streuung je Spiel. Platzhalter 2,0 (wie GSAA), gegen die gemessene
  // Streuung noch zu pruefen (s. Messdokument).
  const HK_TW_GSAX_K_KONSTANTE=2.0;
  let HK_TW_GSAX_K=HK_TW_GSAX_K_KONSTANTE;

  const istHockey=()=>feldspielDisc==="hockey";
  const istFootball=()=>feldspielDisc==="football";
  // GEWICHTHEBEN — ANDERS ALS istHockey()/istFootball(): die Buehne kennt kein eigenes
  // "feldspielDisc"-Aequivalent, ihr Zustand ist `buehneDisc`, das (wie feldspielDisc)
  // nach dem jeweils letzten Buehnen-Match STEHENBLEIBT. `istBuehne(disc)` bestaetigt
  // deshalb zusaetzlich, dass GERADE eine Buehne laeuft — exakt die Vorpruefung, die der
  // Requisiten-Tabellen-Kommentar bei DISZIPLIN_WAFFE (PR 0) fuer denselben Fall verlangt.
  const istHeben=()=>istBuehne(disc)&&buehneDisc==="gewichtheben";
  // SPEED-SCHACH — dieselbe Vorpruefung wie istHeben() direkt oberhalb (istBuehne(disc)
  // bestaetigt, dass GERADE eine Buehne laeuft, nicht nur, dass buehneDisc zufaellig auf
  // "speed-schach" stehengeblieben ist). Fuer die Schachuhr-Requisite (DISZIPLIN_PROP,
  // Ziel 5) unten in zeichneSprite.
  const istSchach=()=>istBuehne(disc)&&buehneDisc==="speed-schach";
  // EISKUNSTLAUF, exakt dasselbe Muster wie istHeben() direkt darueber — gebraucht an der
  // DISZIPLIN_PROP.eiskunstlauf-Aufrufstelle unten (Kufe am Fusspunkt, A3 15->25).
  const istEis=()=>istBuehne(disc)&&buehneDisc==="eiskunstlauf";
  // TENNIS (Feinschliff 14.09.), exakt dasselbe Muster wie istEis()/istHeben() direkt
  // darueber — gebraucht an der DISZIPLIN_PROP.tennis-Aufrufstelle unten (Schlaeger an
  // der Hand). In zeichneTennis() selbst nicht noetig, weil `art.tennis` (BUEHNE_ART.tennis)
  // dort schon exklusiv gated.
  const istTennis=()=>istBuehne(disc)&&buehneDisc==="tennis";
  // FECHTEN (Ziel 10, 16.09.), exakt dasselbe Muster wie istTennis()/istEis() direkt darueber
  // — gebraucht an der DISZIPLIN_PROP.fechten-Aufrufstelle unten (Degen an der Hand). In
  // zeichneFechten() selbst nicht noetig, weil `art.fechten` (BUEHNE_ART.fechten) dort schon
  // exklusiv gated.
  const istFechten=()=>istBuehne(disc)&&buehneDisc==="fechten";
  // I-SPY (PR 3, Buehnenbild/Bewegung/Lupe, docs/design/i-spy-schatzsuche-konzept-21-09.md
  // Abschnitt 5.3), exakt dasselbe Muster wie istFechten()/istTennis() direkt darueber —
  // gebraucht an der DISZIPLIN_PROP["i-spy"]-Aufrufstelle unten (Lupe an der Hand, nur
  // waehrend u.vizPhase==="suchen", s. dort).
  const istIspy=()=>istBuehne(disc)&&buehneDisc==="i-spy";

  // WAS EIN SPIELER WERT WAR — je Disziplin, nicht fuer alle dieselbe Zahl.
  //
  // Bis hierher stand Basketballs Box-Score-Formel an ZWEI Stellen (MOTOREN[fd].wert und
  // die Sonde) und galt fuer jedes Feldspiel. Fuer Hockey ist sie schlicht falsch: ein
  // Check zaehlte darin 1,5, ein Tor 1,0 — ein Check war also anderthalb Tore wert. Jede
  // Sondierung, jede Rangtreue-Messung und jede Punktevergabe haette das mitgeschleppt.
  //
  // Die Hockey-Gewichte sind PLATZHALTER aus der Overseer-Recherche (Abschnitt "Impact"),
  // gegen die Groessenordnung gewaehlt, dass ein Torwart mit rund .870 in einem 3:3 etwa
  // den Beitrag eines Zwei-Tore-Schuetzen hat. Kalibriert wird gegen die Rangtreue, und
  // zwar VOR der naechsten Sondierung — sonst misst die Sondierung die Gewichte dieser
  // Formel statt die der Mechanik.
  function feldspielWert(u,dId){
    // BASKETBALL-DREIER-SHOOTOUT (29.11.): eigener Spielerwert (¼ Treffer-Punkte + ¾ Wurfguete), s. bdWertTeile.
    if(BD&&BD.zahl.has(u))return bdWert(u);
    if(GF&&GF.zahl.has(u))return gfWert(u); // FOOTBALL-GOAL-LINE-STAND (30.11.)
    if((dId||feldspielDisc)==="football"){
      // ANGELEHNT AN STANDARD-FANTASY-FOOTBALL-SCORING (reale, breit zitierte Konvention,
      // nicht erfunden): ~1 Punkt je 10 Yards Lauf/Fang, ~1 Punkt je 25 Yards Pass, 6 je
      // Touchdown, Turnover-Abzuege. PLATZHALTER-Gewichte fuer Sack/Interception/Fumble-
      // Recovery (Fantasy-Standardscoring kennt dafuer nur die IDP-Variante, die nicht
      // jede Liga spielt) — ohne die generische Fallback-Formel (unten) waeren Yards, die
      // in Football die wichtigste kontinuierliche Faehigkeits-Anzeige sind, komplett
      // unsichtbar fuer die Rangtreue-Messung.
      // SOLO-TACKLE mit 0,15 (Opus-Plan 10.09. Abschnitt 5.4, GEMESSEN gegen 0,12/0,20/
      // 0,35): der defensive Standard-Eintrag jedes NFL-Boxscores. Er war die einzige
      // grosse Luecke im Box Score — der Motor zieht jeden Snap einen Verteidiger, schrieb
      // ihn aber nirgends gut, sodass sechs Verteidiger je Team um im Mittel 0,5
      // Ereignisse konkurrierten. Wirkung kaderfest gemessen: rho je Spiel 0,775 -> 0,800,
      // Kader-Spannweite 0,091 -> 0,054. Das Gewicht liegt auf einem FLACHEN Plateau
      // (0,12 -> 0,794; 0,20 -> 0,792; 0,35 -> 0,772), ist also robust und nicht
      // uebergefittet. `checks` ist football-seitig ausschliesslich der Solo-Tackle aus
      // vollziehFootballErgebnis (Zweige "lauf"/"komplett").
      // F1 -- EPA STATT YARDS, GEBAUT UND GEMESSEN, NICHT UEBERNOMMEN (Task #33,
      // docs/design/fable-ideen-feldspiel-30-09.md Abschnitt 4, volle Messreihe in
      // docs/design/feldspiel-rezeptrunde-f1-b1-umsetzung-*.md). `u.epa` wird WEITERHIN
      // vollstaendig gebucht (vollziehFootballErgebnis/footballDownWeiter, Passer/Receiver-
      // Split, voller Laeufer-Kredit, negative Defensiv-Gutschrift Tackler/Rusher/
      // Interceptor, Punter-Feldpositionswert — ueber FOOTBALL_EP_TABELLE, aus 240 Spielen
      // des eigenen Motors gezogen, scripts/messe-football-epa-tabelle.mjs) -- NUR diese
      // Wertformel liest es nicht mehr. GEMESSEN (miss-alle-disziplinen.mjs 24 football,
      // Kader-Familie): die reine Ersetzung der drei Yards-Terme durch Passer/Receiver-
      // Offense-EPA (ohne jede Defensiv-/Punter-Gutschrift) senkte rho je Spiel bereits von
      // 0,814 auf 0,680; mit allen Gutschriften (wie im Auftrag beschrieben) auf 0,399 --
      // beide WEIT unter der 0,80-Schranke und ausserhalb jeder Kader-Spannweite. Grund
      // (Befund, nicht nur Vermutung): die EP-Tabelle ist stufig in Down/Distanzklasse/
      // Zehner-Feldstand, ein Yard-Gewinn, der eine Bucket-Grenze NICHT ueberschreitet, zaehlt
      // oft NICHTS oder sogar negativ (Down "verbraucht"), waehrend derselbe Gewinn in Yards
      // immer positiv war — das macht die Spielerwertung stufig/diskontinuierlich statt
      // glatt skaliert mit der tatsaechlichen Sub-Skill-Differenz, und trifft die Tackler-/
      // Interceptor-Gutschrift am haertesten: wer einen groesen gegnerischen Gewinn beendet
      // (die eigentliche Verteidigungsleistung), wird dafuer mit der GROSSEN negativen
      // Offense-EPA dieses Zugs bestraft, obwohl der Gewinn selbst meist an der Coverage
      // woanders lag. Als „nicht erfolgreich, verworfen" dokumentiert (CLAUDE.md erlaubt
      // das ausdruecklich) -- die drei Original-Terme bleiben deshalb unten stehen.
      return u.punkte*1.0 + (u.passYards||0)/25 + (u.laufYards||0)/10 + (u.fangYards||0)/10
        + u.assists*0.3 + u.bloecke*1.0 + u.steals*2.0 + u.rebounds*1.0 - u.verluste*2.0
        + (u.checks||0)*0.15
        // NFL-RUNDE (15.11., s. FB_NFL): Linien-Note, Run Stops, verpasste Tackles,
        // Money-Down-Konversionen, verteidigte Paesse.
        + (u.fbLinie||0)*FB_NFL.wLinie + (u.fbStops||0)*FB_NFL.wStop - (u.fbVerpasst||0)*FB_NFL.wVerpasst
        + (u.fbKonv||0)*FB_NFL.wKonv + (u.fbPD||0)*FB_NFL.wPD;
    }
    if((dId||feldspielDisc)==="hockey"){
      // HOCKEY-SHOOTOUT (29.11.): eigener Spielerwert (¼ Tore + ¾ xG, Torwart Basis + c x verhinderte Tore), s. hsWertTeile.
      if(HS&&HS.zahl.has(u))return hsWert(u);
      // DER TORWART WIRD WIE IM ECHTEN EISHOCKEY BEWERTET: ueber GSAA (goals saved above
      // average), also erwartete Gegentore bei Liga-Fangquote minus tatsaechliche
      // Gegentore. Genau das ist die Groesse, mit der die NHL Torwaerter vergleicht, und
      // sie loest das Problem, das die erste Fassung hatte.
      //
      // WARUM DIE ERSTE FASSUNG FALSCH WAR — nachgemessen, nicht vermutet. Sie las
      // `saves*0,35 - gegentore*1,5`. Bei 18 Paraden und 3,4 Gegentoren macht das 0,4,
      // waehrend ein Feldspieler im Mittel bei 3,8 liegt. Die beiden Torwaerter standen
      // dadurch auf Rang 2 und 3 der Eignung und auf den LETZTEN Raengen des Impacts, und
      // das allein druckte die Rangtreue der ganzen Disziplin von 0,830 (ohne Torwaerter
      // gerechnet) auf 0,587. Ein Torwart kann nicht strukturell der schlechteste Spieler
      // auf dem Eis sein.
      //
      // ZWEI TEILE, und die Trennung ist der Punkt:
      //   HK_TW_BASIS  was eine gespielte Schicht im Tor ueberhaupt wert ist — auf den
      //                gemessenen Mittelwert der Feldspieler gelegt, damit ein
      //                DURCHSCHNITTLICHER Torwart einen durchschnittlichen Beitrag hat.
      //   GSAA         was er BESSER oder SCHLECHTER war als der Durchschnitt. Positiv,
      //                wenn er mehr gehalten hat, als die Referenzquote erwarten laesst.
      // Ohne den Basisteil bekaeme ein tadelloser Durchschnittstorwart eine Null, und die
      // Rangtreue waere genauso kaputt wie vorher, nur andersherum.
      //
      // HK_TW_REF ist die Referenz-Fangquote und ein PLATZHALTER: gemessen liegt unsere
      // Liga bei 84,4 % (32 Spiele), real bei .902. Genommen wird der GEMESSENE Wert, nicht
      // der reale — GSAA vergleicht einen Torwart mit seiner eigenen Liga, nicht mit der
      // NHL. Nach jeder Kalibrierung der Torzahl gehoert er nachgezogen; laeuft er weg,
      // verschiebt sich nur der Nullpunkt, nicht die Reihenfolge.
      if(u.torwart){
        // H2 — GSAx statt GSAA (s. Konstanten-Kommentar oben): `u.xgGegen` ist die Summe
        // der torwartUNABHAENGIGEN Torwahrscheinlichkeit jedes Schusses, der ihn erreicht
        // hat (hockeySchussAusgang, ohne paradeFaktor) — exakt der Nenner, den die echte
        // Analytik fuer GSAx nimmt. Faellt auf GSAA zurueck, solange HK_TORWART_FORMEL
        // (Messhebel, Spielkonstante "gsaa") nicht auf "gsax" steht.
        // TORWART-REGEL (22.11.): Gegentore halb als erwartete Gegentore gebucht (`xgAnteil`) -- dasselbe Prinzip wie K3 bei den
        // Feldspielern: im Erwartungswert gleich, aber ohne den Muenzwurf, den ein einzelnes Tor bei rund 5 Gegentoren je Spiel
        // darstellt. Ein Gegentor bleibt der teuerste Posten; nur sein Zufallsanteil wird gedaempft.
        const gsaa=()=>{ const schuesse=u.saves+u.gegentore;
          // HOCKEY-ROLLEN (28.11.): eigener Erwartungs-Anteil der Gegentore (`twXgAnteil`), sonst der der Torwart-Regel.
          const xgA=hkR&&hkR.twXgAnteil!=null?hkR.twXgAnteil:HK_TW_REGEL.xgAnteil;
          const gegen=hkTwAn()&&xgA>0
            ?(1-xgA)*u.gegentore+xgA*(HK_XG_AKT.get(u)||0):u.gegentore;
          return schuesse*(1-(hkTwAn()?HK_TW_REGEL.ref:HK_TW_REF))-gegen; };
        const impact=HK_TORWART_FORMEL==="gsax"
          ?((u.xgGegen||0)-u.gegentore)*HK_TW_GSAX_K
          :gsaa()*HK_TW_GSAA_K;
        // A1/A2 getrennt gewichtet wie beim Feldspieler unten (s. dort) — ein Torwart
        // bekommt in der Praxis fast nie eine Vorlage, die Formel bleibt trotzdem konsistent.
        return (hkR?hkTwBasis(u):hkTwAn()?HK_TW_REGEL.basis:HK_TW_BASIS)+impact+u.punkte*3+u.assists1*2+u.assists2*1.5;
      }
      // DIE WERTFORMEL, NACHGEZOGEN — drei Befunde des Overseers, alle gemessen:
      //
      // (1) STEALS FEHLTEN GANZ. Ein Feldspieler erobert 2,5 Pucks je Spiel, und diese
      //     Groesse korreliert mit der Eignung (0,67 ueber die Saison) — sie stand
      //     trotzdem in keiner Zeile. Puck erobern ist im Eishockey eine Hauptaufgabe.
      //
      // (2) DER VERLUST-ABZUG BESTRAFTE DEN STAR. Bei 0,6 radierte er 46 % der
      //     Bruttomasse eines Feldspielers wieder weg, und Verluste korrelieren POSITIV
      //     mit der Eignung (+0,38): wer den Puck fuehrt, wird gecheckt. Der beste
      //     Spieler wurde also dafuer bestraft, dass er ueberhaupt am Puck war. Auf 0,2
      //     gesenkt — ein Verlust bleibt teuer, aber er kippt die Rangfolge nicht mehr.
      //
      // (3) SCHUSSVOLUMEN ZAEHLT. Corsi ist im Eishockey die gaengigste Einzelgroesse
      //     ueberhaupt: wer schiesst, erzeugt Druck, auch wenn der Puck nicht reingeht.
      //     Klein gewichtet, damit sie die Tore nicht ueberstimmt.
      // A1/A2 GETRENNT GEWICHTET (Impact-Verteilung-Recherche 5.4, wie NHL Game Score
      // 0,7/0,55): eine erste Vorlage zaehlt mehr als eine zweite. `assists` (Summe) bleibt
      // fuer Boxscore/Anzeige unveraendert, hier zaehlen assists1/assists2 getrennt.
      //
      // TORE HALB ALS xG GEBUCHT (K3, hockey-naechster-hebel-recherche-fable.md 3.3,
      // gemessen und uebernommen): vorher `u.punkte*3`. Ein Tor ist bei ~9% Torquote
      // Poisson-Rauschen (1,04 +/- 1,67 je Spieler und Spiel) — ein Spieler mit vielen
      // guten Chancen, aber einmal Schusspech, sah in EINEM Spiel wie ein schwacher
      // Spieler aus. `u.xg` (Summe der pTor jedes Schusses, der aufs Tor kam, s.
      // hockeySchussAusgang/loeseHockeySchuss) ist die kalibrierte TORWAHRSCHEINLICHKEIT
      // desselben Schusses — im Erwartungswert identisch zu einem Tor, aber ohne den
      // Muenzwurf. `punkte*1.5+xg*1.5` haelt den Erwartungswert einer Torchance gleich
      // (ein Schuss mit pTor 0,5, der reingeht, zaehlt 1,5+0,75=2,25 statt vorher 3 — der
      // Unterschied ist die tatsaechlich gesenkte Streuung, nicht eine Restwertung nach
      // unten) und senkt gemessen die Spiel-zu-Spiel-Verlaesslichkeit der Feldspieler von
      // 0,661 auf 0,710 (miss-alle-disziplinen.mjs, kaderfest, n=24, Kader-Familie).
      // `HK_TOR_GEWICHT` statt der frueheren Literale 1.5/1.5 (H5, s. Konstante oben) —
      // im Spielbetrieb bit-identisch, weil die Konstante mit denselben Werten startet.
      // HOCKEY-ROLLEN (28.11.): Offensiv- und Abwehrteil getrennt (hkWertTeile, dieselbe Rechnung wie der Boxscore O/D):
      // Vorlagen, Steals und Blocks halb als Erwartung, dazu xGV und Checks. Ohne die Regel (hkR null) die alte Formel.
      if(hkR){ const t=hkWertTeile(u); return t.off+t.def-t.minus; }
      return u.punkte*HK_TOR_GEWICHT.punkte+u.xg*HK_TOR_GEWICHT.xg+u.assists1*2+u.assists2*1.5+u.steals*0.5+u.feldwuerfe*0.3
            // GEWICHT DER GEWONNENEN PUCKS: 0,5 -> 0,2, und zwar an der realen Formel
      // ausgerichtet statt geschaetzt. Der NHL Game Score (Luszczyszyn 2016) kennt einen
      // Posten "loser Puck gewonnen" UEBERHAUPT NICHT — er zaehlt Tore (0,75), Vorlagen
      // (0,7 und 0,55), Schuesse aufs Tor (0,075), Bloecke (0,05) und Strafen. Unsere 0,5
      // je Puck waren eine Erfindung, und eine grosse: nachgemessen trugen die Pucks
      // damit 35,8 % der gesamten Impact-Masse, mehr als Tore (17,9 %) und Schuesse
      // (22,9 %) zusammen genommen fast erreichen.
      //
      // Das ist die Ursache hinter dem Sondierungsbefund. Zwei Sondierungslaeufe mit
      // verschiedener Attributzuordnung (24 Spiele je Lauf) lasen fuer ZWEITCHANCE 42,9 %
      // und 48,6 % mechanisches Gewicht — der mit Abstand groesste Posten, und der
      // einzige, in dem sich beide Laeufe einig waren. Ein einzelner Sub-Skill, der die
      // halbe Wertung traegt, kann mit einer Eignung, die ihn mit einem Elftel gewichtet,
      // nicht zusammenpassen.
      //
      // Einen Puck zu erobern IST wertvoll, deshalb bleibt der Posten stehen. Aber mit
      // 0,2 wiegt er jetzt ungefaehr wie ein Block und nicht mehr wie zwei Drittel eines
      // Tores.
      //
      // CHECKS GESTRICHEN (Impact-Verteilung-Recherche 5.5/5.6, mit realer Deckung): der
      // NHL Game Score kennt keinen Posten fuer Hits, und Hit-Differenzen korrelieren mit
      // Tordifferenzen NEGATIV (Hockey Graphs 2015) — wer viel checkt, hat meist selten den
      // Puck. `checks*0,4` war eine Erfindung ohne reale Entsprechung, die nur deshalb mit
      // der Eignung korrelierte (0,855), weil `wucht` (s. versucheSteal) ABWEHR gegen
      // AUSDAUER liest, also dieselbe Matrix wie ABWEHR selbst. Ein Check wirkt jetzt nur
      // noch als Taumeln des Getroffenen (taumeltBis), nicht mehr als Punkt fuer den Checker.
      +u.bloecke*0.5+u.rebounds*0.2-u.verluste*0.2
      // Genommene Strafen zaehlen negativ, wie im NHL Game Score (Luszczyszyn): wer sein
      // Team in Unterzahl bringt, hat dem Team geschadet, auch wenn der Check sass. Klein
      // gehalten (0,2 je Strafminute, also 0,4 je kleiner Strafe) — die eigentliche Strafe
      // ist die Unterzahl auf dem Eis, nicht der Abzug im Boxscore.
      -u.strafminuten*0.2;
    }
    if((dId||feldspielDisc)==="basketball"){
      // FELDKORB-PUNKTE HALB ALS xP GEBUCHT (K3-Analog zu Hockeys `punkte*1.5+xg*1.5`
      // oben, docs/design/basketball-k3.md): Basketball hat exakt dasselbe Vor-K3-Muster
      // wie Hockey — Saisonzahl hoch (0,923), Einzelspiel niedrig (0,757), also eine
      // Mechanik, die das Richtige belohnt, aber zu laut. Der Motor kennt die
      // Trefferwahrscheinlichkeit jedes Feldkorbversuchs bereits (`technik` in wirf(),
      // s. dortiger Kommentar) — sie wurde bisher nach dem Wurf verworfen.
      //
      // NUR Feldkoerbe, NICHT Freiwuerfe: `u.punkte` mischt beide (verbucheFreiwurf
      // schreibt in dasselbe Feld). `fgPunkte` zieht die tatsaechlichen Freiwurftreffer
      // wieder heraus, `ftPunkte` bleibt unveraendert binaer gebucht — genau wie Hockey-K3
      // nur Torschuesse anfasste und keine andere Interaktion (s. dortiger Bericht).
      // `punkte*0,5+xp*0,5` haelt den Erwartungswert eines Feldkorbversuchs gleich (ein
      // Wurf mit technik 0,5 auf einen Dreier, der reingeht, zaehlt 1,5+0,75=2,25 statt
      // vorher 3 — der Unterschied ist die gesenkte Streuung, keine Restwertung nach
      // unten), Freiwuerfe zaehlen unveraendert 1:1.
      const ftPunkte=u.freiwurfTreffer||0, fgPunkte=u.punkte-ftPunkte;
      // B1 -- GRAVITY-ASSIST STUFE 1 (docs/design/fable-ideen-feldspiel-30-09.md Abschnitt
      // 3, scripts/messe-arena-einfluss.mjs basketball): kleines, additives Gewicht fuer
      // einen Kanal, der nicht ueber das eigene Wurfvolumen laeuft (s. GRAVITY_ASSIST_GEWICHT
      // oben bei den Konstanten).
      const basis=fgPunkte*0.5+(u.xp||0)*0.5+ftPunkte
            +u.assists*1.0+u.rebounds*1.2+(u.steals+u.bloecke)*1.5-u.verluste*0.8
            +(u.gravityAssist||0)*GRAVITY_ASSIST_GEWICHT;
      // BASKETBALL-REGEL "DEFENSE" (B2, 28.11.): erwartete verhinderte Punkte, gezogene Offensivfouls, abgefaelschte Paesse.
      // Ohne die Regel (bbR null) steht hier zeichengleich die alte Formel.
      if(!bbR)return basis;
      const d=BB_DEF.get(u);
      if(!d)return basis;
      // Steals, Blocks und Ballverluste zum Anteil `xAnteil` als Erwartungswert gebucht (dieselbe Bauform wie die Koerbe:
      // gleicher Erwartungswert, weniger Muenzwurf): jeder Steal-Versuch, jede Block-Chance, jedes Ballverlust-Risiko zaehlt leise mit.
      const a=bbR.xAnteil;
      return basis-a*((u.steals+u.bloecke)*1.5-u.verluste*0.8)+a*((d.xsteal+d.xblock)*1.5-d.xto*0.8)
        +d.xstop*bbR.xStop+d.offFoulGez*bbR.offFoulWert+d.abgefaelscht*bbR.abgefaelscht;
    }
    return u.punkte+u.assists*1.0+u.rebounds*1.2+(u.steals+u.bloecke)*1.5-u.verluste*0.8;
  }
  // Die Slot-Kennungen, unter denen der Torwart im Aufstellungsbildschirm laeuft. Mehrere,
  // weil der Slot-Generator seine Kennung selbst vergibt und der Motor nicht davon
  // abhaengen darf, welche davon gerade gilt (s. lib/lineups/matchday-slot-roles.ts).
  // Greift keine ECHTE Aufstellung, faellt bestimmeTorwaerter auf den besten PARADE-Wert
  // zurueck.
  const TORWART_SLOTS=new Set(["goaltender","goalie","torwart","netminder","keeper"]);
  // STEHT ER GERADE IM TOR? Zwei getrennte Felder, absichtlich nicht eins (Konzeptreview
  // T1, docs/design/hockey-opus-konzeptreview-26-09.md Abschnitt "T1 — Die Endphase"):
  // `u.torwart` ist die ROLLE/IDENTITAET fuers ganze Spiel — Wertformel (s. feldspielWert,
  // "if(u.torwart)") und Boxscore (Paraden/Gegentore-Spalten) lesen NUR dieses Feld, damit
  // ein in der Endphase gezogener Torwart am Spielende weiter als Torwart abgerechnet wird,
  // mit den Paraden/Gegentoren, die er WAEHREND er im Tor stand, wirklich gehalten hat.
  // `u.imTor` ist der MOMENTANE Zustand: true, solange er tatsaechlich zwischen den Pfosten
  // steht, false in der Endphase, wenn er auf der Bank sitzt und ein Feldspieler an seiner
  // Stelle mitspielt (hier: er selbst, s. aktualisiereHockeyEndphase — es gibt keine Bank
  // mit einem siebten Spieler, s. CLAUDE.md/Konzeptreview Abschnitt 4 zu H3). Jede
  // gameplay-relevante Stelle (Slot-Zuteilung, Deckung, Schussausgang, Bewegung) muss
  // `stehtImTor()` lesen, keine Stelle darf direkt `u.torwart` fuer diese Frage lesen.
  const stehtImTor=(u)=>!!(u.torwart&&u.imTor!==false);
  const torwartVon=(seite)=>FSTEAM[seite]&&FSTEAM[seite].find(u=>stehtImTor(u))||null;
  // ROLLEN-IDENTITAET, UNABHAENGIG VOM MOMENTANEN STATUS — fuer aktualisiereHockeyEndphase,
  // die den urspruenglichen Torwart auch dann wiederfinden muss, wenn er gerade (imTor=false)
  // auf dem Eis als Feldspieler steht. `torwartVon` waere hier falsch: es liefert bei einem
  // gezogenen Torwart bewusst null (leeres Tor, s. Kommentar dort).
  const torwartRoh=(seite)=>FSTEAM[seite]&&FSTEAM[seite].find(u=>u.torwart)||null;
  // GENAU EINER JE SEITE, AB DREI SPIELERN. Chris woertlich: "einer der spieler soll
  // natuerlich einen torwart slot haben und entsprechend im tor stehen! ausser im 2er
  // spiel da gibts nur verteiger und angreifer". Bei zwei Spielern steht das Tor also
  // wirklich leer — das ist die Regel, nicht ein ungeprueter Sonderfall.
  //
  // BUG (hockey-archetypen-probe.md, Abschnitt 4): ohne gesetzte Aufstellung vergibt
  // `slotFuer` (s. bauFeldspiel) den Torwart-Slot per Rundlauf ueber die Kaderreihenfolge
  // — bei Hockeys Slotliste liegt "goaltender" zufaellig an Index 2, der DRITTE Spieler im
  // Array wird also automatisch "Torwart", VOELLIG unabhaengig von PARADE. Diese Zeile
  // griff bisher auch fuer den Rundlauf-Slot, weil `u.slotId` in beiden Faellen gleich
  // aussah. Jetzt zaehlt nur eine ECHTE Manager-Zuweisung (`u.slotGesetzt`, aus
  // `place[]`) — der automatische Ruecfall faellt immer auf die PARADE-Auswahl darunter
  // durch, wie es der Kommentar hier schon immer versprach.
  function bestimmeTorwaerter(){
    for(const team of FSTEAM){
      for(const u of team){u.torwart=false; u.imTor=true;}
      if(team.length<3)continue;
      let gewaehlt=team.find(u=>u.slotGesetzt&&u.slotId&&TORWART_SLOTS.has(u.slotId));
      // HOCKEY KUERZER (05.12.): mit `hkK.twWahlGuete` waehlt der Rundlauf nach der Torwart-Guete (torwartGuete: PARADE und Eignung,
      // dieselbe Groesse, mit der er haelt) statt nach dem rohen PARADE-Teilwert. Ohne die Option Zeichen fuer Zeichen wie bisher.
      const wahl=(u)=>(hkK&&hkK.twWahlGuete&&hkTwAn())?torwartGuete(u):(u.PARADE||0);
      if(!gewaehlt)for(const u of team)if(!gewaehlt||wahl(u)>wahl(gewaehlt))gewaehlt=u;
      if(gewaehlt)gewaehlt.torwart=true;
    }
  }
  // Wo der Torwart hin will: auf die Verbindungslinie zwischen Puck und Tormitte, kurz
  // vor der Linie. Damit steht er immer im Schusswinkel, ohne dass irgendwo eine
  // Winkelformel steht — die Geometrie macht das von selbst.
  function torwartZiel(u){
    const tor={x:korbXVon(1-u.side),y:H/2};
    const puck=fsLive.ball.traeger||fsLive.ball.frei||(fsLive.ball.flug&&fsLive.ball.flug.nach)||tor;
    const dx=puck.x-tor.x, dy=puck.y-tor.y, d=Math.hypot(dx,dy)||1;
    return {x:tor.x+dx/d*HK_TW_TIEFE,
            y:Math.max(H/2-HK_TW_SPANNE,Math.min(H/2+HK_TW_SPANNE,tor.y+dy/d*HK_TW_TIEFE*1.6))};
  }
  // BANDE: der Puck geht nicht ins Aus, er prallt ab. Ohne das wirkt das Spiel wie
  // Hallenfussball ohne Waende — und ein Puck, der ueber die Bande verschwindet und
  // woanders wieder auftaucht, waere genau der "Geist", den Chris ausgeschlossen hat.
  function haltePuckImFeld(pos){
    const k=RINK(), rand=14;
    pos.x=Math.max(k.l+rand,Math.min(k.r-rand,pos.x));
    pos.y=Math.max(k.o+rand,Math.min(k.u-rand,pos.y));
    return pos;
  }
  // BULLY ALS FAEHIGKEITSDUELL (Impact-Verteilung-Recherche 5.5): frueher legte bully() nur
  // einen freien Puck auf den Punkt, den danach dieselbe ZWEITCHANCE-Wettlaufmechanik wie
  // jeder andere lose Puck entschied (reboundKampf) — rund 30 Bullys je Spiel liefen damit
  // in dieselbe Masse wie Abpraller. Real ist ein Faceoff-Gewinn im NHL Game Score mit 0,01
  // bewusst FAST wertlos (kein eigener Wertformel-Posten hier, s. feldspielWert), aber er
  // ist ein echtes Fähigkeitsduell zwischen den beiden Centern — nicht ein Wettlauf, den
  // LAUFTEMPO/ZWEITCHANCE entscheiden. TECHNIK steht stellvertretend fuer Stockarbeit im
  // Kreis (dieselbe Sub-Skill-Wahl wie beim Schuss-Gate, s. entscheideBallaktion).
  function bully(x,y,vonSeite){
    fsLive.ball.traeger=null; fsLive.ball.flug=null; fsLive.reboundKampf=null;
    for(const team of FSTEAM)for(const u of team)u.hatBall=false;
    if(istHockey()){
      const naechster=(seite)=>FSTEAM[seite]
        .filter(u=>!stehtImTor(u)&&aufDemEis(u)&&!u.down)
        .sort((a,b)=>dist(a,{x,y})-dist(b,{x,y}))[0]||null;
      const c0=naechster(0), c1=naechster(1);
      if(c0&&c1){
        const chance=1/(1+Math.exp(-(c0.TECHNIK-c1.TECHNIK)*HK_BULLY_K));
        const gewinner=rr()<chance?c0:c1;
        gewinner.x=x; gewinner.y=y;
        feedRoutine(gewinner.side,gewinner.n+" gewinnt den Bully.");
        logZug(gewinner.side,"bully",{spieler:gewinner});
        fsLive.angriffSeit=0;
        ballUebernehmen(gewinner);
        return;
      }
    }
    fsLive.ball.frei=haltePuckImFeld({x,y,vonSeite});
    fsLive.angriffSeit=0;
  }

