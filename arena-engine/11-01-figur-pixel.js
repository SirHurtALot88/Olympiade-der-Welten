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
  function angriffFrameSicher(name,dir,f){
    const sperr=name&&PIXEL_ANGRIFF_SPERRFRAMES[name]&&PIXEL_ANGRIFF_SPERRFRAMES[name][dir];
    if(!sperr||!sperr.length)return f;
    while(f>0&&sperr.includes(f))f--;
    return f;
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
    const zeichneBild=(e,f,dx,dy,winkel,spiegeln)=>{
      const m=e.mass;
      ctx.save();
      ctx.imageSmoothingEnabled=false;
      ctx.translate(x+(dx||0),fussY+(dy||0));
      if(winkel)ctx.rotate(winkel);
      if(spiegeln)ctx.scale(-1,1);
      try{ ctx.drawImage(e.im,f*m.fw,0,m.fw,m.fh,-m.mitteX*s,-m.unten*s,m.fw*s,m.fh*s); }catch(err){}
      ctx.restore();
    };
    const vor=(r0===1)?-1:(r0===3)?1:0;
    if(art){
      const def=fig.a[art];
      if(def){
        const wunsch=(r0===2)?"south":(r0===0)?"north":"east";
        const d=def[wunsch]?wunsch:(def.east?"east":"south");
        const [stamm,n]=def[d];
        const e=z.bilder.get(stamm+"-"+d+".png");
        if(e&&e.im&&e.mass){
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
            const zyklus=(u.vizAniPhase!=null&&isFinite(u.vizAniPhase))?u.vizAniPhase*n:(t*7*n/9+u.id);
            f=Math.floor(((zyklus%n)+n)%n);
          }
          if(!isFinite(f))f=n-1;
          // Gespiegelt wird nur der Ost-Streifen (fuer Westen); die Front nie.
          zeichneBild(e,f,0,0,0,spiegel&&d==="east");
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
    let dx=0,dy=0,winkel=0;
    if(art==="walk")dy=-Math.abs(Math.sin((t*7+u.id)*Math.PI/4.5))*1.6*G;
    else if(art==="angriff")dx=(vor||1)*Math.sin(Math.min(1,Math.max(0,1-u.lunge/0.2))*Math.PI)*4*G;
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
