  // ===================================================================================
  // PIXEL-FIGUREN (PixelLab, 02.11.) — der ZWEITE ZEICHENPFAD neben dem Baukasten.
  //
  // Chris' Sichtpruefung gegen genau diesen Motor: im Profil und in der Kader-Galerie stehen
  // seit dieser Runde die neuen 80x80-PixelLab-Figuren (public/sprites/figuren/<slug>/,
  // lib/data/figurenSprites.ts), in der Arena aber weiter die LPC-Baukasten-Figuren. Hier
  // kommt der Kaempfer jetzt aus seinem eigenen PixelLab-Satz, wenn er einen hat:
  //   - Datenquelle: window.__ARENA_FIGUREN aus battle-mode.figuren.js (generiert von
  //     scripts/baue-arena-figuren.mjs aus dem Figuren-Index; Schluessel ist der NAME, weil
  //     der Motor seine Kaempfer nur unter u.n kennt — dieselbe Zuordnung wie BAU).
  //   - Bilder: werden NICHT eingebettet (anders als B_SPRITES), sondern als Dateien neben
  //     der App geladen — relativ zur URL DIESES Skripts (../sprites/figuren/), damit es
  //     standalone (/mockups/battle-mode.html, auch file://) und eingebettet im Next-Host
  //     (Seite unter /foundation/..., Skript unter /mockups/) gleich aufloest.
  //   - Laden: faul je Figur beim ersten Zeichnen (plus Vorladen des Kaders beim Start).
  //     Solange das Grundbild noch fehlt — und im Artefakt, das keine Dateien laden kann —
  //     zeichnet zeichneSprite() unveraendert den Baukasten. Das ist auch der Weg fuer jeden
  //     Spieler OHNE eigene Figur (die grosse Mehrheit).
  //
  // REIN ZEICHNEND. Nichts hier liest oder schreibt Simulationszustand: kein rr()/Zufall,
  // keine Zuweisung an u. Die einzige "Erinnerung" (Treffer-/K.o.-Zeitpunkt fuer die
  // Treffer- und Tod-Animation) liegt in einer WeakMap NEBEN der Einheit, abgeleitet aus
  // u.hp/u.down, die die Simulation ohnehin setzt.
  //
  // Formatfakten (nachgemessen ueber alle 267 Figuren, s. PR-Beschreibung):
  //   - Grundposen south/east/west/north.png, je ein Bild in Kantenlaenge `c`.
  //   - Animation = waagerechter Streifen `<name>-<east|south>.png` mit `frames` Bildern;
  //     die Bildgroesse ist NICHT immer `c` (z.B. 84 oder 104 bei c=80): gepolstert, gleicher
  //     Pixelmassstab wie die Grundpose (Figurenhoehe Streifen/Pose = 1,00 in 767 von 767).
  //     Bildbreite deshalb aus dem geladenen Bild (Breite/frames), Fusslinie und Mitte je
  //     Streifen gemessen (Bild 0 ist bei allen vier Arten die stehende Ausgangspose).
  //   - West = Ost gespiegelt (PixelLab-Kanon); Norden gibt es nur als Grundpose.
  const PIXEL_FIGUR_BASIS=(()=>{
    try{ if(PIXEL_FIGUR_SKRIPT_SRC)return new URL("../sprites/figuren/",PIXEL_FIGUR_SKRIPT_SRC).href; }catch(e){}
    return "/sprites/figuren/";
  })();
  // NUR GLEICHE HERKUNFT UEBER HTTP(S). Unter file:// (Headless-Runner, Messskripte, direkt
  // geoeffnete Datei) gilt jedes geladene Bild als fremd: die Leinwand, auf die es gezeichnet
  // wird, ist danach fuer getImageData/toDataURL gesperrt — und davon leben renderProbe,
  // hoehenKorrektur und die Handfarben-Messung. Dort bleibt es deshalb beim eingebetteten
  // Baukasten, exakt wie vor dieser Aenderung; die Figuren erscheinen in der App
  // (Next-Host) und in /mockups/battle-mode.html ueber den Dev-/Produktionsserver.
  const PIXEL_FIGUR_AKTIV=(()=>{
    try{
      if(typeof window==="undefined"||!window.location||!/^https?:$/.test(window.location.protocol))return false;
      return new URL(PIXEL_FIGUR_BASIS,window.location.href).origin===window.location.origin;
    }catch(e){ return false; }
  })();
  const PIXEL_FIGUREN=(PIXEL_FIGUR_AKTIV&&typeof window!=="undefined"&&window.__ARENA_FIGUREN)||{};
  // Zielhoehe einer Figur in Bildschirm-px bei groesseFaktor 1 — dieselbe Bezugshoehe, auf
  // die hoehenKorrektur() die Baukasten-Figuren normiert, damit beide Pfade nebeneinander
  // gleich gross stehen. Breite gedeckelt, damit ein breites Wesen (Krake, Drache) nicht
  // ueber die Nachbarn waechst, nur weil es auf Menschenhoehe gestreckt wird.
  const PIXEL_HOEHE=HOEHEN_BEZUG, PIXEL_BREITE_MAX=60;
  // Fusslinie relativ zum Zeichenanker y — so steht der Baukasten (Zelle bei y-46*Z, Sohle
  // der LPC-Figur in Zellzeile ~61-62, gemessen per renderProbe).
  const PIXEL_FUSS=15.5;
  // SCHWEBER (Chris, 24.12.: "robotnik ist n invasions space ship der muesste eher schweben"): reine Anzeige.
  // Wert = Flughoehe als Anteil der Bezugshoehe. Die Figur wippt ueber einem Bodenschatten; bei K.o./Sturz faellt
  // sie in PIXEL_SCHWEBE_FALL Sekunden herunter (Absturz). Weitere Flieger: hier eintragen.
  const PIXEL_SCHWEBT={Robotnik:0.3}, PIXEL_SCHWEBE_FALL=0.45;
  const pixelFigurSpeicher=new Map();   // Name -> {fig, bilder:Map(datei->{im,mass,fehler})}
  const pixelAnzeige=new WeakMap();     // Einheit -> {hp, trefferT, downT} (nur Anzeige)
  function pixelMessen(im,frames){
    const fw=Math.max(1,Math.floor(im.width/frames)), fh=im.height;
    let mass={fw,fh,oben:fh*0.15,unten:fh*0.84,mitteX:fw/2,hoehe:fh*0.69,breite:fh*0.48,geschaetzt:true};
    try{
      const c=document.createElement("canvas"); c.width=fw; c.height=fh;
      const cx=c.getContext("2d",{willReadFrequently:true});
      cx.drawImage(im,0,0,fw,fh,0,0,fw,fh);
      const px=cx.getImageData(0,0,fw,fh).data;
      let o=-1,un=-1,l=fw,r=-1;
      for(let yy=0;yy<fh;yy++)for(let xx=0;xx<fw;xx++){
        if(px[(yy*fw+xx)*4+3]>16){ if(o<0)o=yy; un=yy; if(xx<l)l=xx; if(xx>r)r=xx; }
      }
      if(o>=0&&un-o>=4)mass={fw,fh,oben:o,unten:un+1,mitteX:(l+r+1)/2,hoehe:un+1-o,breite:r+1-l,geschaetzt:false};
    }catch(e){ /* file:// oder fremde Herkunft: Leinwand gesperrt -> Schaetzwerte oben */ }
    return mass;
  }
  function pixelBild(z,datei,frames,danach){
    let e=z.bilder.get(datei);
    if(e)return e;
    e={im:null,mass:null,fehler:false};
    z.bilder.set(datei,e);
    const fertig=()=>{ if(danach){ const f=danach; danach=null; try{f();}catch(err){} } };
    try{
      const im=new Image();
      im.onload=()=>{ e.mass=pixelMessen(im,frames); e.im=im; fertig(); };
      im.onerror=()=>{ e.fehler=true; fertig(); };
      im.src=PIXEL_FIGUR_BASIS+z.fig.s+"/"+datei;
    }catch(err){ e.fehler=true; fertig(); }
    return e;
  }
  function pixelFigurLaden(name){
    if(!name)return null;
    let z=pixelFigurSpeicher.get(name);
    if(z!==undefined)return z;
    const fig=Object.prototype.hasOwnProperty.call(PIXEL_FIGUREN,name)?PIXEL_FIGUREN[name]:null;
    if(!fig||typeof Image==="undefined"){ pixelFigurSpeicher.set(name,null); return null; }
    z={fig,bilder:new Map()};
    pixelFigurSpeicher.set(name,z);
    // REIHENFOLGE (03.11., Chris' Live-Screenshot bei 0:06: fuenf Kaempfer noch als Baukasten):
    // je Figur kamen bisher ~12 Dateien gleichzeitig ins Netz, bei zwoelf Kaempfern ~140 — die
    // Frontpose, ohne die die Figur gar nicht erscheint, stand dabei hinten in derselben Schlange.
    // Jetzt zuerst nur die Grundpose (traegt den Massstab, s. pixelFigurBereit); die uebrigen
    // Posen und Streifen erst, wenn sie da ist (oder fehlgeschlagen).
    const grundName=fig.r.includes("south")?"south":fig.r[0];
    const rest=()=>{
      for(const r of fig.r)pixelBild(z,r+".png",1);
      for(const art in fig.a)for(const d in fig.a[art]){
        const [stamm,frames]=fig.a[art][d];
        pixelBild(z,stamm+"-"+d+".png",frames);
      }
    };
    if(grundName)pixelBild(z,grundName+".png",1,rest); else rest();
    return z;
  }
  // GRUNDPOSE EINER FIGUR (Opus-Review-Fund, 03.11.: dieselbe Abfrage stand vorher einzeln in
  // pixelFigurGeladen/pixelFigurBereit/pixelGrundGeladen/zeichnePixelIkone -- vier Stellen, die
  // bei einer Aenderung an der Rueckfall-Reihenfolge (z.B. falls "south" einmal nicht mehr der
  // erste Eintrag in fig.r waere) alle vier einzeln haetten mitgezogen werden muessen).
  const pixelGrundBild=(z)=>z.bilder.get("south.png")||z.bilder.get(z.fig.r[0]+".png");
  // Geladen = jede angeforderte Datei der Figur ist da oder endgueltig fehlgeschlagen (Spieler
  // ohne eigene Figur gelten als geladen: sie bleiben ohnehin beim Baukasten).
  function pixelFigurGeladen(name){
    const z=pixelFigurLaden(name);
    if(!z)return true;
    const grund=pixelGrundBild(z);
    if(!grund||!(grund.im||grund.fehler))return false;
    // KEIN FRUEHER return true BEI grund.fehler (Opus-Review-Fund, 03.11.): pixelBild() stoesst
    // beim Fehlschlag der Grundpose synchron im selben Handler rest() an (s. fertig() dort),
    // das die uebrigen ~11 Dateien der Figur anfordert -- deren eigene im/fehler sind dann aber
    // noch nicht gesetzt. Der fruehe return meldete die Figur deshalb als komplett geladen,
    // waehrend diese Dateien noch unterwegs waren. Jetzt zaehlt derselbe Vollstaendigkeits-Check
    // wie im Erfolgsfall -- er behandelt grund.fehler ohnehin schon korrekt (ein `e` mit
    // `e.fehler` gilt als fertig, s. die Schleife unten).
    let soll=z.fig.r.length; for(const art in z.fig.a)soll+=Object.keys(z.fig.a[art]).length;
    if(z.bilder.size<soll)return false;
    for(const e of z.bilder.values())if(!e.im&&!e.fehler)return false;
    return true;
  }
  // <hash-aus> SCHRITT AUS DEM WEG (27.12.), reine Anzeige. In den Feldspielen und auf den Buehnen steht die Uhr `t` still, die Figuren
  // zeigten immer dasselbe Laufbild und glitten. Gibt die gelaufenen Laufzyklen fuer `u.vizAniPhase` zurueck: ein Zyklus je `laenge`
  // Bildpunkte, hoechstens LAUF_TAKT_MAX Zyklen je Sekunde (wer schnell laeuft, macht laengere statt hektischer Schritte).
  // `zeit` ist die Uhr der Disziplin; steht sie (Pause, zweites Zeichnen), bleibt das Bild stehen. Spruenge (neue Aufstellung,
  // Zuruecksetzen) zaehlen nicht als Weg.
  const LAUF_SCHRITT=56, LAUF_TAKT_MAX=2.4, laufSpur=new WeakMap();
  function laufPhaseAusWeg(u,x,y,zeit,laenge){
    let s=laufSpur.get(u);
    if(!s){ s={x,y,zeit,phase:((Number(u.id)||0)*0.37)%1}; laufSpur.set(u,s); return s.phase; }
    const dt=zeit-s.zeit, d=Math.hypot(x-s.x,y-s.y);
    if(dt>0&&dt<=1.5&&d<=laenge*2)s.phase=(s.phase+Math.min(d/laenge,dt*LAUF_TAKT_MAX))%1;
    if(dt!==0){ s.x=x; s.y=y; s.zeit=zeit; }
    return s.phase;
  }
  // FUESSE AUF DEN BODENRING: die Iso-Buehnen zeichnen bei y=-19 um den Ringmittelpunkt, die Fuesse einer Pixel-Figur liegen aber
  // PIXEL_FUSS*Groesse unter dem Ankerpunkt, sie stand also ein paar Punkte in der Luft. Versatz nach unten in Figur-Einheiten.
  const laufFussVersatz=(u)=>pixelFigurBereit(u.n)?19-PIXEL_FUSS*groesseFaktor(u.groesse):0;
  // </hash-aus>
  // Bereit = die Frontpose ist geladen und vermessen (sie traegt den Massstab). Vorher
  // bleibt die Figur beim Baukasten — kein halbes Bild, kein Springen der Groesse.
  function pixelFigurBereit(name){
    const z=pixelFigurLaden(name);
    if(!z)return null;
    const grund=pixelGrundBild(z);
    return (grund&&grund.im&&grund.mass)?z:null;
  }
  // Leerer Bauplan fuer Pixel-Figuren (s. zeichneSprite) und der generische Schlaeger-Griff.
  const BAU_PIXEL={};
  const PIXEL_SCHLAEGER={modus:"gegriffen",punkte:[0,1,2,3].map(i=>HOCKEY_HAND[i]||HOCKEY_HAND[2])};
  // Kader-/Aufstellungs-Ikone (figur()): Frontpose, Fuesse am unteren Rand, auf die Kachel
  // eingepasst (Hoehe zuerst, Breite gedeckelt) — wie der 40x50-Baukasten-Ausschnitt.
  function zeichnePixelIkone(cx,z,w,h){
    const e=pixelGrundBild(z);
    if(!e||!e.im||!e.mass)return;
    const m=e.mass;
    const s=Math.min((h-4)/Math.max(1,m.hoehe),(w-2)/Math.max(1,m.breite));
    cx.save(); cx.imageSmoothingEnabled=false;
    try{ cx.drawImage(e.im,0,0,m.fw,m.fh,w/2-m.mitteX*s,(h-2)-m.unten*s,m.fw*s,m.fh*s); }catch(err){}
    cx.restore();
  }
  // Wer im naechsten Spiel zu sehen ist (Kader, Pod-Teams): reset() und die Pod-Aufbauten
  // melden ihn hier an, der Anpfiff wartet auf genau diese Liste (s. anpfiffNachFiguren).
  let pixelFigurenImSpiel=[];
  let figurenWarten=null; // Intervall, solange der Anpfiff auf Figuren wartet (s. spielLaeuft)
  function pixelFigurVorladen(namen){
    for(const n of namen||[]){ if(!n)continue; pixelFigurLaden(n); if(!pixelFigurenImSpiel.includes(n))pixelFigurenImSpiel.push(n); }
  }
  // Gewartet wird nur auf die, die wirklich auf dem Feld stehen: im Kampf-Chassis die Einheiten
  // (U), sonst die ganze angemeldete Liste (Bank eingeschlossen, gedeckelt durch FIGUREN_WARTE_MS).
  function pixelFigurenFuerAnpfiff(){
    const arenaChassis=!istFeldspiel(disc)&&!istBuehne(disc)&&!istBahn(disc);
    const imKampf=(arenaChassis&&Array.isArray(U)&&U.length)?U.map(u=>u&&u.n).filter(Boolean):null;
    return imKampf&&imKampf.length?imKampf:pixelFigurenImSpiel;
  }
  // Fuer den Anpfiff reicht die GRUNDPOSE (sie macht die Figur erkennbar und traegt den
  // Massstab, s. pixelFigurBereit); fehlende Animationsstreifen ueberbrueckt zeichnePixelFigur()
  // mit der Ersatzbewegung aus der Grundpose, bis sie nachkommen.
  function pixelGrundGeladen(name){
    const z=pixelFigurLaden(name);
    if(!z)return true;
    const grund=pixelGrundBild(z);
    return !!grund&&!!(grund.im||grund.fehler);
  }
  function pixelFigurenAlleGeladen(){
    if(!PIXEL_FIGUR_AKTIV)return true;
    for(const n of pixelFigurenFuerAnpfiff())if(!pixelGrundGeladen(n))return false;
    return true;
  }
  // Die Figur selbst. Zustandswahl wie im Baukasten-Pfad (ani=walk/slash/shoot/hurt):
  //   u.down (ohne vizSturz) -> "tod"    (einmal abgespielt, dann letztes Bild gehalten)
  //   u.vizSturz             -> "treffer" (dieselbe Einmal-dann-halten-Formel, aber auf dem
  //                              treffer-Streifen -- s. STURZ STATT TOD unten)
  //   u.lunge>0              -> "angriff" (dieselbe Bildformel (1-lunge/0.2)*n wie dort)
  //   u.hp gesunken          -> "treffer" (0,3 s Simulationszeit)
  //   in Bewegung            -> "walk" (Takt wie der 9er-Baukasten-Gang, auf n Bilder gestreckt)
  //   sonst                  -> Grundpose der Blickrichtung (Stehen)
  // Fehlt einer Figur die Animation einer Art (91 Figuren haben nur Grundposen), steht
  // eine gezeichnete Ersatzbewegung aus der Grundpose: Wippen beim Gehen, Ausfallschritt
  // beim Angriff, Zucken beim Treffer, Umkippen beim K.o./Sturz.
  //
  // STURZ STATT TOD (Opus-Review 10.11., ingame-qualitaets-review-10-11.md Abschnitt 5.3): die
  // 360-Pixel-Figuren haben vier Animationsarten (walk/angriff/treffer/tod), und Chris hat
  // Tod-Animationen am 07.11. ausdruecklich blutig/dramatisch freigegeben (CLAUDE.md, Abschnitt
  // "PixelLab-Tod-Animationen"). Vorher bildete diese Funktion JEDES `u.down`/`u.vizSturz` auf
  // "tod" ab -- ein Abrutschen am Klettergriff, ein Eiskunstlauf-Sturz, ein Showcase-Patzer und
  // ein Hockey-Bodycheck sahen damit wie ein echter K.o./Tod aus, und wuerden mit jeder
  // kuenftigen Politur an den Tod-Animationen zunehmend blutiger. `u.vizSturz` ist seit
  // stepKuer() (Eiskunstlauf) und der Showcase-Akrobatik ohnehin das eigene, rein
  // praesentationale Sturz-Feld (bewusst GETRENNT vom Kampf-/Simulationsfeld `u.down`, s. die
  // Kommentare an den Setzstellen) -- jetzt setzen Climbing (zeichneSpurt, `u.stolper>0`) und
  // Hockey (HK_STURZ) es ebenfalls, und diese Funktion liest es: ein Sturz zeigt die
  // treffer- (Hit-/Taumel-)Animation statt der Tod-Animation. Ein ECHTER K.o. (Arena/TDM/
  // Battlefield, `u.down` OHNE `vizSturz`) bleibt unveraendert "tod". Rein praesentational --
  // `istUnten` fasst beide Faelle weiterhin zusammen (haelt Laufzyklus/Waffen/Effekte an, s.
  // unten), nur die ART-Wahl und die Standbild-Ersatzpose unterscheiden jetzt zusaetzlich nach
  // `istSturz`.
  //
  // PIXEL-FIGUR ANGRIFF-AUSNAHMEN (10.11., Backlog #52 "Enforcer greift nur mit Fluegeln an,
  // keine echte Angriffsanimation"): die Angriff-Animation EXISTIERT fuer Enforcer (und wird
  // korrekt geladen/ausgewaehlt, s. die Zustandswahl oben) -- der Fehler sitzt im BLATT selbst,
  // nicht in der Auswahllogik. Per Augenschein an den einzelnen Spalten (identify/crop, 80x80 je
  // Spalte): enforcer/angriff-south.png zerfaellt an Spalte 15 von 17 in ein generisches, vom
  // Charakter abgekoppeltes Fluegel-Aufleuchten -- kein Koerper, keine Ruestung, kein Hammer mehr
  // sichtbar, nur ein goldener Fluegel-Umriss. Spalte 16 (das rechnerische Ende der Lunge-Animation,
  // s. `f` unten -- also genau die Spalte, die beim Treffer-Moment am laengsten zu sehen ist) zeigt
  // die Figur zwar wieder, aber mit demselben unpassenden Fluegel-Hintergrund. Ost/Nord zeigen an
  // ihrer letzten Spalte nur einen goldenen Schwung-/Bewegungsschleier HINTER der weiterhin
  // sichtbaren Figur (wie bei anderen Figuren, z.B. eradicator/zhyrak -- s. dortige Blaetter),
  // keinen Koerperverlust, deshalb dort KEINE Sperre.
  //
  // Systematisch nachgeprueft (10.11.): alle 19 Figuren, die laut der alten B_FIGUR-Fluegel-Liste
  // (Kommentar bei DISZIPLIN_WAFFE/VOLLBILD_SCHLAEGER weiter unten, "Othrama, Enforcer, Elyon, ...")
  // gefluegelt sind UND ein eigenes 360-PixelLab-Blatt (public/sprites/figuren/<slug>) haben. Nur
  // Lumen Serene zeigt denselben Fehler, dort sogar ausgepraegter: angriff-south.png verliert den
  // Koerper bereits ab Spalte 7 von 17 (statt erst ab 15) und bekommt ihn bis Spalte 16 nur
  // bruchstueckhaft zurueck. Othrama/Whispra/Harbinger/Hellvoice/Sunny/Xylaris/Cadrael/Raven/Nimri/
  // Yuko/Mushu/Brobot/Sanctrix/Leviathan/Butterfly zeigen an ihrer letzten Spalte durchgehend eine
  // ECHTE, zum Charakter passende Waffen-/Elementareffekt-Spalte (Schwert, Feuer, Eis, Funken...),
  // keinen Koerperverlust -- keine Sperre noetig. Dyrth zeigt eine abweichende, aber in sich
  // stimmige Sturzflug-/Tauch-Pose (kein Fluegel-Abbruch) -- ebenfalls keine Sperre.
  //
  // Eine NEUE PixelLab-Bestellung fuer die kaputten Spalten braucht Chris' ausdrueckliche Freigabe
  // (CLAUDE.md "PixelLab-Tod-Animationen": Charaktere/Animationen sind freigabepflichtig) und ist
  // hier bewusst NICHT erfolgt. Bis dahin reines Wiederverwenden bestehender, bereits freigegebener
  // Spalten desselben Blatts -- dieselbe Reuse-statt-Neubau-Philosophie wie beim Sturz-statt-Tod-Fix
  // (PR #1386): PIXEL_ANGRIFF_SPERRFRAMES listet je Figur/Richtung die gesperrten Spalten
  // (0-basiert), angriffFrameSicher() faellt von einer gesperrten Spalte auf die naechstniedrigere
  // ungesperrte zurueck (Minimum 0 -- eine Figur ohne jede gute Spalte ab 0 wuerde dort einfrieren,
  // kommt in der Tabelle unten aber nicht vor). Rein praesentational: veraendert nur, welche
  // vorhandene Spalte gezeichnet wird, nichts an u.lunge/der Simulation/dem Wertungs-Fingerabdruck.
  const PIXEL_ANGRIFF_SPERRFRAMES={
    "Enforcer":{south:[15]},
    "Lumen Serene":{south:[7,8,9,10,11,12,13]},
  };
  // ANGRIFF, DER IN WAHRHEIT EIN ZUSAMMENBRUCH IST (27.12., Koordinator-Sichtung I-Spy: Isuzu lag beim Raetseln in einer Blutlache): die
  // Figur geht in diesen Richtungen zu Boden und steht nicht mehr auf. Kein einzelnes Bild hilft, also spielt die Richtung nie; es nimmt
  // die naechste heile (Ost statt Diagonale, sonst Sued). Gefunden per Hoehenvergleich erstes/letztes Bild ueber alle Figuren, dann Augenschein.
  const PIXEL_ANGRIFF_KAPUTT={
    "Isuzu":["south-east","north-east"],
    "Etwas M":["east","north"],
    "Snow Eagle":["north-east"],
  };
  function angriffRichtungHeil(name,def,d){
    const k=name&&PIXEL_ANGRIFF_KAPUTT[name];
    if(!k||!k.includes(d))return d;
    const wunsch=d.startsWith("north")?"north":"east";
    return [wunsch,"east","south","north"].find(x=>def[x]&&!k.includes(x))||d;
  }
  function angriffFrameSicher(name,dir,f){
    const sperr=name&&PIXEL_ANGRIFF_SPERRFRAMES[name]&&PIXEL_ANGRIFF_SPERRFRAMES[name][dir];
    if(!sperr||!sperr.length)return f;
    while(f>0&&sperr.includes(f))f--;
    return f;
  }
  //
  // LAUF-STREIFEN MIT ANGRIFF DARIN (07.12., Chris live in der Staffel: "lumen serene laeuft nicht sondern
  // greift an"). Die Auswahl war richtig ("walk"), der STREIFEN selbst ist falsch generiert: bei Lumen
  // Serene zeigt walk-east ab Bild 12 einen ausgestreckten Arm mit Lichtzauber, walk-south/-north ab Bild 9
  // einen Lichtblitz bzw. erhobene Arme mit Heiligenschein -- eine Angriffs-/Zauberbewegung mitten im
  // Gehzyklus. Durchgesehen wurden alle Lauf-Streifen des Bestands (Pixelscan nach Breite/neuen Farben je
  // Bild, dann jede auffaellige Figur per Augenschein); dieselbe Art Fehler (Angriff, Zauber oder eine
  // zweite Figur im Gehzyklus) haben die Figuren unten. Bis zur Nachbestellung (Chris' Freigabe, s.
  // docs/regeln/pixellab.md) spielt der Gehzyklus nur die sauberen Bilder [von,bis] (einschliesslich) des
  // Streifens; `null` heisst: kein brauchbarer Bereich (unter sechs saubere Bilder am Stueck), dann geht die
  // Figur mit der Grundpose der Richtung plus Wippen (dieselbe Ersatzbewegung wie bei Figuren ganz ohne
  // Lauf-Streifen). RUECKFALLKETTE BEIM LAUFEN: Lauf-Streifen -> saubere Bilder daraus -> Grundpose mit
  // Wippen. Nie Angriff, Treffer oder Tod. Rein praesentational, wie PIXEL_ANGRIFF_SPERRFRAMES.
  //
  // DATENGETRIEBEN UND SELBSTABLAUFEND: jeder Eintrag gilt nur fuer GENAU den Streifen, an dem er gemessen
  // wurde -- `n` (Bildzahl) und `k` (Kennung: FNV-1a ueber Breite, Hoehe und Deckmaske Alpha>16, s.
  // laufStreifenKennung; dieselbe Rechnung fuer Dateien: node scripts/lauf-streifen-kennung.mjs <png...>).
  // Wird der Streifen nachbestellt (andere Kennung oder Bildzahl) oder passt der Bereich nicht mehr in den
  // Streifen, laeuft wieder der VOLLE Zyklus -- kein Bild wird verschluckt, der Eintrag ist dann tot und
  // kann geloescht werden. Laesst sich die Kennung nicht messen (gesperrte Leinwand), gilt der Eintrag.
  // Stand 07.12. (Live-Fund Staffel); die Nachbestellung laeuft auf PR #2042.
  const PIXEL_LAUF_BEREICH={
    "Lumen Serene":{east:{b:[0,11],n:17,k:"60e7c408"},south:{b:[0,8],n:17,k:"9a94bacd"},north:{b:[0,8],n:17,k:"ae81cfe5"}},
    "Kelektros":{east:{b:null,n:17,k:"6af2020b"},south:{b:[0,7],n:17,k:"adc15836"},north:{b:[0,9],n:17,k:"067fe596"}},
    "Katniss":{east:{b:[0,5],n:17,k:"5d15370b"},south:{b:[0,11],n:17,k:"a4993bd5"},north:{b:null,n:17,k:"8047bdd6"}},
    "Waechterbot":{east:{b:[9,16],n:17,k:"55cb7a79"},south:{b:[7,16],n:17,k:"fee8392f"},north:{b:[8,16],n:17,k:"299d3418"}},
    "Bearington":{south:{b:[0,12],n:17,k:"7ab5a261"},north:{b:[0,13],n:17,k:"378a2712"}},
    "Reefstrike":{east:{b:[0,11],n:17,k:"60e6bcd8"},south:{b:[0,15],n:17,k:"e6c3e626"},north:{b:[0,11],n:17,k:"1a8f4343"}},
    "Lyselith":{east:{b:null,n:17,k:"8d9d911a"}},
    "Treantos":{east:{b:[0,14],n:17,k:"37742d2a"},south:{b:[0,13],n:17,k:"3d448ec8"},north:{b:[0,13],n:17,k:"c510cfa1"}},
    "Italo-Delta":{north:{b:null,n:17,k:"6d0a0a99"}},
    "Sister Ilora":{east:{b:null,n:17,k:"a2d659d1"},south:{b:null,n:17,k:"65343308"}},
  };
  // Kennung eines geladenen Streifens (einmal je Bild gerechnet, in einer WeakMap am Bild; nur fuer Figuren
  // mit Tabelleneintrag). null, wenn die Leinwand gesperrt ist.
  const laufKennungen=new WeakMap();
  function laufStreifenKennung(im){
    if(!im)return null;
    if(laufKennungen.has(im))return laufKennungen.get(im);
    let k=null;
    try{
      const w=im.width, h=im.height, c=document.createElement("canvas"); c.width=w; c.height=h;
      const cx=c.getContext("2d",{willReadFrequently:true});
      cx.drawImage(im,0,0);
      const d=cx.getImageData(0,0,w,h).data;
      let x=2166136261>>>0; const mix=(v)=>{ x^=v; x=Math.imul(x,16777619)>>>0; };
      mix(w&255); mix(w>>8); mix(h&255); mix(h>>8);
      for(let i=3;i<d.length;i+=4)mix(d[i]>16?1:0);
      k=x.toString(16).padStart(8,"0");
    }catch(e){ k=null; }
    try{ laufKennungen.set(im,k); }catch(e){}
    return k;
  }
  // Liefert [von,anzahl] der nutzbaren Bilder eines Lauf-Streifens (voller Zyklus [0,n], wenn nichts
  // gesperrt ist oder der Eintrag nicht mehr zum Streifen passt) oder null (Streifen nicht benutzen).
  function laufBereich(name,dir,n,e){
    const t=name&&Object.prototype.hasOwnProperty.call(PIXEL_LAUF_BEREICH,name)?PIXEL_LAUF_BEREICH[name]:null;
    const ein=t&&Object.prototype.hasOwnProperty.call(t,dir)?t[dir]:null;
    if(!ein||ein.n!==n)return [0,n];
    const k=laufStreifenKennung(e&&e.im);
    if(k!=null&&k!==ein.k)return [0,n];
    if(!ein.b)return null;
    const von=ein.b[0], bis=ein.b[1];
    if(!(von>=0&&bis>=von&&bis<=n-1))return [0,n];
    return [von,bis-von+1];
  }
  //
  // HYROX-ARBEITSPOSEN (Nahkamera-PR, 08.11., s. docs/design/spurt-hyrox-nahkamera-08-11.md
  // Abschnitt 2): drei zusaetzliche, OPTIONALE Arten -- `u.hyroxPose` (gesetzt in zeichneSpurt()
  // aus dem rein kosmetischen `u.hyroxGruppe`/`u.stolper`, s. dort) nennt TECHNIK/KLETTERN/KRAFT,
  // HYROX_PIXEL_ART uebersetzt das in den Art-Schluessel der Figur. Hat die Figur KEINE eigene
  // Animation dieser Art (die grosse Mehrheit -- bisher nur "cassandra" bestellt, s. PR-
  // Beschreibung fuer den Fahrplan zum vollen Bestand), faellt zeichnePixelFigur() auf den
  // bestehenden "angriff"-Zweig zurueck (ausgeloest ueber denselben `u.lunge`-Wert, den
  // zeichneSpurt() fuer genau diesen Fall mitgibt) -- eine Ausfallschritt-Pose statt der
  // vorherigen liegenden "tod"-Pose, ohne dass diese Funktion dafuer eine eigene Formel braucht.
  const HYROX_PIXEL_ART={technik:"hyroxTechnik", kletter:"hyroxKletter", kraft:"hyroxKraft"};
  // Hat die Figur Diagonal-Streifen zum Laufen (south-east UND north-east)? Nur Lesen, fuer die Blickwahl und den Sicht-Waechter.
  function figurHatDiagonale(u){
    const z=PIXEL_FIGUR_AKTIV?pixelFigurLaden(u.n):null, w=z&&z.fig&&z.fig.a&&z.fig.a.walk;
    return !!(w&&w["south-east"]&&w["north-east"]);
  }
  // Nur Anzeige (Football Goal Line, 61-34): solange true, spielt "angriff" nicht den eigenen Streifen (er traegt bei Zauberern und
  // Schuetzen ein Geschoss), sondern die Schubsbewegung aus der Grundpose.
  let PIXEL_NUR_SCHUBSEN=false;
  // <hash-aus> TEAMRAND (30.12.), reine Anzeige: ein duenner Rand in Teamfarbe (aussen dunkel abgesetzt) um die Pixel-Figur, dazu eine
  // flache Bodenscheibe. Der Rand ist ein Ring OHNE Inneres: die Figur wird nie eingefaerbt, auch wenn sie durchscheinend gezeichnet ist.
  // Je Bild, Farbe und Groessenstufe einmal gerechnet. Alle Disziplinen; `?teamrand=0` schaltet ab.
  // `u.vizRandFarbe` gibt eine eigene Farbe vor (Mini-DM). Halb durchsichtige Figuren behalten einen kraeftigeren Rand.
  const TEAMRAND_FARB_PX=2.2, TEAMRAND_DUNKEL_PX=1.2, TEAMRAND_STUFE=4;
  const teamRandSpeicher=new WeakMap();
  const teamRandAn=()=>!(typeof location!=="undefined"&&(location.search||"").indexOf("teamrand=0")>=0);
  const teamRandSeite=(u)=>u.side!=null?u.side:u.seite;
  function teamRandBild(e,f,k,farbe){
    let je=teamRandSpeicher.get(e.im);
    if(!je){ je=new Map(); teamRandSpeicher.set(e.im,je); }
    const schluessel=farbe+"|"+f+"|"+k;
    let c=je.get(schluessel);
    if(c!==undefined)return c;
    if(je.size>200)je.clear();
    const m=e.mass, innen=TEAMRAND_FARB_PX, aussen=TEAMRAND_FARB_PX+TEAMRAND_DUNKEL_PX, rand=Math.ceil(aussen)+1;
    const w=Math.ceil(m.fw*k)+2*rand, h=Math.ceil(m.fh*k)+2*rand;
    try{
      const flaeche=()=>{ const l=document.createElement("canvas"); l.width=w; l.height=h; const x=l.getContext("2d"); x.imageSmoothingEnabled=false; return [l,x]; };
      const bild=(x,dx,dy)=>x.drawImage(e.im,f*m.fw,0,m.fw,m.fh,rand+dx,rand+dy,m.fw*k,m.fh*k);
      const saum=(weite,ton)=>{
        const [l,x]=flaeche();
        for(let i=0;i<12;i++){ const a=i*Math.PI/6; bild(x,Math.cos(a)*weite,Math.sin(a)*weite); }
        x.globalCompositeOperation="source-in"; x.fillStyle=ton; x.fillRect(0,0,w,h);
        return l;
      };
      const [l,x]=flaeche();
      x.drawImage(saum(aussen,"rgba(8,11,17,.9)"),0,0);
      x.drawImage(saum(innen,farbe),0,0);
      x.globalCompositeOperation="destination-out"; bild(x,0,0);
      c={l,rand};
    }catch(err){ c=null; }
    je.set(schluessel,c);
    return c;
  }
  // Im Koordinatensystem der Figur (nach translate/scale von `zeichneBild`), `s` = Figur-Einheiten je Quellpunkt.
  function teamRandZeichnen(ctx,u,e,f,s){
    const seite=teamRandSeite(u);
    if(seite==null||u.n===SCHIRI_FIGUR||!teamRandAn())return;
    const t2=ctx.getTransform(), geraet=Math.hypot(t2.a,t2.b)||1;
    const k=Math.max(1,Math.round(s*geraet*TEAMRAND_STUFE))/TEAMRAND_STUFE, farbe=u.vizRandFarbe||(istBahn(disc)?bahnSeitenFarbe(seite):kampfSeitenFarbe(seite));
    if(!farbe)return;
    const r=teamRandBild(e,f,k,farbe);
    if(!r)return;
    const m=e.mass, q=s/k;
    const deck=ctx.globalAlpha;
    if(deck>0.2&&deck<1)ctx.globalAlpha=Math.min(1,deck+0.3);
    ctx.drawImage(r.l,-m.mitteX*s-r.rand*q,-m.unten*s-r.rand*q,r.l.width*q,r.l.height*q);
    ctx.globalAlpha=deck;
  }
  // Flache Scheibe unter den Fuessen (Figuren ohne eigenes Pixelbild haben so ebenfalls ein Zeichen).
  function teamRandBoden(c,px,py,farbe,r){
    if(!teamRandAn())return;
    c.save();
    c.beginPath(); c.ellipse(px,py,r,r*0.5,0,0,Math.PI*2);
    c.globalAlpha*=0.42; c.fillStyle=farbe; c.fill();
    c.restore();
    c.save(); c.strokeStyle="rgba(8,11,17,.75)"; c.lineWidth=1.4; c.beginPath(); c.ellipse(px,py,r+2,(r+2)*0.5,0,0,Math.PI*2); c.stroke(); c.restore();
  }
  // BALLBESITZ (alle Ballspiele): Ring, Schild und Rand bleiben in Teamfarbe (Gelb laege zu nah am Orange des Heimteams); stattdessen
  // ein weisser Aussenring und ein kleines weisses Dreieck ueber dem Kopf.
  function ballBesitzRing(c,px,py,r){
    c.save();
    for(const [ton,breite] of [["rgba(8,11,17,.9)",5.5],["#ffffff",2.8]]){ c.strokeStyle=ton; c.lineWidth=breite; c.beginPath(); c.ellipse(px,py,r,r*0.5,0,0,Math.PI*2); c.stroke(); }
    c.restore();
  }
  function ballBesitzZeichen(c,px,y,g){
    const b=8*g, h=9*g, hub=Math.sin(jetztMs()/220)*1.5*g;
    c.save(); c.beginPath(); c.moveTo(px-b,y-h+hub); c.lineTo(px+b,y-h+hub); c.lineTo(px,y+hub); c.closePath();
    c.lineJoin="round"; c.strokeStyle="rgba(8,11,17,.95)"; c.lineWidth=3.5; c.stroke(); c.fillStyle="#ffffff"; c.fill();
    c.restore();
  }
  // </hash-aus>
  function zeichnePixelFigur(ctx,u,x,y,G,z,r0){
    const fig=z.fig;
    const grund=z.bilder.get("south.png")||z.bilder.get(fig.r[0]+".png");
    const s=Math.max(0.3,Math.min(1.8,Math.min(PIXEL_HOEHE*G/grund.mass.hoehe,PIXEL_BREITE_MAX*G/Math.max(1,grund.mass.breite))));
    const fussY=y+PIXEL_FUSS*G;
    const istSturz=!!u.vizSturz;
    const istUnten=!!u.down||istSturz;
    let rec=pixelAnzeige.get(u);
    // Erstmals gesehen und schon am Boden (Stellvertreter-Objekte, Sonden, spaet eingehaengte
    // Ansicht): gleich das Endbild der K.o./Sturz-Animation statt sie von vorn abzuspielen.
    if(!rec){ rec={hp:u.hp,trefferT:-1e9,downT:istUnten?-1e9:null}; try{pixelAnzeige.set(u,rec);}catch(e){} }
    if(typeof u.hp==="number"){
      if(typeof rec.hp==="number"&&u.hp<rec.hp-1e-6)rec.trefferT=t;
      rec.hp=u.hp;
    }
    if(rec.trefferT>t)rec.trefferT=-1e9;          // neue Partie: Uhr lief zurueck
    if(istUnten){ if(rec.downT==null||rec.downT>t)rec.downT=t; } else rec.downT=null;
    const trefferSeit=t-rec.trefferT;
    const istAngriff=(u.lunge>0)&&!istUnten;
    const istTreffer=!istUnten&&!istAngriff&&trefferSeit>=0&&trefferSeit<0.3;
    const bewegt=(u.vizAniPhase!=null&&isFinite(u.vizAniPhase))||Math.abs(u.vx||0)+Math.abs(u.vy||0)>=3;
    // HYROX-EIGENE ARBEITSPOSE, WENN VORHANDEN (s. Kommentar an HYROX_PIXEL_ART oben): hat diese
    // Figur keine eigene Animation der gerade aktiven Gruppe, bleibt `hyroxGid` falsy und `art`
    // faellt unveraendert auf den bestehenden istAngriff-Zweig zurueck (`u.lunge` steht waehrend
    // einer Hyrox-Station ohnehin schon >0, s. zeichneSpurt()).
    const hyroxGid=u.hyroxPose&&HYROX_PIXEL_ART[u.hyroxPose];
    const hyroxEigen=hyroxGid&&fig.a[hyroxGid];
    // EIGENE ANZEIGE-ART (17.11., Schiedsrichter-Pfiff): `u.vizArt` nennt eine Art, die nur diese
    // Figur hat (heute "pfiff" beim Stellvertreter in zeichneSchiri), `u.vizArtProg` 0..1 ihren
    // Fortschritt (letztes Bild wird gehalten). Kein Spieler setzt `vizArt` -- fuer alle anderen
    // Figuren bleibt die Auswahl unveraendert.
    const eigenArt=(u.vizArt&&fig.a[u.vizArt])?u.vizArt:null;
    const art=istUnten?(istSturz?"treffer":"tod"):eigenArt?eigenArt:hyroxEigen?hyroxGid:istAngriff?"angriff":istTreffer?"treffer":(bewegt&&!u.vizJubel)?"walk":null;
    // Blickrichtung -> Streifen: Sueden = Front, Osten = rechts, Westen = Osten gespiegelt,
    // Norden = echter Ruecken-Streifen, WO VORHANDEN (Chris, 06.11.: "er kann ja auch einfach
    // von oben nach unten laufen... dass er dann nicht seitlich gezeigt wird, sondern
    // geradeaus"). Fehlt einer Figur die Nord-Animation (aeltere Figuren, bis die
    // Nachgenerierung durch ist), bleibt die bisherige Naeherung: der Ost-Streifen, gespiegelt
    // je nach Lauf-/Blickrichtung links/rechts (`wunsch` unten faellt dann auf "east" zurueck).
    const spiegel=(r0===1)||(r0===0&&(u.vx||0)<0);
    // ACHT RICHTUNGEN (Chris, 13.12.): `u.vizBlick8` (Sektor 0..7, 0 = Osten, im Uhrzeigersinn: 1 SO, 3 SW, 5 NW, 7 NO) setzt nur ein Zeichen-
    // Stellvertreter (blickAusWinkel8, 10-01). Hat DIESE Figur fuer die gewuenschte Diagonale einen Streifen (bisher 24 Figuren:
    // south-east/north-east, West ist Ost gespiegelt), wird er genommen; sonst bleibt es bei r0, der naechsten der vier Grundrichtungen.
    const k8=(u.vizBlick8!=null&&u.vizBlick8>=0&&u.vizBlick8<8)?u.vizBlick8:-1;
    const diagName=(k8===1||k8===3)?"south-east":(k8===5||k8===7)?"north-east":null;
    const diagSpiegel=(k8===3||k8===5);
    let hub=0;
    const flug=PIXEL_SCHWEBT[u.n];
    if(flug){
      const fall=istUnten?Math.min(1,Math.max(0,(t-rec.downT)/PIXEL_SCHWEBE_FALL)):0;
      hub=PIXEL_HOEHE*G*(flug+0.05*Math.sin(t*2.6+(Number(u.id)||0)))*(1-fall*fall);
      ctx.save(); ctx.fillStyle="rgba(0,0,0,0.38)"; ctx.beginPath();
      const rx=grund.mass.breite*s*(0.34-0.08*Math.min(1,hub/(PIXEL_HOEHE*G*0.35)));
      ctx.ellipse(x,fussY,rx,rx*0.42,0,0,Math.PI*2); ctx.fill(); ctx.restore();
    }
    const zeichneBild=(e,f,dx,dy,winkel,spiegeln)=>{
      const m=e.mass;
      ctx.save();
      ctx.imageSmoothingEnabled=false;
      ctx.translate(x+(dx||0),fussY-hub+(dy||0));
      if(winkel)ctx.rotate(winkel);
      if(spiegeln)ctx.scale(-1,1);
      // <hash-aus>
      teamRandZeichnen(ctx,u,e,f,s);
      // </hash-aus>
      try{ ctx.drawImage(e.im,f*m.fw,0,m.fw,m.fh,-m.mitteX*s,-m.unten*s,m.fw*s,m.fh*s); }catch(err){}
      ctx.restore();
    };
    const vor=(r0===1)?-1:(r0===3)?1:0;
    if(art){
      const def=(PIXEL_NUR_SCHUBSEN&&art==="angriff")?null:fig.a[art];
      if(def){
        const wunsch=(r0===2)?"south":(r0===0)?"north":"east";
        const dd=(diagName&&def[diagName])?diagName:null;
        const d0=dd||(def[wunsch]?wunsch:(def.east?"east":"south")), d=art==="angriff"?angriffRichtungHeil(u.n,def,d0):d0;
        const [stamm,n]=def[d];
        const e=z.bilder.get(stamm+"-"+d+".png");
        // Lauf-Streifen mit kaputten Bildern (PIXEL_LAUF_BEREICH): nur der saubere Bereich, sonst Grundpose.
        const lauf=(art==="walk")?laufBereich(u.n,d,n,e):null;
        if(e&&e.im&&e.mass&&(art!=="walk"||lauf)){
          let f;
          // `istUnten` statt des literalen art==="tod": ein Sturz waehlt oben den
          // treffer-Streifen (`art="treffer"`), spielt ihn aber mit derselben
          // Einmal-dann-letztes-Bild-Formel wie ein echter K.o. ab (ueber `rec.downT`, nicht
          // ueber die HP-getriebene `trefferSeit` -- die liefe bei einem Sturz nie zurueck auf
          // 0 und wuerde das letzte Treffer-Bild nie zuverlaessig halten).
          if(istUnten)f=Math.min(n-1,Math.floor((t-rec.downT)/0.9*n));
          else if(art===eigenArt)f=Math.max(0,Math.min(n-1,Math.floor((u.vizArtProg||0)*n)));
          else if(art===hyroxGid)f=Math.max(0,Math.min(n-1,Math.floor((u.hyroxProg||0)*n)));
          else if(art==="angriff")f=angriffFrameSicher(u.n,d,Math.max(0,Math.min(n-1,Math.floor((1-u.lunge/0.2)*n))));
          else if(art==="treffer")f=Math.max(0,Math.min(n-1,Math.floor(trefferSeit/0.3*n)));
          else{
            const [von,anz]=lauf||[0,n];
            const zyklus=(u.vizAniPhase!=null&&isFinite(u.vizAniPhase))?u.vizAniPhase*anz:(t*7*anz/9+u.id);
            f=von+Math.floor(((zyklus%anz)+anz)%anz);
          }
          if(!isFinite(f))f=n-1;
          // Gespiegelt wird nur der Ost-Streifen (fuer Westen); die Front nie.
          zeichneBild(e,f,0,0,0,(dd&&d===dd)?diagSpiegel:((dd?diagSpiegel:spiegel)&&d==="east"));   // ersetzte Diagonale: nach Westen weiter gespiegelt
          return;
        }
      }
    }
    // Grundpose der Blickrichtung (eigene West-Pose, falls vorhanden — dann nicht spiegeln).
    const posen=["north","west","south","east"];
    const wunschPose=posen[r0];
    const geladen=(e)=>!!(e&&e.im&&e.mass);
    let pe=z.bilder.get(wunschPose+".png"), poseSpiegeln=false;
    if(!geladen(pe)&&wunschPose==="west"&&geladen(z.bilder.get("east.png"))){ pe=z.bilder.get("east.png"); poseSpiegeln=true; }
    if(!geladen(pe))pe=grund;
    if(diagName){
      const pd=z.bilder.get((k8===1?"south-east":k8===3?"south-west":k8===5?"north-west":"north-east")+".png");
      if(geladen(pd)){ pe=pd; poseSpiegeln=false; }
    }
    let dx=0,dy=0,winkel=0;
    if(art==="walk")dy=-Math.abs(Math.sin((t*7+u.id)*Math.PI/4.5))*1.6*G;
    else if(art==="angriff")dx=(vor||1)*Math.sin(Math.min(1,Math.max(0,1-u.lunge/0.2))*Math.PI)*(PIXEL_NUR_SCHUBSEN?8:4)*G;
    // `istUnten` vor dem literalen art==="treffer"-Zweig: ohne Animationsstreifen (Grundpose-
    // Ersatzbewegung) soll ein Sturz genauso umkippen wie ein echter K.o. (neutraler als die
    // HP-Zuck-Wobble unten, die bei einem zeitlich unbegrenzten Sturz nie zur Ruhe kaeme).
    else if(istUnten){
      const k=Math.min(1,(t-(rec.downT??t))/0.5);
      winkel=(vor<0?-1:1)*k*Math.PI/2;
    }else if(art==="treffer")dx=Math.sin(trefferSeit*60)*1.2*G;
    else if(u.vizJubel)dy=-Math.abs(Math.sin(t*6+u.id))*4*G;
    zeichneBild(pe,0,dx,dy,winkel,poseSpiegeln);
  }
  // FEUERWAFFEN (24.08., Skorpio's SciFi Sprite Pack, s. public/sprites/waffen/quellen.json):
  // "pistole"/"schrotflinte"/"sturmgewehr" als dritte waffe-Option neben "schwert"/"bogen".
  // Nachgemessen: die Blaetter sind 576x256 = 9 Spalten x 4 Reihen zu 64px — das ist das
  // 9-Bilder-GEHZYKLUS-Raster (wie body_walk/ANIBILDER.walk), NICHT das 13-Bilder-Schuss-
  // Raster wie bogen_shoot. Jede Zelle zeigt die Waffe freistehend in Handposition (analog zu
  // bogen.png), nur eben auf den Gehzyklus ausgerichtet statt auf den Schusszyklus. Deshalb
  // eine EIGENE Frame-Zaehlung (WAFFEN_N=9) statt der laufenden Animations-Zaehlung, sonst
  // zeigt Frame 9-12 beim 13-Bilder-"shoot" ins Leere. Zeilenordnung ist Standard-LPC wie
  // beim Koerper (0/1/2/3), nachgemessen an den Seitenansichten in Reihe 1/3.
  const FEUERWAFFEN=["pistole","schrotflinte","sturmgewehr"];
  // REQUISITEN-TABELLE UEBER ALLE CHASSIS (PR 0, Opus-Plan Abschnitt 3.2 — Nachfolger der
  // drei Buehne-Sonderzeilen von 07.09., s. Kommentar bei zeichneSprite). null bedeutet
  // "keine Waffenebene zeichnen" (Kosmetikwaffe b.waffe sperren), ein String bedeutet "immer
  // diese Waffe, unabhaengig von der Kosmetik", undefined (= kein Tabelleneintrag) bedeutet
  // "Kosmetik behalten". Fechten ist real ein Klingengefecht → immer "schwert". Alle anderen
  // Buehnen-Disziplinen sind real unbewaffnet → null; vorher behielten Showcase/Tennis/
  // Wettessen/Speed-Schach/I-Spy noch ihre zufaellige Kosmetikwaffe (derselbe Bug, den die
  // alte Recherche fuer Eiskunstlauf/Breaking schon fand, s. "fechten-eiskunstlauf-breaking-
  // politur-recherche-07-09.md" Abschnitt 0 Punkt 2). Die BAHN gehoert jetzt ausdruecklich
  // mit in die Pruefung — sie tat es vorher NIE (`keineBuehnenWaffe` fragte nur nach
  // `istBuehne(disc)`), und genau das liess einen Takeshi's-Castle-Laeufer mit
  // Schrotflinten-Kosmetik den ganzen Parcours entlanglaufen (Sicht-QA 10.09., Plan
  // Abschnitt 2 Befund 2): niemand laeuft einen Hindernisparcours mit Sturmgewehr.
  // Waffenauswahl fliesst in KEINE Rangtreue-Formel ein, nur in Zeichenpfade
  // (waffeEffektiv wird ausschliesslich bei :2717-2720/:2837/:2842-2845 gelesen) — die
  // Tabelle bildet das heutige Verhalten fuer Fechten/Eiskunstlauf/Breaking 1:1 nach.
  const DISZIPLIN_WAFFE={
    fechten:"schwert",
    eiskunstlauf:null, breaking:null, gewichtheben:null, showcase:null,
    tennis:null, wettessen:null, "speed-schach":null, "i-spy":null,
    // BAHN: niemand laeuft einen Hindernisparcours mit Sturmgewehr.
    spurt:null, staffel:null, "time-trial":null, climbing:null, "takeshis-castle":null
  };
