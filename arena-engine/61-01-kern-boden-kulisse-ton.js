  // ===================================================================================
  // DER BODEN, auf dem gekaempft wird.
  //
  // Vorher: eine Flaeche in Themenfarbe und ein paar gestrichelte Linien. Sachlich, aber
  // tot. Chris wollte etwas, das zur Disziplin passt — TDM eine toedliche Kampfarena,
  // Spurt ein Hindernislauf im Freien.
  //
  // Frueher stand hier, das sei bewusst GEZEICHNET statt aus Bildern gebaut, weil
  // OpenGameArt aus dieser Umgebung nicht erreichbar sei. Der Grund ist entfallen: das
  // Netz ist offen, die Kacheln liegen unter /sprites/arena/ und quellen.json belegt zu
  // jeder, aus welchem Blatt sie stammt.
  //
  // Die gezeichnete Fassung bleibt trotzdem stehen — als RUECKFALL. Laedt eine Kachel
  // nicht (Datei geoeffnet statt ausgeliefert, Pfad verschoben), sieht man weiter eine
  // Arena und keine leere Flaeche. Jede Kachel wird einzeln geprueft, nicht der Satz als
  // Ganzes: eine fehlende Fackel darf nicht den Sandboden mitnehmen.
  const bodenSaat=(i)=>{const x=Math.sin(i*127.1)*43758.5453;return x-Math.floor(x);};

  // Die Bausteine liegen als DATEIEN, nicht als base64 in dieser Datei. Zwei Gruende:
  // sie stammen aus fremden Blaettern und sollen dort nachweisbar bleiben, wo ihre
  // Herkunft steht; und ein Kachelsatz je Disziplin waere sonst jedes Mal Ballast im
  // HTML. Die Sprite-Blaetter der Kaempfer liegen weiter eingebettet — die brauchen
  // Farbtausch je Pixel und muessen deshalb ohnehin durch die Leinwand.
  // 17.11. (Chris: "nur noch PixelLab"): `boden_erde` (LPC) faellt aus der Liste -- die einzige
  // Verwendung, die Takeshi-Schlammgrube, liest jetzt die PixelLab-Kachel `boden_schlamm`.
  const A_TEILE=["boden_sand","boden_stein","mauer_ziegel","rasen",
    "bahn_ocker","zaun_holz","baum_1","baum_2","baum_3","baum_4","fackel",
    // Spurt-Stationen (U3) — je eine Kachel je hindernisse[i], s. BAHN_ART.spurt.hindernisBilder
    "hind_huerde","hind_balken","hind_wand","hind_seil","hind_wasser_l","hind_wasser_r",
    "hind_mauer","hind_heu","hind_feuer",
    // Kulissen Batch 15 (Spurt, Rang 3 des Audits): IN-/FINISH-Bogen, aus der HYROX-Rohszene
    // freigestellt (scripts/baue-kulisse-buehnen.py bogen_requisiten(), kulissen_werkzeug.freistellen),
    // nicht aus PixelLab bestellt -- die Rohszene fuehrte sie laut Audit ohnehin schon.
    "spurt_bogen_in","spurt_bogen_finish",
    // Takeshi's Castle: zehn Fallen-Typen + Burg-Kulisse auf vierzehn Stationen, s.
    // BAHN_ART["takeshis-castle"].fallenBild und zeichneFalleTakeshi() weiter unten
    // (docs/design/takeshi-schach-optik-gameplay-plan-05-09.md, Teil B).
    "falle_tuer","falle_strickleiter","falle_spitzen","falle_walze","falle_fass",
    "burg_mauer","burg_turm","burg_tor","deko_rad","boden_eis","deko_banner",
    "deko_pranger","deko_stock","deko_holz",
    // Takeshi's Castle, die Route durch Midoriyama (docs/design/takeshi-schlammroute-plan-06-09.md,
    // Abschnitt 5): die Untergruende der fuenf Gelaende-Zonen und ihrer Umgebungen.
    "boden_wiese","boden_wald","boden_pfad","boden_kies","boden_schlamm","boden_see",
    "boden_sumpf","boden_hang","boden_pflaster",
    // KULISSEN-QS 08.11. (Batch 13, Rang 1 des Audits docs/design/kulissen-qualitaets-audit-08-11.md):
    // drei neue Requisiten fuer "Rahmen statt Material" -- Torii am Routenanfang, Kirschbaeume
    // entlang des Wegs, Tribuenenbloecke an der Strecke. Alle drei fehlen-tolerant wie jede andere
    // Kachel hier (aDa()-Wache), fallen also nie auf eine leere Flaeche zurueck.
    "takeshi_torii","takeshi_kirschbaum","takeshi_tribuene",
    // KULISSEN-QS 08.11. (Batch 14, Rang 2 des Audits docs/design/kulissen-qualitaets-audit-08-11.md):
    // drei neue Requisiten fuer "Rahmen statt Material" an der Kletterwand -- Hallenmatte als
    // Bodenkachel, Kreidebeutel am Wandfuss, Eiszapfen am Eisfall-Ueberhang. Fehlen-tolerant wie
    // jede andere Kachel hier (aDa()-Wache), s. bodenWand() unten.
    "climbing_matte","climbing_kreidebeutel","climbing_eiszapfen",
    // Sicht-Audit 16.11.: Sicherungsstation (Seilsack + Sicherungsgeraet am Bodenanker) statt der
    // Strichfigur als Sicherer -- eine Requisite, keine Figur (neue Charaktere sind gesperrt).
    "climbing_seilsack",
    // I-Spy-Darstellung 16.11.: die vorhandenen PixelLab-Truhen (drei Stufen, zu/offen) fuer die
    // Truhen-Faecher der Doppelmoebel, s. ispyZeichneMoebelBild(). Keine neue Bestellung.
    "truhe_1_zu","truhe_1_offen","truhe_2_zu","truhe_2_offen","truhe_3_zu","truhe_3_offen",
    // I-Spy-Nachbesserung 17.11. (Chris: "nur noch neue PixelLab-Assets"): die uebrigen Moebel der
    // Fundorte als Requisiten, s. ISPY_MOEBEL_BILD. Fehlen-tolerant (aDa()-Wache), Rueckfall Primitiv.
    "ispy_schreibtisch","ispy_schreibtisch_durchsucht","ispy_aktenschrank","ispy_aktenschrank_offen",
    "ispy_verhoerstuhl","ispy_tuer",
    // HYROX-Arena B 17.11.: die sieben echten Geraete (Rudern entfaellt), PixelLab, s. HYROX_GERAETE.
    "hyrox_skierg","hyrox_schlitten_schub","hyrox_schlitten_zug","hyrox_burpee","hyrox_wallball","hyrox_farmers","hyrox_sandsack",
    // Nur-PixelLab-Audit 17.11. (docs/design/pixellab-nur-neue-assets-audit-17-11.md, 0-Gen.-Schritte):
    // schon bezahlte, bisher ungenutzte PixelLab-Bilder statt Canvas-Primitiven -- Hatz-Fegearm,
    // Breaking-Pfahl am Folterplatz, Wettessen-Tellerstapel (Gericht Pfannkuchen). Fehlen-tolerant (aDa()-Wache), Rueckfall
    // bleibt die alte Primitiv-Zeichnung. Die Ekel-Teller (schleim/krabbler) bleiben fuer das geplante
    // "Ekelroulette" liegen -- unter den fuenf Gerichten des Tages waeren sie falsch.
    "falle_fegearm","breaking_pfahl","wettessen_teller_normal",
    // EFFEKT-PILOT 17.11. (Chris: "hud Effekte und schiri auch über Pixel lab"): Hieb-Bogen als
    // PixelLab-VFX (POST /v2/vfx, pro), neutral weiss/grau, 7 Bilder a 56 px als Streifen, zur
    // Laufzeit in Teamfarbe getoent (hiebBildGetoent). Rueckfall: der Canvas-Bogen in zeichneEffekte().
    "fx_hieb",
    // H1-EFFEKTE 17.11. (Chris: "effekte -> ja"): PixelLab /v2/vfx, waagerechte Streifen, s. FX_BILD.
    "fx_feuerwerk","fx_konfetti","fx_funken","fx_klingen","fx_bodenstaub","fx_eisstaub","fx_spritzer"];
  const aBild={}, aMuster={};
  for(const n of A_TEILE){const im=new Image();im.src="/sprites/arena/"+n+".png";aBild[n]=im;}
  const aDa=n=>{const im=aBild[n];return !!im&&im.complete&&im.naturalWidth>0;};
  const aMust=n=>{ if(!aDa(n))return null;
    if(!aMuster[n])aMuster[n]=ctx.createPattern(aBild[n],"repeat");
    return aMuster[n]; };

  // ILLUSTRIERTE KULISSEN (03.11.). Chris, nach einem Live-Screenshot: "Wenn ich in die battle
  // arena gehe sieht das immernoch alles ALT aus." Die Kulissen der Asset-Runde (public/szenen/,
  // Registry lib/foundation/discipline-scenes.ts) liefen nur in der Demo-Szene, die der Battle
  // Mode nicht zeigt. scripts/baue-arena-kulissen.py schneidet ihre sauberen Hintergruende (ohne
  // Demo-Figuren, Hindernisse zugemalt) auf diese Leinwand zu und listet sie in
  // battle-mode.kulissen.js (window.__ARENA_KULISSEN = {disziplinId:[{id,label,bild}]}).
  //
  // Welche Variante ein Spiel zeigt, entscheidet kulisseWaehlen() beim reset(): ein eigener
  // String-Hash aus Disziplin, Spielsaat und Paarung — dieselbe Begegnung zeigt immer dieselbe
  // Kulisse, verschiedene Begegnungen wechseln. KEIN rr(), kein Zugriff auf `seed`: die Wahl
  // beruehrt weder Simulation noch Wertung. Laedt das Bild nicht (oder fehlt die Liste, etwa im
  // Headless-Runner), zeichnet der Boden unveraendert die alte Fassung.
  const KULISSEN=(typeof window!=="undefined"&&window.__ARENA_KULISSEN&&typeof window.__ARENA_KULISSEN==="object")?window.__ARENA_KULISSEN:{};
  const kulisseBilder={};
  let kulisseAktiv=null;
  // FNV-1a plus Schluss-Durchmischung: ohne sie verteilen sich Saaten, die sich nur in einer
  // Ziffer unterscheiden, schlecht auf zwei oder drei Varianten. KEINE DRITTE EIGENE
  // IMPLEMENTIERUNG (Opus-Review-Fund, 03.11.: stand hier als dritter, fast identischer
  // FNV-1a-plus-Avalanche-Hash neben normalisiereSaat() -- dieselbe FNV-1a-Schleife -- und
  // ispyMischeHash() -- derselbe Zweck "Saat deterministisch streuen, kein rr()" -- obwohl
  // beide schon existieren): der Text-Teil ist wortwoertlich normalisiereSaat(), die
  // Durchmischung ist ispyMischeHash().
  const kulisseHash=(s)=>ispyMischeHash(normalisiereSaat(s));
  // SICHT-QA (Uebersichts-Paket Wettessen 03.11.): window.__arena.kulisseQa(id) pinnt eine Variante
  // ueber jeden reset() hinweg (kulisseProbe(saat) allein wurde vom naechsten reset() beim
  // Anpfiff wieder ueberschrieben). null = wieder die Hash-Wahl. Reine Screenshot-Hilfe.
  let kulisseQaId=null;
  function kulisseWaehlen(saat){
    const liste=KULISSEN[disc];
    if(!Array.isArray(liste)||!liste.length){ kulisseAktiv=null; return; }
    const meta=(echterKader&&echterKader.meta)||{};
    const schluessel=[disc, saat==null?"":String(saat), meta.heimTeamId||"", meta.gastTeamId||"", meta.spieltag??""].join("|");
    // GEBUCHTE VARIANTE ZUERST (Oberflaechen-Effekte 08.11.): reichen Host/Runner je Disziplin
    // eine Kulisse mit (`kulisseByDisciplineId`, aus waehleKulisseFuerFixture()), zeigt die Arena
    // genau den Platz, auf dem die Wertung gespielt wird (s. kulisseSpielId). Ohne das Feld --
    // jede bisherige Einbettung -- exakt die bisherige Hash-Wahl.
    const gebucht=echterKader&&echterKader.kulisseByDisciplineId&&echterKader.kulisseByDisciplineId[disc];
    const v=(kulisseQaId&&liste.find(k=>k.id===kulisseQaId))
      ||(typeof gebucht==="string"&&liste.find(k=>k.id===gebucht))
      ||liste[kulisseHash(schluessel)%liste.length];
    // rand (Batch 12, 08.11.): Staerke der Rand-Vignette, 1 = wie bisher; Showcase/Breaking 0.5, weil
    // ihr Licht jetzt im Bild steckt (Prospekt, Kegel, Fackeln) und der Rand sonst Raenge/Fackeln schluckt.
    kulisseAktiv={disc, id:v.id, label:v.label, bild:v.bild, dunkel:Number.isFinite(v.dunkel)?v.dunkel:0.25,
      rand:Number.isFinite(v.rand)?v.rand:1};
    if(!kulisseBilder[v.bild]){
      const im=new Image();
      // Steht das Spiel noch (vor dem Anpfiff), zeichnet niemand nach — also einmal
      // selbst nachzeichnen, sobald das Bild da ist, statt bis zum Anpfiff den alten Boden zu zeigen.
      im.onload=()=>{ try{ if(!running&&kulisseAktiv&&kulisseAktiv.bild===v.bild&&kulisseAktiv.disc===disc)draw(); }catch(e){} };
      im.src=v.bild; kulisseBilder[v.bild]=im;
    }
  }
  // Fertig = keine Kulisse gewaehlt, oder ihr Bild ist geladen bzw. endgueltig fehlgeschlagen
  // (der Anpfiff wartet darauf wie auf die Figuren, s. spielLaeuft).
  function kulisseGeladen(){
    if(!kulisseAktiv||kulisseAktiv.disc!==disc)return true;
    const im=kulisseBilder[kulisseAktiv.bild];
    return !im||im.complete;
  }
  // Zeichnet die gewaehlte Kulisse samt Lesbarkeits-Schicht; false = nichts gezeichnet
  // (keine Kulisse fuer diese Disziplin oder Bild noch nicht geladen) -> alter Boden.
  // versatzY (Kulissen-Integration 07.11., Climbing): die Kulisse ist dann eine senkrecht nahtlose
  // Kachel und wird um versatzY nach oben verschoben gezeichnet (zwei Kopien), damit eine scrollende
  // Wand mit der Kamera mitlaeuft. Reine Anzeige.
  function kulisseZeichnen(versatzY){
    if(!kulisseAktiv||kulisseAktiv.disc!==disc)return false;
    const im=kulisseBilder[kulisseAktiv.bild];
    if(!im||!im.complete||!im.naturalWidth)return false;
    if(Number.isFinite(versatzY)&&versatzY!==0){
      const y0=-(((versatzY%H)+H)%H);
      ctx.drawImage(im,0,y0,W,H); ctx.drawImage(im,0,y0+H,W,H);
    } else ctx.drawImage(im,0,0,W,H);
    // LESBARKEIT: die Kulissen reichen von Schnee (hell) bis Lava (dunkel), die Kaempfer
    // samt Namen und Ringen muessen auf jeder stehen. Eine gleichmaessige Abdunklung nimmt
    // dem Schnee die Blendung — wie stark, rechnet der Generator je Bild aus seiner mittleren
    // Helligkeit aus (`dunkel`), damit Lava nicht im Schwarz versinkt. Der Radialverlauf (wie
    // im alten Sandboden) traegt die Tiefe und lenkt den Blick zur Mitte.
    ctx.fillStyle="rgba(10,10,16,"+kulisseAktiv.dunkel+")";ctx.fillRect(0,0,W,H);
    const v=ctx.createRadialGradient(MID,H/2,60,MID,H/2,W*0.62);
    const rd=kulisseAktiv.rand;
    v.addColorStop(0,"rgba(0,0,0,0)");v.addColorStop(0.6,"rgba(0,0,0,"+(0.18*rd)+")");
    v.addColorStop(1,"rgba(0,0,0,"+(0.48*rd)+")");
    ctx.fillStyle=v;ctx.fillRect(0,0,W,H);
    return true;
  }

  // Liegt gerade eine geladene Kulisse unter dieser Disziplin? Fuer Zeichnungen, die nach dem Boden
  // noch eine eigene vollflaechige Grundfarbe legen (zeichneBreaking) und sie dann durchscheinend
  // statt deckend zeichnen muessen. Reine Anzeige-Abfrage.
  function kulisseSichtbar(){
    if(!kulisseAktiv||kulisseAktiv.disc!==disc)return false;
    const im=kulisseBilder[kulisseAktiv.bild];
    return !!(im&&im.complete&&im.naturalWidth);
  }

  // Speed-Schach-Buehnenbild: dieselbe Datei-statt-base64-Idee, eigener Ordner
  // (public/sprites/buehne/, quellen.json dort — Fable-Plan 05.09., Teil A.2). Brett
  // und Tisch sind Canvas-Primitiven, nur die Figuren sind ein Blatt. Laedt es nicht,
  // zeichnet zeichneSchachBrett() helle/dunkle Kreise statt Figuren (derselbe
  // Rueckfall-Grundsatz wie bei jeder A_TEILE/BK_TEILE-Kachel).
  const SB_TEILE=["schach_weiss","schach_schwarz"];
  const sbBild={};
  for(const n of SB_TEILE){const im=new Image();im.src="/sprites/buehne/"+n+".png";sbBild[n]=im;}
  const sbDa=n=>{const im=sbBild[n];return !!im&&im.complete&&im.naturalWidth>0;};

  // HYROX-HALLE (Hallenrunde-PR, Design-Dokument 6.6): dieselbe Datei-statt-base64-Idee wie
  // SB_TEILE/A_TEILE oben, eigener kleiner Lader statt eines Eintrags in A_TEILE --
  // `tests/arena-kulissen.test.ts` prueft fuer A_TEILE-Eintraege PNG-Masse, dieses Bild ist
  // aber ein JPEG (s. unten, scripts/baue-kulisse-buehnen.py --hyrox-arena). Laedt es nicht (oder
  // fehlt die Datei, etwa im Headless-Runner), zeichnet bodenHyroxHalle() den Vektor-
  // Rueckfall (derselbe Rueckfall-Grundsatz wie bei jeder A_TEILE/BK_TEILE-Kachel).
  // ARENA B (17.11.): PixelLab-Breitformat 792x300, auf 1240x470 gezogen; vorher hyrox_halle.jpg (1680x960,
  // aus der alten Szene abgeleitet, entfernt). Name des Feldes bleibt eine Lader-Tabelle, damit ein
  // spaeteres zweites Motiv nur einen Eintrag braucht.
  const hallenBild={hyrox_arena:new Image()};
  hallenBild.hyrox_arena.src="/sprites/arena/hyrox_arena.jpg";
  const hallenDa=()=>{const im=hallenBild.hyrox_arena;return !!im&&im.complete&&im.naturalWidth>0;};

  // Basketball-Halle: dieselbe Datei-statt-base64-Idee wie A_TEILE oben, nur eigener
  // Ordner (Fables Recherche, 24.08., quellen.json dort). Selber Rueckfall-Grundsatz:
  // laedt ein Bild nicht, zeichnet bodenFeldspiel weiter die alte Vektor-Fassung.
  // (korb_topdown.png bleibt als Datei liegen, wird aber nicht mehr geladen — die Korbanlage ist ersetzt.)
  // Korbanlage in zwei Ebenen + Schussuhr-Rahmen: Fable 17.11. (docs/design/basketball-assets-17-11.md).
  const BK_TEILE=["parkett","zuschauer","ball",
    "korb_links_hinten","korb_links_vorne","korb_rechts_hinten","korb_rechts_vorne","schussuhr_rahmen"];
  const bkBild={}, bkMuster={};
  for(const n of BK_TEILE){const im=new Image();im.src="/sprites/basketball/"+n+".png";bkBild[n]=im;}
  const bkDa=n=>{const im=bkBild[n];return !!im&&im.complete&&im.naturalWidth>0;};
  const bkMust=n=>{ if(!bkDa(n))return null;
    if(!bkMuster[n])bkMuster[n]=ctx.createPattern(bkBild[n],"repeat");
    return bkMuster[n]; };

  // Football-Assets (docs/design/football-assets.md, Kenney Sports Pack, CC0 — dieselbe
  // Datei-statt-base64-Idee wie A_TEILE/BK_TEILE oben). Nur `ball_football` wird diese
  // Runde tatsaechlich gezeichnet (getragener/geworfener Ball, s. fsBall-Rendering
  // weiter unten); die drei Helm-Blickwinkel sind geladen und liegen bereit fuer eine
  // kuenftige Overlay-Zeichenfunktion (analog zu zeichneHockeyschlaeger), aber in dieser
  // Runde noch ungenutzt — s. Abschlussbericht.
  const FK_TEILE=["ball_football","helmet_white1","helmet_white2","helmet_white3"];
  const fkBild={};
  for(const n of FK_TEILE){const im=new Image();im.src="/sprites/football/"+n+".png";fkBild[n]=im;}
  const fkDa=n=>{const im=fkBild[n];return !!im&&im.complete&&im.naturalWidth>0;};

  // Basketball-Sound (Fables Recherche, 24.08.): lag als Datei bereit, aber die ganze
  // Datei hatte bisher KEINERLEI Audio-Infrastruktur (kein <audio>, kein Audio(), kein
  // AudioContext — nachgeprueft). Ein-Schuss-Effekte ueber einen kleinen Pool (mehrere
  // gleichzeitige Instanzen moeglich, z.B. wenn zwei Treffer knapp hintereinander fallen),
  // Dribbeln/Publikum als EIN Loop-Objekt je Kanal, gestartet/gestoppt vom Play-Button
  // (echte Nutzergeste — Browser blocken Audio sonst).
  // Lautstaerke-Regler (Chris' Fund, 25.08.): es gab ueberhaupt keine Moeglichkeit, den
  // Basketball-Ton auszuschalten oder leiser zu stellen — anders als "bisher in der
  // Arena", wo es diesen Regler schon gibt. bkVolume/bkMuted sind der globale
  // Multiplikator ueber JEDEN bkSfx/bkLoop-Aufruf, in localStorage gemerkt, damit die
  // Einstellung eine Sitzung ueberlebt.
  let bkVolume=(()=>{ const v=parseFloat(localStorage.getItem("bkVolume")); return isFinite(v)&&v>=0&&v<=1?v:0.6; })();
  let bkMuted=localStorage.getItem("bkMuted")==="1";
  // MISCHPULT (Chris 31.12.): Gesamt (bkVolume) mal Kanal. Kanaele: effekte, kommentar, publikum. Spricht der
  // Kommentator, treten Effekte und Publikum zurueck. Regler-Oberflaeche: 61-52. Nur Ton, kein rr(), keine Wertung.
  // <mischer> (Test tests/ton-mischer.test.ts wertet genau diesen Block aus)
  const TON_KANAL_STANDARD={effekte:0.8,kommentar:1,publikum:0.7};
  const TON_DUCK=0.45;
  // Publikum und Umgebung erkennt man am Dateinamen, alles andere ist ein Effekt.
  function tonKanalVon(datei){ return /publikum|jubel|raunen|applaus|lava|hoehle|wind/.test(String(datei))?"publikum":"effekte"; }
  // Viele Treffer zugleich duerfen nicht uebersteuern: ab dem vierten Klang leiser, ab dem siebten keiner mehr.
  function tonStapel(laufend){ return laufend>=6?0:laufend>2?Math.sqrt(3/(laufend+1)):1; }
  // </mischer>
  const TON_KANAL_SCHLUESSEL={effekte:"olyTonEffekte",kommentar:"olyTonKommentar",publikum:"olyTonPublikum"};
  const tonKanal={};
  for(const k in TON_KANAL_STANDARD){ const v=parseFloat(localStorage.getItem(TON_KANAL_SCHLUESSEL[k])); tonKanal[k]=isFinite(v)&&v>=0&&v<=1?v:TON_KANAL_STANDARD[k]; }
  function tonSprecherAn(){ try{ return !!komAktuell&&tonKanal.kommentar>0; }catch(e){ return false; } } // komAktuell: 70-02
  // /0.6, weil 0.6 die alte Default-Basislautstaerke war
  const bkPegel=(basis,kanal="effekte")=>bkMuted?0:basis*bkVolume/0.6*tonKanal[kanal]*(kanal!=="kommentar"&&tonSprecherAn()?TON_DUCK:1);
  // Ein-Schuss-Effekte aller Quellen laufen hier durch, damit sie sich gemeinsam zaehlen.
  const tonLaufend=new Set();
  function tonAbspielen(audio,vol){
    for(const a of tonLaufend)if(a===audio||a.paused||a.ended)tonLaufend.delete(a);
    const f=tonStapel(tonLaufend.size); if(!f)return false;
    audio.currentTime=0; audio.volume=Math.min(1,vol*f); const p=audio.play(); if(p&&p.catch)p.catch(()=>{});
    tonLaufend.add(audio); return true;
  }
  // Synth-Toene: gemeinsamer Begrenzer vor dem Ausgang.
  let tonBegrenzer=null;
  function tonAusgang(ctx){
    if(tonBegrenzer&&tonBegrenzer.context===ctx)return tonBegrenzer;
    try{
      const c=ctx.createDynamicsCompressor(); c.threshold.value=-12; c.ratio.value=8; c.attack.value=0.003; c.release.value=0.2;
      c.connect(ctx.destination); tonBegrenzer=c; return c;
    }catch(e){ return ctx.destination; }
  }
  const bkSfxPool={};
  function bkSfx(name,vol){
    if(schnelldurchAktiv)return; // Quick-Sim, s. sfx()
    try{
      let pool=bkSfxPool[name];
      if(!pool){pool=bkSfxPool[name]=[0,1,2].map(()=>{const a=new Audio("/sound/basketball/"+name);a.preload="auto";return a;});}
      const frei=pool.find(a=>a.paused||a.ended)||pool[0];
      const kanal=tonKanalVon(name), v=bkPegel((vol??0.6)*KL_BK,kanal); // Pegel wie die anderen Disziplinen (61-50)
      if(kanal==="effekte"){ tonAbspielen(frei,v); return; }
      frei.currentTime=0; frei.volume=Math.min(1,v); frei.play().catch(()=>{});
    }catch(e){}
  }
  // Fable-Fund (Animations-Runde, 25.08.): Chris — "der Ton soll wirklich nur spielen,
  // wenn der Ball auf dem Boden aufkommt." Bisher lief dribbeln.mp3 als dauerhafter
  // Ambient-Loop ab Spielstart, komplett unabhaengig vom sichtbaren Ball (der bisher
  // ohnehin nicht bounct hat). Jetzt gibt es je Bodenkontakt einen echten Einzelschuss
  // ueber bkSfx (s. stepBasketballLive, BK_DRIBBEL_PERIODE) — der alte Loop wird deshalb
  // nicht mehr gestartet. Die Publikums-Ambience bleibt: sie beschreibt die Halle, nicht
  // den Ball, und macht die Stille zwischen zwei Dribbeln nicht leer.
  const bkLoop={publikum:null};
  // Laufende Publikums-Schleifen auf den aktuellen Pegel (Regler, Kommentator).
  function tonKanaeleNachziehen(){
    try{
      if(bkLoop.publikum)bkLoop.publikum.volume=Math.min(1,bkPegel(0.16*KL_BK_PUBLIKUM,"publikum"));
      const a=tonLoopAktiv&&tonLoopAktiv.audio; if(a){ a._basis=Math.min(1,bkPegel(a._roh,"publikum")); a.volume=a._basis; }
    }catch(e){}
  }
  function bkLoopLautstaerkeAnwenden(){
    tonKanaeleNachziehen();
    kommentarLautstaerkeAnwenden(); // Kommentar-Stimme (70-02)
  }
  function bkLoopStart(){
    if(!bkLoop.publikum){
      bkLoop.publikum=new Audio("/sound/basketball/publikum_ambiente.ogg");bkLoop.publikum.loop=true;
    }
    bkLoopLautstaerkeAnwenden();
    bkLoop.publikum.play().catch(()=>{});
  }
  function bkLoopPause(){ if(bkLoop.publikum)bkLoop.publikum.pause(); }
  function bkLoopStop(){ bkLoopPause(); if(bkLoop.publikum)bkLoop.publikum.currentTime=0; }

  // TON-SCHICHT FUER VIER DISZIPLINEN (PR 0, Opus-Plan "opus-plan-feinschliff-vier-
  // disziplinen-09-10.md" Abschnitt 3.1). NICHT dasselbe wie der Basketball-Block oben:
  // bkSfx()/bkLoop* spielen fertige Dateien aus public/sound/basketball/ ab, die es fuer
  // die vier Zieldisziplinen dieser Runde (Gewichtheben, Eiskunstlauf, Breaking, Takeshi's
  // Castle) nicht gibt und in dieser Umgebung auch nicht gibt (CLAUDE.md: der
  // Umgebungs-Proxy laesst nur GitHub/npm durch, jede andere Audio-Quelle scheitert mit
  // "403 CONNECT tunnel failed"). sfx() erzeugt seine Toene deshalb PROZEDURAL per
  // WebAudio — ein eigener AudioContext, ein einmalig gebauter Rausch-Puffer, und fuenf
  // kleine Bausteine (tonKlick/tonSchlag/tonMetall/tonRauschen/tonTon), aus denen sich der
  // ganze Katalog zusammensetzt. bkVolume/bkMuted/bkPegel() werden WIEDERVERWENDET, nicht
  // dupliziert — ein Regler in der UI soll weiterhin jeden Ton im Spiel steuern, Basketball
  // eingeschlossen.
  //
  // DER WEG ZURUECK BLEIBT OFFEN: jeder TON_KATALOG-Eintrag darf statt {synth:...} ein
  // {datei:"/sound/<disziplin>/<name>.ext"} tragen. sfx()/tonLoopStart() bevorzugen dann
  // die Datei und fallen nur zurueck auf den Synth, wenn keine da ist. Wer spaeter echte
  // Aufnahmen einspielt, aendert eine Tabellenzeile, keinen Code.
  //
  // HARTE REGEL, PROJEKTWEIT: sfx()/tonLoopStart()/tonLoopStop() rufen NIEMALS rr() auf
  // (der lineare Kongruenzgenerator hat EINEN globalen Zustand — ein zusaetzlicher Zug
  // daraus verschoebe jede spaetere Ziehung und damit die Rangtreue jeder Disziplin) und
  // schreiben NIEMALS auf u/TEILNEHMER/LAEUFER. Sie lesen hoechstens Argumente — sonst
  // nichts. disziplinProbe()/miss-alle-disziplinen.mjs duerfen diese Funktionen unbesorgt
  // mitlaufen lassen.
  let tonCtx=null;
  function tonKontext(){
    if(instanzGestoppt)return null; // nach stoppeInstanz() keinen neuen AudioContext mehr aufmachen (Opus-Review #1510, SOLLTE 2)
    if(tonCtx)return tonCtx;
    try{ tonCtx=new (window.AudioContext||window.webkitAudioContext)(); }catch(e){ tonCtx=null; }
    return tonCtx;
  }
  // Autoplay-Sperre: derselbe Grundsatz wie beim Basketball-Ton — der Browser blockt Audio
  // ohne echte Nutzergeste. Der #play-Klick weiter unten ruft ctx.resume() auf; jeder
  // sfx()-Aufruf VOR dieser Geste ist wegen des try/catch ein stiller No-Op, nie ein Fehler.
  let tonRauschPuffer=null;
  function tonRauschPufferHolen(ctx){
    if(tonRauschPuffer)return tonRauschPuffer;
    const sekunden=2, sr=ctx.sampleRate;
    const buf=ctx.createBuffer(1,Math.floor(sr*sekunden),sr);
    const data=buf.getChannelData(0);
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
    tonRauschPuffer=buf;
    return buf;
  }
  function tonHuelle(gain,t0,attack,decay,peak){
    gain.gain.cancelScheduledValues(t0);
    gain.gain.setValueAtTime(0,t0);
    gain.gain.linearRampToValueAtTime(Math.max(peak,0.0001),t0+attack);
    gain.gain.exponentialRampToValueAtTime(0.0001,t0+attack+decay);
  }
  // Baustein 1/5: klick — kurzer gefilterter Rauschimpuls. Kufenschlag, Beat-Hi-Hat.
  function tonKlick(vol,frequenz,dauer){
    const ctx=tonKontext(); if(!ctx)return;
    const buf=tonRauschPufferHolen(ctx);
    const src=ctx.createBufferSource(); src.buffer=buf;
    const filt=ctx.createBiquadFilter(); filt.type="highpass"; filt.frequency.value=frequenz??1800;
    const gain=ctx.createGain();
    const t0=ctx.currentTime, d=dauer??0.045;
    tonHuelle(gain,t0,0.001,d,bkPegel(vol??0.5));
    src.connect(filt); filt.connect(gain); gain.connect(tonAusgang(ctx));
    src.start(t0); src.stop(t0+d+0.03);
  }
  // Baustein 2/5: schlag — Sinus mit Frequenz-Abfall (oder -Anstieg). Hantel-Aufsetzer,
  // Sturz, Falle, Sprungansatz.
  function tonSchlag(vol,f0,f1,dauer){
    const ctx=tonKontext(); if(!ctx)return;
    const osc=ctx.createOscillator(); osc.type="sine";
    const gain=ctx.createGain();
    const t0=ctx.currentTime, d=dauer??0.18;
    osc.frequency.setValueAtTime(Math.max(f0??220,1),t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(f1??60,1),t0+d);
    tonHuelle(gain,t0,0.002,d,bkPegel(vol??0.6));
    osc.connect(gain); gain.connect(tonAusgang(ctx));
    osc.start(t0); osc.stop(t0+d+0.03);
  }
  // Baustein 3/5: metall — zwei leicht verstimmte Rechtecke durch einen Bandpass.
  // Scheibenklirren, Stangen-Klack, Gong.
  function tonMetall(vol,frequenz,dauer){
    const ctx=tonKontext(); if(!ctx)return;
    const filt=ctx.createBiquadFilter(); filt.type="bandpass"; filt.frequency.value=frequenz??900; filt.Q.value=5;
    const gain=ctx.createGain();
    const t0=ctx.currentTime, d=dauer??0.25;
    tonHuelle(gain,t0,0.001,d,bkPegel(vol??0.6));
    for(const verstimmung of [1,1.0075]){
      const osc=ctx.createOscillator(); osc.type="square"; osc.frequency.value=(frequenz??900)*verstimmung;
      osc.connect(filt); osc.start(t0); osc.stop(t0+d+0.03);
    }
    filt.connect(gain); gain.connect(tonAusgang(ctx));
  }
  // Baustein 4/5: rauschen — gefiltertes Rauschen, einmalig ODER als Loop (Publikum, Beat-
  // Unterbett). loop:true liefert das Knoten-Paar zurueck, damit tonLoopStop() es stoppen kann.
  function tonRauschen(vol,bandMitte,dauer,loop){
    const ctx=tonKontext(); if(!ctx)return null;
    const buf=tonRauschPufferHolen(ctx);
    const src=ctx.createBufferSource(); src.buffer=buf; src.loop=!!loop;
    const filt=ctx.createBiquadFilter(); filt.type="bandpass"; filt.frequency.value=bandMitte??1200; filt.Q.value=0.8;
    const gain=ctx.createGain();
    const t0=ctx.currentTime;
    if(loop){ gain.gain.setValueAtTime(0,t0); gain.gain.linearRampToValueAtTime(bkPegel(vol??0.16,"publikum"),t0+0.6); }
    else tonHuelle(gain,t0,0.01,dauer??0.4,bkPegel(vol??0.5));
    src.connect(filt); filt.connect(gain); gain.connect(tonAusgang(ctx));
    src.start(t0);
    if(!loop)src.stop(t0+(dauer??0.4)+0.05);
    return {src,gain};
  }
  // Baustein 5/5: ton — reiner Sinus mit weicher Huelle. Ansage-Gong, Torsignal.
  function tonTon(vol,frequenz,dauer){
    const ctx=tonKontext(); if(!ctx)return;
    const osc=ctx.createOscillator(); osc.type="sine"; osc.frequency.value=frequenz??880;
    const gain=ctx.createGain();
    const t0=ctx.currentTime, d=dauer??0.3;
    tonHuelle(gain,t0,0.02,d,bkPegel(vol??0.6));
    osc.connect(gain); gain.connect(tonAusgang(ctx));
    osc.start(t0); osc.stop(t0+d+0.05);
  }
  // Zwei kleine Verbundtoene aus den fuenf Bausteinen — kein sechster Baustein, nur eine
  // Komposition der vorhandenen.
  function tonDoppelton(vol,f1,f2,dauer){
    const ctx=tonKontext(); if(!ctx)return;
    const d=dauer??0.32;
    tonTon(vol,f1,d*0.55);
    const c2=tonKontext(); if(!c2)return;
    const osc=c2.createOscillator(); osc.type="sine"; osc.frequency.value=f2;
    const gain=c2.createGain();
    const t0=c2.currentTime+d*0.32;
    tonHuelle(gain,t0,0.015,d*0.5,bkPegel(vol??0.6));
    osc.connect(gain); gain.connect(tonAusgang(c2));
    osc.start(t0); osc.stop(t0+d*0.5+0.05);
  }
  function tonBuzzer(vol,dauer){
    const ctx=tonKontext(); if(!ctx)return;
    const osc=ctx.createOscillator(); osc.type="sawtooth"; osc.frequency.value=110;
    const gain=ctx.createGain();
    const t0=ctx.currentTime, d=dauer??0.3;
    const peak=bkPegel(vol??0.5);
    gain.gain.setValueAtTime(peak,t0);
    gain.gain.setValueAtTime(peak,t0+d*0.8);
    gain.gain.linearRampToValueAtTime(0.0001,t0+d);
    osc.connect(gain); gain.connect(tonAusgang(ctx));
    osc.start(t0); osc.stop(t0+d+0.03);
  }

  // Katalog je Disziplin. Die anderen acht Disziplinen bleiben hier ABSICHTLICH ohne
  // Eintrag (Opus-Plan Abschnitt 9.3: "Ton fuer die uebrigen 15 Disziplinen ... ist je
  // Disziplin eine eigene kleine Runde" — Stand nach Hockeys Runde hier (E2, 10.09.): mit
  // Basketballs separatem bkSfx()/Audio-Dateien-System dazugezaehlt sind das jetzt 12 von
  // 20 mit irgendeiner Tonbehandlung, acht bleiben offen) — sfx() auf eine unbekannte
  // Disziplin/ein unbekanntes Ereignis ist ein stiller No-Op, kein Fehler.
  // SOUND-GRUNDSTOCK (13.12.): echte CC0-Aufnahmen aus public/sound/grundstock/ (Herkunft je Datei in
  // quellen.json dort, Wächter tests/sound-grundstock-quellen.test.ts). Eintraege mit `datei` (String oder
  // Feld fuer Varianten) schlagen den Synth; wer eine Datei wieder herausnimmt, laesst die Zeile auf {synth} zurueckfallen.
  const G="/sound/grundstock/";
  const TON_KATALOG={
    gewichtheben:{
      ansage:        {synth:(vol)=>tonTon(vol,300,0.5)},
      stange_hoch:   {synth:(vol)=>tonMetall(vol,650,0.22)},
      gueltig:       {synth:(vol)=>tonDoppelton(vol,660,990,0.3)},
      ungueltig:     {synth:(vol)=>tonBuzzer(vol,0.35)},
      scheiben_fall: {synth:(vol)=>{ tonMetall((vol??0.6)*0.85,600,0.3); tonRauschen((vol??0.6)*0.6,280,0.4,false); }},
      publikum:      {loop:true, synth:(vol)=>tonRauschen(vol,500,0,true)},
      // H3 (Broadcast-Optik-Recherche 27.09., Klasse A): PUBLIKUM ALS TONSPUR DES VERSUCHS
      // (Doku Abschnitt 4, "die Tonspur macht aus drei Sekunden ein Ereignis"). Drei neue
      // Ereignisse aus genau den vier Phasen, die stepHeben() ohnehin schon durchlaeuft
      // (boden/antritt/zug/hoch|ablage, s. dortiger Kommentar) -- kein sechster
      // Ton-Baustein, dieselben fuenf Primitive wie ueberall im Katalog:
      //  - klatschen: kurzer, heller Klick beim Uebergang boden->antritt (der Heber tritt
      //    an) -- der Rhythmus entsteht aus MEHREREN, ENGER WERDENDEN Klicks (s. Aufrufer
      //    in stepBuehne), nicht aus einem einzelnen Ton.
      //  - ausbruch: Rauschen-Anschwellen, ZUSAETZLICH zum bestehenden "gueltig"-Doppelton
      //    beim Uebergang zug->hoch -- das Publikum, nicht nur die Anzeigetafel, reagiert.
      //  - raunen: tiefes, kurzes Rauschen, ZUSAETZLICH zum bestehenden "ungueltig"-Buzzer
      //    beim direkten Uebergang zug->ablage (der echte Fehlversuch, s. Doku-Warnung zur
      //    Spoiler-Falle bei H2.2 -- derselbe Direktsprung, den zeichneHeben() dafuer schon
      //    auswertet).
      klatschen: {synth:(vol)=>tonKlick(vol,2800,0.05)},
      ausbruch:  {datei:G+"jubel_kurz.mp3", abstand:6, prio:"hoch", duck:3},
      raunen:    {datei:G+"raunen.mp3", abstand:5},
      // G3 (Fable-Ideen 30.09., Politur A): KREIDE-KLICK, wenn die Ansage am Meldetisch
      // nachgezogen wird (s. `r.ansageAlt`-Aufruf). Kurzer, heller Klick wie `klatschen`,
      // aber auf einer eigenen, tieferen Tonhoehe, damit beide Ereignisse unterscheidbar
      // bleiben.
      kreide:    {synth:(vol)=>tonKlick(vol,1800,0.04)},
      // SANDSACK-FINALE (Paket 2, Task #58, Fable-Papier Abschnitt 6): neun Ereignisse, ALLE
      // aus den fuenf vorhandenen Primitiven (kein sechster Baustein, Katalog-Regel s.
      // Climbing-Kommentar). `publikum`/`ausbruch`/`raunen` oben werden mitgenutzt. Nur
      // erreichbar, solange sandsackVorschauAktiv true ist (s. Kopfkommentar bei
      // baueSandsackFinale()/sandsackSzeneBauen() oben) -- ein echtes Spiel loest sie nie aus.
      hupe:        {synth:(vol)=>tonTon(vol,220,0.6)},
      sack_auf:    {synth:(vol)=>{ tonSchlag(vol,180,90,0.08); tonRauschen((vol??0.6)*0.5,350,0.12,false); }},
      sack_ab:     {synth:(vol)=>tonSchlag((vol??0.6)*0.8,140,70,0.10)},
      schritt_last:{synth:(vol)=>tonSchlag((vol??0.6)*0.35,120,60,0.05)},
      sack_fall:   {synth:(vol)=>{ tonSchlag(vol,200,50,0.2); tonRauschen((vol??0.6)*0.6,600,0.25,false); }},
      keuchen:     {synth:(vol)=>tonRauschen((vol??0.6)*0.35,900,0.18,false)},
      uebergabe:   {synth:(vol)=>{ tonKlick(vol,1600,0.04); tonKlick((vol??0.6)*0.7,2000,0.03); }},
      sack_silo:   {synth:(vol)=>{ tonRauschen(vol,1200,0.3,false); tonMetall((vol??0.6)*0.5,400,0.15); }},
      laufsieg:    {synth:(vol)=>tonDoppelton(vol,700,1050,0.32)}
    },
    eiskunstlauf:{
      kufe:     {synth:(vol)=>tonKlick(vol,3200,0.05)},
      sprung:   {synth:(vol)=>tonSchlag(vol,320,900,0.22)},
      landung:  {synth:(vol)=>{ tonSchlag((vol??0.6)*0.7,600,140,0.12); tonKlick((vol??0.6)*0.8,2600,0.04); }},
      sturz:    {synth:(vol)=>{ tonSchlag((vol??0.6)*0.8,260,60,0.3); tonRauschen((vol??0.6)*0.5,700,0.3,false); }},
      // WACKLER (E0, Buehne-Auftritt-Konzeptreview 26.09., Abschnitt 2.4): derselbe
      // Fehlschlag, aber "knapp daneben" statt "deutlich daneben" (s. KUER_KNAPP_ANTEIL/
      // u.vizWackler) -- deutlich leiser/kuerzer als "sturz", kein Rauschen (kein Aufprall),
      // rein akustische Unterscheidung ohne jede Wirkung auf Wertung/Erfolgschance.
      wackler:  {synth:(vol)=>tonKlick((vol??0.6)*0.7,1800,0.06)},
      // PLAKETTE (E-B3, Broadcast-Optik Buehne-Auftritt 27.09.): der Kiss-&-Cry-Moment, in
      // dem die Rang-Plakette erscheint -- derselbe aufsteigende Doppelton wie ueberall im
      // Katalog fuer einen positiven Reveal (vgl. "ziel"/"ass"/"topout").
      plakette: {synth:(vol)=>tonDoppelton(vol,700,1050,0.3)},
      publikum: {loop:true, synth:(vol)=>tonRauschen(vol,450,0,true)}
    },
    breaking:{
      beat:      {loop:true, synth:(vol)=>tonRauschen(vol,220,0,true)},
      freeze:    {synth:(vol)=>{ tonKlick(vol,2400,0.05); tonMetall((vol??0.6)*0.6,500,0.12); }},
      hieb:      {synth:(vol)=>tonRauschen(vol,1600,0.4,false)},
      abbruch:   {synth:(vol)=>tonSchlag(vol,150,40,0.28)},
      // HERZSCHLAG (B3, Broadcast-Optik-Recherche 27.09.): "lub-dub", leise -- getriggert
      // von stepGauntletHp() an der Phasen-Kante, Tempo aus gauntletHerzschlagBpm(). Der
      // zweite, leisere Schlag folgt ~110ms nach dem ersten (echte Systole/Diastole-
      // Verzoegerung), ueber setTimeout statt einer zweiten WebAudio-Zeitplanung -- reine
      // Kulisse, ohne AudioContext (Messlaeufe) ist sfx() ohnehin ein No-Op.
      herzschlag:{synth:(vol)=>{
        tonSchlag(vol,85,45,0.09);
        setTimeout(()=>{try{tonSchlag((vol??0.6)*0.75,70,38,0.08);}catch(e){}},110);
      }},
      // B3 (Fable-Ideen 30.09., Politur A): zwei unterscheidbare Ausscheide-Toene, s.
      // gauntletAusscheidenWort(). "gebrochen" ist tiefer/haerter (kaempft bis HP 0),
      // "gibtauf" ein kurzes, resigniertes Abfallen -- dieselben fuenf Primitive wie
      // ueberall im Katalog, kein neues Audio-Asset.
      gebrochen: {synth:(vol)=>{ tonSchlag(vol,120,35,0.32); tonRauschen((vol??0.6)*0.5,200,0.35,false); }},
      gibtauf:   {synth:(vol)=>tonSchlag((vol??0.6)*0.75,180,55,0.22)}
    },
    // TDM/MINI-DM/BATTLEFIELD (Fable-Brainstorm 14.11., Abschnitt 3 Punkte 1-3): die drei
    // einzigen Disziplinen, die bislang KEINEN TON_KATALOG-Eintrag hatten (Basketball galt
    // lange als vierte Luecke, hat aber laengst sein eigenes, datei-basiertes bkSfx()-System
    // oben -- geprueft, kein Nachbau hier noetig). Alle drei teilen sich nahschlag()/
    // schrittPfeile()/treffer()/schalteAus() (s. dort) -- "treffer" feuert deshalb nur auf
    // GROSSE Treffer (dieselbe grosserTreffer()-Schwelle wie der Ticker), sonst waere der
    // Ton bei mehreren Kaempfern mit schneller Schlagfrequenz ein Dauerrauschen statt eines
    // Ereignisses. "ausschaltung" feuert auf jedes schalteAus() (K.o./Fall), das ist von
    // Natur aus seltener. Reine Synth-Primitive, kein neues Audio-Asset.
    tdm:{
      treffer:     {datei:[G+"kontakt_koerper.mp3",G+"kontakt_schlag.mp3",G+"kontakt_block.mp3"], abstand:0.9},
      ausschaltung:{datei:G+"kontakt_wucht.mp3", abstand:1.2, prio:"hoch", duck:1.2},
      publikum:    {loop:true, datei:G+"publikum_stadion.mp3", pegel:0.16}
    },
    // MINI-DM (Punkt 3): die drei Kulissen-Varianten (Grube/Saegewerk/Strom-Kaefig,
    // battle-mode.kulissen.js) waren bisher nur optisch unterscheidbar. `publikum` liest
    // `kulisseAktiv.id` (gesetzt von kulisseWaehlen() oben, pro Begegnung deterministisch
    // aus Saat+Paarung, kein rr()) und waehlt je Variante eine eigene Bandmitte fuer
    // tonRauschen(): hohe, enge Bandmitte fuer das Saegeblatt-Surren, tiefe fuer das
    // Strom-Kaefig-Knistern/-Summen, die neutrale TDM-Bandmitte fuer die namenlose
    // Basis-Grube. Kein sechster Grundbaustein -- dieselbe Komposition wie ueberall im
    // Katalog, nur die Auswahl ist neu.
    "mini-dm":{
      treffer:     {datei:[G+"kontakt_koerper.mp3",G+"kontakt_schlag.mp3",G+"kontakt_block.mp3"], abstand:0.9},
      ausschaltung:{datei:G+"kontakt_wucht.mp3", abstand:1.2, prio:"hoch", duck:1.2},
      publikum:    {loop:true, synth:(vol)=>{
        const variante=(kulisseAktiv&&kulisseAktiv.disc==="mini-dm")?kulisseAktiv.id:"basis";
        if(variante==="saegewerk")return tonRauschen(vol,3200,0,true);
        if(variante==="strom-kaefig")return tonRauschen(vol,140,0,true);
        return tonRauschen(vol,500,0,true);
      }}
    },
    battlefield:{
      treffer:     {datei:[G+"kontakt_koerper.mp3",G+"kontakt_schlag.mp3",G+"kontakt_block.mp3"], abstand:0.9},
      ausschaltung:{datei:G+"kontakt_wucht.mp3", abstand:1.2, prio:"hoch", duck:1.2},
      publikum:    {loop:true, datei:G+"publikum_stadion.mp3", pegel:0.16}
    },
    "takeshis-castle":{
      falle:    {synth:(vol)=>{ tonSchlag(vol,180,70,0.14); tonKlick((vol??0.6)*0.7,1200,0.05); }},
      sturz:    {synth:(vol)=>{ tonSchlag((vol??0.6)*0.8,260,60,0.3); tonRauschen((vol??0.6)*0.5,700,0.3,false); }},
      platsch:  {synth:(vol)=>tonRauschen(vol,900,0.4,false)},
      tor:      {synth:(vol)=>tonMetall(vol,300,0.6)},
      publikum: {loop:true, synth:(vol)=>tonRauschen(vol,500,0,true)}
    },
    "speed-schach":{
      zug:      {synth:(vol)=>tonKlick(vol,2200,0.04)},
      schlag:   {synth:(vol)=>{ tonKlick(vol,2000,0.05); tonMetall((vol??0.6)*0.5,700,0.15); }},
      uhr:      {synth:(vol)=>tonKlick(vol,3400,0.03)},
      matt:     {synth:(vol)=>tonMetall(vol,220,0.6)},
      publikum: {loop:true, synth:(vol)=>tonRauschen(vol,500,0,true)}
    },
    staffel:{
      startschuss: {synth:(vol)=>{ tonKlick(vol,4000,0.03); tonRauschen((vol??0.6)*0.7,3000,0.08,false); }},
      uebergabe:   {synth:(vol)=>{ tonKlick(vol,1600,0.04); tonKlick((vol??0.6)*0.7,2000,0.03); }},
      fehlwechsel: {synth:(vol)=>{ tonMetall((vol??0.6)*0.7,500,0.2); tonRauschen((vol??0.6)*0.5,300,0.3,false); }},
      ziel:        {synth:(vol)=>tonDoppelton(vol,700,1050,0.32)},
      publikum:    {loop:true, synth:(vol)=>tonRauschen(vol,500,0,true)}
    },
    // UI-KLICKS der Arena-Oberflaeche (Grundstock): ein delegierter Klick-Hoerer (uiKlickTon unten) spielt
    // `klick` fuer jeden Arena-Knopf; `hover` und `bestaetigt` sind fuer Aufrufer bereit.
    ui:{
      klick:      {datei:[G+"ui_klick.mp3",G+"ui_klick2.mp3"], abstand:0.06},
      hover:      {datei:G+"ui_hover.mp3", abstand:0.15},
      bestaetigt: {datei:G+"ui_bestaetigt.mp3", abstand:0.3}
    },
    // HOELLENSCHLUND-AMBIENTE (Zeitfahren-Iso-Welt "hoellenschlund"): Lava-Brodeln als Dauerschleife, nahtlos
    // ueberblendet. Gestartet von zfAmbienteTon() (bodenZeitfahren), nur in dieser Welt. Weitere Schichten
    // (Wind, Hoehle) liegen bereit: hoellenschlund_wind.mp3, hoellenschlund_hoehle.mp3.
    hoellenschlund:{
      publikum: {loop:true, datei:G+"hoellenschlund_lava.mp3", pegel:0.2}
    },
    football:{
      snap:       {synth:(vol)=>tonSchlag(vol,300,150,0.08)},
      pass:       {synth:(vol)=>tonRauschen(vol,1000,0.25,false)},
      tackle:     {datei:[G+"kontakt_wucht.mp3",G+"kontakt_koerper.mp3"], abstand:1.0},
      touchdown:  {datei:G+"jubel_kurz.mp3", abstand:6, prio:"hoch", duck:3},
      pfiff:      {datei:[G+"pfiff_kurz.mp3",G+"pfiff_lang.mp3"], abstand:2, prio:"hoch", duck:1},
      publikum:   {loop:true, datei:G+"publikum_stadion.mp3", pegel:0.16}
    },
    "time-trial":{
      start:         {synth:(vol)=>tonSchlag(vol,900,300,0.12)},
      zwischenzeit:  {synth:(vol)=>tonKlick(vol,2400,0.04)},
      bergauf:       {synth:(vol)=>tonMetall(vol,350,0.3)},
      ziel:          {synth:(vol)=>tonDoppelton(vol,700,1050,0.32)},
      publikum:      {loop:true, synth:(vol)=>tonRauschen(vol,500,0,true)}
    },
    spurt:{
      startschuss: {synth:(vol)=>{ tonKlick(vol,4000,0.03); tonRauschen((vol??0.6)*0.7,3000,0.08,false); }},
      huerde:      {synth:(vol)=>tonKlick(vol,1200,0.06)},
      riss:        {synth:(vol)=>{ tonSchlag(vol,500,80,0.2); tonRauschen((vol??0.6)*0.6,600,0.25,false); }},
      ziel:        {synth:(vol)=>tonDoppelton(vol,700,1050,0.32)},
      publikum:    {loop:true, synth:(vol)=>tonRauschen(vol,500,0,true)}
    },
    // CLIMBING (Opus-Plan Naechste-Drei-Disziplinen 17-09, Abschnitt 3.1, D1.b): TON_KATALOG
    // fuehrte bislang elf Disziplinen, Climbing war keine davon (nachgezaehlt). Vier Ereignisse
    // aus genau den fuenf Ton-Primitiven, die der Katalog ueberall sonst benutzt (tonSchlag,
    // tonKlick, tonMetall, tonDoppelton, tonRauschen) -- kein sechster Grundbaustein:
    //  - griff     (tonKlick, kurz+hell): der Handkontakt an einem der zehn Griffe. Climbing
    //    setzt `u.huerde` NIE (BAHN_ART.climbing fuehrt kein `hindernisTypen`, s. dortiger
    //    Kommentar), der huerdeAktiv-Kanten-Trick aus TON_KATALOG.spurt.huerde greift hier
    //    also nicht -- ein Griffversuch ist bei Climbing ein einzelner Framewechsel
    //    (Positions-Ueberschreitung), keine mehrsekuendige Stopp-Phase. Ausloeser in
    //    stepClimbing() ist deshalb ein Zaehler auf `u.pos` gegen BAHN_ART.climbing.hindernisse,
    //    nicht `u.huerde`.
    //  - fehlgriff (tonSchlag+tonRauschen, dieselbe Kombination wie ueberall sonst im Katalog
    //    fuer einen Sturz, z.B. eiskunstlauf.sturz/takeshis-castle.sturz): der Griff geht
    //    daneben (u.gestolpert steigt, s. dortiger "greift daneben"-Feed-Text).
    //  - zug       (tonMetall, dumpf): der Kraftzug rettet einen misslungenen Griff mit Gewalt
    //    (u.durchbruch steigt, s. dortiger "nimmt den Griff mit Gewalt"-Feed-Text) -- derselbe
    //    Klangbaustein wie TON_KATALOG["time-trial"].bergauf fuer angestrengtes Ziehen.
    //  - topout    (tonDoppelton, derselbe wie ueberall sonst "ziel"): die Wand ist bezwungen
    //    (u.fertig!=null), wertungsgleich zum Zieleinlauf der anderen vier Bahnen.
    // Kein `publikum`-Loop -- dieselbe Begruendung wie bei Spurt/Zeitfahren: Risiko ohne
    // Punkte, A4 ist binaer (Katalogeintrag vorhanden oder nicht), kein Publikums-Bookkeeping
    // noetig, das bodenClimbing() nicht ohnehin schon fuer die anderen vier Bahnen mitbringt.
    climbing:{
      griff:     {synth:(vol)=>tonKlick(vol,2000,0.05)},
      fehlgriff: {synth:(vol)=>{ tonSchlag((vol??0.6)*0.8,260,60,0.3); tonRauschen((vol??0.6)*0.5,700,0.3,false); }},
      zug:       {synth:(vol)=>tonMetall(vol,380,0.28)},
      topout:    {synth:(vol)=>tonDoppelton(vol,700,1050,0.32)}
    },
    fechten:{
      klingen:  {synth:(vol)=>{ tonMetall(vol,1500,0.12); tonKlick((vol??0.6)*0.5,3000,0.03); }},
      treffer:  {synth:(vol)=>tonSchlag(vol,600,200,0.1)},
      lampe:    {synth:(vol)=>tonTon(vol,1800,0.15)},
      halt:     {synth:(vol)=>tonBuzzer(vol,0.2)},
      // Sturz in die Lava (Fechten, Planke): dumpfer Aufschlag und langes Zischen
      zisch:    {synth:(vol)=>{ tonSchlag(vol,220,60,0.25); tonRauschen((vol??0.6)*0.8,4200,1.1,false); }},
      publikum: {loop:true, synth:(vol)=>tonRauschen(vol,500,0,true)}
    },
    // TENNIS (Feinschliff-Recherche 21-09, A4): TON_KATALOG fuehrte bislang keinen
    // tennis-Schluessel (gegengeprueft, s. Recherchedoku) — anders als Football/Time-Trial/
    // Spurt/Fechten vor deren jeweiligem Fix stand hier nicht einmal ein Katalogeintrag ohne
    // Aufrufer, der Schluessel fehlte komplett. Drei Ereignisse, dieselben Synth-Bausteine wie
    // ueberall im Katalog, aus stepTennis()s Enthuellungs-Erkennung abgefeuert (s. dortiger
    // Kommentar, warum dort und nicht in zeichneTennis()):
    //  - aufschlag (tonKlick, kurz+hell): jeder frisch enthuellte Ballwechsel beginnt mit
    //    einem Schlag-Ton, unabhaengig vom Ausgang.
    //  - ass       (tonDoppelton): der Ballwechsel wird gewonnen (r.ereignis===erfolgWort).
    //  - netz      (tonBuzzer): der Ballwechsel geht verloren (Netzroller/Fehlschlag).
    // Kein `publikum`-Loop -- dieselbe Begruendung wie bei Climbing: A4 ist binaer (Katalog-
    // eintrag vorhanden oder nicht), kein zusaetzliches Publikums-Bookkeeping (eigenes Flag,
    // Start-/Stop-Paarung beim Betreten/Verlassen der Buehne) fuer diese PR noetig.
    tennis:{
      aufschlag: {synth:(vol)=>tonKlick(vol,2600,0.05)},
      ass:       {synth:(vol)=>tonDoppelton(vol,700,1050,0.28)},
      netz:      {synth:(vol)=>tonBuzzer(vol,0.2)}
    },
    // HOCKEY (Fable-Entscheidung E2, Abschnitt 2.4 Punkt 3, 10.09.): Assets 80 -> 100.
    // eisflaeche() hat mit der vollen Eis-/Bande-/Tor-Kulisse schon das Bild, aber laut
    // Audit A4=0 (kein Ton) — die guenstigste verbleibende Achse. Fuenf Ereignisse,
    // dieselben fuenf Synth-Bausteine wie ueberall sonst im Katalog, keine sechste Form:
    //  - schuss  (tonKlick+tonSchlag): der kurze, harte Schlag von Schlaeger auf Puck,
    //    im Moment des Abwurfs in wirf() (istHockey()-Zweig).
    //  - treffer (tonSchlag+tonRauschen): der dumpfe Aufprall eines sitzenden Bodychecks
    //    (der GEPFIFFENE Check laeuft stattdessen ueber pfiff, s. verhaengeStrafe()).
    //  - pfiff   (tonDoppelton, hoch): die Schiedsrichterpfeife, an derselben Stelle wie
    //    "STRAFE!" im Feed (verhaengeStrafe() — "gibt true zurueck, wenn wirklich
    //    gepfiffen wurde", s. dort).
    //  - tor     (tonTon+tonMetall): die Torsirene/-hupe, an derselben Stelle wie
    //    "TOR!" im Feed (loeseHockeySchuss(), hk.ausgang==="tor").
    //  - publikum (Loop): exakt das Gewichtheben-/Takeshi-Muster (bodenHeben()/
    //    bodenBuehne(), bodenTakeshiRoute()/bodenSpurt()) — hier eisflaeche()/
    //    bodenFeldspiel(), inklusive des N1-Fixes in reset() (hockeyPublikumAn).
    hockey:{
      schuss:   {synth:(vol)=>{ tonKlick(vol,2200,0.045); tonSchlag((vol??0.6)*0.7,420,140,0.11); }},
      treffer:  {synth:(vol)=>{ tonSchlag(vol,170,45,0.22); tonRauschen((vol??0.6)*0.5,650,0.18,false); }},
      pfiff:    {synth:(vol)=>tonDoppelton(vol,2600,3100,0.42)},
      tor:      {synth:(vol)=>{ tonTon(vol,220,0.6); tonMetall((vol??0.6)*0.7,440,0.5); }},
      publikum: {loop:true, synth:(vol)=>tonRauschen(vol,480,0,true)}
    },
    // SHOWCASE (PR S3, Talentshow-Konzept 17.09., Abschnitt 5): letzte der vier
    // Showcase-PRs, dieselben fuenf Grundbausteine wie ueberall im Katalog, sieben
    // Ereignisse:
    //  - auftritt  (tonDoppelton, kurz+hell): der Teilnehmer betritt die Buehnenmitte,
    //    an der Kante "wird aktiv" in stepShowcase() (Jingle, ein Mal je Auftritt).
    //  - applaus   (tonRauschen-Burst 0,6s) / buzzer (tonBuzzer 0,35s): an der Kante
    //    "frisch enthuellter Durchgang" (r.ereignis===erfolgWort/failWort), dasselbe
    //    "frisch enthuellt"-Muster wie stepFechten()s u.vizFechtAktuell-Vergleich.
    //  - klinge/schuss/zauber/stampf: ACT-SPEZIFISCHER Aktionston, an DERSELBEN Kante,
    //    unabhaengig vom Ausgang -- exakt das Fechten-Vorbild, wo `sfx("fechten",
    //    "klingen")` auf BEIDEN Ausgaengen feuert und nur der zweite Ton (treffer/halt)
    //    den Ausgang traegt. `zauber` baut, wie `tonDoppelton` es fuer den Katalog
    //    schon vormacht, EINEN manuell zusammengesetzten Oszillator aus tonKontext()/
    //    tonHuelle() -- kein sechster Grundbaustein, nur derselbe Bauplan wie
    //    tonDoppelton fuer einen Fall, den die fixe Frequenz von tonTon() nicht deckt
    //    (ein gleitender statt eines feststehenden Tons).
    //  - publikum (Loop tonRauschen): dasselbe Loop-Muster wie ueberall sonst.
    //    showcasePublikumAn/bodenShowcase() (PR S1) riefen tonLoopStart("showcase")
    //    schon vorher auf -- bis zu diesem Eintrag war das ein sicherer No-Op
    //    (tonLoopStart()s `if(!katalog)return`), ab hier spielt der Loop.
    showcase:{
      auftritt: {synth:(vol)=>tonDoppelton(vol,880,1320,0.28)},
      applaus:  {datei:G+"applaus.mp3", abstand:4},
      buzzer:   {synth:(vol)=>tonBuzzer(vol,0.35)},
      klinge:   {synth:(vol)=>tonMetall(vol,1400,0.16)},
      schuss:   {synth:(vol)=>{ tonKlick(vol,2600,0.045); tonRauschen((vol??0.6)*0.5,1800,0.12,false); }},
      zauber:   {synth:(vol)=>{
        const ctx=tonKontext(); if(!ctx)return;
        const osc=ctx.createOscillator(); osc.type="sine";
        const gain=ctx.createGain();
        const t0=ctx.currentTime, d=0.4;
        osc.frequency.setValueAtTime(650,t0);
        osc.frequency.exponentialRampToValueAtTime(1500,t0+d);
        tonHuelle(gain,t0,0.02,d,bkPegel(vol??0.55));
        osc.connect(gain); gain.connect(tonAusgang(ctx));
        osc.start(t0); osc.stop(t0+d+0.05);
      }},
      stampf:   {synth:(vol)=>tonSchlag(vol,180,55,0.3)},
      publikum: {loop:true, synth:(vol)=>tonRauschen(vol,500,0,true)},
      // TROMMELWIRBEL (S-B4, Broadcast-Optik Buehne-Auftritt 27.09.): der Urteilsmoment nach
      // dem letzten Durchgang eines Acts -- ein kurzes, tiefes Rauschen statt des hellen
      // Applaus-/Buzzer-Rauschens oben, derselbe tonRauschen()-Baustein mit tieferer
      // Mittenfrequenz und laengerer Dauer.
      trommel:  {synth:(vol)=>tonRauschen(vol,220,0.5,false)},
      // GOLDENER BUZZER (S-B5): ein hell aufsteigender Doppelton wie "plakette" bei
      // Eiskunstlauf (derselbe positive-Reveal-Bauplan), nur eine Terz hoeher fuer die
      // Sonderstellung dieses seltenen Ereignisses (hoechstens einmal je Spiel).
      goldbuzzer:{synth:(vol)=>tonDoppelton(vol,900,1350,0.35)}
    },
    // WETTESSEN (Opus-Plan Naechste-Drei-Disziplinen 17-09, Abschnitt 3.2, D2.c): vier
    // Ereignisse an genau den Kanten, die stepWettessen() ohnehin sieht (s. dort), dieselben
    // Grundbausteine wie ueberall sonst im Katalog:
    //  - biss      (tonKlick, kurz+hell): ein frisch enthuellter Durchgang beginnt -- der
    //    Griff nach der naechsten Speise, an der Kante u.aktuell!==u.vizEssAktuell.
    //  - schlingen (tonDoppelton, aufsteigend): der Erfolgsausgang (erfolgWort "schlingt
    //    durch"), an der Kante "greifen" -> "schlingen".
    //  - pause     (tonBuzzer): der Fehlschlagausgang -- Chris' eigenes Wort dafuer
    //    (BUEHNE_ART.wettessen.failWort "muss kurz pausieren"), an der Kante "greifen" ->
    //    "pause".
    //  - gong      (tonMetall, dumpf): das Durchgangsende -- der Moment, in dem "pause"
    //    auslaeuft und der naechste Griff wieder moeglich waere.
    // KEIN Publikums-Loop -- dieselbe Begruendung wie bei Climbing/Spurt/Time-Trial: Risiko
    // ohne Punkte, A4 ist binaer (Katalogeintrag vorhanden oder nicht).
    wettessen:{
      biss:      {synth:(vol)=>tonKlick(vol,1900,0.05)},
      schlingen: {synth:(vol)=>tonDoppelton(vol,520,760,0.22)},
      pause:     {synth:(vol)=>tonBuzzer(vol,0.3)},
      gong:      {synth:(vol)=>tonMetall(vol,260,0.55)},
      // KLAPP (W-B1, Broadcast-Optik Buehne-Auftritt 27.09.): der leise Klick, mit dem die
      // Wendetafel bei jedem halben Wuerstchen umklappt (s. zeichneWettessen()).
      klapp:     {synth:(vol)=>tonKlick((vol??0.6)*0.5,2100,0.03)},
      // HUPE (W-B3): die Schlusshupe bei 0:00 -- derselbe Tempp+Metall-Bauplan wie
      // hockey.tor fuer einen tiefen, kurzen Signalton.
      hupe:      {synth:(vol)=>{ tonTon(vol,320,0.5); tonMetall((vol??0.6)*0.6,500,0.4); }}
    },
    // I-SPY (PR 4, Ton und Politur, docs/design/i-spy-schatzsuche-konzept-21-09.md
    // Abschnitt 5.4): sechs Ereignisse, dieselben fuenf Grundbausteine wie ueberall im
    // Katalog, aus stepSchatzsuche() (PR 3) abgefeuert:
    //  - schloss (tonKlick leise, wiederholt): waehrend Phase "suchen" -- ein Zeit-
    //    getriebener Zaehler (kein rr()) feuert alle ISPY_TON_SCHLOSS_INTERVALL Sekunden,
    //    dasselbe Zaehler-Vergleichsmuster wie TON_KATALOG.climbing.griff/-.zug
    //    (u.vizGriffN/u.vizZugN) -- hier auf u.vizIspySchlossN statt auf einem
    //    Motorzustand.
    //  - geknackt (tonDoppelton hell): Erfolg an Notiz/Akte (Stufe 1-2), an der
    //    "ergebnis"-Phasenkante (u.vizIspyErfolg, s. stepSchatzsuche()).
    //  - tresor  (tonDoppelton+tonRauschen-Burst): Erfolg am Tresor (Stufe 3) -- derselbe
    //    Erfolgsklang wie "geknackt" plus ein kurzer Rausch-Burst fuer den "krassen Fund".
    //  - fehl    (tonBuzzer 0,25s): Fehlschlag, an derselben Phasenkante.
    //  - alarm   (tonTon gleitend abwaerts): die Reaktion der Gegenseite beginnt
    //    (u.vizIspyReaktion, aus PR 2s r.reaktion) -- an der "frisch enthuellt"-Kante,
    //    wenn der Laeufer lossgeschickt wird (Phase "gehen").
    //  - publikum (Loop tonRauschen sehr leise, "Uhrticken" statt Zuschauerraunen --
    //    Konzepttext 5.4 nennt das Ereignis "raum"; der Schluessel MUSS trotzdem
    //    "publikum" heissen, weil tonLoopStart() ausschliesslich nach `katalog.publikum`
    //    oder `katalog.beat` sucht, s. dortiger Kommentar "Loop-Eintraege laufen ueber
    //    tonLoopStart/-Stop" -- ein Eintrag namens "raum" waere ein stiller No-Op
    //    gewesen). bodenSchatzsuche() start / bodenBuehne()&Geschwister stop, exakt das
    //    hebenPublikumAn/showcasePublikumAn-Muster (ispyRaumAn-Flagge).
    // Kein sechster Grundbaustein -- "alarm" ist ein manuell zusammengesetzter Oszillator
    // nach demselben Bauplan wie TON_KATALOG.showcase.zauber (gleitende statt einer
    // festen Frequenz, tonTon() selbst kann das nicht).
    "i-spy":{
      schloss:  {synth:(vol)=>tonKlick(vol,2400,0.035)},
      geknackt: {synth:(vol)=>tonDoppelton(vol,760,1140,0.26)},
      tresor:   {synth:(vol)=>{ tonDoppelton(vol,760,1140,0.26); tonRauschen((vol??0.6)*0.6,1400,0.35,false); }},
      fehl:     {synth:(vol)=>tonBuzzer(vol,0.25)},
      alarm:    {synth:(vol)=>{
        const ctx=tonKontext(); if(!ctx)return;
        const osc=ctx.createOscillator(); osc.type="sine";
        const gain=ctx.createGain();
        const t0=ctx.currentTime, d=0.35;
        osc.frequency.setValueAtTime(1400,t0);
        osc.frequency.exponentialRampToValueAtTime(500,t0+d);
        tonHuelle(gain,t0,0.01,d,bkPegel(vol??0.5));
        osc.connect(gain); gain.connect(tonAusgang(ctx));
        osc.start(t0); osc.stop(t0+d+0.05);
      }},
      publikum: {loop:true, synth:(vol)=>tonRauschen(vol,260,0,true)}
    },
    // D3 -- SENDER-STINGS (Fable-Ideen-Broadcast-Praesentation 30.09., Abschnitt 5, D3;
    // Reihenfolge Abschnitt 7, Reihe 1). Kein einundzwanzigster Disziplin-Katalog -- ein
    // Katalog UEBER den Disziplinen: EIN Jingle je Momentart, das in jeder Sportart
    // gleich klingt (dieselben fuenf Bausteine wie ueberall oben, keine neue Primitve).
    // Abgefeuert in feed() ZUSAETZLICH zum vorhandenen Disziplin-Ton, s. dortiger Aufruf.
    broadcast:{
      // Aufsteigender Doppelton + ein Hauch Metall-Beiklang -- der Fuehrungswechsel-Sting.
      fuehrungswechsel: {synth:(vol)=>{ tonDoppelton(vol,520,780,0.32); tonMetall((vol??0.6)*0.45,950,0.2); }},
      // "Kurzer heller Klick-Lauf": drei enger werdende Klicks statt eines einzelnen --
      // dieselbe Anstiegs-Idee wie die Klatsch-Serie in TON_KATALOG.gewichtheben, nur hier
      // reiner Ton ohne Spielzustand dahinter (keine Phasenabfrage, fester Rhythmus).
      erstesEreignis: {synth:(vol)=>{
        tonKlick(vol,2600,0.04);
        setTimeout(()=>tonKlick(vol,2900,0.04),70);
        setTimeout(()=>tonKlick(vol,3300,0.05),130);
      }},
      // Tiefer Gong (tonMetall auf niedriger Frequenz) + Rauschen darunter -- "jetzt wird
      // es ernst", derselbe Gedanke wie die Letterbox (B4), nur als Ton statt als Bild.
      entscheidend: {synth:(vol)=>{ tonMetall(vol,230,0.6); tonRauschen((vol??0.6)*0.5,180,0.5,false); }},
      // Derselbe Doppelton wie fuehrungswechsel, eine grosse Terz hoeher (Faktor 2^(4/12)
      // ≈ 1,26) -- erkennbar verwandt, aber unterscheidbar: "das ist etwas Besonderes".
      rekord: {synth:(vol)=>tonDoppelton(vol,655,982,0.32)},
      // Sirene aus Buzzer + Ton, fuer den Schlusspfiff-Moment.
      schluss: {synth:(vol)=>{ tonBuzzer(vol,0.35); tonTon((vol??0.6)*0.7,660,0.4); }},
      // SENDUNGSRAHMEN (A3/A4, 07.10.) -- dieselben fuenf Bausteine, kein neuer:
      //  stinger:     A3-Wischer, kurzes Rausch-Swoosh (0,25 s, 2000 Hz, Konzept A3 woertlich).
      //  piep/startpiep: A4 Zeitfahren/Climbing, die Starttonfolge (kurz je Zahl, lang + hoeher
      //               beim Start -- Radsport-Zeitnahme bzw. IFSC-Speed).
      //  gong:        A4 Kampf ("Bereit · — · Kampf!").
      //  startbuzzer: A4 Wettessen ("3 · 2 · 1", Buzzer).
      stinger:     {synth:(vol)=>tonRauschen(vol,2000,0.25,false)},
      piep:        {synth:(vol)=>tonTon(vol,880,0.12)},
      startpiep:   {synth:(vol)=>tonTon(vol,1320,0.45)},
      gong:        {synth:(vol)=>{ tonMetall(vol,180,0.9); tonRauschen((vol??0.6)*0.4,160,0.6,false); }},
      startbuzzer: {synth:(vol)=>tonBuzzer(vol,0.45)}
    }
  };

  const tonSfxPool={};
  // Drossel (PR 0.4 #6, Opus-Plan 3.4): Takeshi's Castle loeste falle/sturz/tor ungedrosselt
  // aus -- 227 Ein-Schuss-Toene je Rennen (Review PR #883), es klang wie ein Geigerzaehler.
  // Rein praesentational: unterdrueckt nur den Klang je (Disziplin,Ereignis)-Paar innerhalb
  // eines Mindestabstands, ruehrt Spielzustand/Boxscore/rr() nicht an. Bewusst auf Takeshi
  // begrenzt, statt global fuer alle sfx()-Aufrufer -- die anderen Disziplinen loesen ihre
  // Ein-Schuss-Toene selten genug aus, dass eine globale Drossel nur unbeteiligtes Verhalten
  // riskieren wuerde.
  const tonSfxLetzte={};
  const TON_DROSSEL_S=0.12;
  // Einschuss-Ton: sfx("gewichtheben","gueltig") o.ae. `vol` optional (0..1, vor bkPegel).
  // Unbekannte Disziplin/Ereignis, ein fehlender AudioContext (z.B. in Node/Playwright ohne
  // Audio-Geraet) oder ein Aufruf vor der ersten Nutzergeste sind alle stille No-Ops.
  function sfx(disziplin,ereignis,vol){
    if(schnelldurchAktiv)return; // Quick-Sim: tausende Ereignisse in Sekunden, kein Tongewitter
    try{
      const eintrag=(TON_KATALOG[disziplin]||{})[ereignis];
      if(!eintrag||eintrag.loop)return; // Loop-Eintraege laufen ueber tonLoopStart/-Stop
      if(!klDarf(disziplin,ereignis,jetztMs()/1000))return; // Haeufigkeit fuer alle Disziplinen gebremst (61-50)
      // Zeitfahren ebenso: in den Feld-Etappen starten zwoelf Fahrer im selben Schritt, sonst klaengen zwoelf Startsignale uebereinander (uebersteuert).
      if(disziplin==="takeshis-castle"||disziplin==="time-trial"){
        const jetzt=jetztMs()/1000; // A0.2: jetztMs() statt performance.now()/Date.now() direkt, s.o.
        const key=disziplin+"|"+ereignis;
        if(jetzt-(tonSfxLetzte[key]??-Infinity)<TON_DROSSEL_S)return;
        tonSfxLetzte[key]=jetzt;
      }
      if(eintrag.datei){
        // TON-LEITPLANKEN (Chris, 13.12.: "nicht overwhelmed von den Sounds"): Datei-Toene werden gebremst, nie
        // mehr als noetig. (1) Mindestabstand je Ereignis (`abstand`, Standard 0,6 s), (2) hoechstens 2 Datei-Effekte
        // gleichzeitig (Ereignisse mit prio:"hoch" bis 4), (3) leiser als der Synth (TON_SPARSAM), (4) hohe
        // Ereignisse druecken die Publikums-Schleife kurz herunter. Nur Anzeige, kein rr(), keine Wertung.
        const jetzt=jetztMs()/1000, tk=disziplin+"|"+ereignis, hoch=eintrag.prio==="hoch", ui=disziplin==="ui";
        if(jetzt-(tonDateiLetzte[tk]??-Infinity)<(eintrag.abstand??0.6))return;
        if(!ui&&tonDateiLaufend()>=(hoch?4:2))return;
        tonDateiLetzte[tk]=jetzt;
        if(!tonSfxPool[disziplin])tonSfxPool[disziplin]={};
        // `datei` darf ein Feld sein (Varianten). Gewechselt wird REIHUM ueber einen eigenen Zaehler -- nie ueber rr()
        // (harte Regel oben), der Ton bewegt die Wertung nie.
        const dateien=Array.isArray(eintrag.datei)?eintrag.datei:[eintrag.datei];
        const nr=tonVarZaehler[tk]=((tonVarZaehler[tk]??-1)+1)%dateien.length;
        if(!tonSfxPool[disziplin][ereignis])tonSfxPool[disziplin][ereignis]=[];
        const pools=tonSfxPool[disziplin][ereignis];
        const pool=pools[nr]||(pools[nr]=[0,1,2].map(()=>{const a=new Audio(dateien[nr]);a.preload="auto";return a;}));
        const frei=pool.find(a=>a.paused||a.ended)||pool[0];
        const kanal=tonKanalVon(dateien[nr]), v=bkPegel((vol??0.6)*TON_SPARSAM,kanal);
        if(kanal==="effekte")tonAbspielen(frei,v); else { frei.currentTime=0; frei.volume=Math.min(1,v); frei.play().catch(()=>{}); }
        if(hoch)tonLoopDuck(eintrag.duck??1.6);
        return;
      }
      if(typeof eintrag.synth==="function")eintrag.synth((vol??0.6)*KL_SYNTH); // nach Lautheit auf die Aufnahmen angeglichen (61-50)
    }catch(e){}
  }
  const tonVarZaehler={}; // GRUNDSTOCK: Reihum-Zaehler je Disziplin|Ereignis fuer Datei-Varianten (reine Anzeige)
  const tonDateiLetzte={}; // Leitplanken: letzter Abspielzeitpunkt (s) je Disziplin|Ereignis
  const TON_SPARSAM=0.6;   // Leitplanken: Datei-Effekte spielen mit 60 % der Aufrufer-Lautstaerke
  function tonDateiLaufend(){
    let n=0;
    for(const d in tonSfxPool){ if(d==="ui")continue; for(const e in tonSfxPool[d])for(const pool of tonSfxPool[d][e])if(pool)for(const a of pool)if(!a.paused&&!a.ended)n++; }
    return n;
  }
  // Ducking: Publikums-Schleife auf 45 % fuer `sek` Sekunden, danach zurueck auf ihren Basispegel.
  let tonDuckTimer=null;
  function tonLoopDuck(sek){
    const a=tonLoopAktiv&&tonLoopAktiv.audio; if(!a)return;
    a.volume=Math.min(1,(a._basis??a.volume)*0.45);
    if(tonDuckTimer)clearTimeout(tonDuckTimer);
    tonDuckTimer=setTimeout(()=>{ tonDuckTimer=null; try{ if(tonLoopAktiv&&tonLoopAktiv.audio===a)a.volume=a._basis; }catch(e){} },Math.round(sek*1000));
  }
  let tonLoopAktiv=null; // {disziplin, audio} ODER {disziplin, knoten:{src,gain}}
  function tonLoopStart(disziplin){
    try{
      tonLoopStop();
      const katalog=TON_KATALOG[disziplin]; if(!katalog)return;
      const name=katalog.publikum?"publikum":(katalog.beat?"beat":null); if(!name)return;
      const eintrag=katalog[name];
      if(eintrag.datei){
        const a=new Audio(eintrag.datei); a.loop=true; a._roh=eintrag.pegel??0.16; a.volume=Math.min(1,bkPegel(a._roh,"publikum")); a._basis=a.volume; a.play().catch(()=>{});
        tonLoopAktiv={disziplin,audio:a};
        return;
      }
      const knoten=eintrag.synth&&eintrag.synth(0.14);
      if(knoten)tonLoopAktiv={disziplin,knoten};
    }catch(e){}
  }
  function tonLoopStop(){
    try{
      if(!tonLoopAktiv)return;
      if(tonDuckTimer){ clearTimeout(tonDuckTimer); tonDuckTimer=null; }
      if(tonLoopAktiv.audio)tonLoopAktiv.audio.pause();
      else if(tonLoopAktiv.knoten&&tonLoopAktiv.knoten.src){ try{tonLoopAktiv.knoten.src.stop();}catch(e){} }
      tonLoopAktiv=null;
    }catch(e){}
  }

  // UI-Klick der Arena-Knoepfe (Grundstock): eigener Hoerer in der Aufnahmephase, damit auch Knoepfe mit
  // stopPropagation klingen. Rein Anzeige, kein rr(), keine Wertung. Wird in stoppeInstanz() entfernt.
  function uiKlickTon(ev){
    if(instanzGestoppt)return;
    try{
      const t=ev&&ev.target&&ev.target.closest?ev.target.closest("button,[role=button],.btn"):null;
      if(t&&!t.disabled)sfx("ui","klick",0.25);
    }catch(e){}
  }
  // Hoellenschlund-Ambiente: seit der Zeitfahr-Klangkulisse (64-10) blendet DIE die Umgebung je Gebiet weich ein und aus
  // (auch Lava) und haelt bei Pause an; hier startet deshalb keine zweite Schleife mehr. zfAmbienteAn bleibt fuer 61-05.
  let zfAmbienteAn=false;
  function zfAmbienteTon(an){
    try{ if(!an&&zfAmbienteAn){ tonLoopStop(); zfAmbienteAn=false; } }catch(e){}
  }

  // KULISSEN-STAND (Opus-Review-Notiz, 03.11.): kulisseZeichnen() wird bisher per Hand in
  // bodenArena() (unten) und einzeln in bodenWettessen() aufgerufen, NICHT hier im
  // Dispatcher — deshalb zeigen heute nur TDM/Mini-DM (beide ueber bodenArena) und Wettessen
  // (eigene Funktion, nicht das gemeinsame bodenBuehne) eine illustrierte Kulisse. Eine
  // weitere Buehne-Disziplin (z.B. Eiskunstlauf) braucht deshalb noch einen eigenen Eingriff
  // in bodenBuehne() statt nur eines neuen Eintrags in window.__ARENA_KULISSEN; der
  // Generator (scripts/baue-arena-kulissen.py, CHASSIS-Tabelle) ist fuer "arena"/"buehne"
  // schon vorbereitet, der Motor zieht es nur noch nicht durch den Dispatcher hier.
  function zeichneBoden(){
    if(istFeldspiel(disc))return bodenFeldspiel();
    if(istBuehne(disc))return bodenBuehne();
    if(istBahn(disc))return bodenSpurt();
    return bodenArena();
  }

  // TDM: Sandgrund, Steinring, Blutflecken, Fackeln an den Seiten.
  function bodenArena(){
    // KULISSE (03.11., s. kulisseZeichnen): gibt es eine illustrierte Arena fuer diese
    // Disziplin, ersetzt sie Sand, Flecken, Ziegelring und Fackeln. Teamhaelften und
    // Mittellinie bleiben — sie tragen Information, nicht Schmuck.
    const mitKulisse=kulisseZeichnen();
    if(!mitKulisse){
    const sand=aMust("boden_sand");
    if(sand){ ctx.fillStyle=sand;ctx.fillRect(0,0,W,H);
      // Die Kachel ist HELLER als der alte Malgrund, und das ist kein Schoenheitsfehler:
      // die Kaempfer sind selbst hell, und auf hellem Sand verschwinden sie. Deshalb ein
      // multiplizierter Ton darueber — er nimmt Helligkeit, ohne die Koernung zu glaetten,
      // wie es eine deckende Schicht taete.
      ctx.globalCompositeOperation="multiply";
      ctx.fillStyle="#8d7350";ctx.fillRect(0,0,W,H);
      ctx.globalCompositeOperation="source-over";
      // Dazu der Verlauf, der die Tiefe traegt, die vorher allein vom Radialverlauf kam.
      const v=ctx.createRadialGradient(MID,H/2,60,MID,H/2,W*0.62);
      v.addColorStop(0,"rgba(0,0,0,0)");v.addColorStop(0.62,"rgba(0,0,0,.16)");
      v.addColorStop(1,"rgba(0,0,0,.42)");
      ctx.fillStyle=v;ctx.fillRect(0,0,W,H);
    } else {
      const g=ctx.createRadialGradient(MID,H/2,60,MID,H/2,W*0.62);
      g.addColorStop(0,"#5a4a34");g.addColorStop(0.6,"#463823");g.addColorStop(1,"#2e2517");
      ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
      // Sandkoernung — nur noetig, solange keine echte Kachel da ist.
      ctx.globalAlpha=0.05;
      for(let i=0;i<520;i++){
        const x=bodenSaat(i)*W, y=bodenSaat(i+900)*H, r=1+bodenSaat(i+1800)*2;
        ctx.fillStyle=bodenSaat(i+2700)>0.5?"#fff":"#000";
        ctx.beginPath();ctx.arc(x,y,r,0,6.283);ctx.fill();
      }
      ctx.globalAlpha=1;
    }
    // Alte Flecken im Sand. Sie bleiben gezeichnet: sie sagen etwas ueber den Ort,
    // und keine Kachel traegt diese Aussage.
    ctx.globalAlpha=0.16;ctx.fillStyle="#4a0f0c";
    for(let i=0;i<14;i++){
      const x=90+bodenSaat(i+40)*(W-180), y=60+bodenSaat(i+70)*(H-120);
      ctx.beginPath();ctx.ellipse(x,y,14+bodenSaat(i+110)*26,7+bodenSaat(i+150)*12,bodenSaat(i+190)*3,0,6.283);ctx.fill();
    }
    ctx.globalAlpha=1;
    // Der Ring. Aus Ziegeln, wenn die Mauerkachel da ist — sonst der alte Steinstrich.
    const mauer=aMust("mauer_ziegel");
    ctx.strokeStyle=mauer||"#6b5a41";ctx.lineWidth=mauer?14:10;
    ctx.beginPath();ctx.ellipse(MID,H/2,W*0.46,H*0.44,0,0,6.283);ctx.stroke();
    ctx.strokeStyle="rgba(0,0,0,.55)";ctx.lineWidth=2;
    ctx.beginPath();ctx.ellipse(MID,H/2,W*0.46,H*0.44,0,0,6.283);ctx.stroke();
    }
    // FARBIGE HAELFTEN. Chris: "wir muessen auf jeden Fall beide Teams in der Arena
    // besser voneinander unterscheiden koennen, sonst ist es sehr unuebersichtlich." Im
    // Getuemmel sieht man kaum noch, wer zu wem gehoert, wenn nur ein duenner Ring am
    // einzelnen Kaempfer haengt. Also faerbt schon der BODEN die Seite ein — sanft genug,
    // um den Sand nicht zu verdecken, deutlich genug, um auf einen Blick zu tragen.
    const heim=ctx.createLinearGradient(0,0,MID,0);
    heim.addColorStop(0,"rgba(242,160,61,.16)");heim.addColorStop(1,"rgba(242,160,61,0)");
    ctx.fillStyle=heim;ctx.fillRect(0,0,MID,H);
    const gast=ctx.createLinearGradient(MID,0,W,0);
    gast.addColorStop(0,"rgba(69,176,201,0)");gast.addColorStop(1,"rgba(69,176,201,.16)");
    ctx.fillStyle=gast;ctx.fillRect(MID,0,W-MID,H);
    // Mittellinie, jetzt in beiden Teamfarben statt neutralem Weiss
    ctx.strokeStyle="rgba(242,160,61,.35)";ctx.lineWidth=1.5;ctx.setLineDash([6,10]);
    ctx.beginPath();ctx.moveTo(MID-1,26);ctx.lineTo(MID-1,H-26);ctx.stroke();
    ctx.strokeStyle="rgba(69,176,201,.35)";
    ctx.beginPath();ctx.moveTo(MID+1,26);ctx.lineTo(MID+1,H-26);ctx.stroke();
    ctx.setLineDash([]);
    // Fackeln. Das Blatt hat neun Bilder zu 32x64; die Flamme laeuft nach der Wanduhr,
    // nicht nach der Simulationsuhr — sie ist Schmuck und darf keine Messung beruehren.
    if(mitKulisse)return;
    const fk=aDa("fackel"), bild=fk?Math.floor(jetztMs()/110)%9:0; // A0.2: jetztMs(), s.o.
    for(const x of [40,W-40])for(const y of [70,H/2,H-70]){
      if(fk) ctx.drawImage(aBild.fackel,bild*32,0,32,64,x-16,y-42,32,64);
      else { ctx.fillStyle="#2b2318";ctx.fillRect(x-3,y,6,22); }
      const f=ctx.createRadialGradient(x,y-4,1,x,y-4,16);
      f.addColorStop(0,"rgba(255,214,140,.85)");f.addColorStop(1,"rgba(255,150,40,0)");
      ctx.fillStyle=f;ctx.beginPath();ctx.arc(x,y-4,16,0,6.283);ctx.fill();
    }
  }

  // DER KONTROLLPUNKT SELBST — nur gezeichnet, wenn KP!==null (Battlefield-Domination, s.
  // ARENA_DOMINATION). Reine Canvas-Primitiven statt eines neuen Sprite-Blatts, wie
  // bodenArena()s gezeichneter Rueckfall: ein Fahnenmast in der Besitzfarbe, eine
  // Bodenscheibe (derselbe Farbcode wie die Team-Ellipse unter jedem Kaempfer, s. draw()),
  // ein schwacher gestrichelter Ring als Praesenz-Radius (damit sichtbar bleibt, WARUM sich
  // der Besitz gerade dreht) und — nur waehrend eine Seite tatsaechlich erobert — ein
  // Fortschrittsring in der Farbe des Angreifers.
  // DREI ORTE (27.10.): dasselbe Bild je Ort, kleiner (Radius 65 statt 230), mit dem Ortsnamen.
  function zeichneKontrollpunkt(){
    if(KP.pod&&bfIstD5(KP.pod.format)){ bfd5ZeichneOrte(); return; }
    for(const o of KP.orte){
      // POD (02.11.): Besitz- und Angreiferfarbe je Seite ueber kampfSeitenFarbe (0/1 wie vorher).
      const besitzFarbe=o.besitz!=null?kampfSeitenFarbe(o.besitz):"rgba(255,255,255,.6)";
      ctx.save();
      ctx.strokeStyle=besitzFarbe;ctx.globalAlpha=.32;ctx.lineWidth=2;ctx.setLineDash([5,7]);
      ctx.beginPath();ctx.arc(o.x,o.y,KP.radius,0,6.283);ctx.stroke();
      ctx.setLineDash([]);
      // QA 16.11. (Fix-Paket C): der Nordpunkt (fy=85/470) hat die Fahnenspitze bei y=o.y-34=51 und
      // lag damit samt Name unter dem Spiel-Anzeige-Balken (Unterkante ~69-96px je nach KP-Zeile).
      // Ort, Radius und Simulation bleiben; nur Mast/Fahne/Scheibe/Fortschrittsring/Name werden um
      // `kpDy` nach unten geschoben (Ring bleibt, Mitte/Sued berechnen 0).
      const kpDy=Math.max(0,Math.min(60,hudBandUnten()+4-(o.y-34)));
      ctx.translate(0,kpDy);
      ctx.globalAlpha=.28;ctx.fillStyle=besitzFarbe;
      ctx.beginPath();ctx.ellipse(o.x,o.y+14,26,10,0,0,6.283);ctx.fill();
      ctx.globalAlpha=1;
      ctx.strokeStyle="#3a2f22";ctx.lineWidth=3;
      ctx.beginPath();ctx.moveTo(o.x,o.y+12);ctx.lineTo(o.x,o.y-34);ctx.stroke();
      ctx.fillStyle=besitzFarbe;
      ctx.beginPath();ctx.moveTo(o.x,o.y-34);ctx.lineTo(o.x+20,o.y-28);ctx.lineTo(o.x,o.y-22);ctx.closePath();ctx.fill();
      ctx.strokeStyle="rgba(0,0,0,.5)";ctx.lineWidth=1.5;ctx.stroke();
      if(o.erobertVon!=null&&o.fortschritt>0){
        const farbe=kampfSeitenFarbe(o.erobertVon);
        ctx.strokeStyle=farbe;ctx.lineWidth=4;ctx.lineCap="round";
        ctx.beginPath();ctx.arc(o.x,o.y-6,17,-Math.PI/2,-Math.PI/2+6.283*o.fortschritt);ctx.stroke();
      }
      ctx.restore();
      ctx.font="bold 11px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.textAlign="center";ctx.textBaseline="middle";
      ctx.lineWidth=3;ctx.strokeStyle="rgba(0,0,0,.7)";ctx.fillStyle="#fff";
      const txt=o.name+" — "+(o.besitz!=null?kampfTeamName(o.besitz):"neutral");
      ctx.strokeText(txt,o.x,o.y+34+kpDy);ctx.fillText(txt,o.x,o.y+34+kpDy);
    }
  }

  // <hash-aus> Bewegte Arena-Stuecke (31.12., PixelLab): Bildstreifen aus sprites/arena/anim/, ein Feld `w` je Bild. (ax,ay) ist der
  // Fusspunkt des Standbilds im Feld, so sitzt die Folge genau dort, wo vorher das Standbild stand. Reine Anzeige.
  function arenaAnim(n){
    const T=arenaAnim.T||(arenaAnim.T={glutbecken:{w:80,n:8,ax:40,ay:96},fahnenmast:{w:96,n:8,ax:48,ay:100},kaefig:{w:70,n:8,ax:35,ay:107},
      ketten:{w:76,n:8,ax:38,ay:108},torlicht:{w:68,n:2,ax:34,ay:97},blumen:{w:89,n:9,ax:44,ay:115},bilder:Object.create(null)});
    let im=T.bilder[n];
    if(!im){ im=T.bilder[n]=engineBild("../sprites/arena/anim/"+n+".png"); im.addEventListener("load",()=>{ try{ if(!running)draw(); }catch(e){} }); }
    return (im.complete&&im.naturalWidth>0)?{im,a:T[n]}:null;
  }
  // Bild `bild` des Stuecks mit dem Fusspunkt auf (x,y), Skala in Zielpixeln je Bildpixel. false = noch nicht geladen.
  function arenaAnimMalen(g,n,bild,x,y,s,quelle){
    const t=arenaAnim(n); if(!t)return false;
    const a=t.a, h=t.im.naturalHeight;
    g.save(); g.imageSmoothingEnabled=false; g.drawImage(quelle||t.im,(bild%a.n)*a.w,0,a.w,h,x-a.ax*s,y-a.ay*s,a.w*s,h*s); g.restore();
    return true;
  }
  // </hash-aus>
