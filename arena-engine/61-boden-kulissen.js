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
      // Steht das Spiel noch (Einlauf, vor dem Anpfiff), zeichnet niemand nach — also einmal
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
  const bkPegel=(basis)=>bkMuted?0:basis*bkVolume/0.6; // /0.6, weil 0.6 die alte Default-Basislautstaerke war
  const bkSfxPool={};
  function bkSfx(name,vol){
    if(schnelldurchAktiv)return; // Quick-Sim, s. sfx()
    try{
      let pool=bkSfxPool[name];
      if(!pool){pool=bkSfxPool[name]=[0,1,2].map(()=>{const a=new Audio("/sound/basketball/"+name);a.preload="auto";return a;});}
      const frei=pool.find(a=>a.paused||a.ended)||pool[0];
      frei.currentTime=0;frei.volume=bkPegel(vol??0.6);frei.play().catch(()=>{});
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
  function bkLoopLautstaerkeAnwenden(){
    if(bkLoop.publikum)bkLoop.publikum.volume=bkPegel(0.16);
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
    src.connect(filt); filt.connect(gain); gain.connect(ctx.destination);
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
    osc.connect(gain); gain.connect(ctx.destination);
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
    filt.connect(gain); gain.connect(ctx.destination);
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
    if(loop){ gain.gain.setValueAtTime(0,t0); gain.gain.linearRampToValueAtTime(bkPegel(vol??0.16),t0+0.6); }
    else tonHuelle(gain,t0,0.01,dauer??0.4,bkPegel(vol??0.5));
    src.connect(filt); filt.connect(gain); gain.connect(ctx.destination);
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
    osc.connect(gain); gain.connect(ctx.destination);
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
    osc.connect(gain); gain.connect(c2.destination);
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
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(t0); osc.stop(t0+d+0.03);
  }

  // Katalog je Disziplin. Die anderen acht Disziplinen bleiben hier ABSICHTLICH ohne
  // Eintrag (Opus-Plan Abschnitt 9.3: "Ton fuer die uebrigen 15 Disziplinen ... ist je
  // Disziplin eine eigene kleine Runde" — Stand nach Hockeys Runde hier (E2, 10.09.): mit
  // Basketballs separatem bkSfx()/Audio-Dateien-System dazugezaehlt sind das jetzt 12 von
  // 20 mit irgendeiner Tonbehandlung, acht bleiben offen) — sfx() auf eine unbekannte
  // Disziplin/ein unbekanntes Ereignis ist ein stiller No-Op, kein Fehler.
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
      ausbruch:  {synth:(vol)=>tonRauschen(vol,900,0.55,false)},
      raunen:    {synth:(vol)=>tonRauschen((vol??0.6)*0.7,220,0.4,false)},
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
      treffer:     {synth:(vol)=>tonSchlag(vol,260,90,0.14)},
      ausschaltung:{synth:(vol)=>{ tonSchlag(vol,220,50,0.24); tonRauschen((vol??0.6)*0.5,500,0.22,false); }},
      publikum:    {loop:true, synth:(vol)=>tonRauschen(vol,500,0,true)}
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
      treffer:     {synth:(vol)=>tonSchlag(vol,240,80,0.13)},
      ausschaltung:{synth:(vol)=>{ tonBuzzer(vol,0.22); tonSchlag((vol??0.6)*0.7,180,45,0.18); }},
      publikum:    {loop:true, synth:(vol)=>{
        const variante=(kulisseAktiv&&kulisseAktiv.disc==="mini-dm")?kulisseAktiv.id:"basis";
        if(variante==="saegewerk")return tonRauschen(vol,3200,0,true);
        if(variante==="strom-kaefig")return tonRauschen(vol,140,0,true);
        return tonRauschen(vol,500,0,true);
      }}
    },
    battlefield:{
      treffer:     {synth:(vol)=>tonSchlag(vol,250,85,0.14)},
      ausschaltung:{synth:(vol)=>{ tonSchlag(vol,210,45,0.26); tonRauschen((vol??0.6)*0.5,460,0.24,false); }},
      publikum:    {loop:true, synth:(vol)=>tonRauschen(vol,480,0,true)}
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
    football:{
      snap:       {synth:(vol)=>tonSchlag(vol,300,150,0.08)},
      pass:       {synth:(vol)=>tonRauschen(vol,1000,0.25,false)},
      tackle:     {synth:(vol)=>{ tonSchlag(vol,180,60,0.22); tonRauschen((vol??0.6)*0.5,400,0.15,false); }},
      touchdown:  {synth:(vol)=>{ tonDoppelton(vol,440,660,0.35); tonTon((vol??0.6)*0.7,880,0.3); }},
      pfiff:      {synth:(vol)=>tonTon(vol,2600,0.35)},
      publikum:   {loop:true, synth:(vol)=>tonRauschen(vol,500,0,true)}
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
      applaus:  {synth:(vol)=>tonRauschen(vol,1500,0.6,false)},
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
        osc.connect(gain); gain.connect(ctx.destination);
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
        osc.connect(gain); gain.connect(ctx.destination);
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
      if(disziplin==="takeshis-castle"){
        const jetzt=jetztMs()/1000; // A0.2: jetztMs() statt performance.now()/Date.now() direkt, s.o.
        const key=disziplin+"|"+ereignis;
        if(jetzt-(tonSfxLetzte[key]??-Infinity)<TON_DROSSEL_S)return;
        tonSfxLetzte[key]=jetzt;
      }
      if(eintrag.datei){
        if(!tonSfxPool[disziplin])tonSfxPool[disziplin]={};
        let pool=tonSfxPool[disziplin][ereignis];
        if(!pool)pool=tonSfxPool[disziplin][ereignis]=[0,1,2].map(()=>{const a=new Audio(eintrag.datei);a.preload="auto";return a;});
        const frei=pool.find(a=>a.paused||a.ended)||pool[0];
        frei.currentTime=0; frei.volume=bkPegel(vol??0.6); frei.play().catch(()=>{});
        return;
      }
      if(typeof eintrag.synth==="function")eintrag.synth(vol??0.6);
    }catch(e){}
  }
  let tonLoopAktiv=null; // {disziplin, audio} ODER {disziplin, knoten:{src,gain}}
  function tonLoopStart(disziplin){
    try{
      tonLoopStop();
      const katalog=TON_KATALOG[disziplin]; if(!katalog)return;
      const name=katalog.publikum?"publikum":(katalog.beat?"beat":null); if(!name)return;
      const eintrag=katalog[name];
      if(eintrag.datei){
        const a=new Audio(eintrag.datei); a.loop=true; a.volume=bkPegel(0.16); a.play().catch(()=>{});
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
      if(tonLoopAktiv.audio)tonLoopAktiv.audio.pause();
      else if(tonLoopAktiv.knoten&&tonLoopAktiv.knoten.src){ try{tonLoopAktiv.knoten.src.stop();}catch(e){} }
      tonLoopAktiv=null;
    }catch(e){}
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

  // ================== TAKESHI'S CASTLE: ZEHN FALLEN-BILDER ==================
  // (docs/design/takeshi-schach-optik-gameplay-plan-05-09.md, Teil B.3/B.6.) Typ und
  // Durchgang bestimmen das Bild: Station i<7 zeigt die erste Fassung, i>=7 die zweite —
  // mit dem gewaehlten Kurs (HUERDEN_TYP, s. bauSpurt) folgt das Bild dem TYP der Falle,
  // nicht der Stationsnummer, also wechselt es mit dem Kurs.
  function fallenTyp(i){ return HUERDEN_TYP(i); }
  function fallenLook(i){ const A=BA(); const t=fallenTyp(i); const v=A.fallenBild[t]||["huerde"];
    return v[Math.floor(i/A.hindernisTypen.length)%v.length]; }
  // BURGPUNKTE (B.5 des Plans, Chris' Entscheidung 05.09.: sie SIND die Wertung fuer
  // Takeshi's Castle, nicht nur Anzeige) — W4: je Falle Stufe x (1 - Stopp-Anteil),
  // ein Sturz kostet die halbe Stufe, sauber/durchgebrochen zaehlen ohne Abzug voll bzw.
  // schon ueber den kleineren Stopp-Anteil. Dieselbe Formel liest MOTOREN["takeshis-
  // castle"].wert() (mit Zielbonus fuer Finisher) und die Anzeige hier (ohne Zielbonus,
  // waehrend das Rennen noch laeuft — ein Laeufer, der noch nicht im Ziel ist, hat keinen
  // Platz, den der Bonus lesen koennte).
  function burgpunkte(u){ const St=BA().fallenStufe||{}; let p=0;
    for(const f of (u.fallen||[])){ const st=St[f.typ]??1; p+=st*(1-f.stoppAnteil)-(f.aus==='sturz'?st*0.5:0); }
    // TAKESHI-KURS lang (29.11.): jede Falle zaehlt 14/fallen -- die Sterne bleiben auf der alten Skala, der Zielbonus behaelt sein Gewicht.
    return BA().fallenNorm?p*BA().fallenNorm:p; }
  // ZIELBONUS (der W4-Anteil, den die Sterne allein nicht tragen): wer ins Ziel kommt,
  // bekommt (N - Platz) / 2, Ausgeschiedene nichts. Der Platz steht fest, sobald der
  // Laeufer im Ziel ist (rennFertig ist die Zielreihenfolge; Ausgeschiedene stehen zwar
  // auch darin, zaehlen aber nicht mit) — der Bonus ist also LIVE berechenbar, nicht erst
  // am Rennende. Genau dieselbe Zahl, die MOTOREN["takeshis-castle"].wert() vergibt
  // (dort: N minus Index in der nach `fertig` sortierten Reihe, Ausgeschiedene nach den
  // Finishern, also identisch).
  function zielbonus(u){
    if(u.fertig==null||u.raus)return 0;
    // 0-BASIERTER Index, absichtlich nicht platz-1-basiert: die alte wert()-Formel (vor
    // diesem Umzug) rechnete `(LAEUFER.length - reihe.indexOf(u)) * 0.5` mit `reihe` = ALLE
    // Laeufer nach `fertig` sortiert (Ausgeschiedene fallen ans Ende) — reihe.indexOf(u)
    // ist fuer einen echten Finisher derselbe 0-basierte Index wie hier. Mit `+1`
    // (1-basierter Platz) waere jeder Bonus um 0,5 zu klein gewesen — bei der Umsetzung
    // nachgemessen: das aenderte rho je Spiel nicht (konstanter Versatz fuer alle
    // Finisher), verschob aber rho Saison von 0,930 auf 0,923, weil Teilnehmer mit
    // unterschiedlicher Finish-Quote den Versatz unterschiedlich oft einsammeln. Ohne
    // `+1` ist wert() wieder bit-identisch zu main.
    const idx=rennFertig.filter(x=>!x.raus).indexOf(u);
    return idx>=0?(LAEUFER.length-idx)*0.5:0;
  }
  // DIE EINE ZAHL: Sterne plus Zielbonus = W4 = die Wertung. Mauer, Laeuferzeile,
  // Kopfzeile, Overlay und wert() lesen alle diese Funktion (Prototyp 06.09.).
  function burgwertung(u){ return burgpunkte(u)+zielbonus(u); }
  // FALLEN-AUSGANG FUER DIE ZEICHNUNG (Item 3, Recherche-Dokument Abschnitt 2.2/2.3):
  // reine Lesefunktion auf u.fallen[...].aus, das stepSpurt laengst schreibt (:'sauber'/
  // 'durchbruch'/'sturz') -- schreibt selbst nichts zurueck, kein rr()-Aufruf, kein Einfluss
  // auf wert()/Burgpunkte. `u.fallen.length-1===i` funktioniert, weil jeder Laeufer dieselbe
  // Fallen-Reihenfolge in derselben Zaehlung durchlaeuft (kein Ueberspringen moeglich) --
  // der Eintrag an Index `u.fallen.length-1` IST also die Falle Nummer i. `u.huerde>0` ist
  // derselbe Zaehler, der den Stopp an der Falle laufen laesst (":Zeile 17029"), hier als
  // "wie lange steht er noch davor" gelesen. Bei mehreren Laeufern an derselben Falle
  // gewinnt der schwerere Ausgang (Sturz vor Durchbruch vor Sauber), damit die Falle nie
  // den harmlosesten Fall zeigt, waehrend nebenan jemand stuerzt.
  function fallenAusgang(i){
    let aus=null;
    for(const u of LAEUFER){
      if(!(u.huerde>0)||!u.fallen||!u.fallen.length||u.fallen.length-1!==i)continue;
      const a=u.fallen[u.fallen.length-1].aus;
      if(a==="sturz")return "sturz";
      if(a==="durchbruch")aus="durchbruch";
      else if(a==="sauber"&&!aus)aus="sauber";
    }
    return aus;
  }
  // KULISSEN-QS NACHBESSERUNG (08.11., zu PR #1362): Chris am Vorher/Nachher-Screenshot,
  // woertlich: "da ist ja einfach nur so ein Viereck Wasser, das ist ja gar nicht in die
  // Karte integriert ... Kann man das irgendwie noch anpassen und drehen, dass es wenigstens
  // auch der Neigung der Strecke entspricht und dass das sauber aussieht". `wasser()` und der
  // `fillRect`-Block von "eis" zeichneten bildschirm-achsenparallel, ohne jede Ruecksicht auf
  // die lokale Streckenrichtung -- und mit einer harten Rechteckkante obendrauf. Zwei
  // unabhaengige Korrekturen, beide rein zeichnerisch, keine Positions-/Trefferlogik:
  //  1. ROTATION: `zeichneFalleTakeshi` bekommt den optionalen Parameter `winkel` (Radiant,
  //     Default 0 -- der zweite Aufrufer, die Burgpunkte-Spur mit ihren geraden, parallelen
  //     Bahnen, bleibt damit unveraendert). Der Routen-Aufrufer uebergibt
  //     Math.atan2(r.ty,r.tx) -- `r.tx,r.ty` ist die Tangente, die routeXY() (nur lesend
  //     benutzt) an der Fallen-Position ohnehin schon liefert.
  //  2. WEICHE KANTE: `weicheFlaeche()` ersetzt die harte Rechteckkante durch eine leicht
  //     unregelmaessige Uferlinie (Vorbild: der Ellipse-Clip, den "steine" fuer die
  //     einzelnen Trittsteine schon nutzt, Zeile ~43421 unten) plus einen weichen
  //     Schlagschatten/Vignette-Rand -- damit die Flaeche wie ins Gelaende eingelassen wirkt
  //     statt wie ein Sticker obendrauf. `i` (die Fallen-Nummer) liefert den Formzufall
  //     deterministisch, keine neue Zufallsquelle.
  // Systematisch durchgesehen: "schlamm" (Dragon God Lake) hat denselben Fehler (reiner
  // `fillRect`, keine Rotation, harte Kante) und bekommt dieselbe Behandlung. Alle anderen
  // Faelle (tuer, raeder, seilwand, walzen, spitzen, labyrinth) zeichnen aufrecht stehende
  // oder ohnehin schon rotierte/animierte Objekte (Tuer, Rad, Leiter, Walze, Pfahl, Mauer) --
  // keine flaechige Boden-Textur, also kein Fall fuer diese Behandlung.
  const uferPfad=(cx,cy,rx,ry,i)=>{
    ctx.beginPath();
    const n=14;
    for(let k=0;k<=n;k++){ const ang=(k/n)*6.283;
      const j=1+0.09*Math.sin(ang*3+i*2.3)+0.05*Math.sin(ang*5+i*1.1);
      const px=cx+Math.cos(ang)*rx*j, py=cy+Math.sin(ang)*ry*j;
      if(k===0)ctx.moveTo(px,py); else ctx.lineTo(px,py); }
    ctx.closePath();
  };
  const weicheFlaeche=(cx,cy,rx,ry,i,zeichnen)=>{
    ctx.save();
    uferPfad(cx,cy,rx,ry,i);
    ctx.save(); ctx.clip();
    zeichnen();
    // weicher Schlagschatten/Vignette am Rand -- eingelassen statt aufgeklebt.
    const grad=ctx.createRadialGradient(cx,cy,Math.min(rx,ry)*0.45,cx,cy,Math.max(rx,ry)*1.05);
    grad.addColorStop(0,"rgba(0,0,0,0)"); grad.addColorStop(1,"rgba(0,0,0,.40)");
    ctx.fillStyle=grad; ctx.fillRect(cx-rx*1.3,cy-ry*1.3,rx*2.6,ry*2.6);
    ctx.restore();
    // dunkler, leicht unregelmaessiger Uferrand (Kiesel-/Schlamm-Andeutung).
    uferPfad(cx,cy,rx,ry,i);
    ctx.strokeStyle="rgba(28,20,12,.55)"; ctx.lineWidth=2; ctx.stroke();
    ctx.restore();
  };
  function zeichneFalleTakeshi(i,x,y,b,winkel=0){
    const look=fallenLook(i), t=rennT;
    const aus=fallenAusgang(i);
    const wasser=()=>{ if(!(aDa("hind_wasser_l")&&aDa("hind_wasser_r")))return false;
      const yo=Math.round(y-15);
      ctx.save(); ctx.translate(x,y); ctx.rotate(winkel); ctx.translate(-x,-y);
      weicheFlaeche(x+16,y+1,48,15,i,()=>{
        ctx.drawImage(aBild.hind_wasser_l,Math.round(x-32),yo); ctx.drawImage(aBild.hind_wasser_r,Math.round(x),yo);
      });
      ctx.restore();
      return true; };
    switch(look){
      case "labyrinth": { // Honeycomb Maze: zwei Mauerstuecke, die Luecke sitzt je Bahn woanders.
        // REAGIERT AUF DEN AUSGANG (Item 4): bei durchbruch wackeln die stehenbleibenden
        // Mauerstuecke kurz nach, bei sauber gluehen die Kanten der Luecke kurz gruen.
        if(!aDa("burg_mauer"))break; const m=aBild.burg_mauer; const luecke=((b+i)%3);
        const wackel=aus==="durchbruch"?Math.sin(t*30)*2:0;
        const teile=[[x-30,0],[x-8,1],[x+14,2]]; for(const [tx,k] of teile){ if(k===luecke)continue; ctx.drawImage(m,k*40,8,36,56,Math.round(tx+wackel),Math.round(y-24),18,28);}
        if(aus==="sauber"){ ctx.strokeStyle="rgba(120,220,140,.75)"; ctx.lineWidth=2;
          ctx.strokeRect(Math.round(teile[luecke][0]-2),Math.round(y-26),22,32); }
        break; }
      case "steine": { // Skipping Stones: Wasser und drei Trittsteine.
        // REAGIERT AUF DEN AUSGANG: der zuletzt genommene Stein (Kandidat unter dem
        // Laeufer) hellt bei sauber kurz auf, kippt sichtbar bei durchbruch/sturz — bei
        // sturz zusaetzlich ein Wasserring, derselbe Ring-Baustein wie bei den Blasen.
        wasser(); const st=aMust("boden_stein");
        const mitte=(b+i)%3;
        const dxs=[-18,0,18];
        dxs.forEach((dx,k)=>{
          const treffer=aus&&k===mitte%3;
          const kipp=treffer&&(aus==="durchbruch"||aus==="sturz")?0.22:0;
          ctx.save(); ctx.translate(x+dx,y-4); if(kipp)ctx.rotate(kipp);
          ctx.beginPath(); ctx.ellipse(0,0,7,5,0,0,6.283); ctx.clip();
          ctx.fillStyle=treffer&&aus==="sauber"?"#c9c2ae":(st||"#9a9486"); ctx.fillRect(-8,-6,16,12);
          ctx.restore();
          ctx.strokeStyle="rgba(0,0,0,.45)"; ctx.lineWidth=1; ctx.beginPath(); ctx.ellipse(x+dx,y-4,7,5,0,0,6.283); ctx.stroke();
          if(treffer&&aus==="sturz"){ ctx.strokeStyle="rgba(150,200,230,.6)"; ctx.lineWidth=1.5;
            ctx.beginPath(); ctx.ellipse(x+dx,y-2,11,6,0,0,6.283); ctx.stroke(); }
        });
        break; }
      case "tuer": { // Knock Knock: Tueren — je Bahn eine aus Papier (hell) oder aus Holz.
        // REAGIERT AUF DEN AUSGANG (Item 3): 'sauber' schwingt die Tuer weit auf (schmalere
        // Breite ab der linken Angel), 'durchbruch' ruettelt sie samt Riss-Blitz, 'sturz'
        // wackelt sie nur leicht nach.
        if(!aDa("falle_tuer"))break;
        const jitter=aus==="durchbruch"?Math.sin(t*40)*3:(aus==="sturz"?Math.sin(t*22)*1.5:0);
        const w=aus==="sauber"?14:24;
        ctx.drawImage(aBild.falle_tuer,Math.round(x-12+jitter),Math.round(y+3-48),w,48);
        if((b+i)%2===0){ ctx.globalAlpha=0.38; ctx.fillStyle="#fff7e0"; ctx.fillRect(x-10+jitter,y+3-44,w-4,40); ctx.globalAlpha=1; }
        if(aus==="durchbruch"){ ctx.strokeStyle="rgba(255,90,60,.85)"; ctx.lineWidth=2;
          ctx.beginPath(); ctx.moveTo(x-2,y-30); ctx.lineTo(x+3,y-18); ctx.lineTo(x-2,y-6); ctx.stroke(); }
        break; }
      case "brueckenball": { // Bridge Ball: Planke ueber Wasser, ein Pendelball schwingt quer.
        // REAGIERT AUF DEN AUSGANG: bei durchbruch/sturz schlaegt der Ball sichtbar staerker
        // und schneller aus (Vorschlag des Berichts, Abschnitt 2.3), bei sturz zusaetzlich rot.
        wasser(); if(aDa("hind_balken"))ctx.drawImage(aBild.hind_balken,Math.round(x-32),Math.round(y-2-32));
        const heftig=aus==="durchbruch"||aus==="sturz";
        const amp=heftig?1.35:0.7, tempo=heftig?4.4:2.2;
        const w=Math.sin(t*tempo+b*0.9)*amp, px=x+Math.sin(w)*26, py=y-52+Math.cos(w)*26;
        ctx.strokeStyle="#d9c9a0"; ctx.lineWidth=1.5; ctx.beginPath(); ctx.moveTo(x,y-54); ctx.lineTo(px,py); ctx.stroke();
        ctx.fillStyle=aus==="sturz"?"#e0685f":"#c0504a"; ctx.beginPath(); ctx.arc(px,py,heftig?7.5:6,0,6.283); ctx.fill(); ctx.strokeStyle="#5a1f1c"; ctx.stroke(); break; }
      case "eis": { // Slip Way: eine Eisbahn quer ueber die Spur.
        // REAGIERT AUF DEN AUSGANG: bei sturz eine zusaetzliche, dunklere Rutschspur quer
        // ueber die Bahn — die Linie, die der Sturz auf dem Eis hinterlassen haette.
        const e=aMust("boden_eis");
        ctx.save(); ctx.translate(x,y); ctx.rotate(winkel); ctx.translate(-x,-y);
        weicheFlaeche(x,y-9,24,15,i,()=>{
          ctx.globalAlpha=0.9; ctx.fillStyle=e||"#bfe9ff"; ctx.fillRect(x-24,y-24,48,30); ctx.globalAlpha=1;
          ctx.strokeStyle="rgba(255,255,255,.7)"; ctx.lineWidth=1; for(let k=0;k<3;k++){ctx.beginPath();ctx.moveTo(x-20+k*14,y-20);ctx.lineTo(x-8+k*14,y-2);ctx.stroke();}
          if(aus==="sturz"){ ctx.strokeStyle="rgba(70,110,140,.55)"; ctx.lineWidth=3;
            ctx.beginPath(); ctx.moveTo(x-20,y-6); ctx.lineTo(x+20,y-14); ctx.stroke(); }
        });
        ctx.restore();
        break; }
      case "raeder": { // High Rollers: ein rollendes Rad pendelt ueber die Spur.
        // REAGIERT AUF DEN AUSGANG: schneller/weiter bei durchbruch, dazu ein paar Funken;
        // langsamer, weiter ausholender Pendelschlag bei sturz.
        if(!aDa("deko_rad"))break;
        const heftig=aus==="durchbruch", gebremst=aus==="sturz";
        const ox=Math.sin(t*(gebremst?2.6:1.3)+b*0.7)*(gebremst?26:18);
        ctx.save(); ctx.translate(x+ox,y-12); ctx.rotate(t*(heftig?6:3)+b); ctx.drawImage(aBild.deko_rad,-14,-14,28,28); ctx.restore();
        ctx.globalAlpha=0.25; ctx.fillStyle="#000"; ctx.beginPath(); ctx.ellipse(x+ox,y+2,12,4,0,0,6.283); ctx.fill(); ctx.globalAlpha=1;
        if(heftig){ ctx.strokeStyle="rgba(255,210,90,.9)"; ctx.lineWidth=1.5;
          for(const ang of [0.3,2.4,4.5]){ ctx.beginPath();
            ctx.moveTo(x+ox+Math.cos(ang)*14,y-12+Math.sin(ang)*14);
            ctx.lineTo(x+ox+Math.cos(ang)*22,y-12+Math.sin(ang)*22); ctx.stroke(); } }
        break; }
      case "seilwand": { // Border Wall: Palisade mit Strickleiter.
        // REAGIERT AUF DEN AUSGANG: die Leiter schwingt bei durchbruch/sturz sichtbar aus,
        // ruhig bei sauber.
        if(aDa("hind_wand"))ctx.drawImage(aBild.hind_wand,Math.round(x-16),Math.round(y+3-64));
        const heftig=aus==="durchbruch"||aus==="sturz";
        const schwung=heftig?Math.sin(t*10)*4:0;
        if(aDa("falle_strickleiter")){ctx.globalAlpha=0.95;
          ctx.save(); ctx.translate(schwung,0);
          ctx.drawImage(aBild.falle_strickleiter,8,0,24,64,Math.round(x-8),Math.round(y+1-60),16,60);
          ctx.restore(); ctx.globalAlpha=1;}
        break; }
      case "walzen": { // Roller Game: zwei Rollen, die auf und ab wippen.
        // REAGIERT AUF DEN AUSGANG: staerkeres, schnelleres Wippen bei durchbruch/sturz.
        if(!aDa("falle_walze"))break;
        const heftig=aus==="durchbruch"||aus==="sturz";
        for(const k of [-13,13]){ const dy=Math.sin(t*(heftig?9:4)+b+k)*(heftig?6:3); ctx.drawImage(aBild.falle_walze,Math.round(x+k-14),Math.round(y-18+dy),28,28);}
        break; }
      case "schlamm": { // Dragon God Lake: Schlammgrube mit Blasen.
        // REAGIERT AUF DEN AUSGANG: ein Sturz loest statt der ruhigen Blasen einen kurzen
        // Spritzer aus (mehr, groessere Blasen, kurzzeitig) — ausgeloest statt zeitgesteuert.
        // Dasselbe Muster wie "eis"/"wasser" (reiner fillRect, keine Rotation, harte Kante),
        // im Kulissen-QS-Nachtrag 08.11. systematisch gefunden -- dieselbe Behandlung. Die
        // Blasen bleiben bewusst ausserhalb der Rotation: sie sind kreisrund und saisonal
        // unabhaengig von der Streckenneigung, eine Drehung aendert an ihnen nichts Sichtbares.
        // Nur-PixelLab-Audit 17.11.: die Grube liest die PixelLab-Kachel `boden_schlamm` (dieselbe,
        // die das Seeufer der Route schon traegt) statt der LPC-Erde, die erst per Multiply zu
        // Schlamm abgedunkelt werden musste. Die Schlammkachel ist schon dunkelbraun-nass, das
        // Multiply faellt deshalb weg. Rueckfall ohne Kachel: exakt die alte Primitiv-Flaeche.
        const er=aMust("boden_schlamm");
        ctx.save(); ctx.translate(x,y); ctx.rotate(winkel); ctx.translate(-x,-y);
        weicheFlaeche(x,y-9,28,15,i,()=>{
          ctx.fillStyle=er||"#4a3a28"; ctx.fillRect(x-28,y-24,56,30);
          if(!er){ ctx.globalCompositeOperation="multiply"; ctx.fillStyle="#6a5a44"; ctx.fillRect(x-28,y-24,56,30); ctx.globalCompositeOperation="source-over"; }
        });
        ctx.restore();
        const spritzer=aus==="sturz";
        ctx.strokeStyle="rgba(255,255,255,.35)"; for(let k=0;k<3;k++){const ph=(t*0.9+k*0.37+b*0.11)%1; ctx.beginPath(); ctx.arc(x-16+k*16,y-4-ph*14,2+ph*3,0,6.283); ctx.stroke();}
        if(spritzer&&!zeichneFxBild("fx_spritzer",x,y-4,(t*1.45)%1,"#b08d5e",1.5)){ ctx.strokeStyle="rgba(255,255,255,.6)";
          for(let k=0;k<5;k++){const ph=(t*2.4+k*0.31)%1; ctx.beginPath(); ctx.arc(x-24+k*12,y-6-ph*22,2+ph*4,0,6.283); ctx.stroke();} }
        break; }
      case "spitzen": { // Final Fall: spanischer Reiter.
        // REAGIERT AUF DEN AUSGANG: bei durchbruch/sturz ein kurzer roter Aufprallblitz.
        if(!aDa("falle_spitzen"))break; ctx.drawImage(aBild.falle_spitzen,0,96,32,32,Math.round(x-16),Math.round(y+3-32),32,32);
        if(aus==="durchbruch"||aus==="sturz"){ ctx.strokeStyle="rgba(220,80,60,.7)"; ctx.lineWidth=2;
          ctx.beginPath(); ctx.moveTo(x-10,y-20); ctx.lineTo(x+2,y-10); ctx.lineTo(x-6,y-2); ctx.stroke(); }
        break; }
      default: { ctx.fillStyle="#e6e0d2";ctx.fillRect(x-14,y-13,28,3); ctx.fillStyle="#9a9486";ctx.fillRect(x-14,y-10,3,10);ctx.fillRect(x+11,y-10,3,10); }
    }
  }

  // Spurt: Rasen, Bahnen, Huerden, Baumreihe. Bahnen und Huerden kommen aus DENSELBEN
  // Konstanten, mit denen das Rennen rechnet (BAHNEN, HUERDEN, bahnY) — vorher zeigte der
  // Boden vier Bahnen und drei Huerden, waehrend die Simulation mit acht und vier lief.
  // ============ TAKESHI'S CASTLE: DIE ROUTE DURCH MIDORIYAMA ============
  // Kein Bahn-Rechteck, keine waagerechten Spuren: eine Karte des Gelaendes, EINE
  // gewundene Route darauf, die zehn Fallen-Bilder aus der Burgpunkte-Runde an ihren
  // Wegpunkten, die Burg am Routenende. Alles unter der Weltkamera (translate/scale),
  // damit die Burg beim Heranzoomen wirklich naeher kommt und die Kachelmuster mitwachsen.
  // Nur das HUD (Burgpunkte, Kursname, Zoom) liegt im Bildschirmraum.
  // Entwurf und Quellen: docs/design/takeshi-schlammroute-plan-06-09.md, Abschnitt 3/4.
  //
  // TON (Ziel 3, A4, 10.09.): Publikums-Loop, exakt dasselbe Muster wie hebenPublikumAn/
  // tonLoopStart("gewichtheben") bei bodenHeben() (:12119) und der Breaking-Publikums-Loop
  // aus PR #875/#876 -- inklusive des N1-Fixes aus Opus-Review PR #879 (Abschnitt 6):
  // reset() setzt takeshiPublikumAn unten explizit zurueck, sonst haelt die Flagge nach
  // dem ersten Reset "schon gestartet" und der Loop kommt im zweiten Takeshi-Kampf nie
  // wieder.
  // ================= HYROX-ARENA, BODEN (Variante B, 17.11.; Stufe 2 Design-Dokument 7.7) =================
  // Vorbild `bodenTakeshiRoute()` direkt unten: EINE Weiche in `bodenSpurt()` fuer Boden UND Laeufer
  // (istHyroxHalle()), Vektor-Rueckfall ohne geladenes Arenabild (derselbe Grundsatz wie jede
  // A_TEILE/BK_TEILE-Kachel -- Boden und Laeufer laufen nie auseinander, auch headless nicht).
  //
  // "RAHMEN STATT MATERIAL" wie I-Spy: das Bild (`hyrox_arena.jpg`, PixelLab) ist ein leerer Trainingshof
  // OHNE Bahn, Felder und Geraete. Alles Geometrische liegt als Texturebene darueber und stammt aus den
  // Konstanten HYROX_RING/HYROX_INSELN/HYROX_GERAETE (dieselben, aus denen baueHyroxWeg() die Wegtabelle
  // baut): Laufrunde als halbtransparenter Belag, gelbe Roxzone-Linie, drei Inseln mit Bahnen, die sieben
  // Geraete als PixelLab-Requisiten (hyrox_*.png, 1:1 gezeichnet). Reine Anzeige, kein rr().
  function hyroxRundPfad(x0,y0,x1,y1,r){
    ctx.moveTo(x0+r,y0); ctx.lineTo(x1-r,y0); ctx.arcTo(x1,y0,x1,y0+r,r); ctx.lineTo(x1,y1-r); ctx.arcTo(x1,y1,x1-r,y1,r);
    ctx.lineTo(x0+r,y1); ctx.arcTo(x0,y1,x0,y1-r,r); ctx.lineTo(x0,y0+r); ctx.arcTo(x0,y0,x0+r,y0,r); ctx.closePath();
  }
  // Mitte der Bahn k von n innerhalb einer Insel (dieselbe Abbildung wie laeuferXY(): q aus bahnZ).
  const hyroxBahnY=(k,n)=>HYROX_INSEL_Y+((k+0.5)/n-0.5)*(HYROX_BREITE_GRUPPE.technik-14);
  // Geraetename in ein bis zwei Zeilen: bei zwei Woertern an der Leerstelle geteilt, bei dreien "A B / C".
  const hyroxNameZeilen=(name)=>{ const w=name.split(" "); if(w.length<2)return [name];
    const k=w.length>2?w.length-1:1; return [w.slice(0,k).join(" "), w.slice(k).join(" ")]; };
  // Zielpferch (Matte der Fertigen) in Quellpixeln: zwei Spalten, sechs Reihen, rechts von der Kraft-Insel.
  const HYROX_PFERCH={x0:1022, x1:1112, y0:196, y1:398, spX:[1086,1052], y:222, dy:31};
  function bodenHyroxHalle(){
    const z=cam.zoom;
    ctx.fillStyle="#15161b"; ctx.fillRect(0,0,W,H);   // Raender bei Zoom<1
    ctx.save();
    ctx.translate(W/2-camR.x*z, H/2-camR.y*z); ctx.scale(z*HALLE_S,z*HALLE_S);
    ctx.imageSmoothingEnabled=false;
    const R=HYROX_RING, bw=R.brt, yI=HYROX_INSEL_Y, hh=HYROX_INSEL_H/2;
    if(hallenDa()){
      ctx.drawImage(hallenBild.hyrox_arena,0,0,HALLE_QW,HALLE_QH);
    } else {
      // VEKTOR-RUECKFALL: dunkler Hof mit Mauerstreifen oben; Ring und Inseln zeichnet der Code darunter.
      ctx.fillStyle="#2a2620"; ctx.fillRect(-40,-40,HALLE_QW+80,HALLE_QH+80);
      ctx.fillStyle="#1d1b19"; ctx.fillRect(-40,-40,HALLE_QW+80,170);
    }
    // LAUFRUNDE: Belag als halbtransparente Flaeche (die Fugen des Bildes scheinen durch), Raender als
    // helle Linien. Gerade/rund wie die Wegtabelle (Mittellinie HYROX_RING, Breite brt).
    ctx.beginPath();
    hyroxRundPfad(R.l-bw/2,R.o-bw/2,R.r+bw/2,R.u+bw/2,R.rad+bw/2);
    hyroxRundPfad(R.l+bw/2,R.o+bw/2,R.r-bw/2,R.u-bw/2,Math.max(2,R.rad-bw/2));
    ctx.fillStyle="rgba(150,116,70,.34)"; ctx.fill("evenodd");
    ctx.strokeStyle="rgba(24,16,10,.65)"; ctx.lineWidth=2; ctx.stroke();
    // Mittellinie der Runde als feine Strichlinie (Bahnrichtung), nur auf den langen Geraden gut lesbar.
    ctx.beginPath(); hyroxRundPfad(R.l,R.o,R.r,R.u,R.rad);
    ctx.strokeStyle="rgba(235,222,190,.22)"; ctx.lineWidth=1; ctx.setLineDash([10,12]); ctx.stroke(); ctx.setLineDash([]);
    // ROXZONE: gelbe Strichlinie an der Innenkante des Rings (Wegweiser zwischen Runde und Inseln).
    ctx.beginPath(); hyroxRundPfad(R.l+bw/2+2,R.o+bw/2+2,R.r-bw/2-2,R.u-bw/2-2,Math.max(2,R.rad-bw/2-2));
    ctx.strokeStyle="rgba(235,196,70,.8)"; ctx.lineWidth=2; ctx.setLineDash([9,7]); ctx.stroke(); ctx.setLineDash([]);
    // DREI INSELN: dunkle Mattenflaeche, Bahnlinien, Rahmen in der Gruppenfarbe.
    const gFarbe={technik:"rgba(69,176,201,.95)", kletter:"rgba(242,160,61,.95)", kraft:"rgba(199,68,68,.95)"};
    for(const g of ["technik","kletter","kraft"]){
      const I=HYROX_INSELN[g], y0=yI-hh, y1=yI+hh;
      ctx.fillStyle="rgba(14,12,10,.52)"; ctx.fillRect(I.x0,y0,I.x1-I.x0,y1-y0);
      ctx.strokeStyle="rgba(235,222,190,.2)"; ctx.lineWidth=1; ctx.setLineDash([6,7]);
      for(let k=1;k<I.bahnen;k++){ const y=Math.round(y0+(y1-y0)*k/I.bahnen)+0.5; ctx.beginPath(); ctx.moveTo(I.x0,y); ctx.lineTo(I.x1,y); ctx.stroke(); }
      ctx.setLineDash([]);
      ctx.strokeStyle=gFarbe[g]; ctx.lineWidth=2; ctx.strokeRect(I.x0+1,y0+1,I.x1-I.x0-2,y1-y0-2);
    }
    // START/OUT unten, ZIEL rechts (Linien); der IN-Bogen links steht unten bei den Sprites.
    ctx.strokeStyle="rgba(255,255,255,.85)"; ctx.lineWidth=3;
    ctx.beginPath(); ctx.moveTo(HYROX_X_AUS,R.u-bw/2); ctx.lineTo(HYROX_X_AUS,R.u+bw/2); ctx.stroke();
    ctx.strokeStyle="#fff"; ctx.lineWidth=3; ctx.setLineDash([6,5]);
    ctx.beginPath(); ctx.moveTo(R.r-bw/2,yI); ctx.lineTo(R.r+bw/2,yI); ctx.stroke(); ctx.setLineDash([]);
    // GERAETE im Quellraum, Unterkante knapp unter der Mitte der Bahn.
    HYROX_GERAETE.forEach((g)=>{
      if(!aDa(g.bild))return;
      const im=aBild[g.bild], n=HYROX_INSELN[g.gruppe].bahnen;
      for(let k=0;k<n;k++)ctx.drawImage(im,Math.round(g.x-im.naturalWidth/2),Math.round(hyroxBahnY(k,n)+16-im.naturalHeight));
    });
    // GERAETENAMEN auf der freien Kante UNTER der untersten Bahn (Opus-Review #1550, S3): im Boden gezeichnet,
    // also unter allen Figuren und Kopfnamen, und ausserhalb der Reihen, in denen die Laeufer stehen. Zwei
    // Zeilen (an der Leerstelle geteilt), damit die drei Kraft-Geraete mit ~57 px Abstand nicht ineinander laufen.
    ctx.save();
    setzeFont(ctx,"600 8px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.textAlign="center";
    ctx.lineWidth=3; ctx.strokeStyle="rgba(8,6,4,.85)"; ctx.lineJoin="round"; ctx.fillStyle="#e6e0d2";
    HYROX_GERAETE.forEach((g)=>{
      const teile=hyroxNameZeilen(g.name), yB=yI+hh-3-(teile.length-1)*7;
      teile.forEach((t,i)=>{ ctx.strokeText(t,g.x,yB+i*7); ctx.fillText(t,g.x,yB+i*7); });
    });
    ctx.restore();
    // ZIELPFERCH (S4): Matte rechts neben der Kraft-Insel, weit weg vom FINISH-Bogen (x 1168) und vom Rueckweg aus Kraft
    // (Gasse x 939 bis zur Startlinie unten). Die Fertigen stehen darauf (laeuferXY, HYROX_PFERCH).
    const P=HYROX_PFERCH;
    ctx.fillStyle="rgba(14,12,10,.52)"; ctx.fillRect(P.x0,P.y0,P.x1-P.x0,P.y1-P.y0);
    ctx.strokeStyle="rgba(235,196,70,.8)"; ctx.lineWidth=1; ctx.setLineDash([5,4]); ctx.strokeRect(P.x0+0.5,P.y0+0.5,P.x1-P.x0-1,P.y1-P.y0-1); ctx.setLineDash([]);
    ctx.save(); setzeFont(ctx,"700 8px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.textAlign="center";
    ctx.lineWidth=3; ctx.strokeStyle="rgba(8,6,4,.85)"; ctx.strokeText("ZIELPFERCH",(P.x0+P.x1)/2,P.y1-4);
    ctx.fillStyle="#f2d75a"; ctx.fillText("ZIELPFERCH",(P.x0+P.x1)/2,P.y1-4); ctx.restore();
    // IN-Bogen links und FINISH-Bogen rechts: dieselben PixelLab-Sprites wie die Spurt-Bahn, halbe Groesse
    // (ganzzahlig, scharf), quer ueber der Laufrunde.
    const bogen=(name,cx,fy)=>{ if(!aDa(name))return; const im=aBild[name], w=im.naturalWidth/2, h=im.naturalHeight/2;
      ctx.drawImage(im,Math.round(cx-w/2),Math.round(fy-h),w,h); };
    bogen("spurt_bogen_in",R.l,290+28);
    bogen("spurt_bogen_finish",R.r,yI+34);
    // LIVE-ZEIT auf einer kleinen Tafel an der Rueckwand (rechts), rein kosmetisch.
    ctx.fillStyle="rgba(10,8,6,.82)"; ctx.fillRect(1076,100,100,24);
    ctx.strokeStyle="rgba(235,196,70,.7)"; ctx.lineWidth=1; ctx.strokeRect(1076.5,100.5,99,23);
    ctx.fillStyle="#f2d75a"; ctx.font="700 15px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.textAlign="center";
    ctx.fillText(bahnZeitText(bahnRealSek(rennT)),1126,118);
    ctx.restore();
  }
  // BODEN-CACHE TAKESHI (Welle 4, 22.11., Chris' Livebefund "ruckelt"): die Karte (Wiese, Zonen, Route,
  // Bauten, Wald, Tor, Burg) ist waehrend eines Rennens unveraenderlich, wurde aber bei JEDEM Bild neu
  // gezeichnet -- ueber 2000 Pfadpunkte allein fuer die Route, dazu Absperrbaender, Steine, 200 Baumkandidaten.
  // Sie wird jetzt einmal in eine Offscreen-Leinwand (Weltkoordinaten, Aufloesung S je nach Zoom und
  // Pixeldichte der Leinwand, hoechstens 3x) gezeichnet und je Bild nur noch als EIN Bild aufgelegt.
  // Neu gebaut wird bei: anderer Route/Breite/Zonenliste, neu geladenen Kulissenbildern oder wenn der Zoom
  // eine groessere Aufloesung braucht (nur aufwaerts, hoechstens zwei Mal je Rennen). Gibt false zurueck,
  // wenn der Weg nicht moeglich ist (kein Offscreen-Canvas, z.B. Node-Motor) -- dann zeichnet der Aufrufer
  // wie bisher direkt. Reine Anzeige: liest keine Simulation, rr() und Boxscore bleiben unberuehrt.
  let bodenCacheT=null;
  function takeshiBodenZeichnen(R,breite,Z,zeichne){
    try{
      if(typeof document==="undefined"||bodenCacheT===false)return false;
      const dW=Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype,"width");
      const kx=(dW&&dW.get)?(dW.get.call(cv)/W):1;
      const brauch=Math.min(3,Math.max(1,Math.ceil(Math.max(1,cam.zoom*kx)*2)/2));
      let geladen=0; for(const k in aBild)if(aDa(k))geladen++;
      const c=bodenCacheT;
      const ok=c&&c.R===R&&c.breite===breite&&c.Z===Z&&c.geladen===geladen&&c.W===W&&c.H===H&&c.S>=brauch;
      if(!ok){
        const S=Math.max(brauch,c&&c.R===R?c.S:0,2);
        const x0=-W*0.03, y0=-H*0.03, bw=tkWeltW()+W*0.06, bh=H*1.06;
        const lw=document.createElement("canvas"); lw.width=Math.ceil(bw*S); lw.height=Math.ceil(bh*S);
        const g=lw.getContext("2d");
        if(!g){ bodenCacheT=false; return false; }
        g.setTransform(S,0,0,S,-x0*S,-y0*S);
        zeichne(g,false);
        bodenCacheT={R,breite,Z,geladen,W,H,S,x0,y0,bw,bh,lw};
      }
      const b=bodenCacheT;
      ctx.drawImage(b.lw,b.x0,b.y0,b.bw,b.bh);
      return true;
    }catch(err){ bodenCacheT=false; return false; }
  }
  let takeshiPublikumAn=false;
  function bodenTakeshiRoute(){
    if(!takeshiPublikumAn){ tonLoopStart("takeshis-castle"); takeshiPublikumAn=true; }
    const R=routeTabelle(), z=cam.zoom, breite=BA().routeBreite||56, t=rennT;
    // GEOMETRIE (rein rechnerisch, zeichnet nichts): Zonen, Huellen von See/Hang/Hof. Steht VOR dem
    // Boden-Cache, weil Wellen, Baeume und Fallen dieselben Werte brauchen (Welle 4, 22.11.).
    const Z=BA().zonen||[{bis:1,boden:"pfad",um:"wiese"}];
    const zoneBei=(s)=>Z.find(q=>s<=q.bis)||Z[Z.length-1];
    const zoneVon=(q)=>{const i=Z.indexOf(q); return i?Z[i-1].bis:0;};
    const huelleEll=(um,rand)=>{ let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9,da=false;
      for(const q of Z){ if(q.um!==um)continue; const a=zoneVon(q);
        for(let k=0;k<=24;k++){const p=routeXY(a+(q.bis-a)*k/24); da=true;
          x0=Math.min(x0,p.x);y0=Math.min(y0,p.y);x1=Math.max(x1,p.x);y1=Math.max(y1,p.y);} }
      return da?{cx:(x0+x1)/2,cy:(y0+y1)/2,rx:(x1-x0)/2+rand,ry:(y1-y0)/2+rand}:null; };
    const inEll=(h,x,y,f)=>h&&Math.hypot((x-h.cx)/(h.rx*(f||1)),(y-h.cy)/(h.ry*(f||1)))<1;
    const hHang=huelleEll("huegel",80);
    const e=routeXY(1), hHof={cx:e.x,cy:e.y+44,rx:320,ry:125};
    const hSee=huelleEll("see",56);
    if(hSee){ hSee.cy+=14; hSee.ry=Math.min(hSee.ry,hSee.cy-(e.y+18)); }   // nie bis unter die Burgmauer
    const baeume=["baum_1","baum_2","baum_3","baum_4"].filter(aDa);
    let wald_=null;
    // STATISCHER BODEN (Schritte 1-7: Wiese, Zonen, Route, Bauten, Waldplatzierung, Tor, Burg). Nimmt den
    // Zeichenkontext als PARAMETER (Schatten auf `ctx`), damit derselbe Code einmal in eine Offscreen-Leinwand
    // (takeshiBodenZeichnen) und im Notfall direkt auf die Hauptleinwand laufen kann. Wellen (Zeit t) laufen
    // nur mit `mitWellen`, sonst zeichnet zeichneWellen() sie je Bild nach. Reine Anzeige.
    const zeichneStatisch=(ctx,mitWellen)=>{
    const teilPfad=(s0,s1)=>{ ctx.beginPath(); const n=Math.max(2,Math.ceil((s1-s0)*160));
      for(let k=0;k<=n;k++){const r=routeXY(s0+(s1-s0)*k/n); k?ctx.lineTo(r.x,r.y):ctx.moveTo(r.x,r.y);} };
    const M=(n,f)=>aMust(n)||f;               // Kachelmuster, sonst die Farbfassung
    // HUELLE ALS POLYGON ENTLANG DER ROUTE, nicht als Ellipse um ihre Bounding-Box (der
    // Prototyp hatte die Ellipse; fuer See und Hof stimmte sie, fuer Wald und Hang wirkte
    // sie an den Raendern rund und losgeloest). Jetzt: die Routenpunkte des Abschnitts,
    // einmal um `rand` nach der einen Normalen versetzt und auf dem Rueckweg nach der
    // anderen — die Flaeche schmiegt sich an den Weg.
    const huellePfad=(um,rand)=>{
      const links=[], rechts=[]; let da=false;
      for(const q of Z){ if(q.um!==um)continue; const a=zoneVon(q); da=true;
        for(let k=0;k<=28;k++){const p=routeXY(a+(q.bis-a)*k/28);
          links.push({x:p.x+p.nx*rand,y:p.y+p.ny*rand}); rechts.push({x:p.x-p.nx*rand,y:p.y-p.ny*rand});} }
      if(!da)return null;
      ctx.beginPath(); ctx.moveTo(links[0].x,links[0].y);
      for(const p of links)ctx.lineTo(p.x,p.y);
      for(let i=rechts.length-1;i>=0;i--)ctx.lineTo(rechts[i].x,rechts[i].y);
      ctx.closePath(); return true;
    };
    // Fuer See und Burghof bleibt die Ellipse richtig — ein See ist rund, ein Hof auch.
    const ell=(h,fill,dx,dy,f)=>{ if(!h)return; ctx.fillStyle=fill; ctx.beginPath();
      ctx.ellipse(h.cx+(dx||0),h.cy+(dy||0),h.rx*(f||1),h.ry*(f||1),0,0,6.283); ctx.fill(); };

    // 1. GRUNDFLAECHE: Wiese. Midoriyama heisst "Gruener Berg" — offenes, huegeliges
    //    Gelaende, kein Studio-Parcours. Grosszuegig ueber den Weltausschnitt hinaus, weil
    //    die Kamera bei Zoom 1 die ganze Karte zeigt und an den Raendern nichts fehlen darf.
    const WW=W*(BA().weltF||1);
    ctx.fillStyle=M("boden_wiese","#2f6b2a"); ctx.fillRect(-W,-H,WW+2*W,3*H);
    // 1b. BLUMENFLECKEN UND TRAMPELPFADE (Kulissen-QS 08.11., Rang 1 des Audits
    //     docs/design/kulissen-qualitaets-audit-08-11.md: "70% einfarbige Wiesenkachel mit
    //     sichtbarem Raster"). Keine neue Kachel -- nur eine saatfeste Deckschicht UEBER dem
    //     bestehenden createPattern-Fill, die das Raster bricht: Bluetenflecken (drei bis sechs
    //     Tupfen je Fleck) und ein paar helle Trampelpfad-Striche abseits der eigentlichen Route.
    //     Rein dekorativ, liest nichts aus BA()/routeXY() ausser der Weltgroesse.
    for(let i=0;i<46*(WW/W);i++){ const x=(bodenSaat(i+2000)*(WW/W+2)-1)*W, y=(bodenSaat(i+2010)*3-1)*H;
      const n=3+Math.floor(bodenSaat(i+2020)*4), farbe=["#e8d9e0","#f2e37a","#d8eaa0"][Math.floor(bodenSaat(i+2030)*3)];
      ctx.globalAlpha=0.45; ctx.fillStyle=farbe;
      for(let k=0;k<n;k++){ const dx=(bodenSaat(i*7+k+2100)-0.5)*20, dy=(bodenSaat(i*7+k+2140)-0.5)*14;
        ctx.beginPath(); ctx.ellipse(x+dx,y+dy,2.2,1.6,0,0,6.283); ctx.fill(); }
      ctx.globalAlpha=1; }
    for(let i=0;i<9;i++){ const x0=bodenSaat(i+2300)*W, y0=bodenSaat(i+2320)*H;
      const a0=bodenSaat(i+2340)*6.283, len=50+bodenSaat(i+2360)*80;
      ctx.strokeStyle="rgba(180,160,100,.16)"; ctx.lineWidth=6+bodenSaat(i+2380)*4; ctx.lineCap="round";
      ctx.beginPath(); ctx.moveTo(x0,y0); ctx.lineTo(x0+Math.cos(a0)*len,y0+Math.sin(a0)*len); ctx.stroke(); }
    // 2. UMGEBUNGEN je Zone. Wald um die Holzbauten und an den Kartenraendern, trockener
    //    Hang unter dem Anstieg zur Burg, der See mit Schlammufer, Pflaster im Burghof.
    if(huellePfad("waelle",92)){ ctx.fillStyle=M("boden_wald","#1f3a2a"); ctx.fill(); }
    ctx.fillStyle=M("boden_wald","#1f3a2a");
    ctx.beginPath(); ctx.ellipse(W*0.28,-H*0.02,W*0.5,H*0.32,0,0,6.283); ctx.fill();
    ctx.beginPath(); ctx.ellipse(W*0.15,H*1.02,W*0.30,H*0.22,0,0,6.283); ctx.fill();
    if(huellePfad("huegel",84)){ ctx.fillStyle=M("boden_hang","#7a5a2a"); ctx.fill(); }
    ell(hHof,M("boden_pflaster","#a08050"));
    // KURS WEIT: der BURGHOF als Kopfsteinpflaster-Flaeche hinter dem Aussentor (x ab 1,0 W) bis zum Ostwall, unter der Zinnenmauer.
    if(BA().innenhof){ const hx0=W*0.78, hy0=H*0.36;   // ab dem linken Burgfluegel (x = 1,10 W - 370 px), sonst bleibt unter der Mauer ein Wiesenstreifen
      ctx.fillStyle=M("boden_pflaster","#a08050"); ctx.fillRect(hx0,hy0,WW-hx0+W,H*1.2);
      ctx.strokeStyle="rgba(50,32,16,.22)"; ctx.lineWidth=1; ctx.beginPath();
      for(let x=hx0+40;x<WW+W;x+=72){ ctx.moveTo(x,hy0); ctx.lineTo(x,H+90); }
      for(let y=hy0+30;y<H+90;y+=44){ ctx.moveTo(hx0,y); ctx.lineTo(WW+W,y); }
      ctx.stroke();
      ctx.fillStyle="rgba(0,0,0,.28)"; ctx.fillRect(hx0-7,hy0,7,H*1.2);
      ctx.fillStyle=M("boden_wald","#1f3a2a"); ctx.beginPath(); ctx.ellipse(W*1.62,-H*0.02,W*0.75,H*0.26,0,0,6.283); ctx.fill(); }
    if(hSee){
      ell(hSee,M("boden_schlamm","#5a3b22"),0,0,1.14); ell(hSee,M("boden_see","#2d6d8a"));
      if(mitWellen){
        ctx.strokeStyle="rgba(255,255,255,.2)"; ctx.lineWidth=1;
        for(let k=0;k<8;k++){const ph=(t*0.4+k*0.125)%1; ctx.beginPath();
          ctx.ellipse(hSee.cx+(bodenSaat(k+900)-0.5)*hSee.rx*1.3,hSee.cy+(bodenSaat(k+950)-0.5)*hSee.ry*1.3,4+ph*12,2+ph*5,0,0,6.283); ctx.stroke();}
      }
      // SCHILF AM UFER (Kulissen-QS 08.11., Audit-Wunsch "See mit Ufer, Schilf und Steg"): kein
      // neuer Download, nur ein paar Grasklingen-Buendel im Schlammring knapp ausserhalb der
      // Wasserflaeche. Saatfest, deshalb an jedem Spieltag dieselben Buendel.
      for(let i=0;i<14;i++){ const ang=bodenSaat(i+960)*6.283, rr=0.98+bodenSaat(i+980)*0.16;
        const rx=hSee.cx+Math.cos(ang)*hSee.rx*rr, ry=hSee.cy+Math.sin(ang)*hSee.ry*rr;
        ctx.strokeStyle="rgba(70,110,56,.8)"; ctx.lineWidth=1.3; ctx.lineCap="round";
        for(let b=0;b<4;b++){ const bx=rx+(bodenSaat(i*5+b+1700)-0.5)*8, by=ry+(bodenSaat(i*5+b+1740)-0.5)*5;
          const h=5+bodenSaat(i*5+b+1780)*5, lean=(bodenSaat(i*5+b+1820)-0.5)*4;
          ctx.beginPath(); ctx.moveTo(bx,by); ctx.quadraticCurveTo(bx+lean*0.5,by-h*0.6,bx+lean,by-h); ctx.stroke(); } } }
    for(const [fx,fy,rx,ry] of (BA().tuempel||[])){ const x=fx*W,y=fy*H;
      ctx.fillStyle="#3a2816"; ctx.beginPath(); ctx.ellipse(x,y,rx+7,ry+6,0,0,6.283); ctx.fill();
      ctx.fillStyle=M("boden_sumpf","#3d6b78"); ctx.beginPath(); ctx.ellipse(x,y,rx,ry,0,0,6.283); ctx.fill(); }
    // 3. DIE ROUTE, Abschnitt fuer Abschnitt mit dem Untergrund ihrer Zone. Erst ein
    //    dunkler Saum ueber die ganze Laenge, dann je Zone der Belag als dicker Strich.
    ctx.lineJoin="round"; ctx.lineCap="round";
    teilPfad(0,1); ctx.strokeStyle="#241a0f"; ctx.lineWidth=breite+8; ctx.stroke();
    for(const q of Z){ const a=Math.max(0,zoneVon(q)-0.012), b=Math.min(1,q.bis+0.012);
      if(q.boden==="planken"){
        // DER STEG UEBER DEN SEE. Prozedural statt Kachel: Holzton, Querbretter alle 9 px,
        // Pfosten alle 44 px. Das Terrain-Blatt hat keine kachelbare Bretterflaeche, und
        // eine gedrehte Kachel sieht auf einer Kurve schlechter aus als gezeichnete Bretter.
        teilPfad(a,b); ctx.strokeStyle="#7d5c34"; ctx.lineWidth=breite-8; ctx.stroke();
        ctx.strokeStyle="rgba(40,24,10,.55)"; ctx.lineWidth=2; const n=Math.ceil((b-a)*R.len/9);
        for(let k=0;k<=n;k++){const r=routeXY(a+(b-a)*k/n); ctx.beginPath();
          ctx.moveTo(r.x-r.nx*(breite/2-5),r.y-r.ny*(breite/2-5));
          ctx.lineTo(r.x+r.nx*(breite/2-5),r.y+r.ny*(breite/2-5)); ctx.stroke();}
        ctx.fillStyle="#3e2a14"; const m=Math.ceil((b-a)*R.len/44);
        for(let k=0;k<=m;k++){const r=routeXY(a+(b-a)*k/m);
          for(const sg of [-1,1])ctx.fillRect(Math.round(r.x+sg*r.nx*(breite/2-3))-2,Math.round(r.y+sg*r.ny*(breite/2-3))-9,4,11);} }
      else { const bild={pfad:"boden_pfad",kies:"boden_kies",schlamm:"boden_schlamm",pflaster:"boden_pflaster"}[q.boden]||"boden_pfad";
        teilPfad(a,b); ctx.strokeStyle=M(bild,"#8a6a3a"); ctx.lineWidth=breite; ctx.stroke(); } }
    // Schlamm an Ein- und Ausstieg des Sees; Pfuetzen auf Pfad und Kies (nicht auf Steg
    // oder Pflaster). Saatfest ueber bodenSaat — der Boden soll nicht bei jedem Bild tanzen.
    for(const q of Z){ if(q.um!=="see")continue;
      for(const s of [zoneVon(q),q.bis]){ teilPfad(Math.max(0,s-0.035),Math.min(1,s+0.03));
        ctx.strokeStyle=M("boden_schlamm","#5a3b22"); ctx.lineWidth=breite+2; ctx.stroke(); } }
    for(let i=0;i<40;i++){ const s=bodenSaat(i+500), q=zoneBei(s);
      if(q.boden==="planken"||q.boden==="pflaster")continue;
      const r=routeXY(s), qq=(bodenSaat(i+540)-0.5)*(breite-18);
      ctx.fillStyle="rgba(90,130,170,"+(0.16+bodenSaat(i+560)*0.22)+")"; ctx.beginPath();
      ctx.ellipse(r.x+r.nx*qq,r.y+r.ny*qq,4+bodenSaat(i+580)*7,2+bodenSaat(i+620)*3,0,0,6.283); ctx.fill(); }
    // 4. BAUTEN UND FELS: Zaun nur noch an Fallen, Absperrband sonst (Kulissen-QS 08.11., Audit
    //    docs/design/kulissen-qualitaets-audit-08-11.md: "Zaunpfosten mechanisch im Takt" ->
    //    "Absperrbänder statt des mechanischen Zaun-Takts (Zaun nur noch an Fallen)"). HUERDEN_N()
    //    sind dieselben Fallen-Bogenlaengen wie Schritt 8 unten, hier auf die Holzbauten-Zone
    //    ("waelle") gefiltert -- reine Anzeige, HUERDEN_N()/zoneBei() bleiben unveraendert.
    { const fallenS=HUERDEN_N().filter(h=>zoneBei(h).um==="waelle");
      if(aDa("zaun_holz")){ const zn=aBild.zaun_holz;
        for(const h of fallenS){ const r=routeXY(h);
          for(const sg of [-1,1])ctx.drawImage(zn,Math.round(r.x+sg*r.nx*(breite/2+12)-16),Math.round(r.y+sg*r.ny*(breite/2+12)-26)); } }
      for(const q of Z){ if(q.um!=="waelle")continue; const a=zoneVon(q), b=q.bis, n=Math.ceil((b-a)*R.len/4);
        for(const sg of [-1,1]){ const pts=[];
          for(let k=0;k<=n;k++){ const r=routeXY(a+(b-a)*k/n), d=breite/2+9; pts.push({x:r.x+sg*r.nx*d,y:r.y+sg*r.ny*d}); }
          const band=(farbe,versatz)=>{ ctx.strokeStyle=farbe; ctx.lineWidth=3; ctx.setLineDash([9,9]); ctx.lineDashOffset=versatz;
            ctx.beginPath(); pts.forEach((p,k)=>k?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y)); ctx.stroke(); };
          band("#1a1a1a",0); band("#e2b414",9); } }
      ctx.setLineDash([]); ctx.lineDashOffset=0; }
    { const st=aMust("boden_stein");
      for(const q of Z){ if(q.um!=="huegel")continue; const a=zoneVon(q);
        for(let i=0;i<16;i++){ const r=routeXY(a+bodenSaat(i+1000)*(q.bis-a));
          const sg=bodenSaat(i+1050)>0.5?1:-1, d=breite/2+14+bodenSaat(i+1100)*46;
          const x=r.x+r.nx*sg*d, y=r.y+r.ny*sg*d, rr=5+bodenSaat(i+1150)*7;
          if(inEll(hSee,x,y,1.1)||inEll(hHof,x,y))continue;
          ctx.save(); ctx.beginPath(); ctx.ellipse(x,y,rr,rr*0.7,0,0,6.283); ctx.clip();
          ctx.fillStyle=st||"#9a9486"; ctx.fillRect(x-rr,y-rr,2*rr,2*rr); ctx.restore();
          ctx.strokeStyle="rgba(0,0,0,.45)"; ctx.lineWidth=1; ctx.beginPath();
          ctx.ellipse(x,y,rr,rr*0.7,0,0,6.283); ctx.stroke(); } } }
    // 5. BAEUME: nur auf Wiese und Wald, nie auf Route, See, Hof, Burgzone oder Tuempel —
    //    Fuss UND Krone werden geprueft, sonst haengt eine Krone ueber dem Weg.
    // GECACHT (Task #9, 13.10.): `wald_` haengt nur an `R` (routeTabelle()) und `breite` —
    // beide stehen fuer die Dauer eines Rennens fest (routeCache wird erst in reset() neu
    // gezogen). Vorher lief die 130-Punkte-Kandidatenliste MIT ihren `nahe()`-Abstands-
    // messungen bei jedem draw()-Aufruf erneut, obwohl das Ergebnis nie wechselt — s.
    // docs/design/takeshi-performance-diagnose-13-10.md (CPU-Profil: `nahe()` groesster
    // Einzelposten im Takeshi-Draw). Reiner Darstellungs-Cache, keine Simulationslogik
    // beruehrt: `wald_` fliesst nur ins Zeichnen der Baumkronen (Schritt "Baeume zuletzt"
    // unten), nie in rr()/wert()/Boxscore.
    if(waldCache&&waldCache.R===R&&waldCache.breite===breite){
      wald_=waldCache.wald_;
    } else {
      const nahe=(x,y)=>{ let m=1e9; for(let i=0;i<R.pts.length;i+=2){const d=Math.hypot(R.pts[i].x-x,R.pts[i].y-y); if(d<m)m=d;} return m; };
      wald_=[];
      // KULISSEN-QS 08.11. (Audit: "Waldstücke als zusammenhängende Kronen ... statt dunkelgrüner
      // Kachel", "Kirschbäume entlang des Weges"): 210 statt 130 Kandidaten -- dichteres Blaetterdach
      // -- und jeder Punkt naeher am Weg ist mit 40% Chance ein Kirschbaum statt einer Kiefer
      // (`kirsch`-Flagge, gelesen im Zeichenschritt "Baeume zuletzt" unten). Reiner Darstellungs-
      // Cache wie vorher, bleibt an `R`/`breite` gebunden, ruehrt rr()/wert()/Boxscore nicht an.
      for(let i=0;i<210;i++){ const x=bodenSaat(i+700)*W, y=bodenSaat(i+760)*H;
        const d=Math.min(nahe(x,y),nahe(x,y-30));
        if(d<breite*0.5+22)continue;
        if(!BA().innenhof&&x>W*0.42&&y<H*0.36)continue;                   // Platz fuer die Burg (Kurs weit: die Burg steht im Hof)
        if(inEll(hSee,x,y,1.2)||inEll(hSee,x,y-30,1.2)||inEll(hHof,x,y,1.05)||inEll(hHof,x,y-30,1.05))continue;
        if((BA().tuempel||[]).some(([fx,fy,rx,ry])=>Math.hypot((x-fx*W)/(rx+12),(y-fy*H)/(ry+12))<1
          ||Math.hypot((x-fx*W)/(rx+12),(y-30-fy*H)/(ry+12))<1))continue;
        if(inEll(hHang,x,y,1.0)&&bodenSaat(i+800)<0.7)continue;           // am Hang nur wenige
        const kirsch=d<breite*0.5+95&&bodenSaat(i+840)<0.4;
        wald_.push({x,y,i,kirsch}); }
      wald_.sort((a,b)=>a.y-b.y);
      waldCache={R,breite,wald_};
    }
    // 6. DAS TOR am Sammelplatz: ein Torii statt zweier Palisadenstuecke (Kulissen-QS 08.11.,
    //    Audit docs/design/kulissen-qualitaets-audit-08-11.md: "ein Torii am Routenanfang").
    //    hind_wand bleibt der Rueckfall, falls die neue Requisite einmal nicht laedt --
    //    dasselbe Fehlen-tolerant-Muster wie ueberall sonst in dieser Funktion.
    { const r=routeXY(0);
      if(aDa("takeshi_torii")){ const to=aBild.takeshi_torii, s=Math.max(1,(breite+34)/to.naturalWidth);
        const tw=to.naturalWidth*s, th=to.naturalHeight*s;
        ctx.globalAlpha=0.22; ctx.fillStyle="#0a0e08"; ctx.beginPath();
        ctx.ellipse(r.x+6,r.y+4,tw*0.4,th*0.14,0,0,6.283); ctx.fill(); ctx.globalAlpha=1;
        ctx.drawImage(to,Math.round(r.x-tw/2),Math.round(r.y-th),tw,th);
      } else if(aDa("hind_wand")){
        for(const sg of [-1,1])ctx.drawImage(aBild.hind_wand,Math.round(r.x+sg*r.nx*(breite/2+10)-16),Math.round(r.y+sg*r.ny*(breite/2+10)-58));
      }
      ctx.strokeStyle="rgba(255,255,255,.8)"; ctx.lineWidth=3; ctx.beginPath();
      ctx.moveTo(r.x-r.nx*breite/2,r.y-r.ny*breite/2); ctx.lineTo(r.x+r.nx*breite/2,r.y+r.ny*breite/2); ctx.stroke(); }
    // 7. DIE BURG am Routenende: Torhaus auf dem Endpunkt, Mauer und Tuerme links und
    //    rechts, Banner, Ruestkammer-Deko der Emperor's Guards. Alles Welt, nicht Fries.
    const bx=Math.round(e.x), by=Math.round(e.y);
    if(aDa("burg_mauer")&&aDa("burg_turm")&&aDa("burg_tor")){
      const mw=aBild.burg_mauer, tw=aBild.burg_turm, tor=aBild.burg_tor, top=by-140;
      for(const k of [0,1]){ ctx.drawImage(mw,bx-48-160*(k+1),top+86); ctx.drawImage(mw,bx+48+160*k,top+86); }
      ctx.drawImage(tw,bx-48-320-30,top-8); ctx.drawImage(tw,bx+48+320-40,top-8);
      ctx.drawImage(tor,bx-48,top);
      if(aDa("deko_banner")){const bn=aBild.deko_banner; for(const x of [bx-150,bx+150])ctx.drawImage(bn,0,0,96,80,x-48,top+20,96,80);}
      for(const [n,dx,dy] of [["deko_pranger",-150,-6],["deko_stock",-96,6],["deko_holz",70,-2],["falle_fass",130,-24]]){
        if(aDa(n))ctx.drawImage(aBild[n],bx+dx,by+dy); }
      const zl=routeXY(0.985); ctx.setLineDash([6,6]); ctx.lineWidth=3; ctx.strokeStyle="#fff";
      ctx.beginPath(); ctx.moveTo(zl.x-zl.nx*breite/2,zl.y-zl.ny*breite/2);
      ctx.lineTo(zl.x+zl.nx*breite/2,zl.y+zl.ny*breite/2); ctx.stroke(); ctx.setLineDash([]);
      // KURS WEIT: die Zinnenmauer des Hofs laeuft von den Burgfluegeln nach Osten bis zum Ostwall, Tuerme und Banner alle 480 px;
      // am Aussentor (Uebergang von Abschnitt 1 zu 2) stehen Turm, Torbalken und Banner.
      if(BA().innenhof){
        for(let x=bx+48+320;x<WW+W*0.1;x+=160)ctx.drawImage(mw,Math.round(x),top+86);
        for(let x=bx+48+320+480;x<WW+40;x+=480){ ctx.drawImage(tw,Math.round(x-48),top-8);
          if(aDa("deko_banner")){const bn=aBild.deko_banner; ctx.drawImage(bn,0,0,96,80,Math.round(x-48),top+60,96,80);} }
        ctx.drawImage(tw,Math.round(WW-70),top-8);
        let gs=0.40; for(let q=0.30;q<0.6;q+=0.002){ if(routeXY(q).x>=W){ gs=q; break; } }
        const g=routeXY(gs), gx=Math.round(g.x), gy=Math.round(g.y);
        ctx.drawImage(tw,gx-48,gy-34-150);
        ctx.strokeStyle="#4a3320"; ctx.lineWidth=6; ctx.lineCap="square";
        ctx.beginPath(); ctx.moveTo(gx,gy-34); ctx.lineTo(gx,gy+breite/2+6); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(gx-6,gy-breite/2-4); ctx.lineTo(gx-6,gy+breite/2+6); ctx.stroke();
        ctx.lineWidth=3; ctx.strokeStyle="#e8c23a"; ctx.setLineDash([5,5]); ctx.beginPath(); ctx.moveTo(gx-3,gy-breite/2); ctx.lineTo(gx-3,gy+breite/2); ctx.stroke(); ctx.setLineDash([]);
        if(aDa("deko_banner")){const bn=aBild.deko_banner; ctx.drawImage(bn,0,0,96,80,gx-78,gy-130,96,80);}
      }
    }
    };
    // WELLEN auf dem See: einzige zeitabhaengige Zeichnung des Bodens, deshalb ausserhalb des Caches.
    const zeichneWellen=()=>{ if(!hSee)return;
      ctx.save(); ctx.strokeStyle="rgba(255,255,255,.2)"; ctx.lineWidth=1;
      for(let k=0;k<8;k++){const ph=(t*0.4+k*0.125)%1; ctx.beginPath();
        ctx.ellipse(hSee.cx+(bodenSaat(k+900)-0.5)*hSee.rx*1.3,hSee.cy+(bodenSaat(k+950)-0.5)*hSee.ry*1.3,4+ph*12,2+ph*5,0,0,6.283); ctx.stroke();}
      ctx.restore(); };
    ctx.save(); ctx.translate(W/2-camR.x*z, H/2-camR.y*z); ctx.scale(z,z);
    if(takeshiBodenZeichnen(R,breite,Z,zeichneStatisch)){ zeichneWellen();
      // Zeichenzustand wie nach dem direkten Zeichnen (Schritt 7 endet so), damit Fallen/Baeume unveraendert aussehen.
      ctx.lineJoin="round"; ctx.lineCap="round"; ctx.lineWidth=3; ctx.strokeStyle="#fff"; ctx.setLineDash([]); ctx.lineDashOffset=0; ctx.globalAlpha=1;
    } else zeichneStatisch(ctx,true);
    if(!wald_&&waldCache)wald_=waldCache.wald_;
    // 8. DIE FALLEN an den Wegpunkten: DIESELBEN zehn Bilder wie in der Burgpunkte-Runde,
    //    nur einmal je Station statt einmal je Spur, und in Weltkoordinaten — sie wachsen
    //    also mit der Kamera. Dazu ein Wegpunkt-Pfahl mit so vielen Sternen, wie die Falle
    //    Burgpunkte wert ist: damit liest sich die Karte als Kurs ("da vorne kommt eine
    //    Drei-Sterne-Falle") statt als Bahn mit Saeulen.
    HUERDEN_N().forEach((h,i)=>{ const r=routeXY(h);
      // KULISSEN-QS NACHTRAG 08.11.: Math.atan2(r.ty,r.tx) ist die Richtung der Streckentangente
      // an dieser Stelle (routeXY() liefert sie, nur lesend benutzt) -- damit folgt die Wasser-/
      // Eis-/Schlammflaeche in zeichneFalleTakeshi() der lokalen Neigung der Route statt starr
      // bildschirm-achsenparallel zu liegen.
      zeichneFalleTakeshi(i,r.x,r.y+12,i%3,Math.atan2(r.ty,r.tx));
      const st=(BA().fallenStufe||{})[HUERDEN_TYP(i)]||1;
      const px=r.x+r.nx*(breite/2+10), py=r.y+r.ny*(breite/2+10);
      ctx.fillStyle="#3a2a18"; ctx.fillRect(px-2,py-18,4,20);
      ctx.fillStyle="#e8d8a8"; ctx.beginPath(); ctx.moveTo(px-2,py-18); ctx.lineTo(px+12,py-14); ctx.lineTo(px-2,py-9); ctx.closePath(); ctx.fill();
      setzeFont(ctx,"700 7px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.textAlign="left"; ctx.fillStyle="#f2d75a";
      ctx.fillText("★".repeat(st),px-2,py-20);
      // TK-1: FALLEN-NAMENSSCHILD AM WEGPFAHL (broadcast-optik-bahn-27-09.md Abschnitt 5.3):
      // "ab Zoom 1,5x lesbar". Reine Anzeige -- BA().fallenName ist eine Datenzeile, kein
      // Simulationsfeld; fallenLook(i)/HUERDEN_TYP(i) sind bestehende, reine Lesefunktionen.
      if(cam.zoom>=1.5){
        const name=(BA().fallenName||{})[fallenLook(i)];
        if(name){ setzeFont(ctx,"600 6.5px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.fillStyle="#e6e0d2";
          ctx.fillText(name,px-2,py-28); }
      }
    });
    // 8b. PUBLIKUM UND FERNSEHSHOW (Kulissen-QS 08.11., Audit: "Tribünenblöcke ... an zwei, drei
    //     Stellen entlang der Route, Wimpelketten über dem Weg, ein Kamerakran"). Liest nur
    //     routeXY()/breite, die bestehende Routen-Geometrie -- keine neue Station, kein Treffer-
    //     oder Wertungscode. Platzierung meidet die Seezone (0,36..0,60), damit kein Block auf
    //     dem Wasser steht.
    if(aDa("takeshi_tribuene")){ const tb=aBild.takeshi_tribuene;
      for(const [s,sg] of (BA().tribuenen||[[0.20,-1],[0.68,1],[0.90,-1]])){ const r=routeXY(s), d=breite/2+54;
        const x=r.x+sg*r.nx*d, y=r.y+sg*r.ny*d;
        ctx.globalAlpha=0.22; ctx.fillStyle="#0a0e08"; ctx.beginPath();
        ctx.ellipse(x+6,y+4,tb.naturalWidth*0.42,tb.naturalHeight*0.16,0,0,6.283); ctx.fill(); ctx.globalAlpha=1;
        ctx.drawImage(tb,Math.round(x-tb.naturalWidth/2),Math.round(y-tb.naturalHeight*0.82)); } }
    { const FARBEN=["#d3453b","#e8c23a","#3f8f5c","#3a6fb0"];
      for(let k=0;k<7;k++){ const s=0.08+k*0.125, r=routeXY(s), half=breite/2+14;
        const ax=r.x-r.nx*half, ay=r.y-r.ny*half-34, bx=r.x+r.nx*half, by=r.y+r.ny*half-34;
        const mx=(ax+bx)/2, my=(ay+by)/2+10;
        ctx.strokeStyle="rgba(60,44,20,.7)"; ctx.lineWidth=1.2; ctx.beginPath();
        ctx.moveTo(ax,ay); ctx.quadraticCurveTo(mx,my,bx,by); ctx.stroke();
        for(let j=1;j<9;j++){ const tt=j/9;
          const px=(1-tt)*(1-tt)*ax+2*(1-tt)*tt*mx+tt*tt*bx, py=(1-tt)*(1-tt)*ay+2*(1-tt)*tt*my+tt*tt*by;
          ctx.fillStyle=FARBEN[(k*9+j)%FARBEN.length];
          ctx.beginPath(); ctx.moveTo(px-3,py); ctx.lineTo(px+3,py); ctx.lineTo(px,py+6); ctx.closePath(); ctx.fill(); } } }
    { const r=routeXY(0.03), sg=1, d=breite/2+90, bx=r.x+sg*r.nx*d, by=r.y+sg*r.ny*d;
      ctx.globalAlpha=0.2; ctx.fillStyle="#0a0e08"; ctx.beginPath(); ctx.ellipse(bx+5,by+3,20,7,0,0,6.283); ctx.fill(); ctx.globalAlpha=1;
      ctx.fillStyle="#4a4f57"; ctx.fillRect(bx-9,by-6,18,10);
      ctx.strokeStyle="#363b42"; ctx.lineWidth=4; ctx.lineCap="round"; ctx.beginPath();
      ctx.moveTo(bx,by-4); ctx.lineTo(bx-54,by-62); ctx.stroke();
      ctx.fillStyle="#1c1f24"; ctx.fillRect(bx-62,by-68,14,10);
      ctx.strokeStyle="#262a30"; ctx.lineWidth=1; ctx.beginPath();
      ctx.moveTo(bx-6,by-8); ctx.lineTo(bx-50,by-60); ctx.moveTo(bx+2,by-10); ctx.lineTo(bx-46,by-56); ctx.stroke(); }
    // Baeume zuletzt (ueber Route und Fallen), nach y sortiert wie eine Tiefenreihe. Jede Krone
    // bekommt denselben Schlagschatten-Versatz wie Torii/Tribuene (Kulissen-QS 08.11., Audit
    // "Licht ... weiche Schatten aller Bauten in eine Richtung"); Kirschbaeume ersetzen die
    // Kiefer, wenn der Punkt beim Cache-Bau als wegnah markiert wurde (s.o.).
    { const kirschDa=aDa("takeshi_kirschbaum");
      for(const b of wald_){ const im=(b.kirsch&&kirschDa)?aBild.takeshi_kirschbaum:(baeume.length?aBild[baeume[b.i%baeume.length]]:null);
        if(!im)continue; const iw=im.naturalWidth, ih=im.naturalHeight;
        ctx.globalAlpha=0.22; ctx.fillStyle="#0a0e08"; ctx.beginPath();
        ctx.ellipse(b.x+6,b.y+4,iw*0.34,ih*0.14,0,0,6.283); ctx.fill(); ctx.globalAlpha=1;
        ctx.drawImage(im,Math.round(b.x-iw/2),Math.round(b.y-ih)); } }
    ctx.restore();
    // 8c. TIEFE BEIM ZOOM: Vordergrund-Silhouetten plus Vignette (Kulissen-QS 08.11., Audit:
    //     "Eine Vordergrund-Ebene ... die bei cam.zoom>1 leicht versetzt zur Route mitläuft, plus
    //     eine Vignette am Leinwandrand. Das ist das Parallax-Mittel, das die Draufsicht hergibt.").
    //     Reiner Bildschirmraum-Nachtrag NACH ctx.restore(), bevor das HUD zeichnet -- die
    //     Vordergrund-Formen stehen fest an den Ecken (kein Weltbezug, keine neue Kamera-Variable),
    //     nur ihre Groesse/Deckkraft waechst mit `cam.zoom`, was den Mitlauf-Eindruck simuliert.
    if(cam.zoom>1.05){ const p=Math.min(1,(cam.zoom-1)/2);
      ctx.save();
      const ecke=(x,y)=>{ ctx.globalAlpha=0.5*p; ctx.fillStyle="#132013";
        ctx.beginPath(); ctx.ellipse(x,y,70*(0.7+0.5*p),46*(0.7+0.5*p),0,0,6.283); ctx.fill(); };
      ecke(-10,-6); ecke(W+10,-6); ecke(-10,H+6); ecke(W+10,H+6);
      ctx.globalAlpha=1; ctx.restore();
      const vg=ctx.createRadialGradient(W/2,H/2,H*0.32,W/2,H/2,H*0.74);
      vg.addColorStop(0,"rgba(0,0,0,0)"); vg.addColorStop(1,"rgba(0,0,0,"+(0.30*p)+")");
      ctx.fillStyle=vg; ctx.fillRect(0,0,W,H); }
    // 9. HUD im BILDSCHIRMRAUM: Burgpunkte, Kursname, Legende, Zoomstufe. Dieselben
    //    Groessen wie auf der alten Bahn, nur auf einem Band statt ueber der Zinnenmauer.
    // Das Band liegt UNTEN, nicht oben wie auf der geraden Bahn: die Burg steht auf der
    // Karte oben rechts, und ein Band ueber dem oberen Rand haette genau ihr Tor verdeckt.
    const bp=(seite)=>LAEUFER.filter(u=>u.seite===seite).reduce((a,u)=>a+burgwertung(u),0);
    // TK-2: "NOCH IM RENNEN"-ZAEHLER (Abschnitt 5.3, "die Kernzahl der Sendung, das Feld
    // schrumpft"). Eigenes Band ueber der Burgpunkte-Zeile, damit keins der beiden
    // ueberfuellt. Reine Anzeige -- liest nur u.raus/u.fertig/u.seite, die stepSpurt fuer
    // die Wertung (rennFertig/burgwertung) ohnehin fuehrt.
    // IM HUD-MODUS (30.11.) steht der Stand einmal im React-HUD (Burgpunkte nach Team, "noch N im Rennen"); das untere Band
    // wuerde dort eine zweite, anders geordnete Zeile zeigen. Ohne HUD bleibt es.
    const bandAus=hudErlebnisTraegtPod();
    if(!bandAus){
      const nochN=LAEUFER.filter(u=>u.fertig==null).length;
      ctx.fillStyle="rgba(8,10,14,.55)"; ctx.fillRect(W/2-230,H-92,460,34);
      setzeFont(ctx,"700 15px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.textAlign="center"; ctx.textBaseline="middle";
      ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.85)";
      const nochTxt="noch "+nochN+" im Rennen";
      ctx.strokeText(nochTxt,W/2,H-78); ctx.fillStyle="#f2e9d8"; ctx.fillText(nochTxt,W/2,H-78);
      const piktoY=H-64;
      // WEISS = im Rennen, GOLD = im Ziel, GRAU DURCHGESTRICHEN = ausgeschieden (u.raus
      // ist exklusiv Takeshi's Castle, s. nervenKosten-Zweig in stepSpurt).
      // POD: Seite 0/2 links, 1/3 rechts (die zweite Seite je Haelfte nach innen versetzt).
      Array.from({length:bahnSeitenN()},(_,s)=>s).forEach(seite=>{
        const g=LAEUFER.filter(u=>u.seite===seite);
        const innen=seite>=2?(BA().jeSeite||6)*13+10:0;
        g.forEach((u,k)=>{
          const px=seite%2===0?(W/2-220+innen+k*13):(W/2+220-innen-k*13);
          const farbe=u.raus?"#5c6270":(u.fertig!=null?"#f2d75a":"#e8e8e8");
          ctx.beginPath(); ctx.arc(px,piktoY,4,0,6.283); ctx.fillStyle=farbe; ctx.fill();
          if(u.raus){ ctx.strokeStyle="#232733"; ctx.lineWidth=1.3;
            ctx.beginPath(); ctx.moveTo(px-4,piktoY-4); ctx.lineTo(px+4,piktoY+4); ctx.stroke(); }
        });
      });
      ctx.textBaseline="alphabetic";
    }
    // TK-1: FALLEN-LOWER-THIRD (Abschnitt 5.3). `bahnFalleAnzeige` wird ausschliesslich in
    // updateHudBahn() gesetzt/erkannt (s. dort); diese Zeichnung liest sie nur.
    if(bahnFalleAnzeige && rennT<bahnFalleAnzeige.bis){
      const fi=bahnFalleAnzeige.i, look=fallenLook(fi), typ=HUERDEN_TYP(fi);
      const name=((BA().fallenName||{})[look]||look).toUpperCase();
      const st=(BA().fallenStufe||{})[typ]||1;
      const txt="FALLE "+(fi+1)+"/"+(BA().hindernisse||[]).length+" · "+name+
        " · "+"★".repeat(st)+" · "+((BA().lang||{})[typ]||typ);
      setzeFont(ctx,"700 15px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.textAlign="center";
      const tw=ctx.measureText(txt).width;
      ctx.fillStyle="rgba(8,10,14,.72)"; ctx.fillRect(W/2-tw/2-18,H-134,tw+36,26);
      ctx.strokeStyle="rgba(242,215,90,.7)"; ctx.lineWidth=1; ctx.strokeRect(W/2-tw/2-17.5,H-133.5,tw+35,25);
      ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.85)"; ctx.strokeText(txt,W/2,H-116);
      ctx.fillStyle="#f2e9d8"; ctx.fillText(txt,W/2,H-116);
    }
    if(!bandAus){
    ctx.fillStyle="rgba(8,10,14,.62)"; ctx.fillRect(W/2-230,H-50,460,44);
    ctx.textAlign="center";ctx.textBaseline="middle";setzeFont(ctx,"700 20px 'RaniraSeason',Georgia,'Times New Roman',serif");
    ctx.lineWidth=4;ctx.strokeStyle="rgba(8,10,14,.85)";ctx.lineJoin="round";
    // POD (sichtbares Vier-Team-Rennen): alle N Teamsummen statt "Heim : Gast".
    const bpTxt=bahnPodAnzeigeAktiv()
      ?"Burgpunkte  "+Array.from({length:bahnSeitenN()},(_,s)=>bp(s).toFixed(1).replace(".",",")).join(" · ")
      :"Burgpunkte  "+bp(0).toFixed(1).replace(".",",")+" : "+bp(1).toFixed(1).replace(".",",");
    ctx.strokeText(bpTxt,W/2,H-35); ctx.fillStyle="#f2e9d8"; ctx.fillText(bpTxt,W/2,H-35);
    }
    ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.lineWidth=4; ctx.strokeStyle="rgba(8,10,14,.85)"; ctx.lineJoin="round";
    setzeFont(ctx,"400 9px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.lineWidth=3;
    const leg=(bahnKursName?"Kurs „"+bahnKursName+"“ · ":"")
      +"je Falle 1–3 Sterne nach Schwierigkeit, davon hält der passende Skill seinen Anteil · Sturz kostet die halbe Falle · Ziel bringt Bonus nach Platz";
    ctx.strokeText(leg,W/2,H-16); ctx.fillStyle="#dfe4ee"; ctx.fillText(leg,W/2,H-16);
    ctx.textBaseline="alphabetic";
    if(cam.zoom>1.08){ setzeFont(ctx,"400 9px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.textAlign="left";
      // Sichtpruefung 06.12.: das Streckenband liegt oben bei y=13 (Takeshi-Band, 65-bahn-zeichnen); bei y=16 lief seine Linie durch den Text
      ctx.fillStyle="rgba(255,255,255,.55)"; ctx.fillText("Kamera "+cam.zoom.toFixed(1)+"×",10,34); }
  }

  function bodenSpurt(){
    // Publikums-Loop beenden, falls wir GERADE von Takeshi's Castle herkommen (s.
    // bodenTakeshiRoute oben) und jetzt eine andere Bahn-Disziplin zeichnen, ohne dass
    // zwischendurch reset() lief -- dasselbe Bookkeeping wie bodenBuehne() fuer
    // hebenPublikumAn.
    if(!istRoute()&&takeshiPublikumAn){ tonLoopStop(); takeshiPublikumAn=false; }
    // DASSELBE FUER STAFFEL (Ziel 6, A4): Publikums-Loop beenden, falls wir GERADE vom
    // Oval herkommen und jetzt eine andere Bahn-Disziplin zeichnen, ohne dass zwischendurch
    // reset() lief -- s. staffelPublikumAn/bodenSpurtOval() unten.
    if(!istOval()&&staffelPublikumAn){ tonLoopStop(); staffelPublikumAn=false; }
    // HYROX-HALLENRUNDE (Stufe 2, Design-Dokument 7.7): EINE Weiche fuer Boden UND Laeufer
    // (istHyroxHalle()), dasselbe Prinzip wie bei Takeshis Route zwei Zeilen unten -- Boden
    // und Figuren koennen so nie auseinanderlaufen.
    if(istHyroxHalle())return bodenHyroxHalle();
    // TAKESHI LAEUFT UEBER DIE KARTE, nicht ueber das Bahn-Rechteck. Eine Weiche fuer
    // Boden UND Laeufer (istRoute()), damit beide nie auseinanderlaufen koennen.
    if(istRoute())return bodenTakeshiRoute();
    // STAFFEL LAEUFT AUF DEM OVAL, nicht auf der geraden Bahn — dieselbe Weiche,
    // dieselbe Garantie: `laeuferXY()`/`ovalPunkt()` und `bodenSpurtOval()` lesen
    // beide `istOval()`, koennen also nie auseinanderlaufen.
    if(istOval())return bodenSpurtOval();
    // ZEITFAHREN BEKOMMT EIN SICHTBARES HOEHENPROFIL statt der reinen HUD-Zahl (Opus-Plan
    // Zehn-Disziplinen 09-10, Abschnitt 9.2, s. bodenZeitfahren()-Kommentar unten fuer den
    // vollen Befund) — dieselbe Weiche wie istRoute()/istOval() zwei Zeilen darueber, nur
    // auf das deskriptive Flag statt eine eigene ist*()-Funktion gegated (kein zweiter
    // Zustand noetig, `BA().zeitfahren` steht bereits seit PR 0.3 fest).
    if(BA().zeitfahren)return bodenZeitfahren();
    // CLIMBING BEKOMMT EINE ECHTE, VERTIKALE WAND (Climbing-Neubau PR 1, 24.09., ersetzt die
    // additive Textur vom 17.09.) — dieselbe Weiche wie zeitfahren zwei Zeilen darueber, nur
    // auf `BAHN_ART.climbing.climbing` gegated (rein deskriptiv seit 14.09., ohne Wirkung auf
    // Rezept/Matrix/wert(), s. Kommentar dort). Kein neues Flag noetig; `bodenWand()` zeichnet
    // komplett selbst (kein `bodenSpurtGerade()`-Aufruf mehr, s. dort) und ersetzt damit
    // `bodenClimbing()`.
    if(istWand())return bodenWand();
    return bodenSpurtGerade();
  }

  // Der gemeinsame Code fuer die GERADE Bahn (Spurt, Staffel-Warteschlange-Fallback,
  // Climbing, Takeshi ohne Route) — ausgegliedert aus bodenSpurt() (vorher der Rest der
  // Funktion inline), damit bodenZeitfahren() ihn per Aufruf wiederverwenden und danach nur
  // das Hoehenprofil AUFSETZEN kann, statt Hintergrund/Bahn/Zaun/Ziellinie ein zweites Mal
  // zu zeichnen. Fuer Spurt/Staffel/Climbing/Takeshi (istRoute()/istOval()/zeitfahren alle
  // false) bit-identisch zum Vorherstand — nur der Funktionskoerper zog eine Ebene tiefer,
  // keine Zeile darin hat sich veraendert.
  function bodenSpurtGerade(){
    // Der Hintergrund ueber/unter der Bahn ist nur bei grasnahen Disziplinen gruen
    // (Spurt, Staffel). Eine Kletterwand oder ein Asphaltkurs (BA().baeume===false)
    // bekommt stattdessen ihre eigene Bahnfarbe als Flaeche — sonst stuende an einer
    // Steinwand ploetzlich Wiese, nur weil dieselbe Zeichenfunktion beide bedient.
    const grasHintergrund=BA().baeume!==false;
    // KULISSE (Kulissen-Integration 07.11., s. scripts/baue-kulisse-buehnen.py): HYROX-Halle der
    // PixelLab-Szene -- Publikum oben/unten, blauer Laufbahnbelag genau im Bahnband oben..unten.
    // Ersetzt Rasen, Baeume, Bahnfuellung und Zaun; Bahnlinien, Stationen (aus HUERDEN_N/camX, also
    // genau wie das Rennen rechnet), Start, Ziel und Beschriftung zeichnet der Motor weiter.
    const mitKulisse=kulisseZeichnen();
    if(!mitKulisse){
    if(grasHintergrund){
      const rasen=aMust("rasen");
      if(rasen){ ctx.fillStyle=rasen;ctx.fillRect(0,0,W,H);
        const v=ctx.createLinearGradient(0,0,0,H);
        v.addColorStop(0,"rgba(0,0,0,.28)");v.addColorStop(0.5,"rgba(0,0,0,0)");
        v.addColorStop(1,"rgba(0,0,0,.30)");
        ctx.fillStyle=v;ctx.fillRect(0,0,W,H);
      } else {
        const g=ctx.createLinearGradient(0,0,0,H);
        g.addColorStop(0,"#2f4a2a");g.addColorStop(1,"#22381f");
        ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
      }
    } else {
      ctx.fillStyle=BA().boden||"#3c3f45";ctx.fillRect(0,0,W,H);
      const v=ctx.createLinearGradient(0,0,0,H);
      v.addColorStop(0,"rgba(0,0,0,.35)");v.addColorStop(0.5,"rgba(0,0,0,.05)");
      v.addColorStop(1,"rgba(0,0,0,.35)");
      ctx.fillStyle=v;ctx.fillRect(0,0,W,H);
    }
    }
    const oben=bahnOben(), unten=H*0.94;
    if(!mitKulisse){
    // Baumreihe ueber der Bahn. Vier Nadelbaum-Blaetter im Wechsel; die Wahl haengt am
    // Platz in der Reihe, nicht am Zufall — sonst tanzt der Wald bei jedem Bild. An einer
    // Kletterwand steht kein Wald (BA().baeume===false), da bleibt die Schleife leer.
    //
    // Bewusst NICHT unter der Kamera: die Baumreihe steht fest wie ein Tribuenendach,
    // waehrend die Bahn darunter zoomt. Der leichte Parallax-Effekt macht das
    // Heranzoomen im Bild spuerbar, ohne dass er eigens programmiert werden musste.
    if(BA().takeshi&&aDa("burg_mauer")){
      // TAKESHIS BURG statt Baumreihe (Teil B.3 des Plans): eine Zinnenmauer, zwei Tuerme,
      // Banner — fest wie ein Tribuenendach, genau wie die Baumreihe, die sie ersetzt.
      const m=aBild.burg_mauer; for(let x=-20;x<W;x+=m.naturalWidth)ctx.drawImage(m,x,Math.round(oben-58));
      if(aDa("burg_turm")){ctx.drawImage(aBild.burg_turm,8,Math.round(oben-150+6));ctx.drawImage(aBild.burg_turm,W-104,Math.round(oben-150+6));}
      if(aDa("deko_banner")){const bn=aBild.deko_banner; for(const x of [W*0.30,W*0.62]){ctx.drawImage(bn,0,0,96,80,Math.round(x-48),Math.round(oben-62),96,80);}}
    } else {
      const baeume=["baum_1","baum_2","baum_3","baum_4"].filter(aDa);
      for(let i=0;i<(BA().baeume===false?0:26);i++){
        const x=12+i*(W/25), yb=oben-24;
        if(baeume.length){
          const b=aBild[baeume[i%baeume.length]];
          ctx.drawImage(b,Math.round(x-b.naturalWidth/2),Math.round(yb+14-b.naturalHeight));
        } else {
          ctx.fillStyle="#2a1d12";ctx.fillRect(x-2,yb,4,14);
          ctx.fillStyle=i%2?"#355c2c":"#2c4d25";
          ctx.beginPath();ctx.arc(x,yb-6,13,0,6.283);ctx.fill();
        }
      }
    }
    // Laufbahn — Farbe je Bahn-Art. Eine Kletterwand ist kein Tartan, und ein
    // Zeitfahrkurs ist Asphalt. Die Ocker-Kachel passt nur zur Erdbahn (Spurt, Staffel —
    // beide fuehren BA().boden auf denselben Ton "#8a4a32"); jede andere Bahn-Art bleibt
    // bei ihrer eigenen Flaechenfarbe statt der Grasbahn-Kachel.
    const bodenFarbe=BA().boden||"#8a4a32";
    const bahn=bodenFarbe==="#8a4a32" ? aMust("bahn_ocker") : null;
    if(bahn){ ctx.fillStyle=bahn;ctx.fillRect(0,oben,W,unten-oben);
      // Dieselbe Rechnung wie beim Sand: die Ockerkachel ist zu hell fuer helle Laeufer.
      ctx.globalCompositeOperation="multiply";
      ctx.fillStyle="#b08a5e";ctx.fillRect(0,oben,W,unten-oben);
      ctx.globalCompositeOperation="source-over"; }
    else {
      ctx.fillStyle=bodenFarbe;ctx.fillRect(0,oben,W,unten-oben);
      ctx.globalAlpha=0.07;
      for(let i=0;i<320;i++){
        const x=bodenSaat(i+300)*W, y=oben+bodenSaat(i+340)*(unten-oben);
        ctx.fillStyle=bodenSaat(i+380)>0.5?"#fff":"#000";ctx.fillRect(x,y,2,2);
      }
      ctx.globalAlpha=1;
    }
    // Ein Zaun trennt Rasen und Bahn — oben und unten, wenn die Kachel da ist. Nur bei
    // grasnahen Bahn-Arten (Spurt, Staffel): eine Kletterwand oder ein Asphaltkurs hat
    // keinen Rasen daneben, den ein Zaun abgrenzen koennte.
    if(grasHintergrund && aDa("zaun_holz")){
      const z=aBild.zaun_holz;
      for(let x=0;x<W;x+=z.naturalWidth){
        ctx.drawImage(z,x,Math.round(oben-z.naturalHeight+4));
        ctx.drawImage(z,x,Math.round(unten-4));
      }
    }
    // BURGPUNKTE-STAND beider Seiten ueber der Bahn — seit dem Prototyp 06.09. die Summe
    // der WERTUNG (burgwertung: Sterne plus Zielbonus), damit Mauer und Overlay eine Zahl
    // zeigen. Vorher stand hier die Sternsumme ohne Bonus.
    //
    // NACH dem Zaun gezeichnet, nicht im Burg-Block darueber: der obere Zaun laeuft von
    // `oben-28` bis `oben+4` und hat die Legendenzeile bei `oben-18` vorher vollstaendig
    // uebermalt — sie stand im Code, war im Bild aber nie zu sehen (nachgemessen am
    // Screenshot, 1240x470: Zaunkachel 32 px hoch bei `oben-z.naturalHeight+4`).
    }
    if(BA().takeshi&&aDa("burg_mauer")){
      const bp=(seite)=>LAEUFER.filter(u=>u.seite===seite).reduce((a,u)=>a+burgwertung(u),0);
      ctx.textAlign="center";ctx.textBaseline="middle";ctx.lineWidth=4;ctx.strokeStyle="rgba(8,10,14,.85)";ctx.lineJoin="round";
      ctx.font="700 22px 'RaniraSeason',Georgia,'Times New Roman',serif";
      const bpTxt=bahnPodAnzeigeAktiv()
        ?"Burgpunkte  "+Array.from({length:bahnSeitenN()},(_,s)=>bp(s).toFixed(1).replace(".",",")).join(" · ")
        :"Burgpunkte  "+bp(0).toFixed(1).replace(".",",")+" : "+bp(1).toFixed(1).replace(".",","); ctx.strokeText(bpTxt,W/2,oben-34); ctx.fillStyle="#f2e9d8"; ctx.fillText(bpTxt,W/2,oben-34);
      // WAS DIE STERNE SIND — und zwar die Formel, die wirklich laeuft (W4, s. burgpunkte()
      // und MOTOREN["takeshis-castle"].wert): je Falle 1-3 Sterne nach Schwierigkeit, davon
      // haelt der passende Sub-Skill einen Anteil; ein Sturz kostet die halbe Falle; wer ins
      // Ziel kommt, bekommt einen Bonus nach Platz. Die vorherige Zeile ("sauber = alle,
      // durchgebrochen = halbe, gestuerzt = keine") beschrieb W2b aus Anhang A des Plans —
      // die Anzeige-Variante, die NICHT gebaut wurde: durchbrechen kostet in W4 gar nichts,
      // und ein Sturz kann den Beitrag einer Falle negativ machen.
      ctx.font="400 9px 'RaniraSeason',Georgia,'Times New Roman',serif";
      const leg=(bahnKursName?"Kurs „"+bahnKursName+"“ · ":"")
        +"je Falle 1–3 Sterne nach Schwierigkeit, davon hält der passende Skill seinen Anteil · Sturz kostet die halbe Falle · Ziel bringt Bonus nach Platz";
      ctx.lineWidth=3; ctx.strokeText(leg,W/2,oben-16); ctx.fillStyle="#dfe4ee"; ctx.fillText(leg,W/2,oben-16);
    }
    // KULISSEN BATCH 15 (Spurt, Rang 3 des Audits, Abschnitt 4.3 "Stationsumfeld im Belag" +
    // "Licht"): unter jeder Station ein Bodenmerkmal in Bahnbreite, darueber ein Scheinwerferkegel
    // -- beides VOR den Bahnlinien/Stationskacheln gezeichnet (Z-Reihenfolge unten unveraendert),
    // damit die Station sichtbar AUF ihrem eigenen Fleck steht statt auf gleichfoermigem Blau.
    // Exakt an camX(HUERDEN_N()[i]), also denselben Weltkoordinaten, mit denen stepSpurt rechnet
    // (HUERDEN_N()/camX() selbst bleiben unangetastet) -- reine Anzeige, liest nur BA()/bodenSaat,
    // schreibt nichts, kein rr()-Aufruf. Nur bei aktiver Kulisse und nur fuer Spurt selbst: dieselbe
    // Funktion bedient als Fallback auch Staffel/Climbing/Takeshi-ohne-Route (s. Kommentar an
    // bodenSpurtGerade() oben), deren Kulisse und Stationstypen etwas ganz anderes sind.
    if(mitKulisse&&BA().spurt){
      const stationsBoden={
        // Audit woertlich: "nasse Pfuetze und Spritzer am Wassergraben". Die Spritzer hell/weiss
        // statt blau: Wasser-auf-Wasser gibt sonst kaum Kontrast gegen den Bahnbelag.
        wasser:(x,i)=>{ ctx.fillStyle="rgba(40,95,150,.5)"; ctx.fillRect(x-34,oben,68,unten-oben);
          for(let k=0;k<16;k++){ const sy=oben+(unten-oben)*bodenSaat(i*97+k), sx=x+(bodenSaat(i*97+k+500)-0.5)*60;
            ctx.fillStyle="rgba(226,242,250,"+(0.30+bodenSaat(i*97+k+900)*0.30)+")";
            ctx.beginPath(); ctx.ellipse(sx,sy,1.6+bodenSaat(i*97+k+300)*2.6,1.1+bodenSaat(i*97+k+700)*1.8,0,0,6.283); ctx.fill(); } },
        // Audit woertlich: "Kiesbett um die Bruchsteinmauer".
        mauer:(x,i)=>{ for(let k=0;k<28;k++){ const sy=oben+(unten-oben)*bodenSaat(i*131+k), sx=x+(bodenSaat(i*131+k+500)-0.5)*54;
            const t=bodenSaat(i*131+k+200);
            ctx.fillStyle="rgba("+Math.round(168+t*40)+","+Math.round(150+t*34)+","+Math.round(120+t*28)+",.78)";
            ctx.beginPath(); ctx.ellipse(sx,sy,1.8+bodenSaat(i*131+k+300)*2.8,1.2+bodenSaat(i*131+k+330)*1.8,0,0,6.283); ctx.fill(); } },
        // Audit woertlich: "Mattenstreifen unter Huerden".
        huerde:(x)=>{ ctx.fillStyle="rgba(122,59,53,.5)"; ctx.fillRect(x-20,oben,40,unten-oben);
          ctx.fillStyle="rgba(210,100,78,.24)"; ctx.fillRect(x-20,oben,40,3); ctx.fillRect(x-20,unten-3,40,3); },
        // Saegemehl-Landeflaeche unter dem Balancier-Balken, dieselbe Idee wie die Huerdenmatte.
        balken:(x,i)=>{ ctx.fillStyle="rgba(214,188,132,.14)"; ctx.fillRect(x-22,oben,44,unten-oben);
          for(let k=0;k<22;k++){ const sy=oben+(unten-oben)*bodenSaat(i*151+k), sx=x+(bodenSaat(i*151+k+500)-0.5)*40;
            ctx.fillStyle="rgba(230,206,150,"+(0.30+bodenSaat(i*151+k+700)*0.28)+")"; ctx.fillRect(sx,sy,2.2,2.2); } },
        // Festgetretener Sandwall vor der Palisadenwand.
        wand:(x)=>{ const g=ctx.createRadialGradient(x,unten-18,4,x,unten-18,38);
          g.addColorStop(0,"rgba(104,76,50,.55)"); g.addColorStop(1,"rgba(104,76,50,0)");
          ctx.fillStyle=g; ctx.fillRect(x-44,oben,88,unten-oben); },
        // Ausgetretener Erdpfad unter dem Schwingseil.
        seil:(x)=>{ ctx.fillStyle="rgba(86,66,44,.48)"; ctx.fillRect(x-17,oben,34,unten-oben);
          ctx.fillStyle="rgba(140,112,76,.26)"; ctx.fillRect(x-6,oben,12,unten-oben); },
        // Lose Strohhalme um den Strohballen.
        heu:(x,i)=>{ for(let k=0;k<20;k++){ const sy=oben+(unten-oben)*bodenSaat(i*181+k), sx=x+(bodenSaat(i*181+k+500)-0.5)*48;
            ctx.strokeStyle="rgba(232,206,112,"+(0.42+bodenSaat(i*181+k+700)*0.3)+")"; ctx.lineWidth=1.3;
            ctx.beginPath(); ctx.moveTo(sx,sy); ctx.lineTo(sx+6+bodenSaat(i*181+k+300)*5,sy-1.5); ctx.stroke(); } },
      };
      const bilderSt=BA().hindernisBilder||[];
      HUERDEN_N().forEach((h,i)=>{
        const x=camX(h); if(x<-80||x>W+80)return;
        const fn=stationsBoden[bilderSt[i]]; if(fn)fn(x,i);
        // Scheinwerferkegel von oben auf jede Station (Audit: "wie Gewichtheben") -- hell/dunkel
        // Rhythmus entlang der Bahn statt gleichfoermigem Blau. Niedrige Deckkraft (Lehre aus
        // Batch 12/14): Laeufer, Ringe und Namen bleiben lesbar.
        const kegel=ctx.createLinearGradient(x,oben-10,x,unten);
        kegel.addColorStop(0,"rgba(255,244,214,.16)"); kegel.addColorStop(1,"rgba(255,244,214,0)");
        ctx.fillStyle=kegel; ctx.beginPath();
        ctx.moveTo(x,oben-10); ctx.lineTo(x-54,unten); ctx.lineTo(x+54,unten); ctx.closePath(); ctx.fill();
      });
    }
    // Eine Linie je Bahngrenze — so viele, wie es Bahnen gibt.
    ctx.strokeStyle="rgba(255,255,255,.42)";ctx.lineWidth=1.5;
    const BN=BAHNEN_N();
    for(let i=0;i<=BN;i++){const y=oben+(unten-oben)*i/BN;
      ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}
    // Hindernisse genau dort, wo die Simulation sie prueft — als Kachel je Station, wenn die
    // Disziplin Bilder fuehrt (Spurt, U3), sonst in der Form, die die Disziplin kennt: Huerde,
    // Kurvenmarkierung, Griff. Unterkante auf bahnY(b)+16, der Fusslinie der Laeufer
    // (Schatten-Ellipse in zeichneSpurt bei y+16).
    const wort=BA().hindernisWort, bilder=BA().hindernisBilder||null;
    HUERDEN_N().forEach((h,i)=>{
      const x=camX(h);
      if(x<-60||x>W+60)return;           // ausserhalb des Bildausschnitts — nicht zeichnen
      const key=bilder&&bilder[i]?"hind_"+bilder[i]:null;
      const wasser=(key==="hind_wasser"||key==="hind_balken")&&aDa("hind_wasser_l")&&aDa("hind_wasser_r");
      const kachel=key&&key!=="hind_wasser"&&aDa(key)?aBild[key]:null;
      // SP-1: STATIONSNAMEN AUF DER BAHN (broadcast-optik-bahn-27-09.md Abschnitt 3.3):
      // "über jeder Station ein kleines Schild ... ab Zoom 2x kleiner, damit es im Pulk
      // nicht die Namen verdeckt". Nur Spurt fuehrt `hindernisNamen`; jede andere Bahn
      // (Staffel/Climbing, Takeshi zeichnet oben schon `continue`) laesst die Zeile aus.
      // Reine Anzeige -- liest nur BA(), schreibt nichts.
      if(BA().spurt && BA().hindernisNamen && BA().hindernisNamen[i]){
        const CIRCLED=["①","②","③","④","⑤","⑥","⑦","⑧","⑨","⑩"];
        const stLabel=(CIRCLED[i]||(i+1)+".")+" "+BA().hindernisNamen[i];
        // Um 9px angehoben (vorher oben-4), damit SP-2s Statistikzeile direkt darunter
        // Platz hat, ohne den Namen zu ueberdecken.
        ctx.font=(cam.zoom>=2?"700 8px":"700 10px")+" 'RaniraSeason',Georgia,'Times New Roman',serif";
        ctx.textAlign="center"; ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.85)";
        // QA 16.11. (Fix-Paket C): die Zeile lag bei oben-13 (~53px) UNTER dem Spiel-Anzeige-Balken
        // (Unterkante ~69px) -- Etiketten unter Team-/Uhrkasten waren unlesbar. Jetzt direkt unter
        // der Balken-Unterkante (hudBandUnten), die Statistikzeile 9px darunter.
        const stY=Math.max(oben-13,hudBandUnten()+9);
        ctx.strokeText(stLabel,x,stY); ctx.fillStyle="#dfe4ee"; ctx.fillText(stLabel,x,stY);
        // SP-2: STATIONSSTATISTIK (Abschnitt 3.3, "der Primaer-/Nebenweg der CLAUDE.md-
        // Leitlinie im Bild"). "✓" ist der TECHNIK-Primaerweg, "⚡" der WUCHT-Nebenweg, "✗"
        // der Sturz -- reiner Lesezugriff auf spurtStationStats, das stepSpurt an den drei
        // bestehenden Ausgaengen mitzaehlt (s. dort), schreibt nichts, kein rr()-Aufruf.
        const st=spurtStationStats[i];
        if(st&&(st.sauber||st.durch||st.sturz)){
          const stTxt=st.sauber+" ✓ · "+st.durch+" ⚡ · "+st.sturz+" ✗";
          ctx.font=(cam.zoom>=2?"400 7px":"400 8.5px")+" 'RaniraSeason',Georgia,'Times New Roman',serif";
          ctx.lineWidth=2.4;
          ctx.strokeText(stTxt,x,stY+9); ctx.fillStyle="#b7c0cf"; ctx.fillText(stTxt,x,stY+9);
        }
      }
      for(let b=0;b<BAHNEN_N();b++){
        const y=bahnY(b)+13;
        if(BA().takeshi){ zeichneFalleTakeshi(i,x,y,b); continue; }
        if(wasser){
          const l=aBild.hind_wasser_l, r=aBild.hind_wasser_r, yo=Math.round(y-15);
          ctx.drawImage(l,Math.round(x-32),yo); ctx.drawImage(r,Math.round(x),yo);
          if(key==="hind_balken"&&kachel)ctx.drawImage(kachel,Math.round(x-kachel.naturalWidth/2),Math.round(y-2-kachel.naturalHeight));
        } else if(kachel){
          ctx.drawImage(kachel,Math.round(x-kachel.naturalWidth/2),Math.round(y+3-kachel.naturalHeight));
        } else if(wort==="Griff"){
          ctx.fillStyle="#cfa46b";
          ctx.beginPath();ctx.arc(x,y-7,5,0,6.283);ctx.fill();
          ctx.fillStyle="#8d6a3f";ctx.fillRect(x-1,y-7,2,7);
        } else if(wort==="Kurve"){
          ctx.fillStyle="#f2d75a";ctx.fillRect(x-2,y-14,4,14);
          ctx.fillStyle="rgba(242,215,90,.30)";ctx.fillRect(x-9,y-14,18,3);
        } else {
          ctx.fillStyle="#e6e0d2";ctx.fillRect(x-14,y-13,28,3);
          ctx.fillStyle="#9a9486";ctx.fillRect(x-14,y-10,3,10);ctx.fillRect(x+11,y-10,3,10);
        }
      }
    });
    // Start und Ziel — ebenfalls unter der Kamera, damit sie beim Auszoomen wieder
    // ins Bild kommen, statt an einer festen Pixelstelle zu kleben.
    const xStart=camX(0), xZiel=camX(1);
    if(xStart>-4&&xStart<W+4){
      ctx.strokeStyle="rgba(255,255,255,.75)";ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(xStart,oben);ctx.lineTo(xStart,unten);ctx.stroke();
    }
    if(xZiel>-4&&xZiel<W+4){
      ctx.setLineDash([7,7]);ctx.lineWidth=4;ctx.strokeStyle="#fff";
      ctx.beginPath();ctx.moveTo(xZiel,oben);ctx.lineTo(xZiel,unten);ctx.stroke();
      ctx.setLineDash([]);
    }
    // KULISSEN BATCH 15 (Spurt, Rang 3 des Audits, Abschnitt 4.3 "Boegen an Start und Ziel"): der
    // IN-Bogen am Startpunkt, der FINISH-Bogen an der Ziellinie, genau an camX(0)/camX(1) -- denselben
    // Werten, die die Start-/Ziellinie zwei Bloecke darueber schon zeichnet. Ersetzt nichts an Start/
    // Ziel selbst (die Linien bleiben), gibt dem Band nur sichtbar Anfang und Ende. Beide Sprites aus
    // der HYROX-Rohszene freigestellt (s. A_TEILE-Kommentar oben).
    //
    // NACHBESSERUNG (Chris, 08.11., zum ersten Stand dieses Batches): "komsiche riesige Tore!
    // Das sieht richtig weird aus" -- auf die VOLLE Bandhoehe skaliert (alle zwoelf Bahnen
    // uebereinander, ~80 % von H) wirkte der Bogen wie ein Rohr quer durchs Bild, nicht wie ein
    // Ziel-Bogen. Ein echter Start-/Zielbogen ist ein Landmark am oberen Bandrand, keine
    // Wand ueber die ganze Bahnbreite -- gedeckelt auf einen Bruchteil der Bandhoehe, anstatt
    // sie auszufuellen.
    if(mitKulisse&&BA().spurt){
      if(aDa("spurt_bogen_in")&&xStart>-220&&xStart<W+220){
        const im=aBild.spurt_bogen_in, bh=Math.min(unten-oben,H*0.32), bw=bh*im.naturalWidth/im.naturalHeight;
        ctx.drawImage(im,Math.round(xStart-bw/2),Math.round(oben-6),Math.round(bw),Math.round(bh+10));
      }
      if(aDa("spurt_bogen_finish")&&xZiel>-220&&xZiel<W+220){
        const im=aBild.spurt_bogen_finish, bh=Math.min(unten-oben,H*0.32), bw=bh*im.naturalWidth/im.naturalHeight;
        ctx.drawImage(im,Math.round(xZiel-bw/2),Math.round(oben-6),Math.round(bw),Math.round(bh+10));
      }
    }
    if(BA().takeshi&&aDa("burg_tor")&&xZiel>-60&&xZiel<W+60){
      // DAS BURGTOR am Ziel (Teil B.3) — unter der Kamera wie die Ziellinie selbst, und
      // die Ruestkammer-Deko der Emperor's Guards davor (Pranger, Fussblock, Holzstapel, Fass).
      ctx.drawImage(aBild.burg_tor,Math.round(xZiel-48),Math.round(oben-150+8));
      // AM ZIEL HEISST AM ZIEL. Hier stand `camX(0.25)+dx` — die Deko hing damit an der
      // Position 0,25 der Strecke, waehrend der Block selbst nur laeuft, wenn das ZIEL im
      // Bild ist. Sobald die Kamera aufs Ziel zoomt, liegt camX(0,25) weit links ausserhalb:
      // nachgemessen (Canvas 1240x470, Rennen bei ~45 s) landeten die vier Kacheln bei
      // x = -1164 / -1024 / -904 / -844, also samt und sonders neben dem Bild. Vier
      // committete Schnitte, die nie jemand zu sehen bekam. Anker ist jetzt `xZiel`, wie
      // beim Torhaus eine Zeile darueber.
      //
      // Und `unten+dy` setzte die OBERKANTE der Kachel auf die Rasenkante, sodass von einem
      // 88 px hohen Pranger 18 px uebrig blieben. Die Kacheln stehen jetzt AUF der Rasenkante
      // (Unterkante bei `unten+dy`), so wie die Laeufer auf ihrer Fusslinie stehen.
      // Alle vier VOR dem Tor (negatives dx), so wie der Kommentar es beschreibt: das Ziel
      // ist im Bild per Definition ganz rechts, alles mit positivem dx faellt hinten raus.
      for(const [n,dx,dy] of [["deko_pranger",-260,22],["deko_stock",-186,22],["deko_holz",-112,22],["falle_fass",-40,22]]){
        if(!aDa(n))continue;
        const im=aBild[n];
        ctx.drawImage(im,Math.round(xZiel+dx),Math.round(unten+dy-im.naturalHeight));
      }
    }
    // FEUERSPRUNG AM ZIEL (U3, nur Bild): ein Lagerfeuer je Bahn hinter der Ziellinie, fuenf
    // Bilder ueber rennT. Kein Zeitpreis — die Mechanik bekommt kein achtes Ereignis.
    if(BA().feuerZiel&&aDa("hind_feuer")&&xZiel>-40&&xZiel<W+40){
      // Verbrannter Boden am Feuersprung (Kulissen Batch 15, Audit-Beispiel woertlich uebernommen):
      // ein russiger Fleck in Bahnbreite hinter der Ziellinie, VOR den Flammen gezeichnet, nur bei
      // aktiver Kulisse (ohne Kulisse blieb dieser Ausschnitt bit-identisch zum Vorherstand).
      if(mitKulisse){
        const g=ctx.createRadialGradient(xZiel-20,(oben+unten)/2,6,xZiel-20,(oben+unten)/2,(unten-oben)*0.6);
        g.addColorStop(0,"rgba(18,14,12,.5)"); g.addColorStop(1,"rgba(18,14,12,0)");
        ctx.fillStyle=g; ctx.fillRect(xZiel-80,oben,100,unten-oben);
      }
      const f=aBild.hind_feuer, fr=Math.floor(rennT*8)%5;
      for(let b=0;b<BAHNEN_N();b++){
        const y=bahnY(b)+16;
        ctx.drawImage(f,fr*32,0,32,32,Math.round(xZiel-42),Math.round(y-30),32,32);
      }
    }
    // Zoomstufe als kleiner, fester HUD-Hinweis — nur wenn die Kamera ueberhaupt
    // herangezoomt hat, sonst waere er staendig sichtbares Rauschen.
    if(cam.zoom>1.08){
      ctx.font="400 9px 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.textAlign="left";
      ctx.fillStyle="rgba(255,255,255,.55)";
      ctx.fillText("Kamera "+cam.zoom.toFixed(1)+"×",10,H-10);
    }
  }

  // ================== ZEITFAHREN: DAS HOEHENPROFIL WIRD SICHTBAR (bodenZeitfahren, ==========
  // ================== Opus-Plan Zehn-Disziplinen 09-10, Abschnitt 9.2, Ziel 8) ==============
  // Befund woertlich aus dem Plan: "im Mockup ist das Streckenprofil UNSICHTBAR — `gelaende`
  // wirkt in `gelaendeFaktor()` und erscheint nur als HUD-Balken, nicht auf der Bahn. Man
  // sieht keinen Berg." Nachgeprueft im Code: `BAHN_ART["time-trial"].gelaende` (sieben
  // Hoehenzonen, s. dort) wirkt seit K5 ausschliesslich in `tempoVon()` (ueber
  // `gelaendeFaktor(u)`) und in `zehrFaktor()` (ueber `gelaendeZehrFaktor(pos)`) — beide rein
  // PHYSIKALISCH, keine der beiden zeichnet je etwas. Diese Funktion LIEST `BA().gelaende`
  // und ruft `gelaendeAn(pos)` nur zur Positionsbestimmung auf (dieselbe Funktion, die
  // `gelaendeFaktor()` selbst benutzt) — sie AENDERT an keiner der drei Funktionen eine
  // einzige Zeile, und `rr()`/`tempoVon()`/`bahnZeit()` bleiben unberuehrt. Reine
  // Praesentation, s. Rangtreue-Nachweis in der PR-Beschreibung (bit-identisch 0,825).
  //
  // Dispatch analog zu bodenSpurtOval()/bodenTakeshiRoute() oben, s. bodenSpurt(): Time-Trial
  // faellt hierher durch, bevor `bodenSpurtGerade()` — der jetzt ausgegliederte gemeinsame
  // Gerade-Bahn-Code — fuer die anderen vier Bahn-Disziplinen unveraendert weiterlaeuft.
  //
  // ZWEI SCHICHTEN, beide rein additiv NACH `bodenSpurtGerade()`:
  //  1. TERRAIN-TOENUNG AUF DER FAHRBAHN SELBST — je Zone ein transluzentes Farbband ueber
  //     die volle Bahnhoehe, mit Schraffur-Richtung als ZWEITES Signal neben der Farbe
  //     (ansteigende Schraffur = Steigung, abfallende = Abfahrt, Kreuzschraffur = Kurve) plus
  //     einer dritten, formbasierten Kodierung (▲/▼/„S“-Glyphe) — dieselbe Dreifachkodierung
  //     (Farbe + Neigung + Schraffur), die der Opus-Plan fuer Punkt 1 nennt, absichtlich auch
  //     ohne Farbunterscheidung lesbar.
  //  2. HOEHENSILHOUETTE UEBER DER BAHN — ein echter Huegel, der bei jeder Steigung ueber die
  //     Baumreihe waechst und in der jeweils folgenden Abfahrt wieder auf die Grundlinie
  //     faellt (die aktuelle Streckenfuehrung setzt jede Abfahrt exakt an das Ende der
  //     zugehoerigen Steigung, s. `BAHN_ART["time-trial"].gelaende` — das Paar ergibt
  //     zusammen einen geschlossenen Huegel). Kurve-Zonen aendern die Hoehe nicht (Kurve ist
  //     technisch, keine Elevation, s. Kommentar an `gelaendeFaktor()`). Die Sprunghoehe je
  //     Zone ist eine rein visuelle Konstante (`ZF_HUEGEL_PX`), unabhaengig von der
  //     `staerke`-Formel in `gelaendeAn()` (die fuer die Physik gebraucht wird, symmetrisch
  //     um die Zonenmitte) — die Kontur braucht eine monotone Rampe, keinen Buckel je Zone.
  const ZF_HUEGEL_PX=34;

  // ================== ZEITFAHREN ALS ECHTE SEITENANSICHT (16.11., Task #155) ==================
  // Chris, 16.11., Screenshot vom Live-Stand: "Time trial ist auch noch das alte setup wo es seitlich
  // ist und gar nicht die echte 2d strecke wo es auch mal bergauf geht etc!" Der offene Punkt "Ansicht"
  // aus docs/design/zeitfahren-kulissen-rework-10-11.md Abschnitt 5: das Streckenbild (zfStreckenbild)
  // malte zwar Strassenschilder und Parallaxe, aber die Laeufer standen weiter auf zwoelf geraden Spuren
  // einer Draufsicht, und der Huegel war nur ein 34-px-Streifen darueber.
  //
  // JETZT: EINE Strasse, die dem Hoehenprofil aus `BAHN_ART["time-trial"].gelaende` folgt (Steigung
  // steigt, Abfahrt faellt, Kurve bleibt eben -- dieselbe Zonenlogik wie die Physik in gelaendeAn()), und
  // die Laeufer stehen ENTLANG dieser Strasse an ihrer echten Position `u.pos`, auf der Steigung leicht
  // mitgeneigt. Vorlage: public/szenen/time-trial/standard.html (Chris: "das fand ich gut").
  //
  // NUR ANZEIGE. Alles hier liest `BA().gelaende`, `u.pos`, `u.bahnZ`, `u.startT`, `u.vizRampe`,
  // `u.vizErschoepft`, `u.leer`, `rennT`, `cam`; geschrieben wird nichts davon, und es faellt KEIN
  // rr()-Aufruf an (Beleg: scripts/pruefe-wertung-fingerabdruck.mjs, vorher/nachher identisch).
  //
  // RUECKFALL: zfSeite() ist falsch, wenn keine Kulisse unter dem Rennen liegt (Headless-Runner, Bild
  // fehlt, anderes Rennen). Dann laufen camX/laeuferXY/bodenZeitfahren/zeichneSpurt exakt den alten Weg.
  let zfSeiteErlaubt=true;      // QA-Schalter (window.__arena.zfSeite(false)): zeigt wieder die alte Draufsicht
  // KULISSE UND SEITENANSICHT (Folgerunde 16.11., Z3): zfSeite() haengt an der GEWAEHLTEN Kulisse dieses Spiels
  // (kulisseAktiv = Disziplin + Karte, gesetzt in kulisseWaehlen() beim reset(), also schon VOR dem Laden des Fotos),
  // nicht mehr am geladenen Foto. Die Seitenansicht malt ihre Welt selbst (Himmel, Huegel, Strasse, Erde -- Palette je
  // Karte, ZF_PALETTE; Panorama aus den Ebenen far/mid) und nutzt das Kulissen-JPEG gar nicht. Vorher fiel sie lautlos auf
  // die alte Draufsicht zurueck, solange das Foto noch lud (dann sprang Kamera und Rand mitten im Rennen um) oder wenn es
  // nicht ladbar war. Es bleibt bei der Regel von oben: wo KEINE Kulisse gewaehlt ist (Headless-Runner ohne
  // battle-mode.kulissen.js, andere Disziplin) gilt die alte Draufsicht. Und es gilt die Implikation kulisseSichtbar() =>
  // zfSeite() (bei geladenem Foto sind beide wahr), die Umkehrung nur waehrend/ohne Foto. Wie bodenWand() (Climbing)
  // liest sie `kulisseAktiv.id`, ohne dass das Bild da sein muss. Reine Anzeige.
  function zfKarteGewaehlt(){
    return !!kulisseAktiv && kulisseAktiv.disc===disc && (kulisseAktiv.id in ZF_PANO_HORIZONT);
  }
  function zfSeite(){
    return zfSeiteErlaubt && !!BA().zeitfahren && !!(BA().gelaende && BA().gelaende.length>0) && (kulisseSichtbar()||zfKarteGewaehlt());
  }
  // Hoehenfeld in Pixeln BEI ZOOM 1 (wird mit cam.zoom skaliert, damit Hoehe und Laenge gleich wachsen und
  // der Neigungswinkel unabhaengig vom Zoom bleibt). Je Steigung +50, je Abfahrt -25: die Strecke
  // steigt insgesamt (Berg-Zeitfahren), die Abfahrt ist kuerzer als der Anstieg und darf steiler sein.
  // Innerhalb einer Zone sanft (smoothstep), damit die Strasse keine Knicke hat.
  const ZF_SEITE_STEIG=50, ZF_SEITE_ABF=25;
  function zfHoehe(pos){
    const zonen=BA().gelaende; let h=0;
    for(const z of zonen){
      if(pos<=z.von)return h;
      const d=z.art==="steigung"?ZF_SEITE_STEIG:z.art==="abfahrt"?-ZF_SEITE_ABF:0;
      if(pos>=z.bis){ h=Math.max(0,h+d); continue; }
      const q=(pos-z.von)/(z.bis-z.von);
      return Math.max(0,h+d*q*q*(3-2*q));
    }
    return h;
  }
  const ZF_BAND_OBEN=17, ZF_BAND_UNTEN=27;       // Strassenband um die Mittellinie (Bildschirm-px)
  const ZF_SPREIZ=22;                           // so viel Tiefe teilen sich die zwoelf Spuren auf der EINEN Strasse
  const ZF_RAMPE_H=14;                          // Startpodest liegt so viel ueber der Strasse
  const ZF_RAMPE_SICHT=5;                       // so viele Wartende stehen sichtbar in einer Reihe auf dem Podest, der Rest wartet dahinter
  const zfBasisY=()=>Math.round(H*0.76);
  // LANGE STRECKE (28.11.): `cam.zoom` traegt den Streckenfaktor mit (s. kameraUpdate); die HOEHE waechst nur mit dem Bildzoom
  // (cam.zoom / F), sonst waeren die Huegel auf der langen Strecke F-mal so hoch. zfZm() = Bildzoom, 1 ausserhalb der Seitenansicht.
  const zfZm=()=>cam.zoom/zfStreckeF();
  const zfMitteY=(pos)=>zfBasisY()-zfHoehe(pos)*zfZm();
  // Neigungswinkel der Strasse (Bogenmass, negativ = bergauf nach rechts). Zoom kuerzt sich heraus.
  function zfWinkel(pos){
    const e=0.004, s=(zfHoehe(pos+e)-zfHoehe(pos-e))/(2*e)/camView().strecke/zfStreckeF();
    return Math.atan(-s);
  }
  // Wer steht noch auf der Rampe: Index in der Warteschlange (0 = naechster Starter).
  function zfWarteIndex(u){
    let k=0;
    for(const o of LAEUFER){
      if(o===u||o.fertig!=null||(o.startT||0)<=rennT)continue;
      if((o.startT||0)<(u.startT||0)||((o.startT||0)===(u.startT||0)&&(o.id||0)<(u.id||0)))k++;
    }
    return k;
  }
  function zfSeitenXY(u,platz){
    const n=BAHNEN_N(), tief=((u.bahnZ+0.5)/n-0.5)*ZF_SPREIZ;
    const x0=camX(0);
    // AUF DER RAMPE: zwei Reihen auf dem Podest links vom Start, naechster Starter vorn.
    if(u.fertig==null&&(u.startT||0)>rennT){
      const k=zfWarteIndex(u);
      return {x:x0-26-Math.min(k,ZF_RAMPE_SICHT-1)*34, y:zfMitteY(0)+5-ZF_RAMPE_H-16+((k%2)?4:-3)};
    }
    // EINGELAUFEN: hinter der Ziellinie auf dem Zielplateau, zwei Reihen, in Reihenfolge des Einlaufs.
    if(platz>=0){
      return {x:camX(1)+18+Math.floor(platz/3)*30, y:zfMitteY(1)+5-16+((platz%3)-1)*12};
    }
    // AUF DER STRECKE: Fuss auf der Mittellinie plus ein kleiner Tiefenversatz je Spur; auf den ersten
    // Metern gleitet er vom Podest auf die Strasse.
    const a=Math.max(0,Math.min(1,u.pos/0.02)), absatz=ZF_RAMPE_H*(1-a*a*(3-2*a));
    return {x:camX(u.pos), y:zfMitteY(u.pos)+5-16+tief-absatz};
  }

  // ================== ZEITFAHREN-FOLGEKAMERA (Rework 16.11.) ============================================
  // Chris, 16.11., zur Seitenansicht: "im Time Trial ... sind trotzdem auch alle Spieler am Start ... Das
  // braucht man nicht. Wenn im Time Trial die Leute hintereinander starten, dann kann doch die Kamera den
  // Leuten folgen, die da gestartet sind, und vielleicht auch sonst wieder einen kleinen Ausschnitt zeigen oder
  // dass man den Spieler auswaehlen kann, den man jetzt sehen moechte. Dass das so wie ein richtiges Zeitfahren
  // ist und nicht ... dass die alle nebeneinander herlaufen, nur mit verschiedenem Zeitabstand."
  //
  // Die Kamera haengt deshalb am Fokus-Laeufer (`bahnFokus`: Auto-Regie in stepSpurt/stepZeitfahren oder Klick
  // auf einen Chip der Laeuferwahl bzw. einen Punkt im Profilstreifen). Alles Uebrige ist Anzeige DARUEBER:
  //   - zeichneZfBlase: die Namens-/Abstandsblase des Fokus (Abstand = live gegen den Hot Seat),
  //   - zeichneZfNummer: wer sonst im Bild steht, traegt nur sein Startnummernschild und ist gedaempft,
  //   - zeichneZfProfilstreifen: die GANZE Strecke als Hoehenprofil mit einem Punkt je Laeufer unten im Bild,
  //   - zeichneZfKopf: Rampenuhr ("NAECHSTER ... 11 warten") und Hot Seat oben, statt zwoelf Podest-Reihen.
  // Reine Anzeige: liest u.pos/u.startT/u.fertig/rennT/bahnFokus/cam, ruft nie rr() und schreibt nichts in den
  // Rennzustand (Beleg: scripts/pruefe-wertung-fingerabdruck.mjs unveraendert).
  function zfRundRechteck(x,y,w,h,r){
    ctx.beginPath(); ctx.moveTo(x+r,y); ctx.lineTo(x+w-r,y); ctx.arcTo(x+w,y,x+w,y+r,r); ctx.lineTo(x+w,y+h-r);
    ctx.arcTo(x+w,y+h,x+w-r,y+h,r); ctx.lineTo(x+r,y+h); ctx.arcTo(x,y+h,x,y+h-r,r); ctx.lineTo(x,y+r); ctx.arcTo(x,y,x+r,y,r); ctx.closePath();
  }
  const ZF_SCHRIFT="'RaniraSeason',Georgia,'Times New Roman',serif";
  // Abstand des Fokus zum Hot Seat (Sim-Sekunden, + = hinten): WIE LANGE BRAUCHTE DER HOT-SEAT-HALTER BIS ZU DIESER
  // STELLE gegen die eigene Fahrzeit seit dem Start. Dieselbe Stuetzpunktkurve wie der Geisterfahrer
  // (bahnGeistPosition, hier nur umgekehrt per Halbierung -- die Kurve steigt monoton), also keine zweite
  // Rechnung neben der der Wertung. Ohne Hot Seat: die letzte Live-Ampel (`u.vizAmpel`, alle 10 % der Strecke)
  // gegen die Bestzeit im Feld; ohne beides null.
  function zfLuecke(u){
    const hs=bahnHotSeat();
    if(hs&&hs.u!==u&&u.fertig==null&&(u.startT||0)<=rennT){
      let lo=0, hi=hs.zeit;
      for(let i=0;i<22;i++){ const m=(lo+hi)/2; if(bahnGeistPosition(hs,m)<u.pos)lo=m; else hi=m; }
      return {sek:(rennT-(u.startT||0))-(lo+hi)/2, bezug:"Hot Seat"};
    }
    if(u.fertig==null&&u.vizAmpel)return {sek:u.vizAmpel.delta, bezug:u.vizAmpel.bezug==="der Hot Seat"?"Hot Seat":"Bestzeit", prozent:u.vizAmpel.prozent};
    return null;
  }
  function zfLueckeText(L){
    const neg=L.sek<-0.004;
    return {text:(neg?"−":"+")+bahnZeitText(bahnSpanneAnzeige(Math.abs(L.sek)))+(L.bezug==="Hot Seat"?" zum Hot Seat":" zur Bestzeit")+(L.prozent!=null?" ("+L.prozent+" %)":""),
      farbe:neg?"#7fe0a0":"#ff8d80"};
  }
  // ZEITFAHREN-ETIKETTEN OHNE UEBERLAGERUNG (Folgerunde 16.11., Z2). Im Zielraum standen Hot-Seat-Etikett, Platz-Etikett des
  // letzten Einlaufs, die Blase des Fokus und die GEIST-Marke uebereinander oder liefen aus dem Bild. Jetzt melden sie ihre
  // WIRKLICH gemessenen Rechtecke an (zfEtik, jedes Bild neu) und weichen einander aus: erst nach oben ueber das Hindernis
  // (bis ZF_ETIK_OBEN, darueber liegt die Kopfzeile), geht das nicht, daneben; horizontal bleibt jedes im Bild. Wer zuerst
  // anmeldet, behaelt seinen Platz -- die Blase des Fokus (Namens- und Abstandsangabe) steht also immer an ihrer Stelle, dann
  // Hot Seat, dann der letzte Einlauf, zuletzt die GEIST-Marke. Reine Anzeige: liest und schreibt nur diese Liste.
  let zfEtik=[];
  const ZF_ETIK_OBEN=106;       // zeichneZfKopf endet bei y=100
  function zfEtikPlatz(cx,w,y0,h){
    const x0=Math.max(4,Math.min(W-4-w,cx-w/2));
    const r={x0,x1:x0+w,y0,y1:y0+h};
    const trifft=()=>zfEtik.find(o=>r.x0<o.x1&&r.x1>o.x0&&r.y0<o.y1&&r.y1>o.y0);
    for(let i=0;i<8;i++){
      const o=trifft(); if(!o)break;
      const dy=o.y0-2-r.y1;
      if(r.y0+dy>=ZF_ETIK_OBEN){ r.y0+=dy; r.y1+=dy; continue; }
      // oben ist kein Platz mehr: seitlich neben das Hindernis, auf die Seite mit dem kuerzeren Weg
      const rechts=o.x1+4, links=o.x0-4-w, ok=(nx)=>nx>=4&&nx+w<=W-4;
      const wahl=(ok(rechts)&&(!ok(links)||Math.abs(rechts-r.x0)<=Math.abs(links-r.x0)))?rechts:(ok(links)?links:null);
      if(wahl==null)break;
      r.x0=wahl; r.x1=wahl+w;
    }
    zfEtik.push({x0:r.x0,x1:r.x1,y0:r.y0,y1:r.y1});
    return {cx:(r.x0+r.x1)/2,y0:r.y0,dy:r.y0-y0,dx:(r.x0+r.x1)/2-cx};
  }
  // Das Etikett der Eingelaufenen (Name + "Platz n · Zeit" bzw. "HOT SEAT · Zeit") nach allen Figuren, damit keine spaetere
  // Figur es uebermalt. `liste` sammelt der Figurenlauf (Eintrag je Etikett: Figur u, Fuss x/y, Name txt, Zeile pt, hotSeat).
  function zeichneZfZielEtiketten(liste,boxen){
    if(!liste.length)return;
    // das ZIEL-Schild am Tor (s. zfSeitenBild, tor()) ist Hindernis, kein Untergrund: Etiketten stehen davor, nicht darueber
    const sx=camX(1), yo=zfMitteY(1)-ZF_BAND_OBEN;
    if(sx>-40&&sx<W+40)zfEtik.push({x0:sx-4,x1:sx+30,y0:yo-78-14,y1:yo-78+2});
    liste.sort((a,b)=>(b.hotSeat-a.hotSeat)||(b.platz-a.platz));     // Hot Seat zuerst, dann der juengste Einlauf
    ctx.save(); ctx.textAlign="center";
    ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.85)"; ctx.lineJoin="round";
    for(const e of liste){
      setzeFont(ctx,"400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif"); const w1=ctx.measureText(e.txt).width;
      const w2=ctx.measureText(e.pt).width, w=Math.max(w1,w2)+8;
      const p=zfEtikPlatz(e.x,w,e.y-39,24);
      // wer ausweichen musste, bekommt eine feine Leitlinie zum Kopf seiner Figur
      if(Math.abs(p.dy)>8||Math.abs(p.dx)>10){
        ctx.strokeStyle="rgba(240,235,220,.4)"; ctx.lineWidth=1;
        ctx.beginPath(); ctx.moveTo(p.cx,p.y0+24); ctx.lineTo(e.x,e.y-17); ctx.stroke();
        ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.85)";
      }
      ctx.strokeText(e.txt,p.cx,p.y0+9); ctx.fillStyle=bahnSeitenFarbe(e.u.seite); ctx.fillText(e.txt,p.cx,p.y0+9);
      ctx.strokeText(e.pt,p.cx,p.y0+20); ctx.fillStyle=e.hotSeat?"#f2d75a":"#e0c46a"; ctx.fillText(e.pt,p.cx,p.y0+20);
      boxen.push({x:p.cx,y:p.y0+9,halbBreite:w1/2+4});
      boxen.push({x:p.cx,y:p.y0+20,halbBreite:w2/2+4});
    }
    ctx.restore();
    setzeFont(ctx,"400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif");
  }
  function zeichneZfBlase(u,x,y,nr,boxen){
    const L=zfLuecke(u), plan=((BA().plaene||{})[u.plan]||{}).label||"";
    const name=u.n.length>15?u.n.slice(0,14)+"…":u.n;
    const z1=(nr?nr+" · ":"")+name;
    const g=(u.startT||0)>rennT?{text:"Start in "+bahnZeitText(bahnSpanneAnzeige((u.startT||0)-rennT)),farbe:"#e0c46a"}
      :(L?zfLueckeText(L):{text:plan||"unterwegs",farbe:"#9aa7bb"});
    const flash=u.vizZzFlash&&rennT<u.vizZzFlash.bis?13:0;     // die Zwischenzeit-Tafel sitzt ueber dem Kopf: Blase ruecken
    ctx.save();
    ctx.textAlign="center";
    ctx.font="800 11.5px "+ZF_SCHRIFT; const w1=ctx.measureText(z1).width;
    ctx.font="700 10.5px "+ZF_SCHRIFT; const w2=ctx.measureText(g.text).width;
    const bw=Math.max(w1,w2)+20, bh=33, bx=Math.max(4,Math.min(W-bw-4,x-bw/2)), by=y-26-flash-bh;
    ctx.globalAlpha=0.92; ctx.fillStyle="rgba(10,12,18,.9)"; zfRundRechteck(bx,by,bw,bh,5); ctx.fill();
    ctx.strokeStyle="rgba(240,235,220,.45)"; ctx.lineWidth=1; ctx.stroke();
    ctx.fillStyle=bahnSeitenFarbe(u.seite); ctx.fillRect(bx+1,by+3,3,bh-6);
    ctx.beginPath(); ctx.moveTo(x-5,by+bh); ctx.lineTo(x+5,by+bh); ctx.lineTo(x,by+bh+6); ctx.closePath();
    ctx.fillStyle="rgba(10,12,18,.9)"; ctx.fill();
    ctx.globalAlpha=1;
    const cx=bx+bw/2+1;
    ctx.font="800 11.5px "+ZF_SCHRIFT; ctx.fillStyle=bahnSeitenFarbe(u.seite); ctx.fillText(z1,cx,by+14);
    ctx.font="700 10.5px "+ZF_SCHRIFT; ctx.fillStyle=g.farbe; ctx.fillText(g.text,cx,by+27);
    ctx.restore();
    boxen.push({x:bx+bw/2,y:by+12,halbBreite:bw/2+4});
    zfEtik.push({x0:bx,x1:bx+bw,y0:by,y1:by+bh+6});
  }
  function zeichneZfNummer(u,x,y,nr){
    if(!nr)return;
    ctx.save(); ctx.globalAlpha=0.86; ctx.textAlign="center";
    ctx.font="800 10px "+ZF_SCHRIFT; const t=String(nr), w=Math.max(16,ctx.measureText(t).width+8);
    ctx.fillStyle="rgba(10,12,18,.85)"; zfRundRechteck(x-w/2,y-38,w,15,3); ctx.fill();
    ctx.strokeStyle=bahnSeitenFarbe(u.seite); ctx.lineWidth=1.6; ctx.stroke();
    ctx.fillStyle="#f2f4f8"; ctx.fillText(t,x,y-27);
    ctx.restore();
  }
  // Klickflaechen des Profilstreifens, jedes Bild neu geschrieben (Muster: schachMiniRects).
  let zfBandPunkte=[];
  function zeichneZfProfilstreifen(){
    const A=BA(), cps=A.zwischenzeiten||[];
    const bx0=40, bx1=W-40, bw=bx1-bx0, yT=H-66, yB=H-19, hPx=28;
    let hMax=1; for(let i=0;i<=100;i++)hMax=Math.max(hMax,zfHoehe(i/100));
    const bandX=f=>bx0+Math.max(0,Math.min(1,f))*bw;
    const profY=f=>yB-zfHoehe(f)/hMax*hPx;
    ctx.save();
    ctx.fillStyle="rgba(8,10,14,.68)"; zfRundRechteck(bx0-20,yT-14,bw+40,yB-yT+31,7); ctx.fill();
    ctx.strokeStyle="rgba(240,235,220,.22)"; ctx.lineWidth=1; ctx.stroke();
    // Flaeche unter dem Profil
    ctx.beginPath(); ctx.moveTo(bx0,yB+2);
    for(let i=0;i<=120;i++)ctx.lineTo(bandX(i/120),profY(i/120));
    ctx.lineTo(bx1,yB+2); ctx.closePath(); ctx.fillStyle=zfPalette().profil; ctx.fill();
    // Ausschnitt, den die Kamera gerade zeigt
    const v=camView(), l=v.links/v.strecke, r=(v.links+v.viewW)/v.strecke;
    if(r-l<0.995){
      ctx.fillStyle="rgba(255,255,255,.09)"; ctx.fillRect(bandX(l),yT-4,bandX(r)-bandX(l),yB-yT+8);
      ctx.strokeStyle="rgba(255,255,255,.55)"; ctx.lineWidth=1; ctx.strokeRect(bandX(l)+.5,yT-3.5,bandX(r)-bandX(l)-1,yB-yT+7);
    }
    // Zwischenzeiten
    for(let ci=0;ci<cps.length;ci++){
      const x=bandX(cps[ci]); ctx.strokeStyle="rgba(242,215,90,.8)"; ctx.lineWidth=1.2;
      ctx.beginPath(); ctx.moveTo(x,yT+2); ctx.lineTo(x,yB+2); ctx.stroke();
      ctx.font="800 9px "+ZF_SCHRIFT; ctx.textAlign="center"; ctx.fillStyle="#f2d75a"; ctx.fillText("ZZ"+(ci+1),x,yT+2);
    }
    // Profillinie, nach Zonenart gefaerbt (dieselben Farben wie die Baender im Fokus-Panel)
    ctx.lineWidth=2.4; ctx.lineCap="round";
    for(let i=0;i<120;i++){
      const f0=i/120, f1=(i+1)/120, z=gelaendeAn((f0+f1)/2);
      ctx.strokeStyle=z?(z.art==="steigung"?"#e0956a":z.art==="abfahrt"?"#8fc3f5":"#f2d75a"):"#cfd8c0";
      ctx.beginPath(); ctx.moveTo(bandX(f0),profY(f0)); ctx.lineTo(bandX(f1),profY(f1)); ctx.stroke();
    }
    // Start und Ziel
    ctx.font="700 8px "+ZF_SCHRIFT; ctx.fillStyle="#97a1b3"; ctx.textAlign="left"; ctx.fillText("START",bx0-12,yB+13);
    ctx.textAlign="right"; ctx.fillText("ZIEL",bx1+12,yB+13);
    ctx.strokeStyle="#fff"; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(bx1,yT+1); ctx.lineTo(bx1,yB+2); ctx.stroke();
    // Laeufer: ein Punkt je Fahrer auf der Linie. Wartende (Rampe) und Eingelaufene zaehlt der Kopf oben.
    zfBandPunkte=[];
    const hs=bahnHotSeat(), gesetzt=[];
    let fokusPkt=null;
    const reihe=[...LAEUFER].sort((a,b)=>(a.id===bahnFokus)-(b.id===bahnFokus));     // der Fokus zuletzt, also obenauf
    for(const u of reihe){
      const fertig=u.fertig!=null, wartet=!fertig&&(u.startT||0)>rennT;
      if(wartet&&u.id!==bahnFokus)continue;
      if(fertig&&!(hs&&hs.u===u)&&u.id!==bahnFokus)continue;
      const f=fertig?1:(wartet?0:u.pos);
      const x=bandX(f); let y=profY(f);
      let k=0; for(const g of gesetzt)if(Math.abs(g.x-x)<6&&Math.abs(g.y-y)<6)k++;
      y-=Math.min(2,k)*5; gesetzt.push({x,y});
      const fokus=u.id===bahnFokus;
      ctx.beginPath(); ctx.arc(x,y,fokus?6.5:3.8,0,6.283);
      ctx.fillStyle=bahnSeitenFarbe(u.seite); ctx.fill();
      ctx.strokeStyle=fokus?"#ffffff":(hs&&hs.u===u?"#f2d75a":"rgba(8,10,14,.9)"); ctx.lineWidth=fokus?2:(hs&&hs.u===u?1.6:1); ctx.stroke();
      if(!fertig||fokus)zfBandPunkte.push({id:u.id,x,y});
      if(fokus)fokusPkt={x,y,u};
    }
    if(fokusPkt){
      const nr=zeitfahrenFokusReihe().findIndex(o=>o.id===fokusPkt.u.id)+1;
      const t=nr+" · "+(fokusPkt.u.n.length>15?fokusPkt.u.n.slice(0,14)+"…":fokusPkt.u.n);
      ctx.font="800 11px "+ZF_SCHRIFT; ctx.textAlign="center";
      const px=Math.max(bx0+ctx.measureText(t).width/2,Math.min(bx1-ctx.measureText(t).width/2,fokusPkt.x));
      ctx.lineWidth=3.4; ctx.strokeStyle="rgba(8,10,14,.9)"; ctx.strokeText(t,px,fokusPkt.y-11);
      ctx.fillStyle="#fff"; ctx.fillText(t,px,fokusPkt.y-11);
    }
    ctx.restore();
  }
  function zeichneZfKopf(){
    let nxt=null, rest=0, imZiel=0;
    for(const u of LAEUFER){
      if(u.fertig!=null){ imZiel++; continue; }
      if((u.startT||0)>rennT){ rest++; if(!nxt||(u.startT||0)<(nxt.startT||0))nxt=u; }
    }
    ctx.save(); ctx.textAlign="left"; ctx.textBaseline="alphabetic";
    // links: Rampenuhr + Zielzaehler
    const teile=[];
    if(nxt)teile.push(["NÄCHSTER","#97a1b3"],[nxt.n.length>13?nxt.n.slice(0,12)+"…":nxt.n,bahnSeitenFarbe(nxt.seite)],
      [bahnZeitText(bahnSpanneAnzeige(Math.max(0,(nxt.startT||0)-rennT))),"#ff8a7a"],[rest+" warten","#97a1b3"]);
    else if(imZiel<LAEUFER.length)teile.push(["ALLE UNTERWEGS","#97a1b3"]);
    if(imZiel>0)teile.push(["✓ "+imZiel+"/"+LAEUFER.length+" im Ziel","#7fe0a0"]);
    // y=76: die Teamkarten und die Anzeigetafel liegen als HTML ueber dem oberen Rand der Leinwand (bis rund y=70).
    const ky=76;
    ctx.font="800 11.5px "+ZF_SCHRIFT;
    let w=16; for(const t of teile)w+=ctx.measureText(t[0]).width+11;
    // IN DER BILDMITTE (29.11., Abgleich Arena-HUD Punkt 9): Rampenuhr und Hot Seat stehen nebeneinander mittig oben, nicht
    // mehr in den Ecken -- dort liegen in der Spieltags-Arena die Spielerkarten (Overlay) darueber. Reine Anzeige.
    const hs=bahnHotSeat();
    const hsT=hs?["HOT SEAT",(hs.u.n.length>13?hs.u.n.slice(0,12)+"…":hs.u.n),fmtZielzeit(hs.zeit)]:null;
    const tw=hsT?hsT.reduce((a,t)=>a+ctx.measureText(t).width,0)+40:0;
    const x0=Math.max(10,W/2-(w+(hsT?12+tw:0))/2);
    ctx.fillStyle="rgba(10,12,18,.84)"; zfRundRechteck(x0,ky,w,24,6); ctx.fill();
    ctx.strokeStyle="rgba(240,235,220,.28)"; ctx.lineWidth=1; ctx.stroke();
    let x=x0+8; for(const t of teile){ ctx.fillStyle=t[1]; ctx.fillText(t[0],x,ky+16); x+=ctx.measureText(t[0]).width+11; }
    // daneben: Hot Seat
    if(hsT){
      const [t1,t2,t3]=hsT;
      const w1=ctx.measureText(t1).width, w2=ctx.measureText(t2).width;
      const hx=x0+w+12;
      ctx.fillStyle="rgba(10,12,18,.84)"; zfRundRechteck(hx,ky,tw,24,6); ctx.fill();
      ctx.strokeStyle="rgba(242,215,90,.5)"; ctx.stroke();
      let rx=hx+10; ctx.fillStyle="#f2d75a"; ctx.fillText(t1,rx,ky+16);
      rx+=w1+10; ctx.fillStyle=bahnSeitenFarbe(hs.u.seite); ctx.fillText(t2,rx,ky+16);
      rx+=w2+10; ctx.fillStyle="#f2f4f8"; ctx.fillText(t3,rx,ky+16);
    }
    ctx.restore();
  }

  // Die ganze Szene: Himmel + Panorama-Parallaxe, hinter der Strasse eine Wiese mit Baeumen, die Strasse
  // als Band ueber dem Huegel, darunter Grasnarbe und Erdschichten, Zonenmarkierungen, Leitpfosten,
  // Warnschilder, Startpodest, Zwischenzeit-Tore und Ziel. Ersetzt in der Seitenansicht den ganzen
  // bodenSpurtGerade()-Hintergrund.
  function zfSeitenBild(zonen){
    const v=camView(), zm=cam.zoom, basis=zfBasisY(), L=camRandL();
    // LANGE STRECKE (28.11.): F = Streckenfaktor, bz = Bildzoom. Alles, was an der Strecke verankert ist (Baeume, Leitpfosten,
    // Mittellinie, Curbs, Pfeile), steht je Meter so dicht wie vorher, also je Streckenanteil F-mal dichter; Hoehen mit bz.
    const F=zfStreckeF(), bz=zm/F;
    const posAt=sx=>((sx-L)/zm+v.links)/v.strecke;
    const sxAt=pos=>L+(pos*v.strecke-v.links)*zm;
    const mitte=pos=>basis-zfHoehe(pos)*bz;
    const P=zfPalette();
    // 1. Himmel und Panorama
    const hi=ctx.createLinearGradient(0,0,0,basis);
    hi.addColorStop(0,P.himmel[0]);hi.addColorStop(1,P.himmel[1]);
    ctx.fillStyle=hi;ctx.fillRect(0,0,W,H);
    const e=zfEbenen();
    if(e)zfPanorama(e,basis);
    // 2. Kontur der Strassenmitte, alle 8 px
    const pts=[];
    for(let sx=-8;sx<=W+8;sx+=8)pts.push([sx,mitte(posAt(sx))]);
    const flaeche=(f0,f1,fill)=>{
      ctx.beginPath();
      for(let i=0;i<pts.length;i++){const p=pts[i];if(i)ctx.lineTo(p[0],p[1]+f0);else ctx.moveTo(p[0],p[1]+f0);}
      for(let i=pts.length-1;i>=0;i--)ctx.lineTo(pts[i][0],f1==null?H+4:pts[i][1]+f1);
      ctx.closePath();ctx.fillStyle=fill;ctx.fill();
    };
    const linie=(off,col,breite)=>{
      ctx.beginPath();
      for(let i=0;i<pts.length;i++){const p=pts[i];if(i)ctx.lineTo(p[0],p[1]+off);else ctx.moveTo(p[0],p[1]+off);}
      ctx.strokeStyle=col;ctx.lineWidth=breite;ctx.stroke();
    };
    // 3. Ferne Wiese (nur halb so huegelig wie die Strasse: Tiefe) und Baeume darauf
    ctx.beginPath();
    for(let i=0;i<pts.length;i++){const p=pts[i],y=basis-(basis-p[1])*0.55-46;if(i)ctx.lineTo(p[0],y);else ctx.moveTo(p[0],y);}
    ctx.lineTo(W+8,H+4);ctx.lineTo(-8,H+4);ctx.closePath();
    const fw=ctx.createLinearGradient(0,basis-120,0,basis);
    fw.addColorStop(0,P.fern[0]);fw.addColorStop(1,P.fern[1]);
    ctx.fillStyle=fw;ctx.fill();
    // Baeume, an der Strecke verankert (alle 0,017 der Strecke, Groesse und Versatz aus dem Index)
    for(let i=Math.floor(posAt(-30)/(0.017/F));;i++){
      const p=i*0.017/F, sx=sxAt(p); if(sx>W+30)break; if(sx<-30)continue;
      const hsh=((i*2654435761)>>>0)%97, r=5+(hsh%5), yb=basis-(basis-mitte(p))*0.55-46+8+(hsh%7);
      zfBaum(P.baum,sx,yb,r,hsh);
    }
    // 4. Grasstreifen hinter der Strasse (oberhalb des Bandes), dann Strasse, Narbe, Erde
    flaeche(-ZF_BAND_OBEN-14,-ZF_BAND_OBEN+2,P.gras);
    linie(-ZF_BAND_OBEN-14,P.grasLicht,2);
    // Erde unter der Strasse (vor dem Band, damit das Band sauber obenauf liegt)
    const erde=ctx.createLinearGradient(0,basis,0,H);
    erde.addColorStop(0,P.erde[0]);erde.addColorStop(1,P.erde[1]);
    flaeche(ZF_BAND_UNTEN+7,null,erde);
    for(const [o,a] of [[18,.40],[40,.34],[66,.30],[96,.26]]){
      linie(ZF_BAND_UNTEN+7+o,"rgba("+P.erdLinie+","+a+")",2.4);
      linie(ZF_BAND_UNTEN+7+o+3,"rgba("+P.erdLicht+","+(a*0.45)+")",1);
    }
    flaeche(ZF_BAND_UNTEN,ZF_BAND_UNTEN+8,P.narbe);
    linie(ZF_BAND_UNTEN+1,P.narbeLicht,1.5);
    // Strassenband
    ctx.beginPath();
    for(let i=0;i<pts.length;i++){const p=pts[i];if(i)ctx.lineTo(p[0],p[1]-ZF_BAND_OBEN);else ctx.moveTo(p[0],p[1]-ZF_BAND_OBEN);}
    for(let i=pts.length-1;i>=0;i--)ctx.lineTo(pts[i][0],pts[i][1]+ZF_BAND_UNTEN);
    ctx.closePath();
    const as=ctx.createLinearGradient(0,basis-ZF_BAND_OBEN-90,0,basis+ZF_BAND_UNTEN);
    as.addColorStop(0,P.asphalt[0]);as.addColorStop(1,P.asphalt[1]);
    ctx.fillStyle=as;ctx.fill();
    ctx.lineJoin="round";ctx.lineCap="butt";
    linie(-ZF_BAND_OBEN+2,P.rand,1.6);
    linie(ZF_BAND_UNTEN-2,P.rand,1.6);
    // gestrichelte Mittellinie, an der Strecke verankert (alle 26 px der Strecke ein 14-px-Strich)
    ctx.beginPath();
    for(let i=Math.floor(((-30-L)/zm+v.links)/(26/F));;i++){
      const wx=i*26/F, sx=sxAt(wx/v.strecke); if(sx>W+30)break;
      const y0=mitte(wx/v.strecke)+5, y1=mitte((wx+14/F)/v.strecke)+5;
      ctx.moveTo(sx,y0);ctx.lineTo(sx+14*bz,y1);
    }
    ctx.strokeStyle=P.mitte;ctx.lineWidth=2.2;ctx.stroke();
    // 5. Zonenmarkierungen AUF dem Asphalt (flach, perspektivisch gestaucht)
    const namen=LAEUFER.map(u=>String(u.n||"").split(" ")[0].toUpperCase()).filter(n=>n&&n.length<=10);
    const worte=ZF_PAROLEN.concat(namen);
    zonen.forEach((z,zi)=>{
      const x0=sxAt(z.von), x1=sxAt(z.bis);
      if(x1<-60||x0>W+60)return;
      if(z.art==="steigung"){
        ctx.font="900 20px 'Arial Black',Impact,'Helvetica Neue',Arial,sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";
        ctx.fillStyle="rgba(244,241,232,.34)";
        const n=Math.max(1,Math.floor((x1-x0)/200)), sch=(z.bis-z.von)/n;
        for(let k=0;k<n;k++){
          const p=z.von+sch*(k+0.5), sx=sxAt(p); if(sx<-120||sx>W+120)continue;
          const wort=worte[(zi*5+k*3)%worte.length];
          ctx.save();ctx.translate(sx,mitte(p)+5);ctx.rotate(zfWinkel(p));ctx.scale(1,0.5);
          ctx.fillText(wort,0,0);ctx.restore();
        }
        ctx.textBaseline="alphabetic";
      } else if(z.art==="abfahrt"){
        ctx.strokeStyle="rgba(244,241,232,.40)";ctx.lineWidth=3.4;ctx.lineJoin="miter";
        const sch=0.02/F, n=Math.max(1,Math.ceil((z.bis-z.von)/sch));
        for(let k=0;k<n;k++){
          const p=z.von+sch*(k+0.5), sx=sxAt(p); if(sx<-20||sx>W+20)continue;
          ctx.save();ctx.translate(sx,mitte(p)+5);ctx.rotate(zfWinkel(p));ctx.scale(1,0.5);
          ctx.beginPath();ctx.moveTo(-7,-12);ctx.lineTo(5,0);ctx.lineTo(-7,12);ctx.stroke();
          ctx.restore();
        }
      } else {
        // Kurve: rot-weisse Curbs an beiden Bandraendern (die Zone ist eben, also genuegt fillRect)
        const sb=12*bz, i0=Math.floor((Math.max(x0,-sb)-x0)/sb), yT=mitte((z.von+z.bis)/2);
        for(let i=i0,sx=x0+i0*sb;sx<Math.min(x1,W+sb);i++,sx+=sb){
          ctx.fillStyle=i%2?"rgba(244,241,232,.9)":"rgba(192,57,43,.9)";
          ctx.fillRect(sx,yT-ZF_BAND_OBEN,Math.min(sb,x1-sx),5);ctx.fillRect(sx,yT+ZF_BAND_UNTEN-5,Math.min(sb,x1-sx),5);
        }
      }
    });
    // 6. Leitpfosten oben am Band, Warnschilder je Zonenbeginn
    for(let k=0, schritt=0.025/F; k*schritt<=1.0001; k++){
      const p=k*schritt;
      const sx=Math.round(sxAt(p)); if(sx<-4||sx>W+4)continue;
      const fy=Math.round(mitte(p)-ZF_BAND_OBEN-1);
      ctx.fillStyle="#f4f1e8";ctx.fillRect(sx-1,fy-11,3,11);
      ctx.fillStyle="#1a1a1a";ctx.fillRect(sx-1,fy-8,3,3);
    }
    for(const z of zonen){
      const sx=sxAt(z.von)+10; if(sx<-20||sx>W+20)continue;
      zfSchild(sx,Math.round(mitte(z.von)-ZF_BAND_OBEN-1),z.art);
    }
    // 7. Tore (Zwischenzeiten, Ziel) und Startpodest
    const tor=(pos,text,farbe,schach)=>{
      const sx=sxAt(pos); if(sx<-40||sx>W+40)return;
      const yo=mitte(pos)-ZF_BAND_OBEN, hoeh=78;
      // Strichmarke quer ueber das Band
      ctx.fillStyle=schach?"#f4f1e8":"rgba(244,241,232,.55)";
      ctx.beginPath();ctx.moveTo(sx-3,yo+2);ctx.lineTo(sx+3,yo+2);ctx.lineTo(sx+3,yo+ZF_BAND_OBEN+ZF_BAND_UNTEN-2);ctx.lineTo(sx-3,yo+ZF_BAND_OBEN+ZF_BAND_UNTEN-2);ctx.closePath();ctx.fill();
      if(schach){ctx.fillStyle="#1a1a1a";for(let k=0;k<9;k++)ctx.fillRect(sx-3+((k%2)?3:0),yo+2+k*5.3,3,5.3);}
      // Gerueststuetzen (vorn und hinten, Seitenansicht) und Schild darueber
      ctx.fillStyle="#d9d5c8";ctx.fillRect(sx-2,yo-hoeh,4,hoeh+6);ctx.fillRect(sx+12,yo-hoeh+10,3,hoeh-4);
      ctx.fillStyle=farbe;ctx.fillRect(sx-4,yo-hoeh-14,34,16);
      ctx.fillStyle="rgba(8,10,14,.55)";ctx.fillRect(sx-4,yo-hoeh+2,34,2);
      ctx.font="800 10px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.textAlign="center";
      ctx.fillStyle="#fff";ctx.fillText(text,sx+13,yo-hoeh-2);
    };
    for(const [i,zp] of (BA().zwischenzeiten||[]).entries())tor(zp,"ZZ "+(i+1),"#c98a1d",false);
    tor(1,"ZIEL","#2a2f3a",true);
    zfStartPodest(sxAt,mitte);
    ctx.textAlign="center";
  }
  // Startpodest links vom Start: rotes Podest mit Rampe, START-Schild und die Uhr des naechsten Starters.
  function zfStartPodest(sxAt,mitte){
    const x0=sxAt(0); if(x0<-60)return;
    const yD=mitte(0)+5-ZF_RAMPE_H;          // Oberkante Podest = Fusslinie der Wartenden
    const breite=ZF_RAND_L-26;
    ctx.fillStyle="#3a2a24";ctx.fillRect(x0-breite,yD+8,breite-6,ZF_RAMPE_H+ZF_BAND_UNTEN-6);   // Unterbau
    ctx.fillStyle="#b53a30";ctx.fillRect(x0-breite,yD,breite-6,9);                                // Podestflaeche
    ctx.fillStyle="#d8574a";ctx.fillRect(x0-breite,yD,breite-6,2);
    ctx.fillStyle="#7e2a24";                                                                      // Rampe zur Strasse
    ctx.beginPath();ctx.moveTo(x0-6,yD);ctx.lineTo(x0+24,yD+ZF_RAMPE_H);ctx.lineTo(x0-6,yD+ZF_RAMPE_H);ctx.closePath();ctx.fill();
    ctx.fillStyle="#c9453a";
    ctx.beginPath();ctx.moveTo(x0-6,yD);ctx.lineTo(x0+24,yD+ZF_RAMPE_H);ctx.lineTo(x0+24,yD+ZF_RAMPE_H-2);ctx.lineTo(x0-6,yD-2);ctx.closePath();ctx.fill();
    // Dach/Schild
    const hs=64;
    ctx.fillStyle="#e8e5da";ctx.fillRect(x0-breite+2,yD-hs,3,hs);ctx.fillRect(x0-14,yD-hs,3,hs);
    ctx.fillStyle="#b53a30";ctx.fillRect(x0-breite-2,yD-hs-14,breite+2,16);
    ctx.fillStyle="#8a2a24";ctx.fillRect(x0-breite-2,yD-hs+1,breite+2,2);
    ctx.font="800 12px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.textAlign="center";
    ctx.fillStyle="#fff";ctx.fillText("START",x0-breite/2-3,yD-hs-1);
    // Die Uhr des naechsten Starters steht NICHT mehr hier im Bild (Rework 16.11.): mit der Folgekamera liegt die
    // Rampe meist ausserhalb des Ausschnitts, die Anzeige sitzt deshalb fest oben links (zeichneZfKopf).
  }
  function bodenZeitfahren(){
    // SEITENANSICHT (Task #155, s. Kopfkommentar zfSeite): ersetzt den GANZEN Hintergrund.
    if(zfSeite()&&BA().gelaende&&BA().gelaende.length){ zfSeitenBild(BA().gelaende); return; }
    // KULISSE (Kulissen-Integration Batch 8, 08.11., s. scripts/baue-kulisse-zeitfahren.py): kommt
    // ueber bodenSpurtGerade() -> kulisseZeichnen(), kein eigener Aufruf noetig. Sie bringt nur das
    // Panorama der Streckenkarte (Kopfstreifen) und deren Asphalt (Bahnband) mit, NICHT das in die
    // PixelLab-Szene eingebrannte Demo-Profil -- sichtbar bleibt allein das Profil aus `gelaende`
    // (Schicht 1 und 2 unten, beide unveraendert). Reine Anzeige.
    bodenSpurtGerade();
    const zonen=BA().gelaende; if(!zonen||!zonen.length)return;
    // STRECKENBILD STATT FARBBAENDERN (Kulissen-Rework 10.11., s. zfStreckenbild unten): liegt eine
    // Kulisse unter dem Rennen, zeichnet der Motor die Zonen als Strassenbild der Tour (Parolen,
    // Pfeile, Curbs, Warnschilder, Leitpfosten) und das Panorama als Parallaxe aus den echten
    // PixelLab-Ebenen. Ohne Kulisse (Headless-Runner, Bild fehlt) bleibt der alte Weg darunter
    // Wort fuer Wort stehen.
    if(kulisseSichtbar())return zfStreckenbild(zonen);
    const oben=bahnOben(), unten=H*0.94;
    // ---- Schicht 1: Terrain-Toenung + Schraffur, Zone fuer Zone ueber der fertigen Bahn.
    for(const z of zonen){
      const x0=camX(z.von), x1=camX(z.bis);
      if(x1<-40||x0>W+40)continue;              // ausserhalb des Bildausschnitts
      const steig=z.art==="steigung", ab=z.art==="abfahrt";
      ctx.save();
      ctx.beginPath();ctx.rect(x0,oben,Math.max(1,x1-x0),unten-oben);ctx.clip();
      ctx.fillStyle=steig?"rgba(184,90,46,.22)":ab?"rgba(72,142,224,.20)":"rgba(242,215,90,.16)";
      ctx.fillRect(x0,oben,x1-x0,unten-oben);
      ctx.strokeStyle=steig?"rgba(255,200,150,.32)":ab?"rgba(190,225,255,.34)":"rgba(255,240,180,.30)";
      ctx.lineWidth=1.4;
      if(steig||ab){
        // Schraeglinien: bei Steigung von unten-links nach oben-rechts (Anstieg), bei
        // Abfahrt von oben-links nach unten-rechts (Gefaelle) — die Richtung selbst traegt
        // die Aussage, unabhaengig von der Farbe.
        for(let hx=x0-40;hx<x1+40;hx+=12){
          ctx.beginPath();
          if(steig){ctx.moveTo(hx,unten);ctx.lineTo(hx+40,oben);}
          else{ctx.moveTo(hx,oben);ctx.lineTo(hx+40,unten);}
          ctx.stroke();
        }
      } else {
        // Kurve: Kreuzschraffur statt gerichteter Linien, weil eine Kurve keine Steigung
        // hat — dieselbe „technisch, nicht bergig"-Aussage wie `gelaendeFaktor()` fuer
        // `art==="kurve"` trifft (WENDIGKEIT statt ENDTEMPO/Bergfaehigkeit).
        for(let hx=x0-16;hx<x1+16;hx+=16){
          ctx.beginPath();ctx.moveTo(hx,oben);ctx.lineTo(hx+16,unten);ctx.stroke();
          ctx.beginPath();ctx.moveTo(hx+16,oben);ctx.lineTo(hx,unten);ctx.stroke();
        }
      }
      ctx.restore();
      // Glyphe als dritte, formbasierte Kodierung (s. Kopfkommentar).
      const mx=(Math.max(x0,-20)+Math.min(x1,W+20))/2;
      ctx.font="700 13px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.textAlign="center";
      ctx.lineWidth=2.5; ctx.strokeStyle="rgba(8,10,14,.8)";
      const glyph=steig?"▲":ab?"▼":"S";
      ctx.strokeText(glyph,mx,oben+17);
      ctx.fillStyle=steig?"#e0956a":ab?"#8fc3f5":"#f2d75a";
      ctx.fillText(glyph,mx,oben+17);
    }
    // ---- Schicht 2: Hoehensilhouette. Steigung addiert ZF_HUEGEL_PX, die naechste Abfahrt
    // zieht dieselbe Menge wieder ab (geklemmt bei 0, falls die Streckenfuehrung sich je
    // aendert und zwei Abfahrten aufeinanderfolgen); Kurven aendern die Hoehe nicht.
    let h=0; const pts=[[0,0]];
    for(const z of zonen){
      pts.push([z.von,h]);
      if(z.art==="steigung")h+=ZF_HUEGEL_PX; else if(z.art==="abfahrt")h=Math.max(0,h-ZF_HUEGEL_PX);
      pts.push([z.bis,h]);
    }
    pts.push([1,h]);
    ctx.save();
    ctx.beginPath();ctx.rect(0,0,W,oben);ctx.clip();   // der Huegel waechst NUR ueber die Bahn, nie hinein
    ctx.beginPath();
    ctx.moveTo(camX(pts[0][0]),oben);
    for(const p of pts)ctx.lineTo(camX(p[0]),oben-p[1]);
    ctx.lineTo(camX(pts[pts.length-1][0]),oben);
    ctx.closePath();
    const hg=ctx.createLinearGradient(0,oben,0,oben-ZF_HUEGEL_PX*2.2);
    hg.addColorStop(0,"rgba(58,74,42,.85)");hg.addColorStop(0.55,"rgba(94,74,46,.82)");
    hg.addColorStop(1,"rgba(150,120,86,.78)");
    ctx.fillStyle=hg;ctx.fill();
    ctx.strokeStyle="rgba(230,220,190,.55)";ctx.lineWidth=2;
    ctx.beginPath();
    ctx.moveTo(camX(pts[0][0]),oben-pts[0][1]);
    for(const p of pts)ctx.lineTo(camX(p[0]),oben-p[1]);
    ctx.stroke();
    ctx.restore();
  }

  // ================== ZEITFAHREN: STRECKENBILD STATT FARBBAENDERN (Kulissen-Rework 10.11.) ====
  // Chris, 10.11., nach einem Screenshot: "was ist das ingame für ein time trial? dachte da sind
  // schon überall die neuen assets und dass es gut aussieht? aber das ist auch trash wie spurt".
  // Befund (docs/design/zeitfahren-kulissen-rework-10-11.md): die PixelLab-Streckenkarten liegen
  // seit der Asset-Runde vollstaendig vor (public/szenen/time-trial/<karte>/assets: far/mid/course/
  // front, je 4000 px breit), der Motor nutzte davon aber nur einen 58 px hohen, STARREN Ausschnitt
  // (baue-kulisse-zeitfahren.py) -- und legte ueber den Asphalt die alten, lauten Zonenbaender mit
  // Schraffur und ▲/▼/S-Glyphen. Was das Bild beherrschte, war also die Fallback-Grafik, nicht die
  // Kulisse.
  //
  // Jetzt, NUR wenn eine Kulisse sichtbar ist (sonst der alte Weg oben, bit-identisch):
  //  1. PANORAMA ALS PARALLAXE aus den echten Ebenen `far` und `mid` der gewaehlten Karte: beide
  //     wandern mit der Kamera (0,12 bzw. 0,30 ihrer Fahrt), gespiegelt gekachelt ab x=1000 (links
  //     davon traegt jede Karte ein Startbild mit harter Kante, s. ZF_PANORAMA_X0 im Builder).
  //  2. HOEHENPROFIL ALS STRASSE: dieselbe Kontur aus `gelaende` wie oben (ZF_HUEGEL_PX), jetzt als
  //     Wiesenhuegel mit Asphaltband und Mittelstrich statt brauner Flaeche.
  //  3. ZONEN ALS STRASSENBILD statt Farbband + Schraffur + Glyphe: Steigung = auf den Asphalt
  //     gemalte Fan-Parolen wie an jedem Tour-Anstieg (ALLEZ/HOPP/… und die Namen der Fahrer),
  //     Abfahrt = gemalte Richtungspfeile, Kurve = rot-weisse Curbs an beiden Bahnraendern. Dazu je
  //     Zonenbeginn ein Warnschild am Strassenrand (Dreieck mit Rampe bzw. Richtungstafel) und
  //     Leitpfosten entlang der Bahn. Die Toenung bleibt als leise dritte Kodierung (Farbe + Muster
  //     + Schildform), damit die Zonen auch ohne Farbunterscheidung lesbar sind.
  // Reine Anzeige: liest `BA().gelaende`, `LAEUFER[].n`, camX/camView -- kein rr(), kein Schreiben
  // in den Rennzustand. Laden die Ebenen (noch) nicht, bleibt der Kopfstreifen der Kulisse stehen.
  //
  // Horizont je Karte: erste Zeile, ab der `mid` dicht wird (dieselbe Regel wie `dicht` in
  // scripts/baue-kulisse-zeitfahren.py), nachgemessen am 10.11.
  const ZF_PANO_HORIZONT={standard:199,"bergzeitfahren-alpen":476,"etappe-pass":372,"abfahrt-kamm":373,
    "etappe-kueste":221,"flachsprint-kueste":215,"etappe-mittelgebirge":199,"huegel-weinberge":202,
    "etappe-strade-bianche":205,"etappe-vulkan":281,"wueste-hitze":211};
  const ZF_PANO_X0=1000, ZF_PANO_UNTER=30, ZF_PANO_SKALA=0.24;
  const ZF_PAROLEN=["ALLEZ","HOPP","VAMOS","FORZA","ALLEZ ALLEZ","GO GO","HOPP HOPP"];
  // PALETTE JE KARTE (Folgerunde 16.11., Z1): die Seitenansicht malte auf JEDER Karte Wiese, Gras und braune Erde -- auch in
  // Wueste, Kueste oder am Vulkan. Jetzt zieht zfSeitenBild() Himmel (nur sichtbar, solange das Panorama nicht geladen ist),
  // ferne Huegel, Baumschlag, Grasstreifen, Narbe, Erde und Asphalt aus dieser Tabelle, Schluessel = Kulissen-Id. Die Farben
  // sind KEINE neuen Bild-Assets, sondern aus den vorhandenen Karten abgelesen: Himmel aus dem Kopf des Kulissenbildes, Boden
  // aus dessen unterem Rand und der dichten Zeile der Ebene `mid` (Messung 16.11.: Wueste #e99b45/#e4ac5e, Kueste #f7d797/
  // #b5ad63, Weinberge #dfab45, Strade Bianche #dec06d, Vulkan #291f3c/#5b5259, Alpen #2a5b51). `standard` ist die bisherige
  // Wiese, Wort fuer Wort -- ohne Eintrag (neue Karte) gilt sie auch. stil: laub | nadel | palme | kaktus | zypresse | reben | kahl.
  // rand/mitte: Farbe der Randlinien und der Mittelstriche auf dem Band (Strade Bianche: heller Schotter, dort sonst unsichtbar).
  const ZF_PAL_STANDARD={himmel:["#8fd3f4","#dcefef"],fern:["#79b25a","#5b9446"],
    baum:{stil:"laub",a:"#2f6e34",b:"#3c7d3a",stamm:"#3b2a1c",licht:"rgba(190,230,150,.35)"},
    gras:"#4f8a3c",grasLicht:"rgba(160,210,110,.8)",narbe:"#3f7a35",narbeLicht:"rgba(150,205,100,.7)",
    erde:["#7a5636","#3c2a1c"],erdLinie:"26,16,8",erdLicht:"190,150,100",asphalt:["#5b5f68","#464952"],
    rand:"rgba(244,241,232,.9)",mitte:"rgba(244,241,232,.75)",profil:"rgba(120,160,104,.26)"};
  const ZF_PALETTE={
    "standard":ZF_PAL_STANDARD,
    "bergzeitfahren-alpen":{himmel:["#54a8e3","#bfdcf2"],fern:["#5d8f6e","#3f7457"],
      baum:{stil:"nadel",a:"#1f4a3a",b:"#2a5b51",stamm:"#3b2a1c",licht:"rgba(170,215,190,.28)"},
      gras:"#4a8048",grasLicht:"rgba(150,200,120,.8)",narbe:"#3b6e3c",narbeLicht:"rgba(140,195,110,.7)",
      erde:["#6d655e","#2e2a28"],erdLinie:"20,18,18",erdLicht:"175,170,165",asphalt:["#585c66","#434650"],
      rand:ZF_PAL_STANDARD.rand,mitte:ZF_PAL_STANDARD.mitte,profil:"rgba(110,150,130,.26)"},
    "etappe-pass":{himmel:["#96d7fb","#d9ecf6"],fern:["#6b8a6a","#4d6e55"],
      baum:{stil:"nadel",a:"#22483a",b:"#2a5b51",stamm:"#3b2a1c",licht:"rgba(170,215,190,.28)"},
      gras:"#5a7f4a",grasLicht:"rgba(170,205,125,.8)",narbe:"#486f3e",narbeLicht:"rgba(150,195,110,.7)",
      erde:["#7a6c5e","#30291f"],erdLinie:"24,18,12",erdLicht:"185,170,150",asphalt:["#5a5d65","#44474f"],
      rand:ZF_PAL_STANDARD.rand,mitte:ZF_PAL_STANDARD.mitte,profil:"rgba(125,150,120,.26)"},
    "abfahrt-kamm":{himmel:["#90e1e7","#cfeef0"],fern:["#5a8268","#40665a"],
      baum:{stil:"nadel",a:"#27493f",b:"#2d4850",stamm:"#3b2a1c",licht:"rgba(170,215,200,.28)"},
      gras:"#5a8a48",grasLicht:"rgba(165,210,125,.8)",narbe:"#467a3c",narbeLicht:"rgba(150,200,115,.7)",
      erde:["#6e6b62","#2c2b28"],erdLinie:"20,20,18",erdLicht:"175,172,160",asphalt:["#585c66","#434650"],
      rand:ZF_PAL_STANDARD.rand,mitte:ZF_PAL_STANDARD.mitte,profil:"rgba(115,155,135,.26)"},
    "etappe-kueste":{himmel:["#4fcffb","#bfeefb"],fern:["#b7bd6a","#9aa856"],
      baum:{stil:"palme",a:"#2f8a4a",b:"#58b05a",stamm:"#7a5a3a",licht:"rgba(220,245,170,.3)"},
      gras:"#a3b05a",grasLicht:"rgba(225,232,150,.8)",narbe:"#c8b878",narbeLicht:"rgba(248,232,172,.8)",
      erde:["#c9a46a","#7a5a34"],erdLinie:"60,40,18",erdLicht:"232,202,142",asphalt:["#62656d","#4a4d55"],
      rand:ZF_PAL_STANDARD.rand,mitte:ZF_PAL_STANDARD.mitte,profil:"rgba(214,190,120,.30)"},
    "flachsprint-kueste":{himmel:["#b2e8fb","#e2f4f8"],fern:["#a7b872","#8aa35c"],
      baum:{stil:"palme",a:"#3a8c48",b:"#62b058",stamm:"#7a5a3a",licht:"rgba(220,245,170,.3)"},
      gras:"#9ab45c",grasLicht:"rgba(220,235,150,.8)",narbe:"#b5b36a",narbeLicht:"rgba(240,230,168,.8)",
      erde:["#b99a62","#6e5530"],erdLinie:"56,38,16",erdLicht:"225,198,140",asphalt:["#62656d","#4a4d55"],
      rand:ZF_PAL_STANDARD.rand,mitte:ZF_PAL_STANDARD.mitte,profil:"rgba(200,190,120,.28)"},
    "etappe-mittelgebirge":{himmel:["#cdf8eb","#e8f4ee"],fern:["#7aa862","#5a8a4e"],
      baum:{stil:"laub",a:"#35693a",b:"#47804a",stamm:"#3b2a1c",licht:"rgba(190,230,150,.35)"},
      gras:"#5a8c42",grasLicht:"rgba(165,212,115,.8)",narbe:"#477c3a",narbeLicht:"rgba(150,205,105,.7)",
      erde:["#7a5a3a","#3a2a1c"],erdLinie:"26,16,8",erdLicht:"190,150,100",asphalt:ZF_PAL_STANDARD.asphalt,
      rand:ZF_PAL_STANDARD.rand,mitte:ZF_PAL_STANDARD.mitte,profil:"rgba(125,160,105,.26)"},
    "huegel-weinberge":{himmel:["#abc7e8","#e8eef0"],fern:["#b7b45a","#8f9a44"],
      baum:{stil:"reben",a:"#6f8a2e",b:"#8aa23c",stamm:"#5a4128",licht:"rgba(225,235,150,.32)"},
      gras:"#8a9c3e",grasLicht:"rgba(205,222,130,.8)",narbe:"#6f8a34",narbeLicht:"rgba(190,215,115,.7)",
      erde:["#9a6e3a","#4a3018"],erdLinie:"40,24,8",erdLicht:"215,170,105",asphalt:ZF_PAL_STANDARD.asphalt,
      rand:ZF_PAL_STANDARD.rand,mitte:ZF_PAL_STANDARD.mitte,profil:"rgba(190,175,90,.28)"},
    "etappe-strade-bianche":{himmel:["#abc7e8","#eadfc8"],fern:["#cdb86c","#b3a05a"],
      baum:{stil:"zypresse",a:"#2c4a2c",b:"#3a5c34",stamm:"#3b2a1c",licht:"rgba(190,215,150,.28)"},
      gras:"#c4b062",grasLicht:"rgba(242,228,155,.8)",narbe:"#a89654",narbeLicht:"rgba(235,220,150,.75)",
      erde:["#cdbf9a","#7c6a48"],erdLinie:"70,56,30",erdLicht:"242,232,205",asphalt:["#8d8672","#756e5c"],
      rand:"rgba(250,246,232,.92)",mitte:"rgba(250,246,232,.7)",profil:"rgba(205,185,110,.30)"},
    "etappe-vulkan":{himmel:["#7d537a","#c0707a"],fern:["#3b2e3e","#2a2030"],
      baum:{stil:"kahl",a:"#1c1418",b:"#2a1c20",stamm:"#1c1418",licht:"rgba(230,120,70,.28)"},
      gras:"#4a4048",grasLicht:"rgba(205,120,90,.7)",narbe:"#3a3036",narbeLicht:"rgba(225,110,70,.6)",
      erde:["#3a3036","#15101a"],erdLinie:"8,4,10",erdLicht:"150,90,80",asphalt:["#46444c","#33323a"],
      rand:ZF_PAL_STANDARD.rand,mitte:ZF_PAL_STANDARD.mitte,profil:"rgba(200,110,80,.26)"},
    "wueste-hitze":{himmel:["#f9fdcf","#f1dfb9"],fern:["#e0a85a","#c98a40"],
      baum:{stil:"kaktus",a:"#4f7a3c",b:"#6a9a4c",stamm:"#3f6230",licht:"rgba(200,235,150,.3)"},
      gras:"#d9a458",grasLicht:"rgba(250,222,150,.85)",narbe:"#e4b868",narbeLicht:"rgba(255,235,175,.8)",
      erde:["#c68a4a","#6a4524"],erdLinie:"70,40,16",erdLicht:"242,202,142",asphalt:["#66625c","#4e4b47"],
      rand:ZF_PAL_STANDARD.rand,mitte:ZF_PAL_STANDARD.mitte,profil:"rgba(230,170,90,.28)"}
  };
  const zfPalette=()=>ZF_PALETTE[kulisseAktiv&&kulisseAktiv.disc===disc?kulisseAktiv.id:""]||ZF_PAL_STANDARD;
  // Ein Baum der Palette, Fuss bei (sx,yb), Groesse r (5..9). Alle Formen sind Canvas-Primitive, kein Bild.
  function zfBaum(B,sx,yb,r,hsh){
    const farbe=hsh%3?B.a:B.b;
    ctx.fillStyle=B.stamm;
    if(B.stil==="nadel"){
      ctx.fillRect(Math.round(sx)-1,yb-3,2,5);
      ctx.fillStyle=farbe;
      for(const [k,f] of [[0,1],[0.9,0.78],[1.8,0.56]]){
        ctx.beginPath();ctx.moveTo(sx-r*0.95*f,yb-2-k*r*0.55);ctx.lineTo(sx,yb-2-k*r*0.55-r*1.5);ctx.lineTo(sx+r*0.95*f,yb-2-k*r*0.55);ctx.closePath();ctx.fill();
      }
    } else if(B.stil==="palme"){
      const h=r*2.3;
      ctx.strokeStyle=B.stamm;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(sx,yb+2);ctx.quadraticCurveTo(sx+r*0.45,yb-h*0.5,sx+r*0.2,yb-h);ctx.stroke();
      ctx.strokeStyle=farbe;ctx.lineWidth=2.4;ctx.lineCap="round";
      for(const a of [-2.6,-2.05,-1.5,-0.95,-0.4]){
        ctx.beginPath();ctx.moveTo(sx+r*0.2,yb-h);ctx.quadraticCurveTo(sx+r*0.2+Math.cos(a)*r*0.9,yb-h+Math.sin(a)*r*0.9-r*0.2,sx+r*0.2+Math.cos(a)*r*1.5,yb-h+Math.sin(a)*r*1.1+r*0.6);ctx.stroke();
      }
      ctx.lineCap="butt";
    } else if(B.stil==="kaktus"){
      const h=r*2.2, w=Math.max(2,r*0.5);
      ctx.fillStyle=farbe;
      ctx.fillRect(Math.round(sx-w/2),yb-h,w,h+2);
      ctx.fillRect(Math.round(sx-w/2-r*0.7),yb-h*0.62,r*0.7,w*0.8);ctx.fillRect(Math.round(sx-w/2-r*0.7),yb-h*0.62-r*0.8,w*0.8,r*0.8+w*0.8);
      ctx.fillRect(Math.round(sx+w/2),yb-h*0.45,r*0.7,w*0.8);ctx.fillRect(Math.round(sx+w/2+r*0.7-w*0.8),yb-h*0.45-r*0.7,w*0.8,r*0.7+w*0.8);
      ctx.fillStyle=B.licht;ctx.fillRect(Math.round(sx-w/2),yb-h,Math.max(1,w*0.3),h);
    } else if(B.stil==="zypresse"){
      ctx.fillRect(Math.round(sx)-1,yb-2,2,4);
      ctx.fillStyle=farbe;ctx.beginPath();ctx.ellipse(sx,yb-r*1.5,r*0.42,r*1.7,0,0,6.283);ctx.fill();
      ctx.fillStyle=B.licht;ctx.beginPath();ctx.ellipse(sx-r*0.14,yb-r*1.7,r*0.14,r*1.1,0,0,6.283);ctx.fill();
    } else if(B.stil==="reben"){
      ctx.fillStyle=farbe;
      for(const dx of [-r*0.9,r*0.9]){ctx.beginPath();ctx.ellipse(sx+dx,yb-r*0.35,r*0.9,r*0.55,0,0,6.283);ctx.fill();}
      ctx.fillStyle=B.licht;ctx.beginPath();ctx.ellipse(sx-r*0.9,yb-r*0.5,r*0.5,r*0.25,0,0,6.283);ctx.fill();
    } else if(B.stil==="kahl"){
      ctx.fillRect(Math.round(sx)-1,yb-r*2.2,2,r*2.2+2);
      ctx.strokeStyle=B.stamm;ctx.lineWidth=1.6;
      ctx.beginPath();ctx.moveTo(sx,yb-r*1.5);ctx.lineTo(sx-r*0.9,yb-r*2.3);ctx.moveTo(sx,yb-r*1.1);ctx.lineTo(sx+r*0.8,yb-r*1.8);ctx.stroke();
      ctx.fillStyle=B.licht;ctx.fillRect(Math.round(sx)-1,yb-1,2,2);                 // Glut am Fuss
    } else {
      ctx.fillRect(Math.round(sx)-1,yb-3,2,6);
      ctx.fillStyle=farbe;
      ctx.beginPath();ctx.arc(sx,yb-r-1,r,0,6.283);ctx.fill();
      ctx.fillStyle=B.licht;
      ctx.beginPath();ctx.arc(sx-r*0.3,yb-r-1-r*0.3,r*0.5,0,6.283);ctx.fill();
    }
  }
  const zfEbenenCache={};
  function zfEbenen(){
    if(!kulisseAktiv||kulisseAktiv.disc!==disc)return null;
    const id=kulisseAktiv.id; if(!(id in ZF_PANO_HORIZONT))return null;
    let e=zfEbenenCache[id];
    if(!e){
      const ordner="/szenen/time-trial/"+(id==="standard"?"demo-assets":id+"/assets")+"/";
      e=zfEbenenCache[id]={};
      for(const n of ["far","mid"]){
        const im=new Image();
        im.onload=()=>{ try{ if(!running&&kulisseAktiv&&kulisseAktiv.id===id&&kulisseAktiv.disc===disc)draw(); }catch(_){} };
        im.src=ordner+n+".png"; e[n]=im;
      }
    }
    const da=im=>!!im&&im.complete&&im.naturalWidth>0;
    return da(e.far)&&da(e.mid)?e:null;
  }
  function zfPanorama(e,panH){
    const id=kulisseAktiv.id;
    const unter=Math.min(e.far.naturalHeight,ZF_PANO_HORIZONT[id]+ZF_PANO_UNTER);
    const hs=Math.min(unter,Math.round(panH/ZF_PANO_SKALA));
    const sy=unter-hs, sw=e.far.naturalWidth-ZF_PANO_X0, bw=sw*panH/hs;
    const weg=camView().links*cam.zoom;     // Kamerafahrt in Bildschirm-Pixeln
    ctx.save();
    ctx.beginPath();ctx.rect(0,0,W,panH);ctx.clip();
    ctx.imageSmoothingEnabled=false;
    for(const [im,par] of [[e.far,0.12],[e.mid,0.30]]){
      const off=((weg*par)%(2*bw)+2*bw)%(2*bw);
      for(let i=0,x=-off;x<W;i++,x+=bw){
        if(x+bw<=0)continue;
        if(i%2){ ctx.save();ctx.translate(x+bw,0);ctx.scale(-1,1);
          ctx.drawImage(im,ZF_PANO_X0,sy,sw,hs,0,0,bw,panH);ctx.restore(); }
        else ctx.drawImage(im,ZF_PANO_X0,sy,sw,hs,x,0,bw,panH);
      }
    }
    // Dieselbe Lesbarkeits-Abdunklung wie kulisseZeichnen() sie ueber die ganze Leinwand legt.
    ctx.fillStyle="rgba(10,10,16,"+kulisseAktiv.dunkel+")";ctx.fillRect(0,0,W,panH);
    ctx.restore();
  }
  // Warnschild am Strassenrand, Fuss auf der Bahnoberkante.
  function zfSchild(x,fuss,art){
    ctx.save();
    ctx.fillStyle="#6b6f78";ctx.fillRect(Math.round(x)-1,fuss-24,2,24);
    const cy=fuss-32;
    if(art==="kurve"){
      ctx.fillStyle="#c0392b";ctx.fillRect(x-13,cy-7,26,14);
      ctx.strokeStyle="#1a1a1a";ctx.lineWidth=1;ctx.strokeRect(x-13+0.5,cy-7+0.5,25,13);
      ctx.strokeStyle="#f4f1e8";ctx.lineWidth=2.4;ctx.lineJoin="miter";
      for(const dx of [-7,0,7]){ctx.beginPath();ctx.moveTo(x+dx-3,cy-4);ctx.lineTo(x+dx+2,cy);ctx.lineTo(x+dx-3,cy+4);ctx.stroke();}
    } else {
      ctx.beginPath();ctx.moveTo(x,cy-11);ctx.lineTo(x+12,cy+9);ctx.lineTo(x-12,cy+9);ctx.closePath();
      ctx.fillStyle="#f4f1e8";ctx.fill();ctx.strokeStyle="#c0392b";ctx.lineWidth=3;ctx.lineJoin="round";ctx.stroke();
      ctx.fillStyle="#1a1a1a";ctx.beginPath();
      if(art==="steigung"){ctx.moveTo(x-7,cy+6);ctx.lineTo(x+7,cy+6);ctx.lineTo(x+7,cy-2);}
      else {ctx.moveTo(x-7,cy+6);ctx.lineTo(x+7,cy+6);ctx.lineTo(x-7,cy-2);}
      ctx.closePath();ctx.fill();
    }
    ctx.restore();
  }
  function zfStreckenbild(zonen){
    const oben=bahnOben(), unten=H*0.94;
    // ---- 1. Panorama-Parallaxe im Kopfstreifen (ueber dem schmalen Grasrand der Kulisse).
    const e=zfEbenen();
    if(e)zfPanorama(e,Math.round(oben)-8);
    // ---- 3. Zonen als Strassenbild (vor dem Profil, damit Schilder obenauf stehen).
    const namen=LAEUFER.map(u=>String(u.n||"").split(" ")[0].toUpperCase()).filter(n=>n&&n.length<=10);
    const worte=ZF_PAROLEN.concat(namen);
    const bandH=unten-oben;
    zonen.forEach((z,zi)=>{
      const x0=camX(z.von), x1=camX(z.bis);
      if(x1<-40||x0>W+40)return;
      const steig=z.art==="steigung", ab=z.art==="abfahrt";
      ctx.save();
      ctx.beginPath();ctx.rect(x0,oben,Math.max(1,x1-x0),bandH);ctx.clip();
      ctx.fillStyle=steig?"rgba(196,120,70,.10)":ab?"rgba(90,150,220,.09)":"rgba(242,215,90,.06)";
      ctx.fillRect(x0,oben,x1-x0,bandH);
      if(steig){
        // Gemalte Parolen, an der Strecke verankert (wandern mit der Kamera), drei Reihen versetzt.
        // Abstand in Bildschirm-Pixeln (eine Parole je ~230 px und Reihe), damit sie sich bei keiner
        // Zoomstufe ueberlappen; was nicht ganz in die Zone passt, entfaellt statt abgeschnitten.
        ctx.font="900 21px 'Arial Black',Impact,'Helvetica Neue',Arial,sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";
        ctx.fillStyle="rgba(244,241,232,.27)";
        const n=Math.max(1,Math.floor((x1-x0)/230)), schritt=(z.bis-z.von)/n;
        for(let k=0;k<n;k++)for(let r=0;r<3;r++){
          const p=z.von+schritt*(k+(r%2?0.7:0.3));
          const wx=camX(p), wy=oben+bandH*(0.2+0.3*r);
          if(wx<-160||wx>W+160)continue;
          const wort=worte[(zi*5+k*3+r)%worte.length], hb=ctx.measureText(wort).width/2+4;
          if(wx-hb<x0||wx+hb>x1)continue;
          ctx.save();ctx.translate(wx,wy);ctx.rotate(r===1?0.04:-0.04);
          ctx.fillText(wort,0,0);ctx.restore();
        }
        ctx.textBaseline="alphabetic";
      } else if(ab){
        // Gemalte Richtungspfeile in Fahrtrichtung.
        ctx.strokeStyle="rgba(244,241,232,.30)";ctx.lineWidth=4;ctx.lineJoin="miter";ctx.lineCap="butt";
        const schritt=0.02, n=Math.max(1,Math.ceil((z.bis-z.von)/schritt));
        for(let k=0;k<n;k++)for(const fy of [0.3,0.7]){
          const px=camX(z.von+schritt*(k+0.5)), py=oben+bandH*fy;
          if(px<-30||px>W+30)continue;
          for(const dx of [-9,0]){ctx.beginPath();ctx.moveTo(px+dx-6,py-14);ctx.lineTo(px+dx+6,py);ctx.lineTo(px+dx-6,py+14);ctx.stroke();}
        }
      } else {
        // Rot-weisse Curbs an beiden Bahnraendern, an der Strecke verankert.
        const sb=12, start=Math.floor((Math.max(x0,-sb)-x0)/sb);
        for(let i=start,x=x0+start*sb;x<Math.min(x1,W+sb);i++,x+=sb){
          ctx.fillStyle=i%2?"rgba(244,241,232,.88)":"rgba(192,57,43,.88)";
          ctx.fillRect(x,oben,sb,6);ctx.fillRect(x,unten-6,sb,6);
        }
      }
      ctx.restore();
    });
    // ---- 2. Hoehenprofil als Strasse ueber einen Wiesenhuegel (Kontur wie im alten Weg).
    let h=0; const pts=[[0,0]];
    for(const z of zonen){
      pts.push([z.von,h]);
      if(z.art==="steigung")h+=ZF_HUEGEL_PX; else if(z.art==="abfahrt")h=Math.max(0,h-ZF_HUEGEL_PX);
      pts.push([z.bis,h]);
    }
    pts.push([1,h]);
    ctx.save();
    ctx.beginPath();ctx.rect(0,0,W,oben);ctx.clip();
    ctx.beginPath();
    ctx.moveTo(camX(pts[0][0]),oben);
    for(const p of pts)ctx.lineTo(camX(p[0]),oben-p[1]);
    ctx.lineTo(camX(pts[pts.length-1][0]),oben);
    ctx.closePath();
    const hg=ctx.createLinearGradient(0,oben,0,oben-ZF_HUEGEL_PX*2.2);
    hg.addColorStop(0,"rgba(44,78,40,.96)");hg.addColorStop(1,"rgba(92,136,66,.94)");
    ctx.fillStyle=hg;ctx.fill();
    const strasse=()=>{ctx.beginPath();ctx.moveTo(camX(pts[0][0]),oben-pts[0][1]-2);
      for(const p of pts)ctx.lineTo(camX(p[0]),oben-p[1]-2);};
    ctx.lineJoin="round";ctx.lineCap="round";
    strasse();ctx.strokeStyle="#24262b";ctx.lineWidth=7;ctx.stroke();
    strasse();ctx.strokeStyle="#5b5e66";ctx.lineWidth=5;ctx.stroke();
    strasse();ctx.strokeStyle="rgba(244,241,232,.75)";ctx.lineWidth=1;ctx.setLineDash([5,5]);ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    // ---- Leitpfosten entlang der Bahnoberkante und Warnschilder je Zonenbeginn.
    const fuss=Math.round(oben);
    for(let p=0;p<=1.0001;p+=0.025){
      const x=Math.round(camX(p)); if(x<-4||x>W+4)continue;
      ctx.fillStyle="#f4f1e8";ctx.fillRect(x-1,fuss-10,3,10);
      ctx.fillStyle="#1a1a1a";ctx.fillRect(x-1,fuss-8,3,3);
    }
    for(const z of zonen){
      const x=camX(z.von)+10; if(x<-20||x>W+20)continue;
      zfSchild(x,fuss,z.art);
    }
  }

  // ================== CLIMBING: EINE ECHTE WAND STATT EINER GERAUTEN BAHN (bodenWand, =======
  // ================== Climbing-Neubau PR 1, 24.09., ersetzt bodenClimbing() vom 17.09.) =====
  // Chris, 22.09., woertlich: "climbing ist total falsch geworden, das ist ja n hindernislauf
  // soll aber echtes indoor klettern darstellen". `bodenClimbing()` (17.09.) hatte die Wand nur
  // ALS TEXTUR unter eine unveraenderte HORIZONTALE Bahn gelegt (12 Spuren uebereinander, camX
  // laeuft nach rechts) -- genau der Befund aus docs/design/climbing-neukonzept-22-09.md
  // Abschnitt 0.3: "graue Wand mit Griffmarken -- additive Textur unter unveraenderter Bahn".
  // `bodenWand()` dreht die Abbildung wirklich: zwoelf Routen NEBENEINANDER (wandX), jede
  // Route steigt von UNTEN (Wandfuss, camY(0)) nach OBEN (Top-out, camY(1)) -- dieselbe
  // istOval()/istRoute()-Weiche, die laeuferXY() schon fuehrt, jetzt um istWand() ergaenzt
  // (s. dort). RHO-NEUTRAL: `u.pos`/`u.v`/`rr()`/`BAHN_ART.climbing.rezept` bleiben Wort fuer
  // Wort unangetastet, es aendert sich ausschliesslich, WAS gezeichnet wird -- dieselbe
  // Garantie wie bei jedem anderen `boden*()`.
  //
  // WAS GEZEICHNET WIRD (Konzept Abschnitt 5.1/5.3, Gegencheck Abschnitt 3.6/5, "PR 1" -- nur
  // was OHNE Mechanik-Aenderung sauber geht, Zonen/Balance/Zeitlimit-MECHANIK bleiben PR 2):
  //  1. FELSWAND-HINTERGRUND UND UEBERHANG-SCHATTIERUNG, jetzt "nach oben dunkler" statt
  //     "nach rechts dunkler" -- dieselbe Formel wie vorher (`steigung*ZW_UEBERHANG_MAX`),
  //     nur an camY statt camX gespiegelt.
  //  2. ZEHN GRIFFMARKEN an `BAHN_ART.climbing.hindernisse`, wie vorher, jetzt uebereinander
  //     statt nebeneinander -- x-Streuung je Route ueber `bodenSaat`, wie im Original.
  //  3. SICHERER AM WANDFUSS + SEIL DURCH DIE GEKLINKTEN EXEN (Gegencheck 3.6, "Chris' Wand
  //     wird konsequenter Lead statt Boulder"): eine Strichfigur je Route, ein Seil vom
  //     Sicherer durch die bereits erreichten der drei WAND_EXE_INDIZES-Griffe zum Kletterer.
  //     Reiner Lesezugriff auf `u.pos` gegen die BESTEHENDEN `hindernisse`-Werte -- es gibt
  //     noch KEIN `zonen`-Feld im Motor (das kommt erst mit PR 2), die drei Indizes sind ein
  //     rein visueller Vorgriff auf die dort vorgeschlagenen 0,26/0,53/0,80 (3./6./9. Griff),
  //     damit PR 2 dieselben drei Griffe uebernehmen kann, ohne dass sich am Bild etwas
  //     verschiebt. Eine geklinkte Exe faerbt sichtbar um (Gegencheck-Wortlaut: "Eine geklinkte
  //     Exe wechselt sichtbar die Farbe").
  //  4. EIN LAYOUT FUER ALLE ZWOELF ROUTEN (Gegencheck 3.8/5, "ein Layout je Spiel, fuer alle
  //     zwoelf Routen gleich, gemessen erst in PR 2"): `hindernisse` ist heute schon EINE
  //     einzige, geteilte Liste fuer alle Routen -- nichts zu tun, keine drei Kurs-Varianten
  //     vor der Kalibrierung.
  //  5. COUNTDOWN-GRUNDGERUEST (Gegencheck 3.5/5, "Zeitlimit-MECHANIK erst PR 2"): eine
  //     erkennbar inaktive Beschriftung, damit niemand eine echte Restzeit hineinliest, bevor
  //     `BAHN_ART.climbing.zeitlimit` ueberhaupt existiert.
  //  6. WORTWECHSEL "EXE" STATT "ZONE" (Gegencheck 3.6: "'Zone' ist Boulder-Vokabular"): NUR
  //     an dieser neuen Wand-Zeichnung und in den ebenfalls neuen, rein kosmetischen Zeilen in
  //     renderKader()/stepClimbing() unten -- der Motor fuehrte "Zone" nirgends fuer Climbing,
  //     es gibt also nichts Bestehendes umzubenennen, nur die neuen Stellen von vornherein
  //     richtig zu benennen.
  // Kein Asset-Download (Konzept 9, "kein Asset-Download"): Sicherer, Seil und Exen sind
  // Vektorformen wie der Rest der Bahn, kein neues Bild.
  const ZW_UEBERHANG_MAX=0.34;
  // Rein visuelle Exe-Positionen (s. Punkt 3 oben) -- Index in `hindernisse`, NICHT im Motor
  // gesetzt. 2/5/8 von 0 sind der 3., 6. und 9. der zehn Griffe, deckungsgleich mit den fuer
  // PR 2 vorgeschlagenen Zonen 0,26/0,53/0,80 (Konzept 2.1: hindernisse[2..8] liegen bei
  // 0,26/0,53/0,80 exakt an diesen drei Indizes).
  const WAND_EXE_INDIZES=[2,5,8];
  // STURZ-ANIMATION (Bug 3, reine Anzeige, s. Kommentar bei `u.vizFallVon=u.pos` im
  // ABRUTSCHEN-Zweig von stepSpurt): ohne diese Funktion springt der Kletterer im selben
  // Frame auf seine Sicherungsposition, weil `zeichneWand`/`laeuferXY` bislang roh `u.pos`
  // zeichneten. `u.vizFallVon`/`u.vizFallT` schreibt ausschliesslich der Motor-Frame des
  // Sturzes, hier wird nur gelesen -- reiner Bildschirm-Versatz wie `u.vizAnlauf`/`vizRampe`
  // bei Staffel/Spurt, `u.pos` selbst bleibt die ganze Zeit exakt der Motor-Wert.
  // CLIMBING_STURZ_DAUER steht wie `ANSAGE_NACHLEUCHTEN` in ZUSCHAUER-Sekunden, daher die
  // Umrechnung ueber `zeitFaktor()` (climbing=4.38) statt eines rohen rennT-Vergleichs.
  const CLIMBING_STURZ_DAUER=0.45;
  // C5 (Broadcast-Optik-Recherche 27.09.): wie lange eine Exe-Split-Einblendung sichtbar
  // bleibt, in BUEHNENZEIT (`rennT`-Domaene, wie `zeitlimit` oben) -- Doku C5: "2 s lang".
  const EXE_SPLIT_DAUER=2.0;
  function climbAnzeigeAnteil(u){
    const ziel=Math.max(0,Math.min(1,u.pos||0));
    if(u.vizFallVon==null)return ziel;
    const t=Math.min(1,Math.max(0,((rennT-(u.vizFallT||0))*zeitFaktor())/CLIMBING_STURZ_DAUER));
    if(t>=1)return ziel;
    const von=Math.max(0,Math.min(1,u.vizFallVon));
    return von+(ziel-von)*(t*t);   // ease-in: ein Sturz beschleunigt statt konstant zu fallen
  }

  // ===================== KLETTER-KULISSE "RAHMEN STATT MATERIAL" ======================
  // ===================== (Kulissen-QS 08.11., Batch 14, Rang 2 des Audits) ============
  // docs/design/kulissen-qualitaets-audit-08-11.md Abschnitt 4.2, Befund woertlich: "Fels liest
  // sich als Holzmaserung, Eis als blauer Vorhang, Wand als grauer Beton ... Es gibt kein Oben
  // und kein Unten: kein Boden mit Matten und Sicherern, kein Himmel oder Hallendach, keine
  // Wandkante, nichts, das Hoehe vermittelt". Diese PR haengt keine neue Mechanik an: alles hier
  // liest nur `camY()`/`wandX()`/`BAHNEN_N()`/`kulisseAktiv` (reine Anzeige-Groessen) und schreibt
  // nirgends in `u.*`/`BA()`/`hindernisse`/`rr()` -- bit-identische Rangtreue vor/nach dieser PR
  // (node scripts/pruefe-wertung-fingerabdruck.mjs, s. PR-Beschreibung).
  const KLETTER_PALETTE={
    wand:{ // Kletterhalle
      himmelOben:"#14161c", fernAkzent:"rgba(150,165,195,.45)",
      kante:"#5c6372", kanteHell:"rgba(235,240,255,.22)",
      bodenA:"#232a3a", bodenB:"#2c3650", bodenLinie:"rgba(255,255,255,.14)",
      dachA:"#0e1016", dachB:"#1a1e27", lichtband:"rgba(255,244,210,.55)",
    },
    fels:{ // Sandsteinschlucht
      himmelOben:"#e8884a", fernAkzent:"rgba(140,80,40,.5)",
      kante:"#8a5a30", kanteHell:"rgba(255,224,170,.3)",
      bodenA:"#6b4a2a", bodenB:"#7e5a34", bodenLinie:"rgba(0,0,0,.18)",
      dachA:"#d9733e", dachB:"#f6c179", lichtband:"rgba(255,214,150,.4)",
    },
    eis:{ // Eisfall
      himmelOben:"#aee0f6", fernAkzent:"rgba(150,205,235,.5)",
      kante:"#cdeaf7", kanteHell:"rgba(240,252,255,.4)",
      bodenA:"#d7e8ef", bodenB:"#c3dbe4", bodenLinie:"rgba(30,70,100,.3)",
      dachA:"#8fd0ee", dachB:"#eaf8ff", lichtband:"rgba(200,236,255,.4)",
    },
  };
  // Drei Routenfarben wie in der PixelLab-Rohszene (public/szenen/climbing/*.jpg, Routenlabel
  // "Route 4 - gruen" usw.): orange/gruen/violett, zyklisch ueber die zwoelf Bahnen -- reine
  // Zeichenaenderung im Griff-Loop unten, s. "ROUTENFARBE STATT GRAU".
  const KLETTER_ROUTE_FARBEN=[{h:"#e8923c",d:"#a8641f"},{h:"#5cb878",d:"#34804e"},{h:"#9b6bd1",d:"#6a429c"}];

  function bodenWand(){
    const n=BAHNEN_N(), steigung=BA().steigung??0.85;
    const griffe=BA().hindernisse||[];
    // VARIANTE/PALETTE: `kulisseAktiv.id` ("wand"/"fels"/"eis", aus battle-mode.kulissen.js) ist
    // auch VOR dem Laden des Fotos gesetzt (kulisseWaehlen() beim reset()) -- dieselbe Variable,
    // die kulisseZeichnen() unten schon fuer `dunkel` liest. Faellt auf "wand" zurueck, wenn keine
    // Kulissenliste existiert (Headless-Runner/alte Fassung ohne battle-mode.kulissen.js).
    const variante=(kulisseAktiv&&kulisseAktiv.disc==="climbing")?kulisseAktiv.id:"wand";
    const pal=KLETTER_PALETTE[variante]||KLETTER_PALETTE.wand;
    const kv=camViewV(), versatzY=kv.oben*cam.zoom;
    const wandX0=wandX(-0.5), wandX1=wandX(n-0.5);
    // DREI ZONEN IN DER HOEHE (Audit 4.2): camY(0)=Wandfuss, camY(1)=Top-out. camY faellt, wenn
    // posFrac steigt, also topY<bottomY immer -- Boden liegt UNTER bottomY, Top-out UEBER topY.
    const topY=camY(1), bottomY=camY(0);
    const wallY0=Math.max(0,Math.min(H,topY)), wallY1=Math.max(0,Math.min(H,bottomY));

    // ---- Zone 0: FERNE EBENE -- Halle/Schlucht/Eisklippe im Gegenlicht, HALBER Versatz (Audit
    // 4.2: "ferne Ebene, mit halbem Versatz scrollend = echtes Parallax"). Volle Leinwand, auch
    // hinter den Boden-/Top-out-Zonen, die gleich darueber gezeichnet werden.
    {
      const g=ctx.createLinearGradient(0,0,0,H);
      g.addColorStop(0,pal.himmelOben); g.addColorStop(1,pal.bodenA);
      ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
      const fernV=versatzY*0.5, TILE=H+260;
      ctx.save(); ctx.globalAlpha=0.55;
      for(let i=0;i<8;i++){
        const fy=bodenSaat(i+7000);
        const y=(((fy*TILE-fernV)%TILE)+TILE)%TILE-40;
        if(variante==="wand"){                          // Hallen-Dachbinder, waagerecht
          ctx.strokeStyle=pal.fernAkzent; ctx.lineWidth=3;
          ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(W,y); ctx.stroke();
        } else if(variante==="fels"){                   // Schluchtwand-Baender
          ctx.fillStyle=pal.fernAkzent;
          ctx.fillRect(0,y,W,10+bodenSaat(i+7050)*14);
        } else {                                        // Eisklippen-Kanten, schraeg
          ctx.strokeStyle=pal.fernAkzent; ctx.lineWidth=2;
          ctx.beginPath(); ctx.moveTo(0,y+14); ctx.lineTo(W,y-10); ctx.stroke();
        }
      }
      ctx.restore();
    }

    // ---- Zone BODEN (unten, Audit: "Matten, Sicherer, Kreidebeutel, Hallenboden bzw. Geroell
    // bzw. Gletscherfuss"). Volle Breite -- der Boden liegt unter der ganzen Halle/Schlucht, nicht
    // nur unter den zwoelf Bahnen. Nur gezeichnet, wenn der Wandfuss ueberhaupt im Bild ist.
    if(bottomY<H+2){
      const y0=Math.max(0,bottomY);
      ctx.save(); ctx.beginPath(); ctx.rect(0,y0,W,H-y0); ctx.clip();
      if(variante==="wand"){
        if(aDa("climbing_matte")){ ctx.fillStyle=aMust("climbing_matte"); ctx.fillRect(0,y0,W,H-y0); }
        else {
          const kach=48;
          for(let gx=0;gx<W;gx+=kach)for(let gy=Math.floor(y0/kach)*kach;gy<H;gy+=kach){
            ctx.fillStyle=((Math.round(gx/kach)+Math.round(gy/kach))%2)?pal.bodenA:pal.bodenB;
            ctx.fillRect(gx,gy,kach,kach);
          }
        }
        ctx.strokeStyle=pal.bodenLinie; ctx.lineWidth=2;
        ctx.beginPath(); ctx.moveTo(0,y0+3); ctx.lineTo(W,y0+3); ctx.stroke();
      } else if(variante==="fels"){                     // Geroell/Schotter am Schluchtfuss
        ctx.fillStyle=pal.bodenA; ctx.fillRect(0,y0,W,H-y0);
        for(let i=0;i<60;i++){
          const x=bodenSaat(i+7100)*W, y=y0+bodenSaat(i+7140)*(H-y0), r=2+bodenSaat(i+7180)*4;
          ctx.fillStyle=bodenSaat(i+7220)<0.5?pal.bodenB:"rgba(0,0,0,.22)";
          ctx.beginPath(); ctx.ellipse(x,y,r*1.3,r*0.8,0,0,6.283); ctx.fill();
        }
      } else {                                          // Gletscherfuss mit Spaltenrissen
        ctx.fillStyle=pal.bodenA; ctx.fillRect(0,y0,W,H-y0);
        for(let i=0;i<10;i++){
          const x0=bodenSaat(i+7300)*W, y1=y0+10+bodenSaat(i+7340)*(H-y0-10);
          ctx.strokeStyle=pal.bodenLinie; ctx.lineWidth=1.5;
          ctx.beginPath(); ctx.moveTo(x0,y1);
          ctx.lineTo(x0+(bodenSaat(i+7380)-0.5)*40,y1+10+bodenSaat(i+7420)*18);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // ---- Zone TOP-OUT (oben, Audit: "Hallendach mit Lichtbaendern bzw. Himmel ueber der
    // Schluchtkante bzw. Gipfel mit Wolken"). Volle Breite, nur wenn sichtbar.
    if(topY>-2){
      const y1=Math.max(0,Math.min(H,topY));
      ctx.save(); ctx.beginPath(); ctx.rect(0,0,W,y1); ctx.clip();
      const g=ctx.createLinearGradient(0,0,0,y1);
      g.addColorStop(0,pal.dachA); g.addColorStop(1,pal.dachB);
      ctx.fillStyle=g; ctx.fillRect(0,0,W,y1);
      if(variante==="wand"){                            // Hallendach mit Lichtbaendern
        for(let i=0;i<3;i++){ ctx.fillStyle=pal.lichtband; ctx.fillRect(0,y1*(0.25+i*0.28),W,4); }
      } else if(variante==="fels"){                     // Himmel ueber der Schluchtkante
        const sun=ctx.createRadialGradient(W*0.78,y1*0.3,4,W*0.78,y1*0.3,W*0.26);
        sun.addColorStop(0,"rgba(255,235,190,.8)"); sun.addColorStop(1,"rgba(255,235,190,0)");
        ctx.fillStyle=sun; ctx.fillRect(0,0,W,y1);
        ctx.fillStyle="rgba(50,28,14,.75)"; ctx.beginPath(); ctx.moveTo(0,y1);
        for(let i=0;i<=10;i++)ctx.lineTo(i*W/10,y1-6-bodenSaat(i+7500)*16);
        ctx.lineTo(W,y1); ctx.closePath(); ctx.fill();
      } else {                                          // Gipfel mit Wolken
        for(let i=0;i<5;i++){
          const cx=bodenSaat(i+7600)*W, cy=y1*(0.2+bodenSaat(i+7640)*0.5), r=18+bodenSaat(i+7680)*22;
          ctx.fillStyle="rgba(255,255,255,.55)";
          ctx.beginPath(); ctx.ellipse(cx,cy,r,r*0.45,0,0,6.283); ctx.fill();
        }
      }
      ctx.restore();
    }

    // ---- WAND ALS KOERPER, NICHT ALS TAPETE: Material nur noch zwischen den Routenraendern
    // (`wandX0..wandX1`), nicht mehr formatfuellend -- bisher fuellten Fotokulisse/Verlauf die
    // GANZE Leinwand (der Audit-Befund "Fels liest sich als Holzmaserung" u.ae. kam genau daher).
    // KULISSE (Kulissen-Integration 07.11.): Wandmaterial der PixelLab-Szene (Halle, Fels, Eis)
    // ohne deren Griffe und Volumen, laeuft mit der Kamera mit. Die Boden-/Top-out-Zonen von oben
    // ueberdecken gleich wieder, was hier oberhalb/unterhalb der Wandhoehe mitgemalt wird.
    ctx.save(); ctx.beginPath(); ctx.rect(wandX0,0,wandX1-wandX0,H); ctx.clip();
    const mitKulisse=kulisseZeichnen(versatzY);
    if(!mitKulisse){
      const g=ctx.createLinearGradient(0,0,0,H);
      g.addColorStop(0,"#413d38");g.addColorStop(1,"#242220");
      ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
    }
    ctx.restore();
    if(bottomY<H+2){ const y0=Math.max(0,bottomY);
      ctx.fillStyle=pal.bodenA; ctx.fillRect(wandX0,y0,wandX1-wandX0,H-y0); }
    if(topY>-2){ const y1=Math.max(0,Math.min(H,topY));
      ctx.fillStyle=pal.dachA; ctx.fillRect(wandX0,0,wandX1-wandX0,y1); }

    // ================== FERNE FELSKULISSE/PARALLAX ENTFERNT (Chris, 13.10.,
    // docs/design/chris-feedback-breite-runde-13-10.md Abschnitt "Climbing" Punkt 7,
    // woertlich: "der leicht angehauchte 3D-Effekt beim Klettern wirkt komisch - da koennte
    // einem beim Zuschauen schlecht werden, dann evtl lieber doch in 2D bleiben" --
    // Entscheidung im Dokument: "climbing -> 2d") ==================
    // Hier stand bis zu dieser PR der GEGENTEILIGE Auftrag von frueher (Broadcast-Optik
    // Phase 5, Climbing-Audit-Fund 28.09., Klasse A): drei Bergsilhouetten-Baender HINTER
    // der Wand, die per Parallax (jede Schicht scrollt langsamer als die Wand selbst)
    // gezielt Tiefenwirkung erzeugen sollten -- "das Signal, das dem Auge 'das ist weit
    // weg, ich steige daran vorbei' sagt". Genau dieses Signal ist jetzt der gemeldete
    // Fehler, nicht mehr das Ziel: eine Schicht, die relativ zur Wand zurueckbleibt,
    // ist die klassische Ursache von Simulator-Uebelkeit (zwei widerspruechliche
    // Bewegungstiefen im selben Bild). Die Wand bleibt ohne jede Parallax-Kulisse bei ihrem
    // flachen Grund-Gradienten (zwei Zeilen oben) -- keine zusaetzliche Schicht, keine
    // Scroll-Rate, keine Tiefenillusion. Reine Zeichenaenderung: `scrollPx`/die Kachel-Werte
    // hatte ohnehin nie ein Leser in stepSpurt/tempoVon/MOTOREN.climbing.wert() -- bit-
    // identische Rangtreue vor/nach dieser PR (s. PR-Beschreibung, node scripts/miss-alle-
    // disziplinen.mjs 24 climbing).

    // ---- Schicht 1: Ueberhang-Schattierung, zehn gleich breite Baender von Wandfuss (0) zu
    // Top-out (1), Deckkraft linear zunehmend -- "die Wand wird nach oben steiler" ist jetzt
    // wortwoertlich "nach oben dunkler", exakt die Kletterrichtung.
    const UEBERHANG_BAENDER=10;
    for(let i=0;i<UEBERHANG_BAENDER;i++){
      const von=i/UEBERHANG_BAENDER, bis=(i+1)/UEBERHANG_BAENDER;
      const y0=camY(bis), y1=camY(von);           // camY faellt, wenn posFrac steigt
      if(y1<-20||y0>H+20)continue;
      const alpha=steigung*ZW_UEBERHANG_MAX*((i+1)/UEBERHANG_BAENDER);
      ctx.fillStyle="rgba(12,10,9,"+alpha.toFixed(3)+")";
      // KULISSEN-QS 08.11.: auf den Wandstreifen begrenzt (vorher W-breit) -- die Schattierung
      // gehoert zur Wandoberflaeche, nicht zu den neuen Boden-/Top-out-Zonen daneben.
      ctx.fillRect(wandX0,y0,wandX1-wandX0,Math.max(1,y1-y0));
    }
    // EISZAPFEN AM OBERSTEN UEBERHANG-BAND (Audit 4.2, nur Eisfall: "Eisfall mit blauem
    // Durchlicht und Eiszapfen am Ueberhang"). Reine Deko ueber die ganze Wandbreite verteilt,
    // unabhaengig von den zwoelf Routen -- kein `hindernisse`-Bezug.
    if(variante==="eis"){
      const topBandY=camY((UEBERHANG_BAENDER-1)/UEBERHANG_BAENDER);
      if(topBandY>-40&&topBandY<H+40){
        for(let i=0;i<9;i++){
          const ex=wandX0+(wandX1-wandX0)*((i+0.5)/9), el=10+bodenSaat(i+9500)*14;
          if(aDa("climbing_eiszapfen")){
            const im=aBild.climbing_eiszapfen, s=el/im.naturalHeight;
            ctx.drawImage(im,Math.round(ex-im.naturalWidth*s/2),Math.round(topBandY-2),im.naturalWidth*s,im.naturalHeight*s);
          } else {
            ctx.fillStyle="rgba(200,235,250,.55)";
            ctx.beginPath(); ctx.moveTo(ex-4,topBandY); ctx.lineTo(ex+4,topBandY); ctx.lineTo(ex,topBandY+el); ctx.closePath(); ctx.fill();
          }
        }
      }
    }
    // Riss-/Kantenlinien, dieselbe Koernung wie vorher (bodenSaat), nur um 90 Grad gedreht --
    // die Wand steht jetzt, sie liegt nicht mehr. SCROLLT JETZT MIT (Climbing-Audit-Fund
    // 28.09.): vorher waren x0/y0 reine Bildschirm-Bruchteile, unabhaengig von Kamera-Zoom
    // oder -Schwenk -- die Risse standen still, waehrend die Wand darunter fuhr, was die
    // Textur wie eine aufgeklebte Folie statt wie die Wand selbst aussehen liess. Derselbe
    // `scrollPx`-Trick wie bei der Felskulisse oben, aber RATE 1 (volles Tempo, wie die
    // Griffe/Kletterer selbst) -- die Risse sind Teil der Wandoberflaeche, nicht des
    // Hintergrunds, muessen also mit ihr mitlaufen. TILE_RISS deutlich groesser als H, damit
    // beim Kacheln nicht dieselben 22 Risse im selben Bildausschnitt doppelt auftauchen.
    if(!mitKulisse){
    ctx.save();
    // KULISSEN-QS 08.11.: Clip auf den Wandstreifen statt die ganze Leinwand (vorher 0,0,W,H).
    ctx.beginPath();ctx.rect(wandX0,0,wandX1-wandX0,H);ctx.clip();
    ctx.strokeStyle="rgba(0,0,0,.22)";ctx.lineWidth=1;
    {
      const vView=camViewV(), scrollPx=vView.oben*cam.zoom, TILE_RISS=H+240;
      for(let i=0;i<22;i++){
        // KULISSEN-QS 08.11.: x nur noch ueber den Wandstreifen gestreut (vorher fx*W).
        const fx=bodenSaat(i+900), fy=bodenSaat(i+940), len=40+bodenSaat(i+960)*70;
        const x0=wandX0+fx*(wandX1-wandX0), y0=(((fy*TILE_RISS-60-scrollPx)%TILE_RISS)+TILE_RISS)%TILE_RISS-60;
        const ang=(bodenSaat(i+980)-0.5)*0.9-0.3+Math.PI/2;
        ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x0+len*Math.cos(ang),y0+len*Math.sin(ang));ctx.stroke();
      }
    }
    ctx.restore();
    }

    // ---- WANDKANTEN links/rechts (Audit 4.2: "Wandkanten links und rechts ... Wand als Koerper,
    // nicht als Tapete"), nur innerhalb der sichtbaren Wandhoehe -- sonst liefen sie in die neuen
    // Boden-/Top-out-Zonen hinein, wo sie nichts mehr zu suchen haben.
    if(wallY1>wallY0){
      ctx.save(); ctx.beginPath(); ctx.rect(0,wallY0,W,wallY1-wallY0); ctx.clip();
      for(const [kx,innen] of [[wandX0,1],[wandX1,-1]]){
        ctx.fillStyle=pal.kante; ctx.fillRect(innen>0?kx:kx-7,wallY0,7,wallY1-wallY0);
        ctx.fillStyle=pal.kanteHell; ctx.fillRect(innen>0?kx:kx-2,wallY0,2,wallY1-wallY0);
      }
      ctx.restore();
    }

    // ---- LICHT (Audit 4.2: "Hallenscheinwerfer von oben, Felsschlucht mit Sonnenstreifen,
    // Eisfall mit blauem Durchlicht"). Innerhalb des Wandstreifens, ueber dem Material, unter den
    // Griffen (Schicht 3 unten zeichnet darueber).
    if(wallY1>wallY0){
      ctx.save(); ctx.beginPath(); ctx.rect(wandX0,wallY0,wandX1-wandX0,wallY1-wallY0); ctx.clip();
      const wallH=wallY1-wallY0;
      if(variante==="wand"){                            // Hallenscheinwerfer von oben
        for(const fx of [0.22,0.5,0.78]){
          const cx=wandX0+(wandX1-wandX0)*fx;
          const g=ctx.createLinearGradient(cx,wallY0,cx,wallY0+wallH*0.6);
          g.addColorStop(0,"rgba(255,246,210,.22)"); g.addColorStop(1,"rgba(255,246,210,0)");
          ctx.fillStyle=g; ctx.beginPath();
          ctx.moveTo(cx-6,wallY0); ctx.lineTo(cx+6,wallY0);
          ctx.lineTo(cx+46,wallY0+wallH*0.6); ctx.lineTo(cx-46,wallY0+wallH*0.6);
          ctx.closePath(); ctx.fill();
        }
      } else if(variante==="fels"){                     // Sonnenstreifen diagonal ueber den Fels
        ctx.strokeStyle="rgba(255,214,150,.22)"; ctx.lineWidth=14;
        for(let i=0;i<4;i++){
          const x0=wandX0+(wandX1-wandX0)*(i/3);
          ctx.beginPath(); ctx.moveTo(x0-40,wallY0); ctx.lineTo(x0+40,wallY1); ctx.stroke();
        }
      } else {                                          // blaues Durchlicht von der Seite
        const g=ctx.createLinearGradient(wandX1,0,wandX0,0);
        g.addColorStop(0,"rgba(190,230,255,.28)"); g.addColorStop(1,"rgba(190,230,255,0)");
        ctx.fillStyle=g; ctx.fillRect(wandX0,wallY0,wandX1-wandX0,wallH);
      }
      ctx.restore();
    }

    // ---- Schicht 2: zwoelf schwache Spaltentrenner -- bei zwoelf belegten Routen soll die
    // Bahnzugehoerigkeit trotz Kamera-Zoom lesbar bleiben (dasselbe Bild wie Fahrbahnlinien).
    // KULISSEN-QS 08.11.: y auf die sichtbare Wandhoehe begrenzt (vorher 0..H durchgehend).
    ctx.strokeStyle="rgba(255,255,255,.07)";ctx.lineWidth=1;
    for(let i=0;i<=n;i++){
      const x=wandX(i-0.5);
      ctx.beginPath();ctx.moveTo(x,wallY0);ctx.lineTo(x,wallY1);ctx.stroke();
    }

    // ---- Schicht 3: je Route Griffe, Sicherer, Seil und Exen.
    const routeBreite=BA().routeBreite||30;
    for(let bz=0;bz<n;bz++){
      const x=wandX(bz);
      // VOLUMEN: ein grosses graues Dreieck je Route (Audit 4.2: "Volumen als grosse Dreiecke in
      // Grau", genau die Form, die public/szenen/climbing/*.jpg schon zeigt). Reiner Vektor,
      // Position pseudo-zufaellig entlang der Route -- eigene bodenSaat-Indizes (+9000..+9150),
      // keine Kollision mit den Griff-Indizes (+1200+bz*37, max. ~1620) oder den Kreidespuren
      // unten (+9300..).
      { const vf=0.12+bodenSaat(bz+9000)*0.7, vy=camY(vf);
        if(vy>-60&&vy<H+60){
          const vx=x+(bodenSaat(bz+9050)-0.5)*routeBreite*1.6, vs=16+bodenSaat(bz+9090)*10;
          const vr=(bodenSaat(bz+9120)-0.5)*1.4;
          ctx.save(); ctx.translate(vx,vy); ctx.rotate(vr);
          ctx.fillStyle="rgba(0,0,0,.22)"; ctx.beginPath();
          ctx.moveTo(1.5,-vs+1.5); ctx.lineTo(vs*0.9+1.5,vs*0.55+1.5); ctx.lineTo(-vs*0.9+1.5,vs*0.55+1.5);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle="rgba(150,148,142,.55)"; ctx.beginPath();
          ctx.moveTo(0,-vs); ctx.lineTo(vs*0.9,vs*0.55); ctx.lineTo(-vs*0.9,vs*0.55);
          ctx.closePath(); ctx.fill();
          ctx.strokeStyle="rgba(255,255,255,.18)"; ctx.lineWidth=1;
          ctx.beginPath(); ctx.moveTo(0,-vs); ctx.lineTo(vs*0.9,vs*0.55); ctx.stroke();
          ctx.restore();
        }
      }
      // KREIDESPUREN nahe ein paar Griffen (Audit 4.2, letzter Punkt). Eigene Indizes +9300..,
      // liest nur `griffe`/`camY` -- keine neue Motor-Groesse.
      ctx.fillStyle="rgba(255,255,255,.14)";
      for(let k=0;k<4;k++){ const gi=griffe.length?Math.floor(bodenSaat(bz*4+k+9300)*griffe.length):-1;
        const posFrac=gi>=0?griffe[gi]:null; if(posFrac==null)continue; const gy=camY(posFrac);
        if(gy<-20||gy>H+20)continue;
        const gx=x+(bodenSaat(gi+1200+bz*37)-0.5)*2*routeBreite+(bodenSaat(bz*4+k+9340)-0.5)*14;
        ctx.beginPath(); ctx.ellipse(gx,gy-9,3.2,2,0,0,6.283); ctx.fill();
      }
      // GRIFFE, x-Streuung wie vorher (bodenSaat), jetzt entlang y statt x. GRIFFART ALS
      // FORM (Bug 3 / Recherche C3): PR 2 hat fuenf Griffarten mit eigenem Sub-Skill
      // eingefuehrt (`HUERDEN_TYP(i)`), gezeichnet wurden bis hierhin zehn gleiche
      // Ellipsen -- Chris' "man soll einen Unterschied sehen, ob jemand eine meistert"
      // (13.09., s. CLAUDE.md) galt fuer die Wand nicht. `HUERDEN_TYP(i)`, NICHT
      // `BA().hindernisTypen` direkt, sonst zeigt die Wand das Grundlayout statt des fuer
      // dieses Spiel gewuerfelten Kurses (Ueberhang/Platte/Dach, s. `kurse` weiter oben).
      griffe.forEach((posFrac,i)=>{
        const y=camY(posFrac);
        if(y<-24||y>H+24)return;
        const gx=x+(bodenSaat(i+1200+bz*37)-0.5)*2*routeBreite;
        // ROUTENFARBE STATT GRAU, MIT SCHATTEN (Kulissen-QS 08.11., Audit 4.2: "Griffe farbig je
        // Route ... in der Routenfarbe und mit Schatten statt als graue Punkte"). Reine Zeichen-
        // aenderung -- `gx`/`y`/`typ`/die Form je Griffart bleiben wort fuer wort unveraendert,
        // nur `fillStyle` und eine Schatten-Ellipse davor sind neu. `KLETTER_ROUTE_FARBEN[bz%3]`,
        // NICHT `i%3`: die Farbe gehoert der ROUTE (bz), nicht dem einzelnen Griff -- deckt sich
        // mit den drei Routenfarben orange/gruen/violett der PixelLab-Rohszene.
        const typ=HUERDEN_TYP(i), rf=KLETTER_ROUTE_FARBEN[bz%3];
        ctx.fillStyle="rgba(0,0,0,.38)";
        ctx.beginPath();ctx.ellipse(gx+1.6,y+2.2,7,4.2,0,0,6.283);ctx.fill();
        ctx.fillStyle=i%2?rf.h:rf.d;
        if(typ==="TECHNIK"){                          // Leiste: flaches Rechteck
          ctx.fillRect(gx-7,y-1.5,14,3);
        } else if(typ==="WENDIGKEIT"){                // Sloper: halbe Kugel mit Glanz
          ctx.beginPath();ctx.arc(gx,y,7,Math.PI,0);ctx.closePath();ctx.fill();
          ctx.fillStyle="rgba(255,255,255,.4)";
          ctx.beginPath();ctx.ellipse(gx-2,y-2,2.2,1.4,0,0,6.283);ctx.fill();
        } else if(typ==="WUCHT"){                     // Zange: hoher, schmaler Block
          ctx.fillRect(gx-3.5,y-8,7,16);
        } else if(typ==="ANTRITT"){                   // Dyno: zwei Griffe weit auseinander,
                                                       // Sprunglinie dazwischen
          ctx.beginPath();ctx.ellipse(gx-7,y,4,4,0,0,6.283);ctx.fill();
          ctx.beginPath();ctx.ellipse(gx+7,y,4,4,0,0,6.283);ctx.fill();
          ctx.strokeStyle="rgba(255,255,255,.45)";ctx.lineWidth=1;ctx.setLineDash([2,3]);
          ctx.beginPath();ctx.moveTo(gx-4,y);ctx.lineTo(gx+4,y);ctx.stroke();
          ctx.setLineDash([]);
        } else {                                      // Henkel mit Exe (STEHEN, deckt sich
                                                       // mit WAND_EXE_INDIZES): die
                                                       // urspruengliche Ellipse
          ctx.beginPath();ctx.ellipse(gx,y,8,6,0.35,0,6.283);ctx.fill();
          ctx.fillStyle="rgba(255,255,255,.35)";
          ctx.beginPath();ctx.ellipse(gx-2,y-1,3,1.8,0.35,0,6.283);ctx.fill();
        }
      });

      // SICHERUNGSSTATION am Wandfuss. Bis zum Sicht-Audit 16.11. stand hier eine Strichfigur als
      // Sicherer (Gegencheck 3.6) -- die einzige gemalte Person neben lauter PixelLab-Figuren, im
      // Spiel als "Strichmaennchen" sofort sichtbar. Eine echte Sicherer-Figur waere ein neuer
      // Charakter (gesperrt, CLAUDE.md); stattdessen eine Requisite: Seilsack mit aufgeschossenem Seil
      // und Sicherungsgeraet am Bodenanker. Fuesse-Linie wie vorher (sy+17), Seil startet am Geraet.
      // Reine Zeichnung: `sy` und die Seil-/Exen-Geometrie darunter bleiben, wie sie waren.
      const sy=camY(0)+20;
      let seilY=sy-3;
      if(aDa("climbing_seilsack")){
        const ss=aBild.climbing_seilsack;
        ctx.drawImage(ss,Math.round(x-ss.naturalWidth/2),Math.round(sy+17-ss.naturalHeight));
        seilY=sy+17-ss.naturalHeight+6;
      } else {
        // Ersatz, solange das Bild laedt: aufgeschossenes Seil als drei Ringe, keine Person.
        ctx.strokeStyle="#5b6f9a";ctx.lineWidth=2;
        for(let r=0;r<3;r++){ctx.beginPath();ctx.ellipse(x,sy+12-r*3,9-r,3,0,0,6.283);ctx.stroke();}
        seilY=sy+4;
      }

      // KREIDEBEUTEL am Wandfuss (Audit 4.2: "Matten, Sicherer, Kreidebeutel ..."), nur an jeder
      // dritten Route -- Deko-Requisite, kein Einfluss auf Sicherer-/Seil-Geometrie oben.
      if(bz%3===0){
        if(aDa("climbing_kreidebeutel")){
          const kb=aBild.climbing_kreidebeutel;
          // links neben dem Seilsack (16 px halbe Breite), nicht mehr darin
          ctx.drawImage(kb,Math.round(x-18-kb.naturalWidth),Math.round(sy+17-kb.naturalHeight));
        } else {
          ctx.fillStyle="#3a3630"; ctx.beginPath();
          ctx.moveTo(x-13,sy+2); ctx.lineTo(x-7,sy+2); ctx.lineTo(x-6,sy+13); ctx.lineTo(x-15,sy+13);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle="rgba(255,255,255,.4)"; ctx.beginPath(); ctx.ellipse(x-10,sy+1,3,2,0,0,6.283); ctx.fill();
        }
      }

      // SEIL vom Sicherer durch die bereits geklinkten Exen zum Kletterer. "Geklinkt" heisst
      // BUG 2 (Broadcast-Optik-Recherche 27.09., C2): `u.hoch` (die Hoechstmarke, nach der
      // tatsaechlich gewertet wird, s. stepSpurt/bahnRangliste()/MOTOREN.climbing.wert()),
      // NICHT `u.pos`. Nach einem Sturz sinkt `u.pos` auf die Exe darunter (ABRUTSCHEN,
      // stepSpurt) -- mit `u.pos` faerbten sich bereits geklinkte Exen dadurch wieder grau,
      // obwohl der Kletterer sie laengst kontrolliert erreicht hatte. `u.hoch` faellt nie.
      // Reiner Lesezugriff, keine neue Motor-Groesse.
      const u=LAEUFER.find(l=>Math.round(l.bahnZ)===bz);
      const hoch=u?Math.max(0,Math.min(1,(u.hoch??u.pos)||0)):0;
      // Live-Segment des Seils zum Kletterer selbst: die ANGEZEIGTE Position, inklusive der
      // Sturz-Animation aus Bug 3 (`climbAnzeigeAnteil`) -- sonst wuerde das Seil zur alten
      // Live-Position im selben Frame springen, waehrend die Figur noch sichtbar faellt.
      const live=u?climbAnzeigeAnteil(u):0;
      const punkte=[{x,y:seilY}];
      WAND_EXE_INDIZES.forEach(idx=>{
        const posFrac=griffe[idx]; if(posFrac==null||hoch<posFrac)return;
        punkte.push({x,y:camY(posFrac)});
      });
      if(u&&u.fertig==null)punkte.push({x,y:camY(live)});
      ctx.strokeStyle="rgba(230,225,210,.70)";ctx.lineWidth=1.6;
      ctx.beginPath();ctx.moveTo(punkte[0].x,punkte[0].y);
      for(let i=1;i<punkte.length;i++)ctx.lineTo(punkte[i].x,punkte[i].y);
      ctx.stroke();

      // EXEN: kleine Karabinerform, faerbt sichtbar um, sobald geklinkt (Gegencheck-Wortlaut) --
      // und bleibt es, s. Bug-2-Kommentar oben (`hoch` statt `u.pos`).
      WAND_EXE_INDIZES.forEach(idx=>{
        const posFrac=griffe[idx]; if(posFrac==null)return;
        const y=camY(posFrac); if(y<-20||y>H+20)return;
        const geklinkt=hoch>=posFrac;
        ctx.strokeStyle=geklinkt?"#7fd858":"#9a9488";ctx.lineWidth=2;
        ctx.beginPath();ctx.ellipse(x,y,4,6,0,0,6.283);ctx.stroke();
        if(geklinkt){ctx.fillStyle="rgba(127,216,88,.22)";ctx.beginPath();ctx.ellipse(x,y,4,6,0,0,6.283);ctx.fill();}
      });

      // ================== C4b: TOP-LAMPE (Broadcast-Optik-Recherche 27.09., Klasse A)
      // ==================
      // "eine Lampe wie das Zeit-Pad beim Speed": leuchtet in Teamfarbe, sobald diese Route
      // getoppt hat, daneben die bereits enthuellte Zielzeit -- `u.fertig` ist ein reiner
      // Lesezugriff (derselbe Zeitstempel, den bahnZeit()/bahnRangliste() fuer den Endstand
      // benutzen), keine neue Motor-Groesse. FESTE BILDSCHIRMHOEHE (`H*0.10`), NICHT am
      // Sicherer (`sy=camY(0)+20`): die Kamera folgt den Kletterern nach oben (`camY()`
      // haengt an `camViewV()`), sy waere also fast immer laengst aus dem Bild gescrollt,
      // genau in dem Moment, in dem ein Top-out ueberhaupt erst passiert (Sicht-QA-Fund,
      // s. PR-Beschreibung) -- eine Lampe, die niemand je sieht, waere keine Lampe.
      const lampX=x, lampY=H*0.10, getoppt=!!(u&&u.fertig!=null);
      const farbeSeite=u?(u.seite===0?css("--home"):css("--away")):"#7fd858";
      ctx.beginPath();ctx.arc(lampX,lampY,5,0,6.283);
      ctx.fillStyle=getoppt?farbeSeite:"#2a2e22"; ctx.fill();
      ctx.strokeStyle="rgba(255,255,255,.35)"; ctx.lineWidth=1; ctx.stroke();
      if(getoppt){
        ctx.save();
        ctx.globalAlpha=0.30+0.25*Math.abs(Math.sin(buehneT*4));
        ctx.fillStyle=farbeSeite;
        ctx.beginPath();ctx.arc(lampX,lampY,9,0,6.283);ctx.fill();
        ctx.restore();
        const zielTxt=bahnZeitText(bahnSpanneAnzeige(bahnZeit(u)));
        ctx.font="700 7px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle=farbeSeite;
        ctx.textAlign="center"; ctx.fillText("TOP "+zielTxt,lampX,lampY-11);
      }
    }

    // ================== C4a: DUELL-BAND (Broadcast-Optik-Recherche 27.09., Klasse A)
    // ==================
    // Sechs Paare (`Math.floor(bahnZ/2)`, dieselbe Paarbildung wie `druckQuelle:"duell"`,
    // s. BAHN_ART.climbing-Kommentar) klettern auf gespiegelten Routen -- das ist laengst
    // Rock-Master-/Speed-Bildsprache, nur bisher nicht gezeigt. Ein Kaestchen zwischen den
    // beiden Routen eines Paars zeigt den Vorsprung des Fuehrenden IN GRIFFEN der
    // Hoechstmarke (`u.hoch`, dieselbe spoilerfreie Groesse wie beim Seil/den Exen oben),
    // in dessen Teamfarbe, grau bei Gleichstand. Eigener Durchlauf NACH dem Pro-Route-Block
    // oben, weil er BEIDE Routen eines Paars gleichzeitig braucht.
    // FESTE BILDSCHIRMHOEHE (`H*0.145`), NICHT am Sicherer (`camY(0)+50`): derselbe
    // Scroll-Befund wie bei der Top-Lampe (s. Kommentar dort) -- gegen Ende eines engen
    // Rennens, wenn das Band am meisten erzaehlt, waere `camY(0)` laengst nach oben aus dem
    // Bild gewandert. Unter der Top-Lampen-Reihe (`H*0.10`), damit sich beide nicht
    // ueberlappen.
    const bandY=H*0.145;
    for(let p=0;p<Math.floor(n/2);p++){
      const bzA=p*2, bzB=p*2+1;
      const a=LAEUFER.find(l=>Math.round(l.bahnZ)===bzA);
      const b=LAEUFER.find(l=>Math.round(l.bahnZ)===bzB);
      if(!a||!b)continue;
      const xA=wandX(bzA), xB=wandX(bzB), midX=(xA+xB)/2;
      const griffZahl=(hochVal)=>griffe.filter(pos=>hochVal>=pos).length;
      const gA=griffZahl(Math.max(0,Math.min(1,(a.hoch??a.pos)||0)));
      const gB=griffZahl(Math.max(0,Math.min(1,(b.hoch??b.pos)||0)));
      const diff=gA-gB;
      const fuehrtA=diff>0, fuehrtB=diff<0;
      const farbe=fuehrtA?(a.seite===0?css("--home"):css("--away"))
        :fuehrtB?(b.seite===0?css("--home"):css("--away")):"rgba(230,225,210,.55)";
      ctx.fillStyle="rgba(10,8,6,.62)"; ctx.fillRect(midX-17,bandY-9,34,18);
      ctx.strokeStyle=farbe; ctx.lineWidth=1.3; ctx.strokeRect(midX-17,bandY-9,34,18);
      ctx.font="800 10px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle=farbe;
      ctx.textAlign="center"; ctx.textBaseline="middle";
      ctx.fillText(diff===0?"=":(diff>0?"+":"")+diff,midX,bandY+1);

      // C5 (Broadcast-Optik-Recherche 27.09., Klasse A): EXE-SPLITS. Sobald der ZWEITE
      // Partner eines Paars eine der drei WAND_EXE_INDIZES-Exen zum ersten Mal klinkt
      // (`vizExeT[k]` bei BEIDEN gesetzt, s. stepClimbing()), erscheint fuer
      // EXE_SPLIT_DAUER Buehnensekunden eine Delta-Einblendung neben dieser Exe, in
      // Teamfarbe des Schnelleren -- "Exe 2 · +1,4 s" (Doku). `bahnSpanneAnzeige()`
      // rechnet dieselbe Sim->Zuschauer-Umrechnung, die jede andere Bahnzeit auf dieser
      // Buehne schon benutzt (s. bahnZeitText-Kommentar oben).
      WAND_EXE_INDIZES.forEach((idx,k)=>{
        const posFrac=griffe[idx]; if(posFrac==null)return;
        const tA=a.vizExeT&&a.vizExeT[k], tB=b.vizExeT&&b.vizExeT[k];
        if(tA==null||tB==null)return;
        const zweiterT=Math.max(tA,tB);
        if(rennT-zweiterT>=EXE_SPLIT_DAUER)return; // laengst wieder ausgeblendet
        const y=camY(posFrac); if(y<-20||y>H+20)return;
        const deltaSim=Math.abs(tA-tB);
        const deltaTxt=bahnZeitText(bahnSpanneAnzeige(deltaSim));
        const schnellerFarbe=(tA<tB?a:b).seite===0?css("--home"):css("--away");
        ctx.font="700 8px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle=schnellerFarbe;
        ctx.textAlign="center"; ctx.textBaseline="middle";
        ctx.fillText("Exe "+(k+1)+" · +"+deltaTxt,midX,y-14);
      });
    }

    // ---- Countdown (Bug 1, Broadcast-Optik-Recherche 27.09., C1; UEBERARBEITET
    // Climbing-Audit-Fund, Broadcast-Optik Phase 5, 28.09., Klasse A): der Opus-Audit
    // verglich Climbing direkt mit dem Nachbarn Breaking und fand die bisherige Fassung --
    // 12px System-UI, kein Rahmen, 65 % Deckkraft, unten rechts -- "eine kaum sichtbare
    // Ecknotiz", waehrend Breaking "wie echte TV-Grafik" liest. Ersetzt durch dieselbe
    // Kastenform, die die Basketball-Wurfuhr (zeichneShotClock(), s. dort) fuer denselben
    // Anwendungsfall -- eine ablaufende Uhr, die der Zuschauer im Blick behalten soll --
    // im selben Paket schon zeigt: gefuellte Box mit Rahmen, fette Ziffern, rot und
    // pulsierend sobald es knapp wird, statt reinem Text auf der Felswand. Position bleibt
    // unten rechts (dort steht bei Climbing nichts im Weg, s. PR-Beschreibung/Screenshot-
    // Gegenprobe) -- rein die GROESSE und die Box machen aus der Notiz eine Anzeige.
    {
      const zl=BA().zeitlimit;
      const boxW=104, boxH=36, bx=W-14-boxW, by=H-14-boxH;
      ctx.save();
      ctx.textAlign="center";ctx.textBaseline="alphabetic";
      // OHNE ZEITLIMIT (18.11.): statt einer Restzeit, die es nicht mehr gibt, zaehlt die Box, wie
      // viele schon oben sind -- dieselbe Stelle, dieselbe Kastenform.
      if(!zl){
        const oben=LAEUFER.filter(u=>u.fertig!=null&&!u.raus).length, alle=LAEUFER.length;
        ctx.fillStyle="rgba(17,24,35,.82)"; ctx.fillRect(bx,by,boxW,boxH);
        ctx.strokeStyle="rgba(255,255,255,.4)"; ctx.lineWidth=1.4; ctx.strokeRect(bx,by,boxW,boxH);
        ctx.font="700 8.5px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="rgba(255,255,255,.78)";
        ctx.fillText("OBEN",bx+boxW/2,by+12);
        ctx.font="800 19px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#fff";
        ctx.fillText(oben+" / "+alle,bx+boxW/2,by+31);
      } else if(zl){
        const restEcht=Math.max(0,zl-rennT)*zeitFaktor();
        const mm=Math.floor(restEcht/60), ss=Math.floor(restEcht%60);
        const knapp=restEcht<=10;
        ctx.fillStyle=knapp
          ?("rgba(198,42,48,"+(0.75+0.25*Math.abs(Math.sin(rennT*6))).toFixed(3)+")")
          :"rgba(17,24,35,.82)";
        ctx.fillRect(bx,by,boxW,boxH);
        ctx.strokeStyle=knapp?"#fff":"rgba(255,255,255,.4)"; ctx.lineWidth=1.4;
        ctx.strokeRect(bx,by,boxW,boxH);
        ctx.font="700 8.5px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="rgba(255,255,255,.78)";
        ctx.fillText("ZEITLIMIT",bx+boxW/2,by+12);
        ctx.font="800 19px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#fff";
        ctx.fillText(mm+":"+String(ss).padStart(2,"0"),bx+boxW/2,by+31);
      } else {
        // Fallback, falls `zeitlimit` einmal fehlt (Sonden/Fallback-Rezepte): weiterhin klar
        // als inaktiv erkennbar, statt eine Zeit zu behaupten, die es nicht gibt.
        ctx.fillStyle="rgba(17,24,35,.6)"; ctx.fillRect(bx,by,boxW,boxH);
        ctx.strokeStyle="rgba(255,255,255,.25)"; ctx.lineWidth=1; ctx.strokeRect(bx,by,boxW,boxH);
        ctx.font="700 9px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="rgba(230,225,210,.6)";
        ctx.fillText("ZEITLIMIT",bx+boxW/2,by+16);
        ctx.font="600 9px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="rgba(230,225,210,.5)";
        ctx.fillText("kein Limit",bx+boxW/2,by+29);
      }
      ctx.restore();
    }
    ctx.textAlign="left";
  }

  // BODEN DER STAFFELBAHN. Stadionform statt Ellipse, s. die ausfuehrliche Herleitung
  // mit Quellen am OVAL_*-Block bei `ovalPunkt()` weiter unten. Diese Zeichnung folgt der
  // Laeufer-Geometrie 1:1, weil sie DIESELBE Funktion benutzt: `bahnPfad(r)` ist der
  // Canvas-Pfad zu genau der Kurve, die `bahnPunkt(anteil,r)` punktweise abfaehrt. Damit
  // kann Boden und Laeufer gar nicht mehr auseinanderlaufen — vorher waren es zwei
  // getrennte Formeln, die nur zufaellig dieselbe Ellipse trafen.
  //
  // TON (Ziel 6, A4, Opus-Plan Abschnitt 5.2): Publikums-Loop, exakt dasselbe Muster wie
  // hebenPublikumAn/tonLoopStart("gewichtheben") bei bodenHeben() und takeshiPublikumAn/
  // tonLoopStart("takeshis-castle") bei bodenTakeshiRoute() (":17578") -- inklusive des
  // N1-Fixes aus Opus-Review PR #879: reset() setzt staffelPublikumAn unten explizit
  // zurueck, sonst haelt die Flagge nach dem ersten Reset "schon gestartet" und der Loop
  // kommt im zweiten Staffel-Rennen nie wieder (Loop-Reset-Gegenversuch, s. PR-Verifikation).
  let staffelPublikumAn=false;
  function bodenSpurtOval(){
    if(!staffelPublikumAn){ tonLoopStart("staffel"); staffelPublikumAn=true; }
    // KULISSE (Kulissen-Integration 07.11., s. scripts/baue-kulisse-buehnen.py): Stadion der PixelLab-
    // Szene, Tartan genau im Bahnring von bahnPfad(), gestreifter Rasen innen. Ersetzt Rasen, Verlauf,
    // Innenfeld und Bahnfuellung; Linien, Wechselzonen-Marken und Ziel zeichnet der Motor weiter.
    const mitKulisse=kulisseZeichnen();
    const rAussen=OVAL_R_AUSSEN, rInnen=OVAL_R_AUSSEN-OVAL_BAHNEN*OVAL_BAHN_ABSTAND;
    if(!mitKulisse){
    const rasen=aMust("rasen");
    if(rasen){ ctx.fillStyle=rasen;ctx.fillRect(0,0,W,H); }
    else { const g=ctx.createLinearGradient(0,0,0,H);
      g.addColorStop(0,"#2f4a2a");g.addColorStop(1,"#22381f");
      ctx.fillStyle=g;ctx.fillRect(0,0,W,H); }
    const v=ctx.createLinearGradient(0,0,0,H);
    v.addColorStop(0,"rgba(0,0,0,.28)");v.addColorStop(0.5,"rgba(0,0,0,0)");
    v.addColorStop(1,"rgba(0,0,0,.30)");
    ctx.fillStyle=v;ctx.fillRect(0,0,W,H);

    // ---- 1. INNENFELD, zuerst. Dunkleres, kuehleres Gruen als der Rasen aussen — der
    // Stadioninnenraum liegt im Schatten der Tribuenen. Ohne ihn ginge die Bahn in einer
    // durchgehenden Wiese unter, statt sich davon abzuheben.
    ctx.beginPath(); bahnPfad(rInnen);
    ctx.fillStyle="#1b3a21"; ctx.fill();

    // ---- 2. BELAG. Die Flaeche ZWISCHEN Aussen- und Innenkante, als Fuellung mit
    // "evenodd" (beide Konturen in EINEM Pfad — evenodd stanzt die innere heraus). Vorher
    // war es ein dicker STRICH auf der Mittellinie; ein Strich hat eine konstante Breite in
    // Pixeln, folgt der Stauchung also nicht, und genau dadurch wurde der Ring an den
    // Scheiteln links und rechts sichtbar zu dick.
    ctx.save();
    ctx.beginPath();
    bahnPfad(rAussen); bahnPfad(rInnen);
    ctx.fillStyle="#b5442f";                 // Ziegelrot (Mondo-Bahn), s. Herleitung Punkt 4
    ctx.fill("evenodd");
    // Leichte Aufhellung nach vorn: die untere Haelfte liegt naeher an der Kamera und
    // bekommt auf jedem Stadionbild mehr Licht ab als die Gegengerade im Hintergrund.
    ctx.clip("evenodd");
    const lg=ctx.createLinearGradient(0,OVAL_CY-rAussen*OVAL_STAUCH,0,OVAL_CY+rAussen*OVAL_STAUCH);
    lg.addColorStop(0,"rgba(0,0,0,.22)"); lg.addColorStop(0.55,"rgba(0,0,0,0)");
    lg.addColorStop(1,"rgba(255,255,255,.07)");
    ctx.fillStyle=lg; ctx.fillRect(0,0,W,H);
    // Dieselbe Koernung wie die Gerade (bodenSaat) — Struktur statt lackierter Flaeche.
    // Innerhalb des Clips gestreut, deshalb genuegt ein grobes Rechteckraster.
    ctx.globalAlpha=0.10;
    for(let i=0;i<420;i++){
      const x=bodenSaat(i+300)*W, y=OVAL_CY+(bodenSaat(i+340)*2-1)*rAussen*OVAL_STAUCH;
      ctx.fillStyle=bodenSaat(i+380)>0.5?"#fff":"#000";
      ctx.fillRect(x,y,2,2);
    }
    ctx.restore();
    }

    // ---- 3. BAHNLINIEN. Jetzt echte Parallelkurven (gleiche Geradenlaenge, Radius je
    // Spurgrenze) — der Abstand ist ueberall gleich, statt an den Scheiteln auf Null zu
    // fallen. Das war der groesste sichtbare Fehler am alten Bild.
    ctx.strokeStyle="rgba(255,255,255,.40)"; ctx.lineWidth=1.4;
    for(let i=1;i<OVAL_BAHNEN;i++){ ctx.beginPath(); bahnPfad(rInnen+i*OVAL_BAHN_ABSTAND); ctx.stroke(); }
    // Aussenkante etwas kraeftiger, Innenkante als weisser RANDSTEIN — auf jedem
    // Stadionbild die auffaelligste Linie ueberhaupt und das, was Bahn und Innenfeld
    // sichtbar trennt (World Athletics: erhoehter Bord an der Innenkante von Bahn 1).
    ctx.strokeStyle="rgba(255,255,255,.55)"; ctx.lineWidth=2;
    ctx.beginPath(); bahnPfad(rAussen); ctx.stroke();
    ctx.strokeStyle="rgba(255,255,255,.92)"; ctx.lineWidth=3;
    ctx.beginPath(); bahnPfad(rInnen); ctx.stroke();

    // ---- 3b. BAHNNUMMERN (Kulissen-Audit 08.11., Abschnitt 4.8c, Politur): jede echte Bahn
    // traegt ihre Nummer, innen=1 bis aussen=OVAL_BAHNEN (World Athletics zaehlt Bahn 1 von
    // innen). Etwas VOR der Ziellinie (anteil -0.045), damit die Ziffern die Wechselzonen-
    // Dreiecke aus Schritt 4 und den "ZIEL"-Schriftzug aus Schritt 5 nicht ueberdecken. Reine
    // Anzeige -- liest nur ovalSpurR()/bahnPunkt(), die die Simulation ohnehin schon fuer die
    // Wechselzonen benutzt.
    ctx.save();
    ctx.font="600 10px 'RaniraSeason',Georgia,'Times New Roman',serif";
    ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.fillStyle="rgba(255,255,255,.5)";
    for(let i=0;i<OVAL_BAHNEN;i++){
      const p=bahnPunkt(-0.045,ovalSpurR(i));
      ctx.fillText(String(i+1),p.x,p.y);
    }
    ctx.restore();

    // ---- 4. WECHSELZONEN. Auf einer echten Staffelbahn steht in der Bahnmitte an jeder
    // Zone ein Dreieck (30-m-Zone, World Athletics seit 2018). Bei uns liegen die Zonen an
    // den Beingrenzen, also — bei OVAL_BEINE_JE_RUNDE=2 — an der Ziellinie (Anteil 0) und
    // auf der Gegengeraden (Anteil 0,5). Sie sagen dem Zuschauer, wo der naechste Wechsel
    // faellt, und sind der zweite Grund, warum die Bahn jetzt als Bahn lesbar ist.
    for(let z=0;z<OVAL_BEINE_JE_RUNDE;z++){
      const a=z/OVAL_BEINE_JE_RUNDE, obenZone=ovalAmZiel(a);
      for(let i=0;i<OVAL_BAHNEN;i++){
        const p=bahnPunkt(a,ovalSpurR(i));
        const h=obenZone?6:-6;
        ctx.fillStyle="rgba(255,225,120,.75)";
        ctx.beginPath();
        ctx.moveTo(p.x,p.y+h); ctx.lineTo(p.x-4.5,p.y-h*0.35); ctx.lineTo(p.x+4.5,p.y-h*0.35);
        ctx.closePath(); ctx.fill();
      }
    }

    // ---- 5. ZIELLINIE, oben in der Mitte der Zielgeraden (Anteil 0). Beide Zonen liegen
    // auf einer GERADEN, die Linie steht dort also senkrecht auf der Bahn und ist ein
    // simples Lot von der Innen- zur Aussenkante. Kariert statt gestrichelt — das ist das
    // Muster, an dem man eine Ziellinie auf jedem Uebertragungsbild erkennt.
    const yA=OVAL_CY-rAussen*OVAL_STAUCH, yI=OVAL_CY-rInnen*OVAL_STAUCH;
    const kn=14, kh=(yI-yA)/kn;
    for(let i=0;i<kn;i++){
      ctx.fillStyle=(i%2===0)?"#fff":"rgba(20,20,20,.85)";
      ctx.fillRect(OVAL_CX-3.5,yA+i*kh,7,kh+0.5);
    }
    ctx.fillStyle="rgba(255,255,255,.85)";
    ctx.font="600 9px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.textAlign="center";
    ctx.fillText("ZIEL",OVAL_CX,yI+11);

    // ST-4: FUEHRUNGSVERLAUF IM INNENFELD (Abschnitt 4.3, Chris' "ohne Stats sehen, wer wen
    // besiegt" fuer die Staffel). Die groesste leere Flaeche des Bildes (Abschnitt 4.1) wird
    // zu einer flachen Linie: x-Achse die Rennzeit, y-Achse das Delta aus
    // staffelZeitDelta() (oben Heim, unten Gast) -- ein Fuehrungswechsel ist sichtbar das
    // Kreuzen der Mittellinie, ein verpatzter Wechsel ein Knick (die "Game Flow"-Grafik aus
    // NBA-Uebertragungen, Sehgewohnheit). `staffelVerlauf`/`staffelBeinMarken` sind reine
    // Anzeige-Puffer, von updateHudBahn() gefuellt -- diese Zeichnung liest sie nur.
    if(staffelVerlauf.length>1){
      const maxT=staffelVerlauf[staffelVerlauf.length-1].t||1;
      const gx0=OVAL_CX-Math.min(110,rInnen*0.80), gx1=OVAL_CX+Math.min(110,rInnen*0.80);
      const gyMid=OVAL_CY, gyHalf=Math.min(34,rInnen*OVAL_STAUCH*0.55);
      const gxOf=(tm)=>gx0+Math.min(1,Math.max(0,tm/maxT))*(gx1-gx0);
      const gyOf=(delta,seite)=>{
        const signed=seite===0?delta:seite===1?-delta:0;
        return gyMid-Math.max(-1,Math.min(1,signed/5))*gyHalf;      // dieselbe 5-s-Skala wie #bhDelta
      };
      ctx.save();
      ctx.strokeStyle="rgba(255,255,255,.35)"; ctx.lineWidth=1;
      ctx.beginPath(); ctx.moveTo(gx0,gyMid); ctx.lineTo(gx1,gyMid); ctx.stroke();
      // SENKRECHTE STRICHE FUER DIE BEINGRENZEN (Abschnitt 4.3) -- jeder echte Wechsel,
      // egal welcher Seite, s. Kommentar an `staffelBeinMarken` oben.
      ctx.strokeStyle="rgba(255,225,120,.35)"; ctx.lineWidth=1;
      for(const tm of staffelBeinMarken){
        const x=gxOf(tm);
        ctx.beginPath(); ctx.moveTo(x,gyMid-gyHalf); ctx.lineTo(x,gyMid+gyHalf); ctx.stroke();
      }
      ctx.lineWidth=2.2;
      for(let i=1;i<staffelVerlauf.length;i++){
        const a=staffelVerlauf[i-1], b=staffelVerlauf[i];
        ctx.strokeStyle=b.seite===0?"#f2a03d":b.seite===1?"#45b0c9":"rgba(255,255,255,.4)";
        ctx.beginPath(); ctx.moveTo(gxOf(a.t),gyOf(a.delta,a.seite)); ctx.lineTo(gxOf(b.t),gyOf(b.delta,b.seite)); ctx.stroke();
      }
      ctx.restore();
    }
  }

