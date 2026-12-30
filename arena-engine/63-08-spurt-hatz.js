  // ===================================================================================
  // DIE HATZ — FORMAT 2 FUER SPURT (08.11., docs/design/spurt-format-die-hatz-08-11.md).
  //
  // ZEICHENFRAGE AUS DEM ENTWURF, HIER ENTSCHIEDEN: Rundkurs bleibt eine THEMATISCHE
  // Umdeutung, das Bahn-Chassis bleibt linear. `istOval()` (s. dort, "!!BA().staffel")
  // zeichnet zwar schon einen Rundkurs, ist aber fest an die Staffel verdrahtet -- genau
  // ZWEI Bahnen fuer zwei MANNSCHAFTEN (ovalPunkt() liest `OVAL_SPUR0+u.bahnZ`, bahnZ nur
  // 0/1). Zwoelf EINZELNE Laeufer auf einem echten Rundkurs zu zeigen (eigene Spurzuteilung,
  // Ueberrunden, Start/Ziel-Geometrie fuer zwoelf statt zwei) ist ein eigenes Zeichenprojekt,
  // kein Format-Fundament. Der "Rundkurs" bleibt deshalb eine THEMATISCHE Umdeutung: der
  // Fegearm jagt auf der GERADEN Bahn von hinten nach vorn, "eine Runde" ist eine Welle.
  //
  // ABLAUF. Wellen zu je HATZ_WELLEN_DAUER Sim-Sekunden (Entwurf: ~12), dazwischen
  // HATZ_NEUORDNUNG_DAUER Sekunden Neuordnung (keine Ausdauer-Belohnung ueber Wellen
  // hinweg -- stamina ist mit 4 das schwaechste Matrixgewicht, s. CLAUDE.md). Jede Welle
  // bewertet alle noch aktiven Laeufer mit `hatzWelleScore()` und entfernt die beiden mit
  // der schwaechsten Note -- AUSSER der letzten Welle (<=4 noch aktiv): die bewertet ALLE
  // Verbliebenen auf einen Schlag, die unteren zwei werden Rang 3/4, die oberen zwei direkt
  // Rang 1/2 (der "Sprint der verbliebenen zwei um Platz 1" aus dem Entwurf -- eine Welle
  // entscheidet beides, keine sechste Phase).
  //
  // SUB-SKILLS: ausschliesslich das bestehende Spurt-Rezept (BAHN_ART.spurt.rezept, s.
  // "DIE SIEBEN ROLLEN" am Kopf von BAHN_ART) -- ANTRITT/TECHNIK/WENDIGKEIT/WUCHT/ROBUST/
  // STEHEN/ENDTEMPO werden NICHT neu gewichtet (die Matrix ist gesperrt, CLAUDE.md), nur
  // anders KOMBINIERT: ANTRITT in jeder Welle ausser der letzten ("jede Welle ein
  // Neustart"), ENDTEMPO nur in der letzten. HATZ_W/HATZ_RAUSCHEN sind das einzige freie
  // Rad dieser Kalibrierung -- Kalibrierweg (Startwerte, Messwerte, Korrekturen) steht in
  // docs/design/spurt-format-die-hatz-08-11.md.
  //
  // `u.fertig` TRAEGT HIER DEN RANG, NICHT EINE ZEIT. MOTOREN["spurt"].wert() (der
  // generische Bahn-Zweig, unveraendert) sortiert nach `bahnZeit(u)=u.fertig-(u.startT||0)`
  // aufsteigend und vergibt -(Platz) -- fuer Spurt ist `u.startT` immer 0 (kein
  // `art.startAbstand`), also bahnZeit(u)===u.fertig. Weil `baueHatz()` JEDEM Laeufer einen
  // EINDEUTIGEN Rang 1..N zuweist (`u.hatzRang`) und `stepSpurtHatz()` genau diesen Rang
  // als `u.fertig` eintraegt, reproduziert der bestehende, unveraenderte Zweig exakt die
  // Ausscheidereihenfolge -- kein eigener wert()-Zweig fuer "hatz" noetig.
  // SPIELZEIT-REGEL (30.11.): Wellendauer und Neuordnung kommen aus der Regel dieses Rennens (alt 12 / 3, kurz 11 / 2,5); `HATZ_SPANNE` ist der
  // Streckenanteil, den das ganze Rennen abdeckt (0,92 in beiden Regeln: das Ziel wird auch im kuerzeren Rennen erreicht, Kamera und Zielbogen
  // bleiben stehen). Die Figuren ruecken in der Hatz wellenweise vor (kosmetisch, `u.pos`); die Anzeigegeschwindigkeit liegt weit unter Laufgeschwindigkeit
  // und wird mit der kuerzeren Regel etwa verdreifacht, bleibt aber ein langsames Vorruecken, kein Lauf (Messung s. Doku, Abschnitt Hatz).
  let HATZ_WELLEN_DAUER=12, HATZ_NEUORDNUNG_DAUER=3, HATZ_SPANNE=0.92, HATZ_RAUSCH_REGEL=null, HATZ_W_REGEL=null;
  // NUR ANZEIGE (29.12., gelesen von 65-03): die Note je Laeufer in jeder Welle, damit die Aufstellung am Fallgitter der Rechnung folgt. Modulweit statt am Laeufer, ohne rr().
  const hatzNoten=new Map();
  // KOMBINATIONSGEWICHTE (Kalibrierweg: docs/design/spurt-format-die-hatz-08-11.md).
  // ZWEI KOMBINATIONS-PROFILE, nicht eines: eine fruehe Welle entscheidet nur 2 von N
  // Raengen (Gedraenge, viel Chaos/Rauschen passt dazu) -- die letzte Welle entscheidet
  // Rang 1-4 auf einen Schlag und soll dabei hoeren lassen, WER wirklich besser ist (wenig
  // Rauschen, mehr ENDTEMPO/STEHEN statt ANTRITT/WUCHT). Kalibrierweg im Design-Dokument.
  const HATZ_W={haupt:0.36, technik:0.16, wendig:0.06, wucht:0.08, robust:0.20, stehen:0.14};
  const HATZ_W_FINALE={haupt:0.52, technik:0.10, wendig:0.00, wucht:0.00, robust:0.12, stehen:0.26};
  // MUTIERBAR NUR UEBER window.__arena.hatzGewichte({...}) (s. dort) -- Objekte statt
  // simplen `const`s, damit die Kalibrierungs-Schnittstelle sie innerhalb einer Sitzung
  // aendern kann, ohne die Seite neu zu laden.
  const HATZ_RAUSCHEN_AKTUELL={nichtFinale:0.25, finale:0.02};
  // FUENF UNABHAENGIGE WUERFE STATT EINEM (Kalibrierweg, s. Design-Dokument): eine Welle hat
  // laut Entwurf "zwei Huerden, ein Rempel-Fenster" -- EIN einzelner verrauschter
  // Gesamt-Score (ein rr()-Wurf) machte das Messergebnis instabil (Pp schwankte zwischen 20
  // und 37 je nach Laufzahl, s. PR-Beschreibung): bei nur einem Wurf entscheidet eine
  // einzelne ungluecklich gezogene Zahl ueber die ganze Welle, und WELCHES Attribut davon
  // profitiert, haengt empfindlich von der genauen Gewichtsmischung ab. Fuenf separat
  // gewuerfelte Teilereignisse (Antritt/Endtempo, zwei Huerden, Rempel-Fenster, Stehen)
  // glaetten das genauso, wie die sieben Huerden/hundert Ticks des klassischen Formats es
  // tun -- derselbe Grund, aus dem CLASSISCH ueberhaupt stabil misst.
  function hatzWelleScore(u,finale){
    const W=finale?HATZ_W_FINALE:(HATZ_W_REGEL||HATZ_W);
    const rauschen=finale?HATZ_RAUSCHEN_AKTUELL.finale:(HATZ_RAUSCH_REGEL!=null?HATZ_RAUSCH_REGEL:HATZ_RAUSCHEN_AKTUELL.nichtFinale);
    const wurf=(basis)=>basis*(1+(rr()-0.5)*2*rauschen);
    // ENDTEMPO-ANTEIL DER ZWISCHENWELLE (06.12., docs/design/spurt-mischung-pp-06-12.md): mit `W.endtempo` (nur Regel "kurz") ist der
    // Hauptwert der Zwischenwelle eine Mischung aus Antritt und Endtempo statt reinem Antritt -- sonst trug power ueber ANTRITT zu viel
    // und will/stamina (nur ueber ENDTEMPO) zu wenig. Ohne das Feld (Regel "alt", Kalibrierschnittstelle) bit-gleich wie vorher.
    const haupt=finale?(u.ENDTEMPO||0):(W.endtempo?(1-W.endtempo)*(u.ANTRITT||0)+W.endtempo*(u.ENDTEMPO||0):(u.ANTRITT||0));
    // SECHS UNABHAENGIGE WUERFE statt einem gemeinsamen (Kalibrierweg, s. Design-Dokument):
    // je einer fuer Antritt/Endtempo, die zwei Huerden (Technik/Wendigkeit), den Rempler
    // (Wucht), das Wegstecken (Robust) und das Stehen -- dieselbe Glaettung, die das
    // klassische Format ueber Dutzende Ticks/sieben Huerden ohnehin bekommt.
    return wurf(haupt*W.haupt) + wurf((u.TECHNIK||0)*W.technik) + wurf((u.WENDIGKEIT||0)*W.wendig)
         + wurf((u.WUCHT||0)*W.wucht) + wurf((u.ROBUST||0)*W.robust) + wurf((u.STEHEN||0)*W.stehen);
  }
  function baueHatz(){
    const SZ=spielzeitRegel();
    HATZ_WELLEN_DAUER=SZ.hatzWellenDauer; HATZ_NEUORDNUNG_DAUER=SZ.hatzNeuordnung; HATZ_SPANNE=0.92; HATZ_RAUSCH_REGEL=SZ.hatzRauschen!=null?SZ.hatzRauschen:null; HATZ_W_REGEL=SZ.hatzW||null;
    let aktiv=[...LAEUFER], naechsterRang=aktiv.length, welleIdx=0, letzteBleibt=null, t=0;
    HATZ_WELLEN=[]; hatzNoten.clear();
    while(aktiv.length>2){
      const finale=aktiv.length<=4;
      const bewertet=aktiv.map(u=>({u,score:hatzWelleScore(u,finale)})).sort((a,b)=>a.score-b.score);
      hatzNoten.set(welleIdx,new Map(bewertet.map(x=>[x.u.id,x.score])));
      // SPIELZEIT "kurz": die (einzige) Zwischenwelle scheidet alle bis auf vier aus statt je zwei.
      const rausN=finale?(aktiv.length-2):(SZ.hatzZwischenwellen>0?aktiv.length-4:Math.min(2,aktiv.length-2));
      const raus=bewertet.slice(0,rausN), bleibt=bewertet.slice(rausN);
      // Innerhalb der Rausgruppe: der schwaechste (Index 0, Note am niedrigsten) bekommt den
      // schlechtesten noch freien Rang.
      // SPIELZEIT "kurz": die Rausgruppe kann viele Laeufer umfassen (alle bis auf vier); der Schwaechste (Index 0) bekommt den schlechtesten Rang.
      // Die alte Regel (hoechstens zwei) vergibt sie umgekehrt und bleibt Zeichen fuer Zeichen so (Fingerabdruck SPIELZEIT-ALT).
      if(SZ.hatzZwischenwellen>0){ for(let i=0;i<raus.length;i++)raus[i].u.hatzRang=naechsterRang--; }
      else for(let i=0;i<raus.length;i++)raus[raus.length-1-i].u.hatzRang=naechsterRang--;
      t+=HATZ_WELLEN_DAUER;
      HATZ_WELLEN.push({welle:welleIdx, finale, ende:t, rausIds:raus.map(x=>x.u.id), revealed:false});
      aktiv=bleibt.map(x=>x.u); letzteBleibt=bleibt;
      if(!finale)t+=HATZ_NEUORDNUNG_DAUER;
      welleIdx++;
    }
    if(!HATZ_WELLEN.length)HATZ_WELLEN.push({welle:0, finale:true, ende:HATZ_WELLEN_DAUER, rausIds:[], revealed:false});
    // Die letzten (<=2) Laeufer: Reihenfolge aus der zuletzt berechneten Wellen-Note oben
    // ("letzteBleibt") -- oder, falls das Feld mit <=2 Laeufern startet (sehr kleine
    // Ersatzaufstellung, Edge-Case), eine letzte eigene Bewertung.
    const rest=(letzteBleibt?letzteBleibt.filter(x=>aktiv.includes(x.u))
      :aktiv.map(u=>({u,score:hatzWelleScore(u,true)}))).sort((a,b)=>a.score-b.score);
    if(SZ.hatzZwischenwellen>0){ for(let i=0;i<rest.length;i++)rest[i].u.hatzRang=naechsterRang--; }
    else for(let i=0;i<rest.length;i++)rest[rest.length-1-i].u.hatzRang=naechsterRang--;
    for(const u of LAEUFER)if(u.hatzRang==null)u.hatzRang=naechsterRang--; // Sicherheitsnetz
  }
  function hatzAktuelleWelle(){
    if(!HATZ_WELLEN)return null;
    return HATZ_WELLEN.find(w=>!w.revealed)||HATZ_WELLEN[HATZ_WELLEN.length-1]||null;
  }
  function stepSpurtHatz(dt){
    if(done)return;
    rennT+=dt;
    const letzte=HATZ_WELLEN[HATZ_WELLEN.length-1];
    for(const w of HATZ_WELLEN){
      if(w.revealed||rennT<w.ende)continue;
      w.revealed=true;
      for(const id of w.rausIds){
        const u=LAEUFER.find(x=>x.id===id); if(!u)continue;
        // `u.fertig`=Rang (s. Kopfkommentar), `u.raus`/`u.stolper` sind reine Anzeige --
        // dieselbe Dimm-/"liegt"-Behandlung, die Takeshi's Castle/ein Hürdensturz schon
        // bekommen (s. zeichneSpurt, "AUSGESCHIEDEN"/`down:u.stolper>0`). Niemand faellt
        // hier generisch nach vorn/hinten um (CLAUDE.md, PixelLab-Tod-Animationen): die
        // vom Fegearm Erwischten liegen sichtbar auf der Bahn, dieselbe Pose wie ein
        // Huerdensturz -- nicht die 0815-Umkipp-Variante, die der Abschnitt ausschliesst.
        u.fertig=u.hatzRang; u.raus=true; u.stolper=Math.max(u.stolper||0,1);
        rennFertig.push(u);
      }
      if(w===letzte){
        const rest=LAEUFER.filter(x=>x.fertig==null).sort((a,b)=>(a.hatzRang||99)-(b.hatzRang||99));
        for(const u of rest){ u.fertig=u.hatzRang; rennFertig.push(u); }
      }
    }
    // KOSMETISCHE POSITIONS-ANIMATION (reine Anzeige -- schreibt nur `u.pos`, nie
    // `u.fertig`/rr()/MOTOREN["spurt"].wert()). Ausgeschiedene bleiben stehen, wo der Arm
    // sie erwischt hat.
    const gesamtWellen=HATZ_WELLEN.length;
    for(const u of LAEUFER){
      if(u.raus)continue;
      const w=hatzAktuelleWelle();
      const localStart=w?w.ende-HATZ_WELLEN_DAUER:0;
      const frac=w?Math.max(0,Math.min(1,(rennT-localStart)/HATZ_WELLEN_DAUER)):1;
      const basis=w?(w.welle+frac)/gesamtWellen:1;
      const jitter=((u.id*53)%37)/37*0.015;
      u.pos=Math.max(0,Math.min(0.97, basis*HATZ_SPANNE+jitter));
      u.bahn=u.bahnZ;
    }
    if(rennT>=letzte.ende+0.05||rennFertig.length>=LAEUFER.length)done=true;
  }
  // SWEEP-ARM/BEDROHUNGS-OVERLAY (reine Zeichnung, kein rr()-Aufruf, kein Einfluss auf
  // u.pos/wert()/rho). Seit 17.11. zeichnet das bezahlte PixelLab-Bild
  // `falle_fegearm` den Arm (s. unten); der prozedurale Balken ist nur noch Rueckfall -- derselbe Balken, mit dem das Bahn-Chassis auch sonst Zustand
  // zeichnet (Hot-Seat-Podest, Ziellinie), damit kein Asset-Generierungsprojekt an einem
  // Format-Fundament haengt.
  function zeichneHatzUeberlagerung(){
    const w=hatzAktuelleWelle(); if(!w)return;
    const localStart=w.ende-HATZ_WELLEN_DAUER;
    const frac=Math.max(0,Math.min(1,(rennT-localStart)/HATZ_WELLEN_DAUER));
    // ETWAS HINTER DEM NACHZUEGLER, NIE AUF GLEICHER HOEHE (sonst verschwindet der duenne
    // Balken optisch unter den Laeufer-Sprites, die ERST NACH diesem Aufruf gezeichnet
    // werden, s. Kopfkommentar/PR-Beschreibung "Screenshot-Beleg"): der Arm bleibt 0,05
    // Streckenanteile HINTER der Welle, bis er sie im letzten Fuenftel der Welle einholt.
    const n=Math.max(1,BAHNEN_N());
    const y0=bahnY(0)-26, y1=bahnY(n-1)+26;
    const welleZielPos=Math.min(0.95,((w.welle+1)/Math.max(1,HATZ_WELLEN.length))*HATZ_SPANNE);
    const armPos=Math.max(0,welleZielPos-0.06+frac*0.06);
    const xPos=camX(armPos);
    ctx.save();
    if(aDa("falle_fegearm") && Math.max(1,y1-y0)>=(18+41)){
      // NUR-PIXELLAB-AUDIT 17.11.: der Arm ist das bezahlte PixelLab-Bild `falle_fegearm` (84x24,
      // liegend: Drehpfosten links, Warnstreifen-Ausleger, Pralltopf rechts) statt des roten
      // Balkens. Um 90 Grad gedreht haengt der Pfosten oben ueber Bahn 1, der Topf unten unter der
      // letzten Bahn; dazwischen wird der Warnstreifen-Abschnitt (x 18..31, zwei Streifenperioden)
      // gekachelt, damit der Arm jede Bahnzahl ueberspannt, ohne das Pixelraster zu ziehen. Die
      // Dringlichkeit (Alpha waechst mit frac) bleibt als roter Schein hinter dem Arm.
      // Doppelte Pixelgroesse (Z=2, ganzzahlig): bei 1x war der Ausleger nur ~8 px breit und las
      // sich schwaecher als der alte 18-px-Balken.
      const L=Math.max(1,y1-y0), img=aBild.falle_fegearm, KOPF=18, MUSTER=14, FUSS=41;
      // Z ganzzahlig: 2 wenn Kopf+Fuss (118 px) in die Bahnhoehe passen, sonst 1 (59 px); darunter
      // (sehr wenige Bahnen) greift der alte Balken im else-Zweig -- der Arm ragt nie unter die letzte Bahn.
      const Z=L>=(KOPF+FUSS)*2?2:1;
      ctx.fillStyle="rgba(200,20,20,"+(0.18+0.42*frac*frac).toFixed(3)+")";
      ctx.fillRect(xPos-18,y0,36,L);
      ctx.save(); ctx.translate(Math.round(xPos),Math.round(y0)); ctx.rotate(Math.PI/2);
      ctx.imageSmoothingEnabled=false;
      const mitte=Math.max(0,L-(KOPF+FUSS)*Z);
      ctx.drawImage(img,0,0,KOPF,24,0,-12*Z,KOPF*Z,24*Z);
      for(let d=0;d<mitte;d+=MUSTER*Z){ const s=Math.min(MUSTER*Z,mitte-d); ctx.drawImage(img,18,0,s/Z,24,KOPF*Z+d,-12*Z,s,24*Z); }
      ctx.drawImage(img,43,0,FUSS,24,KOPF*Z+mitte,-12*Z,FUSS*Z,24*Z);
      ctx.restore();
    } else {
      ctx.fillStyle="rgba(200,20,20,"+(0.30+0.45*frac*frac).toFixed(3)+")";
      ctx.fillRect(xPos-9,y0,18,Math.max(1,y1-y0));
      ctx.strokeStyle="rgba(255,220,60,0.9)"; ctx.lineWidth=2;
      ctx.strokeRect(xPos-9,y0,18,Math.max(1,y1-y0));
    }
    ctx.fillStyle="#fff"; ctx.font="bold 13px sans-serif"; ctx.textAlign="center";
    // QA 16.11. (Fix-Paket C): y0-8 (~51px) liegt unter dem Spiel-Anzeige-Balken; unterhalb der
    // Stationsetiketten (hudBandUnten()+9, Statistikzeile +18) in der naechsten freien Zeile.
    ctx.fillText(w.finale?"ENDSPURT":"FEGEARM",xPos,Math.max(y0-8,hudBandUnten()+30));
    ctx.restore();
  }

