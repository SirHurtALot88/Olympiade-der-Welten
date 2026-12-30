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
      // SPIELZEIT "kurz": die (einzige) Zwischenwelle scheidet alle bis auf vier aus statt je zwei.
      const rausN=finale?(aktiv.length-2):(SZ.hatzZwischenwellen>0?aktiv.length-4:Math.min(2,aktiv.length-2));
      // DRAENGELN MIT WIRKUNG (30.12., Stempel spurtDraengeln): gerechnete Aufstellung der Welle, Rangeleien unter Nachbarn mit Abzug auf die Note.
      const hdr=spurtDrgAktiv()?hdrWelle(welleIdx,aktiv,bewertet,aktiv.length-rausN):null;
      hatzNoten.set(welleIdx,new Map(bewertet.map(x=>[x.u.id,x.score])));
      const raus=bewertet.slice(0,rausN), bleibt=bewertet.slice(rausN);
      // Innerhalb der Rausgruppe: der schwaechste (Index 0, Note am niedrigsten) bekommt den
      // schlechtesten noch freien Rang.
      // SPIELZEIT "kurz": die Rausgruppe kann viele Laeufer umfassen (alle bis auf vier); der Schwaechste (Index 0) bekommt den schlechtesten Rang.
      // Die alte Regel (hoechstens zwei) vergibt sie umgekehrt und bleibt Zeichen fuer Zeichen so (Fingerabdruck SPIELZEIT-ALT).
      if(SZ.hatzZwischenwellen>0){ for(let i=0;i<raus.length;i++)raus[i].u.hatzRang=naechsterRang--; }
      else for(let i=0;i<raus.length;i++)raus[raus.length-1-i].u.hatzRang=naechsterRang--;
      t+=HATZ_WELLEN_DAUER;
      HATZ_WELLEN.push({welle:welleIdx, finale, ende:t, rausIds:raus.map(x=>x.u.id), revealed:false, hdr});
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
  // ===================================================================================
  // DIE HATZ, DRAENGELN MIT WIRKUNG (30.12., Chris: "man muss nicht auf seiner startlane bleiben sondern kann auch draengeln und rangeln"),
  // Stempel spurtDraengeln (lib/resolve/spurt-draengeln.ts), nur neue Spiele. BILD = WERTUNG: je Welle eine GERECHNETE AUFSTELLUNG (Platz nach der
  // vorlaeufigen Wellen-Note, vier Reihen quer), gerauft wird nur unter Gegnern, die darin hoechstens SPURT_NAEHE.maxM auseinander sind. Die Folge
  // geht von der Wellen-Note ab; wer wie viel verliert, faellt im Bild sichtbar zurueck. Die Anzeige (65-03) zeichnet genau diese Lage. Zufall nur
  // aus dem eigenen Strom, die Noten-Wuerfe (rr) bleiben unveraendert. Laengen in Metern, p = Anteil der Welle (0..1), quer relativ zur Bahnmitte.
  const HDR=Object.freeze({reihe:0.7, spur:0.8, auf:0.2, ab:0.22, bis:0.72, ab2:0.24, bis2:0.55, fertigAb:0.8, fertigIn:0.17, lust:0.9, pause:0.12, dauer:0.03, kraft:0.006,
    // Folge je Ausgang: Abzug auf die Note (opfer/selbst) und Rueckfall im Bild in Metern
    folge:Object.freeze({abgedraengt:{opfer:0.04, om:0.7}, strauchelt:{opfer:0.08, om:1.2}, foul:{opfer:0.015, om:0.3, selbst:0.1, sm:1.0},
      haelt:{selbst:0.02, sm:0.4}, leer:{selbst:0.015, sm:0.3}})});
  const hdrGlatt=(a)=>{ const t=Math.max(0,Math.min(1,a)); return t*t*(3-2*t); };
  // Versatz zum Fallgitter am Wellenende nach dem Platz in der Welle (0 = bester): wer durchkommt liegt davor, wer rausfliegt dahinter.
  const hatzOff=(rang,durchN,feldN)=>rang<durchN?4.8-rang*(3.2/Math.max(1,durchN-1)):-1.3-(rang-durchN)*(4.7/Math.max(1,feldN-durchN-1));
  const hdrAnteil=(p)=>0.85*p+0.15*p*p*(3-2*p);
  const hdrImGange=(d,p)=>p>=d.p&&p<d.p+HDR.dauer;
  // Lage eines Laeufers in Welle W zum Anteil p: x = Meter relativ zum gemeinsamen Vortrieb, q = Meter quer.
  function hdrLage(W,id,p){
    const e=W.je.get(id); if(!e)return null;
    const f=hdrAnteil(p), bleibt=e.r0*(1-f);
    let dip=0, q=e.q0+(e.slot-e.q0)*hdrGlatt(p/HDR.auf), neig=0, rempelt=null;
    for(const d of W.duelle){
      if(d.id!==id&&d.ziel!==id)continue;
      const ich=d.id===id, m=ich?d.sm:d.om;
      if(m)dip+=m*hdrGlatt((p-d.p-HDR.dauer/2)/0.04);
      if(hdrImGange(d,p)){
        // Schulterduell: die beiden gehen aufeinander zu (bis auf halben Abstand) und neigen sich zueinander
        const k=Math.sin(Math.PI*(p-d.p)/HDR.dauer), a=W.je.get(d.id), b=W.je.get(d.ziel), sg=(ich?1:-1)*(a.slot>=b.slot?1:-1);
        q-=sg*k*Math.max(0,Math.abs(a.slot-b.slot)-0.55)/2; neig=sg*0.2*k;
        rempelt={id:ich?d.ziel:d.id, bis:d.p+HDR.dauer, weicht:ich?d.weicht:!d.weicht};
      }
    }
    const A=bleibt+e.offA*p-dip, B=bleibt+e.offB*p, s=hdrGlatt((p-HDR.fertigAb)/HDR.fertigIn);
    return {x:A+(B-A)*s, q, neig, duell:rempelt};
  }
  // Eine Welle aufstellen und ausraufen. `bewertet` (aufsteigend nach Note) wird mit den Abzuegen neu sortiert.
  function hdrWelle(k,aktiv,bewertet,durchN){
    let R=k?spurtDrgRennen.get(LAEUFER):null;
    if(!R){ R={s:(seed^0x48445231)>>>0, log:[], z:new WeakMap(), vorher:new Map(), faellig:[]}; spurtDrgRennen.set(LAEUFER,R); }
    const n=aktiv.length, W={je:new Map(), duelle:[]}, beste=[...bewertet].reverse();
    beste.forEach((x,i)=>{
      const u=x.u, alt=R.vorher.get(u.id), off=hatzOff(i,durchN,n);
      W.je.set(u.id,{r0:alt?alt.off:0, q0:alt?alt.q:(u.bahnZ+0.5-LAEUFER.length/2)*HDR.spur, offA:off, offB:off, slot:(((i+k)%4)-1.5)*HDR.reihe});
    });
    const S=n+2, hoechstens=Math.floor(n/2)+1, dran=new Map(), abzug=new Map();
    // wer schon eine Folge davongetragen oder angerichtet hat, ist fuer diese Welle durch; wer nur gerangelt hat, darf mit Abstand noch einmal
    const frei=(id,p)=>{ const d=dran.get(id); return !d||(d.leer&&p-d.p>=HDR.pause); };
    // ab der zweiten Welle laufen die Uebriggebliebenen erst spaet wieder beieinander (sie starten mit ihren Abstaenden vom Gitter)
    const von=k?HDR.ab2:HDR.ab, bis=k?HDR.bis2:HDR.bis;
    const zuschlag=(id,v)=>{ if(v)abzug.set(id,(abzug.get(id)||0)+v); };
    for(let j=0;j<S;j++){
      const p=von+(bis-von)*(j+0.2+0.6*spurtDrgRr(R))/S;
      if(W.duelle.length>=hoechstens)break;
      if(spurtDrgRr(R)>=HDR.lust)continue;
      const lage=new Map(aktiv.map(u=>[u.id,hdrLage(W,u.id,p)])), paare=[];
      for(const u of aktiv){
        if(!frei(u.id,p))continue;
        const a=lage.get(u.id); let ziel=null, best=9e9;
        for(const o of aktiv){
          if(o.seite===u.seite||!frei(o.id,p))continue;
          const b=lage.get(o.id), d=Math.hypot(b.x-a.x,b.q-a.q);
          if(d<=SPURT_NAEHE.maxM&&(d<best||(d===best&&o.id<ziel.id))){ best=d; ziel=o; }
        }
        if(ziel){ const pr=kontaktProfilBahn(u,{s3:true}); paare.push({u,o:ziel,pr,d:best,g:Math.max(1,pr.kb)}); }
      }
      if(!paare.length)continue;
      // wer haerter und aggressiver ist, faengt oefter an
      let w=spurtDrgRr(R)*paare.reduce((s,x)=>s+x.g,0), wahl=paare[paare.length-1];
      for(const x of paare){ w-=x.g; if(w<=0){ wahl=x; break; } }
      const {u,o,pr}=wahl, art=spurtDrgAusgang(R,u,o,pr).art, F=HDR.folge[art];
      const leer=art==="haelt"||art==="leer"; dran.set(u.id,{p,leer}); dran.set(o.id,{p,leer});
      zuschlag(u.id,(F.selbst||0)+HDR.kraft); zuschlag(o.id,F.opfer||0);
      const d={id:u.id, ziel:o.id, p, art, sm:F.sm||0, om:F.om||0, weicht:!(art==="abgedraengt"||art==="strauchelt"), abstandM:wahl.d};
      W.duelle.push(d);
    }
    for(const x of bewertet)x.score*=1-(abzug.get(x.u.id)||0);
    bewertet.sort((a,b)=>a.score-b.score);
    [...bewertet].reverse().forEach((x,i)=>{
      const e=W.je.get(x.u.id); e.offB=hatzOff(i,durchN,n);
      R.vorher.set(x.u.id,{off:e.offB, q:e.slot});
    });
    for(const u of aktiv){ const l=hdrLage(W,u.id,0); R.z.set(u,{x:l.x,q:l.q,neig:0,duell:null}); }
    return W;
  }
  // SPIELVERLAUF (nur unter der Regel): je Fallgitter zwei Zeilen, wer durchkam und wer gepackt wurde. Vor dem Setzen von u.raus aufrufen.
  function hdrGitterMelden(w,letzte){
    const weg=new Set(w.rausIds), nachRang=(a,b)=>(a.hatzRang||99)-(b.hatzRang||99), namen=(l)=>l.map(u=>u.n).join(", ");
    const durch=LAEUFER.filter(u=>!u.raus&&!weg.has(u.id)).sort(nachRang), gepackt=LAEUFER.filter(u=>weg.has(u.id)).sort(nachRang);
    const wo=letzte?"Zieltor":"Fallgitter "+(w.welle+1);
    const zeilen=[wo+" \u2014 "+(letzte?"im Ziel: ":"durch: ")+namen(durch), wo+" \u2014 gepackt: "+namen(gepackt)];
    // am Zieltor die Sieger zuletzt: die juengste grosse Zeile wird die "Szene des Spiels"
    for(const z of letzte?zeilen.reverse():zeilen)feed(-1,z,true,undefined,"gitter");
  }
  // Je Schritt: die gezeigte Lage fortschreiben (65-03 liest sie ueber spurtDrgVon) und faellige Rangeleien melden.
  function hdrSchritt(){
    const R=spurtDrgStand(); if(!R||!HATZ_WELLEN||!HATZ_WELLEN[0].hdr)return;
    const k=HATZ_WELLEN.findIndex(w=>rennT<w.ende), w=HATZ_WELLEN[k<0?HATZ_WELLEN.length-1:k];
    const p=Math.max(0,Math.min(1,(rennT-(w.ende-HATZ_WELLEN_DAUER))/HATZ_WELLEN_DAUER));
    for(const u of LAEUFER){
      if(u.raus||u.fertig!=null)continue;
      const l=hdrLage(w.hdr,u.id,p); if(l)R.z.set(u,l);
    }
    for(const d of w.hdr.duelle){
      if(d.gemeldet||p<d.p)continue;
      d.gemeldet=true;
      const u=LAEUFER.find(x=>x.id===d.id), o=LAEUFER.find(x=>x.id===d.ziel); if(!u||!o)continue;
      u.tackles++; if(d.art==="abgedraengt"||d.art==="strauchelt")o.getackelt++;
      R.log.push({t:rennT, id:u.id, ziel:o.id, art:d.art, hatz:true, welle:w.welle, abstandM:d.abstandM});
      spurtDrgMelden(d.art,u,o,true);   // Hatz: auch ein Abdraengen ist ein Hoehepunkt (es kostet Plaetze)
    }
  }
  function hatzAktuelleWelle(){
    if(!HATZ_WELLEN)return null;
    return HATZ_WELLEN.find(w=>!w.revealed)||HATZ_WELLEN[HATZ_WELLEN.length-1]||null;
  }
  function stepSpurtHatz(dt){
    if(done)return;
    rennT+=dt;
    hdrSchritt();   // Draengeln: Lage und faellige Rangeleien (ohne Stempel sofort zurueck)
    const letzte=HATZ_WELLEN[HATZ_WELLEN.length-1];
    for(const w of HATZ_WELLEN){
      if(w.revealed||rennT<w.ende)continue;
      w.revealed=true;
      if(w.hdr)hdrGitterMelden(w,w===letzte);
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

