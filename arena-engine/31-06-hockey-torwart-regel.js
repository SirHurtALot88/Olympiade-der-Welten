  // TORWART-REGEL (22.11., docs/design/hockey-torwart-22-11.md): zwei Aenderungen an dem, was ein Torwart halten
  // kann, beide nur ueber Attribute, die die Matrix schon gewichtet.
  //   gueteEig   Nebenweg ueber die Eignung. PARADE (awareness/will/determination/health/dexterity) hat auf der
  //              Kader-Familie praktisch keinen Bezug zur Hockey-Eignung (Korrelation -0,05): ein Torwart mit
  //              Power 80 und Gesundheit 80 war laut Matrix ein Top-Mann und hielt trotzdem Durchschnitt. Seine
  //              Parade-Guete ist jetzt ein Mix aus PARADE (Primaerweg) und der auf die PARADE-Skala gelegten
  //              Eignung `eig` (gueteMitte/eigMitte/eigSteil rechnen die Eignungsskala auf die PARADE-Skala um).
  //   dauer*     Puste unter Dauerfeuer: jeder Schuss, der den Torwart erreicht, kostet `dauerKosten` Puste
  //              (der vorhandene Puste-Vorrat aus AUSDAUER, HUD-Leiste unter den Fuessen), die Erholung laeuft
  //              ueber die bestehende Regeneration; die Guete sinkt um `dauerMax` bei leerer Puste.
  // `an:false` ist das alte Verhalten Zeichen fuer Zeichen (PARADE pur, kein Puste-Abzug).
  // Rueckweg im Spiel: OLY_HOCKEY_TORWART=alt (Stempel, s. lib/resolve/hockey-torwart.ts).
  const HK_TW_REGEL_KONSTANTE={an:true, gueteEig:0.6, gueteMitte:65, eigMitte:56, eigSteil:0.6, dauerKosten:4, dauerMax:12, xgAnteil:0.5, skalaMul:0.92, steil:0.022, f0:0.73, fMin:0.40, fMax:1.15, ref:0.866, basis:9.23};
  let HK_TW_REGEL={...HK_TW_REGEL_KONSTANTE};
  // Ist die neue Regel fuer DIESES Spiel an? Ausdruecklich gesetzt (Messhebel `hockeyTorwart()`) gilt das; sonst das gebuchte
  // Format des Spieltags aus dem Kader-Umschlag (`formatByDisciplineId.hockey`, lib/resolve/hockey-torwart.ts) -- ein mit der
  // alten Regel gebuchter Spieltag bleibt in der Wiedergabe "alt" (gezeigt = gebucht).
  // Summe der tatsaechlichen Torwahrscheinlichkeiten je Torwart (WeakMap statt Feld am Spieler: ein neues Feld am Spielerobjekt
  // landet im Protokoll und verschoebe den Wertungs-Fingerabdruck auch bei unveraendertem Spielverlauf).
  const HK_XG_AKT=new WeakMap();
  const HK_TW_MUEDE=new WeakSet();
  let HK_TW_EXPLIZIT=false;
  function hkTwAn(){
    if(HK_TW_EXPLIZIT)return HK_TW_REGEL.an;
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.hockey;
    return f==="alt"?false:HK_TW_REGEL.an;
  }
  function torwartGuete(tw){
    const R=HK_TW_REGEL;
    if(!hkTwAn())return tw.PARADE;
    let g=tw.PARADE;
    if(R.gueteEig>0){
      // HOCKEY KUERZER (05.12.): mit `hkK.twGueteEig` liest der Nebenweg dieselbe Eignung wie die stetige Torwart-Basis (HK_TW_EIG).
      const eg=hkK&&hkK.twGueteEig?HK_TW_EIG.get(tw):null;
      const e=Math.max(20,Math.min(95,R.gueteMitte+((eg!=null?eg:(tw.eig||0))-R.eigMitte)*R.eigSteil));
      g=(1-R.gueteEig)*g+R.gueteEig*e;
    }
    if(R.dauerMax>0&&tw.pusteMax>0)g-=R.dauerMax*(1-pusteAnteil(tw));
    return g;
  }
  // Der Faktor auf die Torwahrscheinlichkeit eines Schusses, der den Torwart erreicht. Alt: PARADE 20 -> 1,00, PARADE 95 -> 0,55
  // (Steigung 0,006 je Punkt). Neu: dieselbe Mitte (Guete 65 -> f0 0,73), aber steilere Steigung, sodass der Unterschied zwischen
  // einem guten und einem schwachen Torwart gegen das Schussrauschen eines Spiels sichtbar wird.
  function torwartFaktor(tw){
    const R=HK_TW_REGEL;
    if(!hkTwAn())return 1-Math.max(0,Math.min(0.45,(tw.PARADE-20)*0.0060));
    return Math.max(R.fMin,Math.min(R.fMax,R.f0-(torwartGuete(tw)-R.gueteMitte)*R.steil));
  }
  // Nachziehung der Torzahl: HK_TOR_SKALA haelt die Torzahl, und die neue Torwart-Regel (Dauerfeuer, steilere Guete) verschiebt die
  // mittlere Fangquote leicht; `skalaMul` zieht sie auf dieselbe Torzahl zurueck. Alt: 1.
  function torSkalaMul(){ return hkTwAn()?HK_TW_REGEL.skalaMul:1; }
  function torwartSchussBelastung(tw){
    const R=HK_TW_REGEL;
    if(!hkTwAn()||!(R.dauerKosten>0)||!(tw.pusteMax>0))return;
    tw.puste=Math.max(0,tw.puste-R.dauerKosten);
    if(tw.puste<tw.pusteMin)tw.pusteMin=tw.puste;
    // Ticker-Hinweis (nur Anzeige, kein rr()): einmal, wenn die Puste unter 30 % faellt; erst nach der Erholung ueber 60 % wieder.
    const anteil=pusteAnteil(tw);
    if(anteil<0.3&&!HK_TW_MUEDE.has(tw)){ HK_TW_MUEDE.add(tw); feed(tw.side,tw.n+" steht unter Dauerfeuer — die Puste geht aus."); }
    else if(anteil>0.6)HK_TW_MUEDE.delete(tw);
  }

