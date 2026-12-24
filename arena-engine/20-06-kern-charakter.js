  // ==================== CHARAKTER UND ANWEISUNGEN (23.12., Aufgabe 2.4): WAS DER MANAGER SAGT, UND OB DIE FIGUR HOERT ====================
  // Regel: docs/regeln/charakter-anweisungen.md. Zahlen und Woerter stehen NUR hier, keine Disziplin erfindet eigene.
  // VIER ANWEISUNGEN: angriff (Angreifen), halten (Stellung halten), schutz (Mitspieler schuetzen), jagd (einen Gegner jagen). Ohne Wahl des Managers setzt die KI bzw. der Standard eine passende (chaStandard).
  // DATEN: `spieler.cw` = {TEA,PRO,AGG} (1..100, aus lib/persoenlichkeit, `arena-kader-adapter.ts`, nur unter dem Stempel); die Wahl des Managers steht in `place[name].anweisung`.
  // FOLGEN: eigensinnige (wenig Teamgeist, wenig Professionalitaet) tun eher ihr Ding. Die Chance ist eine weiche Kurve ohne Deckel, gewuerfelt wird einmal je Spiel aus der Spielsaat (kein rr()).
  // WIRKUNG: nur Gewichte auf Entscheidungen, die ohnehin fallen (Zielwahl, heilen/schuetzen, Angriff, Mitgehen, Helfen). Nie neue Naehe, nie ein neues Ereignis. Ohne Stempel ist jeder Faktor 1 und jeder Zuschlag 0.
  const CHA=Object.freeze({
    anweisungen:Object.freeze(["angriff","halten","schutz","jagd"]),
    wort:Object.freeze({angriff:"Angreifen", halten:"Stellung halten", schutz:"Mitspieler schützen", jagd:"Gegner jagen"}),
    ruf:"Ich mach mein Ding!",
    // Neigungs-Faktoren (nur wenn die Figur folgt). angreifen/schuetzen/heilen: Unterstuetzung (TDM); luecke/jagen: Einsatz; rueckzug: Schwelle, ab der man abdreht; angriff/mitgehen: Rundfahrt.
    faktor:Object.freeze({
      angriff:Object.freeze({angreifen:1.35, schuetzen:0.55, heilen:1.0, luecke:0.8, jagen:1.15, rueckzug:0.7, angriff:1.45, mitgehen:1.2, hilfe:-0.08}),
      halten:Object.freeze({angreifen:0.9, schuetzen:1.15, heilen:1.05, luecke:1.45, jagen:0.35, rueckzug:1.0, angriff:0.45, mitgehen:1.25, hilfe:0.05}),
      schutz:Object.freeze({angreifen:0.85, schuetzen:1.7, heilen:1.25, luecke:1.2, jagen:0.5, rueckzug:1.0, angriff:0.6, mitgehen:1.0, hilfe:0.25}),
      jagd:Object.freeze({angreifen:1.1, schuetzen:0.6, heilen:1.0, luecke:0.7, jagen:1.5, rueckzug:0.85, angriff:1.0, mitgehen:1.0, hilfe:-0.05})
    }),
    // Zielwahl (TDM), Zuschlaege auf die Abwaegung: angriff = der Naechste, halten = nicht weglaufen (ferne Ziele zaehlen weniger), schutz = wer Mitspieler angeht, jagd = die Beute.
    ziel:Object.freeze({angriffNah:0.45, haltenFern:0.8, haltenNah:0.15, schutzAngreifer:0.7, jagdBeute:1.3}),
    folge:Object.freeze({grund:1.3, teamgeist:14, profi:28}),   // p = 1/(1+e^-(grund+(TEA-50)/teamgeist+(PRO-50)/profi))
    wesen:Object.freeze({angriffAgg:250, schutzTea:220, stossAgg:220})   // Charakter allein: Faktor 1+(Wert-50)/x
  });
  function chaAn(){ const f=(typeof echterKader!=="undefined")&&echterKader&&echterKader.formatByDisciplineId; return !!f&&f.charakter==="neu"; }
  function chaWert(p,k){ const v=p&&p.cw?p.cw[k]:null; return typeof v==="number"&&isFinite(v)?v:50; }
  function chaFolgtChance(p){ const F=CHA.folge, s=F.grund+(chaWert(p,"TEA")-50)/F.teamgeist+(chaWert(p,"PRO")-50)/F.profi; return 1/(1+Math.exp(-s)); }
  const chaGueltig=(a)=>CHA.anweisungen.includes(a)?a:null;
  // Standard (KI und „Automatisch“): aus Rolle und Persoenlichkeit, `art` = Kampf-Rolle oder null.
  function chaStandard(art,pers){
    if(art==="heiler")return "schutz";
    if(art==="assassine")return "jagd";
    if(pers==="beschuetzer")return "schutz";
    if(pers==="bollwerk")return "halten";
    if(pers==="draufgaenger"||pers==="duellant")return "angriff";
    if(pers==="schleicher")return "jagd";
    if(art==="fern")return "halten";
    return "halten";
  }
  const CHA_ZWECK=44;   // Wurf-Schluessel "hoert die Figur?" (neben KZW_ZWECK 40 bis 43)
  // JAGD-BEUTE: wer jagt, nimmt zuerst den eigenen Rivalen gegenueber, sonst den staerksten noch freien Gegner (nicht alle auf denselben).
  function chaBeute(leute,seite,staerke,haltung){
    const vergeben=new Set();
    for(const u of leute){
      const e=chaStand.get(u); if(!e||e.an!=="jagd")continue;
      const feinde=leute.filter(o=>seite(o)!==seite(u)); if(!feinde.length)continue;
      const rivalen=feinde.filter(o=>haltung(u,o)<0).sort((a,b)=>haltung(u,a)-haltung(u,b)||staerke(b)-staerke(a));
      const frei=feinde.filter(o=>!vergeben.has(o)).sort((a,b)=>staerke(b)-staerke(a));
      e.beute=rivalen[0]||frei[0]||feinde.slice().sort((a,b)=>staerke(b)-staerke(a))[0];
      vergeben.add(e.beute);
    }
  }
  // Zustand je Kaempfer/Laeufer (nie am Objekt): {an, folgt, vonManager, beute, gerufen}
  const chaStand=new WeakMap();
  function chaSetzen(u,p,wahl,art,pers,wurf){
    const gewaehlt=chaGueltig(wahl), an=gewaehlt||chaStandard(art,pers);
    const e={an, folgt:wurf<chaFolgtChance(p), vonManager:!!gewaehlt, beute:null, gerufen:false, tea:chaWert(p,"TEA"), agg:chaWert(p,"AGG")};
    chaStand.set(u,e); return e;
  }
  const chaVon=(u)=>chaStand.get(u)||null;
  const chaFolgt=(u,an)=>{ const e=chaStand.get(u); return !!e&&e.folgt&&e.an===an; };
  // Faktor fuer eine Entscheidung (Name aus CHA.faktor); Charakter allein (Aggressivitaet, Teamgeist) wirkt auch bei Eigensinn.
  function chaNeig(u,was){
    const e=chaStand.get(u); if(!e)return 1;
    let f=e.folgt?(CHA.faktor[e.an][was]||1):1;
    if(was==="angreifen"||was==="angriff")f*=1+(e.agg-50)/CHA.wesen.angriffAgg;
    else if(was==="schuetzen"||was==="heilen")f*=1+(e.tea-50)/CHA.wesen.schutzTea;
    return f;
  }
  // Zuschlag zur Hilfe-Chance (Rundfahrt, Anschieben/Hochziehen)
  function chaHilfe(u){ const e=chaStand.get(u); if(!e)return 0; return (e.folgt?CHA.faktor[e.an].hilfe:0)+(e.tea-50)/900; }
  // Faktor auf die Rempel-Chance: Aggressivitaet, und wer jagt, rempelt seine Beute eher
  function chaStoss(u,ziel){ const e=chaStand.get(u); if(!e)return 1; let f=1+(e.agg-50)/CHA.wesen.stossAgg; if(e.folgt&&e.an==="jagd"&&e.beute===ziel)f*=1.5; return f; }
  // Name -> Zahl fuer den Wurf (Laeufer haben keine feste Kaempfer-Nummer)
  function chaNamenZahl(n){ let h=0; const s=String(n||""); for(let i=0;i<s.length;i++)h=(Math.imul(h,31)+s.charCodeAt(i))|0; return h; }
