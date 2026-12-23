  // ==================== SOZIAL-BAUSTEIN (23.12., Aufgabe 2.3): FREUND UND RIVALE IN DER DISZIPLIN ====================
  // So wird eine Disziplin angeschlossen: docs/regeln/sozial-baustein.md. Zahlen und Woerter stehen NUR hier, keine Disziplin erfindet eigene.
  // DATEN: `spieler.bz` = Name -> Wert (-100..+100), was DIESER Spieler vom anderen haelt (gerichtet; nur ab Rivale/Freund, `arena-kader-adapter.ts`, nur unter `spielerBeziehungenRegel`).
  // WIRKUNG: ein kleiner Posten (Freund/Rivale 0,1 bis Bund/Erzfeind 0,3) auf eine Entscheidung, die ohnehin nur bei echter Naehe faellt. Absicht "helfen"/"schuetzen": Freund eher, Rivale
  // weniger. Absicht "angreifen": Rivale eher, Freund weniger. Ohne Daten ist jeder Posten 0 und die Rechnung bleibt Zeichen fuer Zeichen die alte.
  // STEMPEL: NEUE Wirkungen nur, wenn `sozAn()` (Umschlag `formatByDisciplineId.sozialBaustein==="neu"`, nur neue Spiele, `OLY_SOZIAL_BAUSTEIN=alt` zurueck). Was TDM und Rundfahrt schon vorher
  // konnten, haengt weiter allein an den Daten (`spielerBeziehungenRegel`).
  // Kein rr(), kein Math.random(), keine Felder an Laeufer-/Spielerobjekten.
  const SOZ=Object.freeze({schwelle:30, voll:60, postenMin:0.1, postenMax:0.3, naeheM:2.0, farbe:Object.freeze({freund:"#4da3ff", rivale:"#e5484d"})});
  function sozAn(){ const f=(typeof echterKader!=="undefined")&&echterKader&&echterKader.formatByDisciplineId; return !!f&&f.sozialBaustein==="neu"; }
  // Was `spieler` vom Mitmenschen `name` haelt (-100..+100, 0 = nichts Bekanntes).
  function sozWertVon(spieler,name){ const w=spieler&&spieler.bz?spieler.bz[name]:0; return typeof w==="number"&&isFinite(w)?w:0; }
  // Posten einer Sicht: +0,1..+0,3 (Freund bis Bund), -0,1..-0,3 (Rivale bis Erzfeind), 0 darunter.
  function sozPosten(w){
    const m=Math.abs(w); if(!(m>=SOZ.schwelle))return 0;
    const g=SOZ.postenMin+(SOZ.postenMax-SOZ.postenMin)*Math.min(1,(m-SOZ.schwelle)/(SOZ.voll-SOZ.schwelle));
    return w>0?g:-g;
  }
  // Posten fuer eine Entscheidung mit Absicht "helfen" | "schuetzen" | "angreifen" (Vorzeichen: positiv = eher tun).
  function sozNeigung(w,absicht){ const p=sozPosten(w); return absicht==="angreifen"?-p:p; }
  // Der Kampf-Motor bekommt seine Zahlen schon skaliert (-1..1 je Name, lib/beziehungen/arena-beziehungen.ts); hier nur lesen und klemmen.
  function sozStaerke(karte,name){ const v=karte&&name!=null?karte[name]:0; return typeof v==="number"?Math.max(-1,Math.min(1,v)):0; }
  function sozStufe(w){ const m=Math.abs(w); return {art:w>0?"freund":"rivale", wort:w>0?(m>=SOZ.voll?"Bund":"Freund"):(m>=SOZ.voll?"Erzfeind":"Rivale")}; }
  // Echte Naehe: eine Koerperlaenge (wie lib/beziehungen/begegnungen.ts).
  function sozNah(abstandM){ return typeof abstandM==="number"&&abstandM>=0&&abstandM<=SOZ.naeheM; }
  // TEXTE (geschlechtsneutral): der Satz nennt, was passiert, die Beziehung steht in Klammern dahinter, immer in der Mehrzahl ("A hilft B (Freunde)", "A geht auf B los (Erzfeinde)").
  const SOZ_GRUPPE=Object.freeze({Freund:"Freunde", Bund:"Bundgenossen", Rivale:"Rivalen", Erzfeind:"Erzfeinde"});
  function sozGruppe(w){ return SOZ_GRUPPE[sozStufe(w).wort]; }
  function sozZusatz(w){ return Math.abs(w)>=SOZ.schwelle?" ("+sozGruppe(w)+")":""; }
  // DER GRUND im Einblender. `absicht` wie oben, `w` = was A von B haelt (oder umgekehrt, wenn A nichts haelt).
  function sozGrund(absicht,a,b,w){
    if(absicht==="angreifen")return a+" geht "+(w>0?"trotzdem ":"")+"auf "+b+" los"+sozZusatz(w);
    return a+(absicht==="schuetzen"?" schützt ":" hilft ")+b+(w<0?" trotzdem":"")+sozZusatz(w);
  }
  // NACHLESE fuer die App (`begegnungen`, lib/beziehungen/begegnungen.ts): nur echte Naehe, je Art und gerichtetem Paar hoechstens einmal. Eintraege {art,a,b,abstandM} mit NAMEN.
  function sozNachlese(liste){
    const gesehen=new Set(), aus=[];
    for(const e of liste){
      if(!e||!e.a||!e.b||e.a===e.b||!sozNah(e.abstandM))continue;
      const s=e.art+"|"+e.a+"|"+e.b; if(gesehen.has(s))continue; gesehen.add(s);
      aus.push({art:e.art, a:e.a, b:e.b, abstandM:e.abstandM});
    }
    return aus;
  }

