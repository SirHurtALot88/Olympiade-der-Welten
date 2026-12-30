  // ==================== CHARAKTER: ALLE NEUN WERTE (30.12., Chris: "Prio"): WER SIND SIE, UND WAS TUN SIE DESHALB ====================
  // Regel: docs/regeln/charakter-anweisungen.md (Abschnitt "Neun Werte"). Gemeinsamer Baustein, je Disziplin ein kleiner Anschluss (heute nur TDM, 82-01/82-02/82-05).
  // GRUNDREGEL (persoenlichkeit-kern): Persoenlichkeit bestimmt, WAS jemand tut, nie WIE GUT. Also nur Entscheidungen (Ziel, Abdrehen, Zoegern, Prahlen, Decken, Dreck), keine Zahl auf Wucht oder Deckung.
  // AGG, TEA, PRO wirken schon ueber 20-06 (Angreifen/Rempeln, Schuetzen/Heilen, Folgen). Neu: EHR, NER, FAI, LOY, RAM, FUE.
  // Stempel: Umschlag `charakterNeun` (nur Spiele, die damit angelegt wurden). Ohne ihn ist jeder Zuschlag 0 und jeder Faktor 1. Zufall nur ueber den Wuerfel des Gefechts (kein rr()).
  const CHN=Object.freeze({
    auffaellig:0.26,          // ab 63 bzw. unter 37 (wie PERSOENLICHKEIT_AUFFAELLIG)
    ziel:Object.freeze({ehr:0.6, ram:0.55, fai:0.35, faiWankt:0.4, fue:0.45}),
    fuehrerNah:180,           // px: nur wer den Anfuehrer neben sich hat, hoert ihn
    rueckzug:Object.freeze({ner:0.35, loy:0.3, ehr:0.2}),
    zoegern:Object.freeze({p:0.3, pause:6, druckStand:0.5, druckNah:140}),
    pose:Object.freeze({p:0.45, pause:24}),
    schutz:Object.freeze({loy:0.6, freund:0.4}),
    dreck:Object.freeze({fai:0.3, agg:0.1, pro:0.1}),
    melden:3                  // hoechstens eine Entscheidungs-Meldung alle 3 Takte im ganzen Gefecht (weniger hektisch)
  });
  function chaNeunAn(){ const f=(typeof echterKader!=="undefined")&&echterKader&&echterKader.formatByDisciplineId; return !!f&&f.charakter==="neu"&&f.charakterNeun==="neu"; }
  const chaNeunStand=new WeakMap();   // Figur -> {z, zoegerBis, stehtTakt, gemeldet}
  let chaNeunLetzte=-99;
  const chaNeunStart=()=>{ chaNeunLetzte=-99; };
  function chaNeunSetzen(u,p){
    if(!chaNeunAn())return null;
    const z={}; for(const k of ["AGG","PRO","EHR","NER","FAI","LOY","TEA","RAM","FUE"])z[k]=Math.max(-1,Math.min(1,(chaWert(p,k)-50)/50));
    const e={z, zoegerBis:0, poseBis:0, stehtTakt:-1, gemeldet:new Set()}; chaNeunStand.set(u,e); return e;
  }
  const chaNeunVon=(u)=>chaNeunStand.get(u)||null;
  // WARTET AUF DIE ANDEREN (+) ODER RENNT ALLEIN LOS (-): fuer das Sammeln vor dem Angriff (eigener Auftrag), -1..1.
  function chaNeunWartet(u){ const e=chaNeunStand.get(u); if(!e)return 0; const z=e.z; return Math.max(-1,Math.min(1,(z.TEA+z.PRO+0.5*z.FUE-z.AGG-z.EHR-0.5*z.RAM)/3)); }
  // Wer fuehrt: die auffaellig fuehrungsstarke Figur derselben Seite (stehend), sonst niemand. `lebt` sagt, wer noch steht.
  function chaNeunFuehrer(seite){
    let best=null, bw=CHN.auffaellig;
    for(const u of seite){ const e=chaNeunStand.get(u); if(e&&e.z.FUE>=bw){ bw=e.z.FUE; best=u; } }
    return best;
  }
  // ZIELWAHL: Zuschlag je Anlass. `l` = {angeschlagen 0..1, stern 0..1, meute (Mitspieler schon dran), wankt, gerufen (Ziel des Anfuehrers in der Naehe)}.
  function chaNeunZiel(u,l){
    const e=chaNeunStand.get(u); if(!e)return null;
    const z=e.z, W=CHN.ziel;
    const ehrgeiz=l.angeschlagen>0.5?W.ehr*Math.max(0,z.EHR)*l.angeschlagen:0;                  // Ehrgeizige wollen den Abschluss
    const rampe=W.ram*z.RAM*(l.stern-0.5);                                                     // Rampenlicht sucht den Staerksten, die Scheuen meiden ihn
    const fair=-W.fai*z.FAI*Math.min(2,l.meute)-(l.wankt?W.faiWankt*z.FAI:0);                  // faire stuerzen sich nicht zu dritt auf einen, unfaire gern
    const fuehrt=l.gerufen?W.fue*(0.6+0.4*Math.max(0,(z.TEA+z.PRO)/2)):0;                      // "Auf den da!"
    return {u:ehrgeiz+rampe+fair+fuehrt, teile:{ehrgeiz, rampe, fair, fuehrt}};
  }
  // ABDREHEN: Faktor auf die Schwelle, ab der man sich zurueckzieht (>1 = frueher). Nervoese frueher; Treue bleiben bei ihren Leuten, Ehrgeizige noch etwas laenger.
  function chaNeunRueckzug(u,kamerad){
    const e=chaNeunStand.get(u); if(!e)return 1;
    const z=e.z, R=CHN.rueckzug;
    return (1-R.ner*z.NER)*(kamerad?1-R.loy*Math.max(0,z.LOY):1)*(1-R.ehr*Math.max(0,z.EHR));
  }
  // ZOEGERN: nervoese Figuren unter Druck verlieren manchmal einen Zug (Schwaeche).
  function chaNeunZoegert(u,t,druck,wurf){
    const e=chaNeunStand.get(u); if(!e||!druck||t<=e.zoegerBis||e.z.NER>-CHN.auffaellig)return false;
    if(wurf>=CHN.zoegern.p*-e.z.NER)return false;
    e.zoegerBis=t+CHN.zoegern.pause; e.stehtTakt=t; return true;
  }
  // PRAHLEN: Rampenlicht-Typen lassen sich nach einem Ausschalten feiern und setzen den naechsten Zug aus (Profis eher nicht).
  function chaNeunPose(u,t,wurf){
    const e=chaNeunStand.get(u); if(!e||e.z.RAM<CHN.auffaellig||t<=e.poseBis)return false;
    if(wurf>=CHN.pose.p*e.z.RAM*(1-0.5*Math.max(0,e.z.PRO)))return false;
    e.stehtTakt=t+1; e.poseBis=t+CHN.pose.pause; return true;
  }
  const chaNeunSteht=(u,t)=>{ const e=chaNeunStand.get(u); return !!e&&e.stehtTakt===t; };
  // DECKEN: Treue werfen sich eher dazwischen, erst recht fuer Freunde.
  function chaNeunSchutz(u,freund){ const e=chaNeunStand.get(u); if(!e)return 1; const l=e.z.LOY; return Math.max(0.4,1+CHN.schutz.loy*l+(freund?CHN.schutz.freund*Math.max(0,l):0)); }
  // DRECK: Zuschlag auf die Foul-Neigung (Fairness vor allem).
  function chaNeunDreck(u){ const e=chaNeunStand.get(u); if(!e)return 0; const D=CHN.dreck; return -D.fai*e.z.FAI+D.agg*e.z.AGG-D.pro*e.z.PRO; }
  // MELDUNG fuer die Anzeige: je Figur und Anlass einmal je Spiel, hoechstens alle `melden` Takte (ausser `immer`: was einen Zug kostet, sieht man jedes Mal).
  function chaNeunMelden(ereignisse,u,wer,art,t,ziel,immer){
    const e=chaNeunStand.get(u); if(!e)return;
    if(!immer){ if(e.gemeldet.has(art)||t-chaNeunLetzte<CHN.melden)return; e.gemeldet.add(art); chaNeunLetzte=t; }
    ereignisse.push({typ:"wesen", wer, art, ...(ziel!=null?{ziel}:{})});
  }
