(async () => {
  "use strict";
  // Math dieser Engine: in jedem Browser und in Node dieselben Rundungen (Modul 00-04). Vor jeder ersten Nutzung.
  const Math=olyMatheErzeugen(globalThis.Math);
  // Eigene Skript-URL, solange sie noch greifbar ist (document.currentScript gilt nur im
  // synchronen Teil, also vor dem ersten await weiter unten) — Basis fuer die Bildpfade der
  // PixelLab-Figuren, s. PIXEL_FIGUR_BASIS.
  const PIXEL_FIGUR_SKRIPT_SRC=(typeof document!=="undefined"&&document.currentScript&&document.currentScript.src)||"";
  // STOPP-ZUSTAND GANZ OBEN (TDZ: tonKontext()/loop() koennen vor der spaeteren Stopp-Logik laufen) und das
  // eigene <script>-Element, solange document.currentScript noch greifbar ist: wird es vom Host entfernt
  // (Remount waehrend die 19,7-MB-Datei noch laedt), erkennt sich die ALTE Instanz daran selbst, auch
  // wenn sie inzwischen ein neues #cv vorfindet (Opus-Review #1510, SOLLTE 1).
  let instanzGestoppt=false;
  const MEIN_SKRIPT=(typeof document!=="undefined"&&document.currentScript)||null;
  // FONT-SETTER ENTPRELLT (Performance-Review 16.11.): `ctx.font=` parst bei JEDER Zuweisung die
  // CSS-Schrift neu, auch bei gleichem Wert -- die heissen Zeichenpfade (Spurt, Takeshi-Route, I-Spy)
  // setzten 35-110 Mal je Bild dieselben drei, vier Schriften. setzeFont() schreibt nur, wenn der
  // Kontext die Schrift nicht schon hat. Verglichen wird gegen die vom Browser NORMALISIERTE Form
  // (einmal je Schriftstring ausgelesen), weil `ctx.font` den Wert nicht unveraendert zurueckgibt.
  // Greift auch nach save()/restore() richtig, weil immer der echte Kontextwert gelesen wird.
  const FONT_NORM=new Map();
  function setzeFont(c,f){
    const n=FONT_NORM.get(f);
    if(n!==undefined&&c.font===n)return;
    c.font=f;
    if(n===undefined)FONT_NORM.set(f,c.font);
  }
  // ENGINE-BILDER ALS DATEIEN (Task #165, Performance-Paket 3 "Ladezeit", 16.11.). Die Blaetter
  // in SPRITES und B_SPRITES unten waren bis hierher 532 eingebettete data:-URIs (15 MB Text in
  // dieser Datei). scripts/lagere-engine-bilder-aus.mjs hat sie ausgelagert: jeder Wert ist jetzt
  // ein Pfad RELATIV ZU DIESER DATEI — `engine-bilder/<inhaltshash>.png` (immutable gecacht, s.
  // next.config.ts) oder `../sprites/...png#<inhaltshash>`, wo das Bild byte-gleich schon unter
  // public/sprites liegt. Aufgeloest wie PIXEL_FIGUR_BASIS gegen die eigene Skript-URL, damit
  // standalone (/mockups/battle-mode.html) und im Next-Host gleich. Ein data:-Wert (Stand nach
  // `--einlagern`) wird unveraendert gesetzt.
  //
  // DATEI-PROTOKOLL / FREMDE HERKUNFT: ein Bild aus einer file://-URL (Headless-Runner,
  // Fingerabdruck, Messskripte) "verschmutzt" die Leinwand, auf die es gezeichnet wird —
  // getImageData() wirft danach, und davon leben die Umfaerbung (faerbe/bFaerbe/...),
  // hoehenKorrektur und renderProbe. data:-URIs hatten dieses Problem nie. Ausserhalb gleicher
  // http(s)-Herkunft laedt der Motor deshalb ERST EIN Probebild und prueft, ob dessen Pixel
  // lesbar bleiben (Chromium mit --allow-file-access-from-files: ja). Nur dann laedt er den Rest;
  // sonst bleibt jedes Bild ohne src (complete=true, Breite 0) — exakt der Zustand, den der
  // Node-Motor (lib/battle/arena-node-motor.mjs, NachgebildetesBild) schon immer hat, und den
  // jeder Zeichenpfad ueber seine `!im.width`-Wache abfaengt. Reine Anzeige: die Simulation
  // liest keine Bildpixel (Beleg: scripts/pruefe-wertung-fingerabdruck.mjs, unveraendert).
  const ENGINE_BILD_BASIS=(()=>{
    try{ if(PIXEL_FIGUR_SKRIPT_SRC)return new URL("./",PIXEL_FIGUR_SKRIPT_SRC).href; }catch{}
    return "/mockups/";
  })();
  const ENGINE_BILD_DIREKT=(()=>{
    try{
      if(typeof window==="undefined"||!window.location||!/^https?:$/.test(window.location.protocol))return false;
      return new URL(ENGINE_BILD_BASIS,window.location.href).origin===window.location.origin;
    }catch{ return false; }
  })();
  let engineBildProbe=ENGINE_BILD_DIREKT?2:0;  // 0 offen, 1 laeuft, 2 lesbar, 3 gesperrt
  const engineBildWarte=[];                    // [Bild, URL] bis die Probe entschieden hat
  let engineBilderOffen=0;                     // gestartet, aber weder geladen noch gescheitert
  // LADER (18.12., TDM Runde 2): Hintergrund-Bilder (Prio 2: die Baukasten-Blaetter SPRITES/B_SPRITES fuer ALLE Disziplinen, ueber 500 Dateien) laufen
  // mit hoechstens ENGINE_HINTERGRUND_PARALLEL gleichzeitigen Abrufen, damit die Bilder des aktuellen Spiels (Prio 0/1: Buehne, Requisiten, Figuren)
  // nicht hinter ihnen im Netz stehen. Wer sie braucht (Figur ohne PixelLab-Satz, andere Disziplin), stuft sie mit engineBilderHochstufen() hoch.
  // Reine Anzeige (Bildabruf), nichts in Rechnung oder Spielstand.
  const ENGINE_HINTERGRUND_PARALLEL=3;
  const engineBildSchlange=[];                 // [Bild, URL] der noch nicht gestarteten Prio-2-Bilder
  let engineHintergrundFrei=false;             // true = Hintergrund laeuft ohne Grenze (hochgestuft)
  let engineHintergrundLaeuft=0;               // gestartete, noch offene Prio-2-Bilder
  // Alle gestarteten Bilder da (oder gescheitert): Messwerte, die aus Bildpixeln abgeleitet und
  // je Name zwischengespeichert werden, verwerfen — vor dem Laden gemessen waeren sie die
  // Rueckfallwerte (Figur transparent) und blieben es sonst fuer die ganze Sitzung. Danach ein
  // Standbild neu zeichnen, wie es die Kulisse beim Nachladen tut.
  //
  // Die DOM-Ansichten (Kaderliste, Aufstellung, Spielerprofil) zeichnen ihre Figuren-Leinwaende
  // nur beim Rendern -- beim Start (Dateiende) meist noch ohne Bilder. Sie werden deshalb hier
  // EINMAL neu gebaut, genau wie der Startaufruf am Dateiende (ohne reset(): kein Spielzustand
  // wird angefasst). Kommen die Bilder vor dem Startaufruf an (nur moeglich im postMessage-Pfad
  // mit seinem await), uebernimmt der Startaufruf das selbst.
  let engineStartFertig=false;
  // STARTLAUF AUSLASSEN (28.12., Tempo): `reset()` am Modulende baut sonst ein ganzes TDM-Gefecht, das der Node-Rechner nie ansieht
  // (2 bis 4 s je Disziplin). Nur arena-node-motor.mjs setzt die Flagge; im Browser ist sie nie da. Gelesen in build() und zeitFaktor().
  const startlaufAusgelassen=window.__olyOhneStartlauf===true;
  function engineBilderAngekommen(){
    if(instanzGestoppt)return;
    try{ hoehenKorrSpeicher.clear(); blattSpanneSpeicher.clear(); sandsackHandFarbeSpeicher.clear(); }catch{}
    if(!engineStartFertig)return;
    try{ renderAll(); renderProfile(); }catch{}
    try{ if(!running)draw(); }catch{}
  }
  function engineBildStarten(im,url,hintergrund){
    engineBilderOffen++;
    if(hintergrund)engineHintergrundLaeuft++;
    let offen=true;
    const fertig=()=>{ if(!offen)return; offen=false; if(hintergrund)engineHintergrundLaeuft--; if(--engineBilderOffen===0&&!engineBildSchlange.length)engineBilderAngekommen(); if(hintergrund)engineBildPumpe(); };
    im.addEventListener("load",fertig);
    im.addEventListener("error",fertig);
    im.src=url;
  }
  // Startet Wartende der Hintergrund-Schlange, solange die Grenze es erlaubt (hochgestuft: alle).
  function engineBildPumpe(){
    while(engineBildSchlange.length&&(engineHintergrundFrei||engineHintergrundLaeuft<ENGINE_HINTERGRUND_PARALLEL)){
      const [im,u]=engineBildSchlange.shift(); engineBildStarten(im,u,!engineHintergrundFrei);
    }
  }
  // Hintergrund-Bilder gelten ab jetzt als gebraucht (Figur ohne PixelLab-Satz, Disziplin ausser TDM): alle ohne Grenze laden.
  function engineBilderHochstufen(){ if(engineHintergrundFrei)return; engineHintergrundFrei=true; engineBildPumpe(); }
  // Bild eines Hintergrund-Abrufs: mit Grenze in die Schlange (nach dem Hochstufen sofort).
  function engineBildHintergrundStarten(im,url){
    if(engineHintergrundFrei){ engineBildStarten(im,url,false); return; }
    engineBildSchlange.push([im,url]); engineBildPumpe();
  }
  function engineBildProbeStarten(url){
    if(engineBildProbe!==0)return;
    engineBildProbe=1;
    const entscheide=(lesbar)=>{
      engineBildProbe=lesbar?2:3;
      const warte=engineBildWarte.splice(0);
      if(lesbar){ for(const [im,u,hg] of warte){ if(hg)engineBildHintergrundStarten(im,u); else engineBildStarten(im,u); } }
      else { try{ console.warn("battle-mode.engine: Engine-Bilder unter "+((window.location&&window.location.protocol)||"?")+
        " nicht pixellesbar -- Figuren-Blaetter bleiben aus (Chromium: --allow-file-access-from-files)."); }catch{} }
    };
    try{
      const p=new Image();
      p.onload=()=>{
        let lesbar=false;
        try{
          const c=document.createElement("canvas"); c.width=1; c.height=1;
          const x=c.getContext("2d"); x.drawImage(p,0,0); x.getImageData(0,0,1,1); lesbar=true;
        }catch{}
        entscheide(lesbar);
      };
      p.onerror=()=>entscheide(false);
      p.src=url;
    }catch{ engineBildProbe=3; engineBildWarte.length=0; }
  }
  function engineBild(wert,hintergrund){
    const im=new Image();
    if(typeof wert!=="string"||!wert)return im;
    if(wert.startsWith("data:")){ im.src=wert; return im; }
    const url=ENGINE_BILD_BASIS+wert;
    if(engineBildProbe===2){ if(hintergrund)engineBildHintergrundStarten(im,url); else engineBildStarten(im,url); }
    else if(engineBildProbe!==3){ engineBildWarte.push([im,url,!!hintergrund]); engineBildProbeStarten(url); }
    return im;
  }
  // Fuer den Anpfiff (spielLaeuft wartet wie auf die PixelLab-Figuren) und die Sonde figurenStand.
  // nurVordergrund: der Anpfiff wartet nicht auf Hintergrund-Bilder (laufende und wartende), solange sie nicht hochgestuft sind.
  const engineBilderGeladen=(nurVordergrund)=>nurVordergrund&&!engineHintergrundFrei
    ?(engineBilderOffen-engineHintergrundLaeuft===0&&!engineBildWarte.some(w=>!w[2]))
    :(engineBilderOffen===0&&engineBildWarte.length===0&&engineBildSchlange.length===0);
  // ===================================================================================
  // SPRITES.
  //
  // Ab hier wird gezeichnet, nicht gerechnet. Das ist die Probe auf die Behauptung, das
  // Zeichnen sei von der Simulation getrennt: unten aendert sich KEINE Zeile Kampflogik.
  // Jeder Kaempfer bekommt einen Bauplan — welche Ebenen, welcher Hautton — und die
  // Zeichenschleife setzt ihn aus denselben Blaettern zusammen wie der Sprite-Entwurf.
  //
  // Der Hautton entsteht durch Farbtausch: der Baukasten speichert jede Ebene einmal im
  // Ton "light" und tauscht die sechs Farben der Rampe. Ein gruener Ork und eine blaue
  // Echse sind dieselbe Datei.
  const SPRITES={"body_walk": "../sprites/baukasten/k_walk.png#1e0e8f0c11ba", "kboarman_idle": "../sprites/baukasten/kopf_boarman_idle.png#9b24f98fe228", "kboarman_walk": "../sprites/baukasten/kopf_boarman_walk.png#0fc5d444fd59", "kboarman_run": "../sprites/baukasten/kopf_boarman_run.png#84d55893e12d", "kboarman_hurt": "../sprites/baukasten/kopf_boarman_hurt.png#39c852cf4ec7", "kboarman_shoot": "../sprites/baukasten/kopf_boarman_shoot.png#9f56a4d710f3", "kfrankenstein_idle": "../sprites/baukasten/kopf_frankenstein_idle.png#551d0db77e60", "kfrankenstein_walk": "../sprites/baukasten/kopf_frankenstein_walk.png#2c0f13628889", "kfrankenstein_run": "../sprites/baukasten/kopf_frankenstein_run.png#90b591dc275d", "kfrankenstein_hurt": "../sprites/baukasten/kopf_frankenstein_hurt.png#8e026f015157", "kfrankenstein_shoot": "../sprites/baukasten/kopf_frankenstein_shoot.png#14069b762597", "kgoblin_idle": "../sprites/baukasten/kopf_goblin_idle.png#025a1f9fad3b", "kgoblin_walk": "../sprites/baukasten/kopf_goblin_walk.png#90db7dcaa5c0", "kgoblin_run": "../sprites/baukasten/kopf_goblin_run.png#56aaca25f160", "kgoblin_hurt": "../sprites/baukasten/kopf_goblin_hurt.png#8116f85f97e0", "kgoblin_shoot": "../sprites/baukasten/kopf_goblin_shoot.png#0c631e42cc08", "kjack_idle": "../sprites/baukasten/kopf_jack_idle.png#7e507b96470d", "kjack_walk": "../sprites/baukasten/kopf_jack_walk.png#9ee4fda763c5", "kjack_run": "../sprites/baukasten/kopf_jack_run.png#544bb09bf46d", "kjack_hurt": "../sprites/baukasten/kopf_jack_hurt.png#ffc8ce2804b5", "kjack_shoot": "../sprites/baukasten/kopf_jack_shoot.png#024f140d69e9", "kminotaur_idle": "../sprites/baukasten/kopf_minotaur_idle.png#42055caec27d", "kminotaur_walk": "../sprites/baukasten/kopf_minotaur_walk.png#0dc956d0ce22", "kminotaur_run": "../sprites/baukasten/kopf_minotaur_run.png#b2ef1a155ca9", "kminotaur_hurt": "../sprites/baukasten/kopf_minotaur_hurt.png#5551c97b2e10", "kminotaur_shoot": "../sprites/baukasten/kopf_minotaur_shoot.png#70d1200714bc", "kmouse_idle": "../sprites/baukasten/kopf_mouse_idle.png#1cb348e4a512", "kmouse_walk": "../sprites/baukasten/kopf_mouse_walk.png#46cabdf84279", "kmouse_run": "../sprites/baukasten/kopf_mouse_run.png#b24b10440771", "kmouse_hurt": "../sprites/baukasten/kopf_mouse_hurt.png#60d414c7277e", "kmouse_shoot": "../sprites/baukasten/kopf_mouse_shoot.png#67914260f764", "kpig_idle": "../sprites/baukasten/kopf_pig_idle.png#b94192ccd3c8", "kpig_walk": "../sprites/baukasten/kopf_pig_walk.png#fbb1645f6cfa", "kpig_run": "../sprites/baukasten/kopf_pig_run.png#c44aef443b07", "kpig_hurt": "../sprites/baukasten/kopf_pig_hurt.png#8166ba907039", "kpig_shoot": "../sprites/baukasten/kopf_pig_shoot.png#a5bd4af8aaed", "krabbit_idle": "../sprites/baukasten/kopf_rabbit_idle.png#fb4f440ba43c", "krabbit_walk": "../sprites/baukasten/kopf_rabbit_walk.png#024723bf9ac4", "krabbit_run": "../sprites/baukasten/kopf_rabbit_run.png#0bb926f6775b", "krabbit_hurt": "../sprites/baukasten/kopf_rabbit_hurt.png#49a226c5f648", "krabbit_shoot": "../sprites/baukasten/kopf_rabbit_shoot.png#fbff050e7a06", "krat_idle": "../sprites/baukasten/kopf_rat_idle.png#03e0084c6584", "krat_walk": "../sprites/baukasten/kopf_rat_walk.png#b8d249925d3d", "krat_run": "../sprites/baukasten/kopf_rat_run.png#d2ae8b92186c", "krat_hurt": "../sprites/baukasten/kopf_rat_hurt.png#c730bc56b76c", "krat_shoot": "../sprites/baukasten/kopf_rat_shoot.png#618353753b24", "ksheep_idle": "../sprites/baukasten/kopf_sheep_idle.png#a1de6dfba76d", "ksheep_walk": "../sprites/baukasten/kopf_sheep_walk.png#6d206cc9b379", "ksheep_run": "../sprites/baukasten/kopf_sheep_run.png#f78d9cd8a06d", "ksheep_hurt": "../sprites/baukasten/kopf_sheep_hurt.png#d68fbf4e6559", "ksheep_shoot": "../sprites/baukasten/kopf_sheep_shoot.png#be4c843de5b0", "kskeleton_idle": "../sprites/baukasten/kopf_skeleton_idle.png#0740c55c46b2", "kskeleton_walk": "../sprites/baukasten/kopf_skeleton_walk.png#dc126515750a", "kskeleton_run": "../sprites/baukasten/kopf_skeleton_run.png#a1d3bce7743e", "kskeleton_hurt": "../sprites/baukasten/kopf_skeleton_hurt.png#67e986b30cfc", "kskeleton_shoot": "../sprites/baukasten/kopf_skeleton_shoot.png#e7739c7ca23d", "ktroll_idle": "../sprites/baukasten/kopf_troll_idle.png#f1b2a2371da0", "ktroll_walk": "../sprites/baukasten/kopf_troll_walk.png#114a9d9ad5f1", "ktroll_run": "../sprites/baukasten/kopf_troll_run.png#1afe2ffa5539", "ktroll_hurt": "../sprites/baukasten/kopf_troll_hurt.png#a48dfee2c906", "ktroll_shoot": "../sprites/baukasten/kopf_troll_shoot.png#20494d2037a9", "kvampire_idle": "../sprites/baukasten/kopf_vampire_idle.png#5af3875aab69", "kvampire_walk": "../sprites/baukasten/kopf_vampire_walk.png#b9106cfb98ae", "kvampire_run": "../sprites/baukasten/kopf_vampire_run.png#af5ccda9f487", "kvampire_hurt": "../sprites/baukasten/kopf_vampire_hurt.png#b72cdcf52e16", "kvampire_shoot": "../sprites/baukasten/kopf_vampire_shoot.png#5b65604fba30", "kwartotaur_idle": "../sprites/baukasten/kopf_wartotaur_idle.png#3e60708add1b", "kwartotaur_walk": "../sprites/baukasten/kopf_wartotaur_walk.png#d74683477fe0", "kwartotaur_run": "../sprites/baukasten/kopf_wartotaur_run.png#e067878e954f", "kwartotaur_hurt": "../sprites/baukasten/kopf_wartotaur_hurt.png#6bf0f6fefd82", "kwartotaur_shoot": "../sprites/baukasten/kopf_wartotaur_shoot.png#32dfbbfed9e9", "kzombie_idle": "../sprites/baukasten/kopf_zombie_idle.png#7085a0778845", "kzombie_walk": "../sprites/baukasten/kopf_zombie_walk.png#f1db68ece783", "kzombie_run": "../sprites/baukasten/kopf_zombie_run.png#f70b327f8688", "kzombie_hurt": "../sprites/baukasten/kopf_zombie_hurt.png#226d2ff21746", "kzombie_shoot": "../sprites/baukasten/kopf_zombie_shoot.png#0c209e7290b2", "haar_lang_idle": "../sprites/baukasten/haar_lang_idle.png#0a34120b5a95", "haar_lang_walk": "../sprites/baukasten/haar_lang_walk.png#e5017ce13b17", "haar_lang_run": "../sprites/baukasten/haar_lang_run.png#eb040736100e", "haar_lang_hurt": "../sprites/baukasten/haar_lang_hurt.png#f6d439c621fd", "haar_lang_shoot": "../sprites/baukasten/haar_lang_shoot.png#1174c4e916f3", "haar_mop_idle": "../sprites/baukasten/haar_mop_idle.png#8d46884d76c8", "haar_mop_walk": "../sprites/baukasten/haar_mop_walk.png#b9a98ab153e9", "haar_mop_run": "../sprites/baukasten/haar_mop_run.png#5964d2371bda", "haar_mop_hurt": "../sprites/baukasten/haar_mop_hurt.png#19a2358399d5", "haar_mop_shoot": "../sprites/baukasten/haar_mop_shoot.png#74cd2d08b756", "haar_dread_idle": "../sprites/baukasten/haar_dread_idle.png#0a87112e794e", "haar_dread_walk": "../sprites/baukasten/haar_dread_walk.png#077de7ef7f9e", "haar_dread_run": "../sprites/baukasten/haar_dread_run.png#c2650df12fbc", "haar_dread_hurt": "../sprites/baukasten/haar_dread_hurt.png#837d5f751ca6", "haar_dread_shoot": "../sprites/baukasten/haar_dread_shoot.png#31140af8e06b", "bart_idle": "../sprites/baukasten/bart_idle.png#7026957c0cd0", "bart_walk": "../sprites/baukasten/bart_walk.png#b0ecd4a94299", "bart_run": "../sprites/baukasten/bart_run.png#311c11dcc17b", "bart_hurt": "../sprites/baukasten/bart_hurt.png#ee9ab76484cb", "bart_shoot": "../sprites/baukasten/bart_shoot.png#60f3c8dabb12", "krone_idle": "../sprites/baukasten/krone_idle.png#98ac7108bb90", "krone_walk": "../sprites/baukasten/krone_walk.png#12017c5494e1", "krone_run": "../sprites/baukasten/krone_run.png#df2ffa41a4b7", "krone_hurt": "../sprites/baukasten/krone_hurt.png#ad4e02e9d1f7", "krone_shoot": "../sprites/baukasten/krone_shoot.png#ad29277aafbd", "plate_walk": "../sprites/baukasten/r_walk.png#4ef811417e7c", "leder_walk": "../sprites/baukasten/leder_walk.png#160490073860", "helm_walk": "../sprites/baukasten/helm_walk.png#0965de0f964a", "kapuze_walk": "engine-bilder/9fdab38441d1.png", "hoerner_walk": "../sprites/baukasten/hoerner_gebogen_walk.png#cfc93d655bdc", "ohren_walk": "../sprites/baukasten/elfenohren_walk.png#7a04b1d8f509", "schwanzbg_walk": "../sprites/baukasten/s_schwanz_bg_walk.png#e05aa1e4dcc7", "schwanzfg_walk": "../sprites/baukasten/s_schwanz_fg_walk.png#661598b67c11", "khuman_walk": "../sprites/baukasten/g_walk.png#7e863954dc8c", "klizard_walk": "../sprites/baukasten/kopf_lizard_walk.png#88f0ae61cf08", "korc_walk": "../sprites/baukasten/kopf_orc_walk.png#f674158c9ab2", "kwolf_walk": "../sprites/baukasten/kopf_wolf_walk.png#73c0e14e6f9f", "kalien_walk": "../sprites/baukasten/kopf_alien_walk.png#27d1dec3bab4", "body_slash": "../sprites/baukasten/k_slash.png#662e208502b0", "plate_slash": "../sprites/baukasten/r_slash.png#545015e4127f", "leder_slash": "../sprites/baukasten/leder_slash.png#9a7d2d8daf8a", "helm_slash": "../sprites/baukasten/helm.png#44d5e758b63c", "kapuze_slash": "engine-bilder/97bf33084736.png", "hoerner_slash": "../sprites/baukasten/hoerner_gebogen.png#d16dc933a155", "ohren_slash": "../sprites/baukasten/elfenohren.png#8128e7ea8119", "schwanzbg_slash": "../sprites/baukasten/s_schwanz_bg.png#2410f5965f99", "schwanzfg_slash": "../sprites/baukasten/s_schwanz_fg.png#7ea0058176cb", "khuman_slash": "../sprites/baukasten/g_slash.png#cf804e711fe2", "klizard_slash": "../sprites/baukasten/kopf_lizard.png#97be31cc2c84", "korc_slash": "../sprites/baukasten/kopf_orc.png#df673a91461b", "kwolf_slash": "../sprites/baukasten/kopf_wolf.png#8666995efed7", "kalien_slash": "../sprites/baukasten/kopf_alien.png#889f58fbf6d1", "body_shoot": "../sprites/baukasten/k_shoot.png#9657e0fa29b1", "plate_shoot": "../sprites/baukasten/r_shoot.png#31c565fdc60d", "leder_shoot": "../sprites/baukasten/leder_shoot.png#67c3a7f1e4fa", "helm_shoot": "../sprites/baukasten/helm_shoot.png#5820d4a8c5b9", "kapuze_shoot": "engine-bilder/06ddd84ae6dd.png", "hoerner_shoot": "../sprites/baukasten/hoerner_gebogen_shoot.png#eb859c7416ca", "ohren_shoot": "../sprites/baukasten/elfenohren_shoot.png#7a91a4ba61c9", "schwanzbg_shoot": "../sprites/baukasten/s_schwanz_bg_shoot.png#57f8445a6800", "schwanzfg_shoot": "../sprites/baukasten/s_schwanz_fg_shoot.png#d2e199531a8a", "khuman_shoot": "../sprites/baukasten/g_shoot.png#be14f60e4335", "klizard_shoot": "../sprites/baukasten/kopf_lizard_shoot.png#ef450f02758e", "korc_shoot": "../sprites/baukasten/kopf_orc_shoot.png#2c24f97b73e7", "kwolf_shoot": "../sprites/baukasten/kopf_wolf_shoot.png#2796e180b13e", "kalien_shoot": "../sprites/baukasten/kopf_alien_shoot.png#c2ba55a0106e", "body_hurt": "../sprites/baukasten/k_hurt.png#417684c67b26","bodyw_walk": "../sprites/baukasten/kw_walk.png#594cb64a032d", "bodyw_slash": "../sprites/baukasten/kw_slash.png#4fae1b404814", "bodyw_shoot": "../sprites/baukasten/kw_shoot.png#45787c3f7830", "bodyw_hurt": "../sprites/baukasten/kw_hurt.png#28c1b8127c0e",  "plate_hurt": "../sprites/baukasten/r_hurt.png#240cec967f14", "leder_hurt": "../sprites/baukasten/leder_hurt.png#8dd2bddf981d", "leder_frau_slash": "../sprites/baukasten/leder_frau_slash.png#42f409a02a57", "leder_frau_walk": "../sprites/baukasten/leder_frau_walk.png#7e6d6f5fceb9", "leder_frau_shoot": "../sprites/baukasten/leder_frau_shoot.png#7d3cb6d5f77e", "leder_frau_hurt": "../sprites/baukasten/leder_frau_hurt.png#56e5c218fde7", "helm_hurt": "../sprites/baukasten/helm_hurt.png#6ca43868dab7", "kapuze_hurt": "engine-bilder/6687ca529792.png", "hoerner_hurt": "../sprites/baukasten/hoerner_gebogen_hurt.png#f2ff2a7b9ed2", "ohren_hurt": "../sprites/baukasten/elfenohren_hurt.png#191cbc66f180", "schwanzbg_hurt": "../sprites/baukasten/s_schwanz_bg_hurt.png#617bbbcc9115", "schwanzfg_hurt": "../sprites/baukasten/s_schwanz_fg_hurt.png#f508f4647f5c", "khuman_hurt": "../sprites/baukasten/g_hurt.png#f1efa6975eed","khumanw_walk": "../sprites/baukasten/gw_walk.png#7ac84c09c9e1", "khumanw_slash": "../sprites/baukasten/gw_slash.png#c90885124c21", "khumanw_shoot": "../sprites/baukasten/gw_shoot.png#304e158047b1", "khumanw_hurt": "../sprites/baukasten/gw_hurt.png#69b59075fc69",  "klizard_hurt": "../sprites/baukasten/kopf_lizard_hurt.png#884cea0a362d", "korc_hurt": "../sprites/baukasten/kopf_orc_hurt.png#941723567b63", "kwolf_hurt": "../sprites/baukasten/kopf_wolf_hurt.png#17319a54e68e", "kalien_hurt": "../sprites/baukasten/kopf_alien_hurt.png#7d4f5d82e7b9", "schwertbg_slash": "../sprites/baukasten/sw_bg.png#51ceabbb5835", "schwertfg_slash": "../sprites/baukasten/sw_fg.png#7f9dc95ee8c4", "bogen_shoot": "../sprites/baukasten/bogen.png#84317796f0ea", "pistole_walk": "../sprites/waffen/pistole.png#ae9c7c0a914e", "schrotflinte_walk": "../sprites/waffen/schrotflinte.png#272784a2c63d", "sturmgewehr_walk": "../sprites/waffen/sturmgewehr.png#62aaf9f14edc", "muendungsfeuer_walk": "../sprites/waffen/muendungsfeuer.png#c5cd560ea393","katzenohrenbg_walk":"../sprites/baukasten/katzenohren_bg_walk.png#4a670275b518","katzenohrenbg_slash":"../sprites/baukasten/katzenohren_bg.png#089473a8d4ac","katzenohrenbg_shoot":"../sprites/baukasten/katzenohren_bg_shoot.png#85bf37ac2719","katzenohrenfg_walk":"../sprites/baukasten/katzenohren_fg_walk.png#1df50864ba44","katzenohrenfg_slash":"../sprites/baukasten/katzenohren_fg.png#b02f499b6334","katzenohrenfg_shoot":"../sprites/baukasten/katzenohren_fg_shoot.png#cc0e810a8b56","katzenohrenfg_hurt":"../sprites/baukasten/katzenohren_fg_hurt.png#4ddf9d19d328","katzenschwanzbg_walk":"../sprites/baukasten/katzenschwanz_bg_walk.png#a179c584c667","katzenschwanzbg_slash":"../sprites/baukasten/katzenschwanz_bg.png#714c29b2d5a8","katzenschwanzbg_shoot":"../sprites/baukasten/katzenschwanz_bg_shoot.png#feeb186d3247","katzenschwanzbg_hurt":"../sprites/baukasten/katzenschwanz_bg_hurt.png#5cba239aa4c1","katzenschwanzfg_walk":"../sprites/baukasten/katzenschwanz_fg_walk.png#7f9199bf1983","katzenschwanzfg_slash":"../sprites/baukasten/katzenschwanz_fg.png#3989d2fc4037","katzenschwanzfg_shoot":"../sprites/baukasten/katzenschwanz_fg_shoot.png#408854a54b6e","katzenschwanzfg_hurt":"../sprites/baukasten/katzenschwanz_fg_hurt.png#2732a206b846","anzug_hose_frau_slash": "../sprites/baukasten/anzug_hose_frau.png#c88d86732e7c","anzug_hose_frau_walk": "../sprites/baukasten/anzug_hose_frau_walk.png#3c60f2356bc8","anzug_hose_frau_shoot": "../sprites/baukasten/anzug_hose_frau_shoot.png#da19f510ec66","anzug_hose_frau_hurt": "../sprites/baukasten/anzug_hose_frau_hurt.png#c3c97fa06530","beine_frau_slash": "../sprites/baukasten/beine_frau.png#42f98812ac35","beine_frau_walk": "../sprites/baukasten/beine_frau_walk.png#ab9c2fbdc9bf","beine_frau_shoot": "../sprites/baukasten/beine_frau_shoot.png#d55eae4eeb16","beine_frau_hurt": "../sprites/baukasten/beine_frau_hurt.png#4c98a4171aa3","plate_frau_slash": "../sprites/baukasten/r_frau.png#bdb2a36b8dae","plate_frau_walk": "../sprites/baukasten/r_frau_walk.png#7a93ce2336c5","plate_frau_shoot": "../sprites/baukasten/r_frau_shoot.png#148a34cffed8","plate_frau_hurt": "../sprites/baukasten/r_frau_hurt.png#bcc60076c26e","koerper_skelett_slash": "../sprites/baukasten/koerper_skelett.png#a78eb8e9077c","koerper_skelett_walk": "../sprites/baukasten/koerper_skelett_walk.png#bcd603edb4b5","koerper_skelett_shoot": "../sprites/baukasten/koerper_skelett_shoot.png#af20eeed4d84","koerper_skelett_hurt": "../sprites/baukasten/koerper_skelett_hurt.png#ba7952ad1463","koerper_zombie_slash": "../sprites/baukasten/koerper_zombie.png#e9e87306561f","koerper_zombie_walk": "../sprites/baukasten/koerper_zombie_walk.png#b5e3df938ed9","koerper_zombie_shoot": "../sprites/baukasten/koerper_zombie_shoot.png#1591888cfad9","koerper_zombie_hurt": "../sprites/baukasten/koerper_zombie_hurt.png#e6c0a3c8f6ba","fluegel_federn_bg_slash": "../sprites/baukasten/fluegel_federn_bg.png#7c1ab347e33b","fluegel_federn_bg_walk": "../sprites/baukasten/fluegel_federn_bg_walk.png#b3c778f1bd91","fluegel_federn_bg_shoot": "../sprites/baukasten/fluegel_federn_bg_shoot.png#6c5f6118b92e","fluegel_federn_bg_hurt": "../sprites/baukasten/fluegel_federn_bg_hurt.png#45fe6283d1b4","fluegel_federn_fg_slash": "../sprites/baukasten/fluegel_federn_fg.png#abcf9176bf60","fluegel_federn_fg_walk": "../sprites/baukasten/fluegel_federn_fg_walk.png#931f6be5bc98","fluegel_federn_fg_shoot": "../sprites/baukasten/fluegel_federn_fg_shoot.png#b2113de88623","fluegel_federn_fg_hurt": "../sprites/baukasten/fluegel_federn_fg_hurt.png#7d3f2c9ff7c9","kwolf_frau_slash": "../sprites/baukasten/kopf_wolf_frau.png#0cf2048615b2","kwolf_frau_walk": "../sprites/baukasten/kopf_wolf_frau_walk.png#4cfebf9506e2","kwolf_frau_shoot": "../sprites/baukasten/kopf_wolf_frau_shoot.png#0f3e68d7ccce","kwolf_frau_hurt": "../sprites/baukasten/kopf_wolf_frau_hurt.png#ea64a8703980","korc_frau_slash": "../sprites/baukasten/kopf_orc_frau.png#5c7c7d494818","korc_frau_walk": "../sprites/baukasten/kopf_orc_frau_walk.png#77ab31ee2e1c","korc_frau_shoot": "../sprites/baukasten/kopf_orc_frau_shoot.png#0d0989fd76d0","korc_frau_hurt": "../sprites/baukasten/kopf_orc_frau_hurt.png#d1bda37c5e15","fluegel_fledermaus_bg_walk": "../sprites/baukasten/fluegel_fledermaus_bg_walk.png#f1ba0830f349","fluegel_fledermaus_bg_slash": "../sprites/baukasten/fluegel_fledermaus_bg.png#c865fc598862","fluegel_fledermaus_bg_shoot": "../sprites/baukasten/fluegel_fledermaus_bg_shoot.png#5ed1976e1fc5","fluegel_fledermaus_bg_hurt": "../sprites/baukasten/fluegel_fledermaus_bg_hurt.png#ec4dbe0cf47f","fluegel_fledermaus_fg_walk": "../sprites/baukasten/fluegel_fledermaus_fg_walk.png#b908b200979c","fluegel_fledermaus_fg_slash": "../sprites/baukasten/fluegel_fledermaus_fg.png#40c60dd2a6f1","fluegel_fledermaus_fg_shoot": "../sprites/baukasten/fluegel_fledermaus_fg_shoot.png#a61efb47d40b","fluegel_fledermaus_fg_hurt": "../sprites/baukasten/fluegel_fledermaus_fg_hurt.png#a6913222ffd5","hoerner_gebogen_walk": "../sprites/baukasten/hoerner_gebogen_walk.png#cfc93d655bdc","hoerner_gebogen_slash": "../sprites/baukasten/hoerner_gebogen.png#d16dc933a155","hoerner_gebogen_shoot": "../sprites/baukasten/hoerner_gebogen_shoot.png#eb859c7416ca","hoerner_gebogen_hurt": "../sprites/baukasten/hoerner_gebogen_hurt.png#f2ff2a7b9ed2","fb_helm_walk": "../sprites/baukasten/fb_helm_walk.png#ee6bbdd3abec","fb_helm_shoot": "../sprites/baukasten/fb_helm_shoot.png#9d22359aeb8b","fb_helm_hurt": "../sprites/baukasten/fb_helm_hurt.png#6a4aebfc0442","fb_maske_walk": "../sprites/baukasten/fb_maske_walk.png#7ed24b8a5b62","fb_maske_shoot": "../sprites/baukasten/fb_maske_shoot.png#5966caae325d","fb_maske_hurt": "../sprites/baukasten/fb_maske_hurt.png#012c6c305a5e","fb_schulter_walk": "../sprites/baukasten/fb_schulter_walk.png#51c92116d9da","fb_schulter_shoot": "../sprites/baukasten/fb_schulter_shoot.png#6cb8c06dc36d","fb_schulter_hurt": "../sprites/baukasten/fb_schulter_hurt.png#e89e10e8f58d","fb_schulter_frau_walk": "../sprites/baukasten/fb_schulter_frau_walk.png#231bb68eba14","fb_schulter_frau_shoot": "../sprites/baukasten/fb_schulter_frau_shoot.png#bc635767b03f","fb_schulter_frau_hurt": "../sprites/baukasten/fb_schulter_frau_hurt.png#4a35db966ea0","fb_trikot_walk": "../sprites/baukasten/fb_trikot_walk.png#f532eab031a7","fb_trikot_shoot": "../sprites/baukasten/fb_trikot_shoot.png#56bd4f96f422","fb_trikot_hurt": "../sprites/baukasten/fb_trikot_hurt.png#f40f6598075a","fb_trikot_frau_walk": "../sprites/baukasten/fb_trikot_frau_walk.png#fab759f5fba4","fb_trikot_frau_shoot": "../sprites/baukasten/fb_trikot_frau_shoot.png#be795e9d9ed3","fb_trikot_frau_hurt": "../sprites/baukasten/fb_trikot_frau_hurt.png#b38139f4c5bc","fb_hose_walk": "../sprites/baukasten/fb_hose_walk.png#17739f434ee7","fb_hose_shoot": "../sprites/baukasten/fb_hose_shoot.png#c67af705f8b2","fb_hose_hurt": "../sprites/baukasten/fb_hose_hurt.png#2c3965989669","fb_hose_frau_walk": "../sprites/baukasten/fb_hose_frau_walk.png#4747e97d5d3f","fb_hose_frau_shoot": "../sprites/baukasten/fb_hose_frau_shoot.png#a9bc8f970a2e","fb_hose_frau_hurt": "../sprites/baukasten/fb_hose_frau_hurt.png#6aff1f23426d"};
  const HAUT={"light": ["#271920", "#99423c", "#cc8665", "#E4A47C", "#F9D5BA", "#FAECE7"], "green": ["#140C09", "#09320B", "#19541D", "#228236", "#39AA4E", "#53BF71"], "bright_green": ["#02280E", "#06410E", "#255E1D", "#5B8F11", "#75AE23", "#99D248"], "dark_green": ["#011708", "#02280E", "#06410E", "#255E1D", "#508A48", "#509E59"], "blue": ["#16171B", "#46425D", "#586B90", "#748DA4", "#A9C9CA", "#C8E8E8"], "olive": ["#271920", "#442725", "#7F4C31", "#AE6B3F", "#D38B59", "#E4A47C"], "brown": ["#120E10", "#412B29", "#5F4539", "#76513A", "#9C663E", "#B8773F"], "fur_grey": ["#0F0F11", "#36363F", "#55585F", "#6A6E74", "#909699", "#B8BBBC"], "fur_brown": ["#000000", "#1E120E", "#251B19", "#473730", "#624135", "#975B5A"], "lavender": ["#16171B", "#393B44", "#787C8F", "#A0A5BC", "#C9D0EE", "#FBECE6"], "black": ["#000000", "#1A1213", "#2E1F1C", "#442725", "#603429", "#7F4C31"], "amber": ["#281716", "#9E3E37", "#D28144", "#EA9F54", "#FDD082", "#FBE7A4"],
    // Nachgetragen (13.10., Sprite-Fit-Nachlieferung, Bearington: Portrait zeigt ein
    // ROSAFARBENES Plueschbaer-Fell, s. public/portraits/bearington.jpg) — bislang keine
    // Pink-Rampe vorhanden (lavender ist blass Blau-Violett, kein Rosa). Rein additiv.
    "pink": ["#2a1016", "#5c1f2b", "#8a3347", "#c15575", "#e895ab", "#f8d2dd"],
    // Nachgetragen (16.10., Sprite-Fit 3-Sterne-Batch A, Burster: Portrait zeigt einen
    // haeutungslosen, durchgehend BLUTROTEN Muskelkoloss ohne Skelett-Weiss, s.
    // public/portraits/burster.jpg) — bislang keine reine Blutrot-Hautrampe vorhanden
    // (amber/brown sind warme, keine Wund-/Fleischfarben). Rein additiv wie "pink" oben.
    "rot": ["#1a0605", "#4a0f0d", "#7a1915", "#a82e1f", "#c94a2e", "#e8775a"],
    // Nachgetragen (16.10., Sprite-Fit 3-Sterne-Batch A, Dyrth: per renderProbe gegengeprueft
    // rendert haut:"black" NICHT wirklich schwarz, sondern die LPC-Hautton-Konvention fuer
    // dunkle Haut — ein warmer Braunton mit schwarzen Schattenstufen (#7F4C31 am hellen Ende,
    // s. HAUT.black oben), kein neutrales Grau-Schwarz. Fuer ein Portrait wie Dyrths
    // mattschwarzen Daemonen-Titan (s. public/portraits/dyrth.jpg) reicht das nicht. Eigene,
    // echte Graustufen-Schwarz-Rampe, additiv wie "pink"/"rot" oben.
    "schwarz": ["#000000", "#0a0a0a", "#141414", "#1f1f1f", "#2b2b2b", "#3a3a3a"]};
  const RAMPE=HAUT.light.map(h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)]);
  const sprBild={}, sprGefaerbt={};
  for(const k in SPRITES)sprBild[k]=engineBild(SPRITES[k],true);

  // ===================================================================================
  // DER SPRITE-BAUKASTEN — die reichere Fassung aus dem eigenen Entwurf.
  //
  // Chris: "oh doch hatte er" — King Arlen Morgolor mit Krone, grauem Haar und goldenem
  // Harnisch, Draco als Drachenritter mit Hoernerhelm und Doppelaxt. Beide gibt es
  // laengst, nur eben im Artefakt "Sprite-Baukasten" und nicht hier. Ich hatte in der
  // Historie DIESER Datei gesucht und daraus geschlossen, es habe sie nie gegeben. Falsch:
  // ich hatte am falschen Ort gesucht.
  //
  // WAS UEBERNOMMEN WIRD UND WAS NICHT — und warum das keine Bequemlichkeit ist:
  //
  // Der Baukasten hat 77 Blaetter, diese Datei hatte 59. Der Unterschied sind genau die
  // Stuecke, die eine Figur zu einer Person machen: Krone, Bart, drei Haartrachten,
  // Schulterstuecke, Arm- und Beinschienen, Stiefel, Umhang, Hoernerhelm, Visier, Schild,
  // Doppelaxt, Stab, Fluegel, fuenfzehn weitere Koepfe.
  //
  // ALLE 77 sind uebernommen. Zuerst waren es nur 51 — die, die ich fuer die stehende
  // Figur brauchte. Chris: "und meintest du vorhin nicht, dass du 77 Blaetter hast? bitte
  // schau und speicher die anderen auch noch ab!" Zu Recht: unter den 26 weggelassenen
  // steckten ausgerechnet k_walk, k_shoot, g_walk, g_shoot, r_walk, r_shoot, h_walk und
  // h_shoot — der komplette ANIMIERBARE Kern aus Koerper, Kopf, Ruestung und Haar mit neun
  // beziehungsweise dreizehn Bildern. Dazu der Stoss-Satz (t_body, 8 Bilder), der
  // Zauber-Satz (z_body, 7 Bilder) und neun weitere Koepfe.
  //
  // Ich hatte sie ausgelassen, weil die Arena eigene Koerper- und Ruestungsblaetter hat.
  // Das war kurzsichtig: mit ihnen laesst sich die Arena spaeter GANZ auf den Baukasten
  // umstellen, statt zwei Saetze nebeneinander zu fuehren. 87 KB fuer diese Moeglichkeit
  // sind ein guter Preis — ein Blatt, das man nicht abspeichert, ist beim naechsten Mal
  // ein Blatt, das man neu suchen muss.
  //
  // ABER: von diesen Stuecken gibt es NUR SLASH-BLAETTER mit sechs Bildern. Lauf-Varianten
  // mit neun Bildern haben allein Koerper (k_walk), Kopf (g_walk), Ruestung (r_walk) und
  // Haar (h_walk) — nachgemessen an den PNG-Kopfdaten. Der Baukasten wurde fuer STEHENDE
  // Posen gebaut, nicht fuer Animation.
  //
  // Deshalb die Teilung: die STEHENDE Figur in Kaderliste und Aufstellung zeichnet aus dem
  // vollen Baukasten — dort sieht man Krone und Axt. Der laufende Kaempfer in der Arena
  // bleibt auf dem animierbaren Satz. Das ist keine zweite Darstellung, sondern dieselben
  // Ebenen in zwei Ausbaustufen; und es ist ehrlicher, als der Arena Ebenen zu geben, die
  // beim ersten Schritt aus dem Bild springen.
  //
  // Die fehlenden Lauf-Blaetter gibt es im LPC-Satz — sie brauchen nur Netzzugang.
  // ===================================================================================
  const B_SPRITES={"b_dp_floodspirit_walk":"engine-bilder/fae8babc3d16.png","b_dp_floodspirit_angriff":"engine-bilder/6a4ea7cee1ad.png","b_dp_floodspirit_tod":"engine-bilder/58e06811527b.png","b_dp_lyselith_walk":"engine-bilder/bab2f62e444d.png","b_dp_lyselith_angriff":"engine-bilder/a8cfde762924.png","b_dp_lyselith_tod":"engine-bilder/211a823eb9d5.png","b_dp_pestilence_walk":"engine-bilder/075a1db62e34.png","b_dp_pestilence_angriff":"engine-bilder/dab6b84740be.png","b_dp_pestilence_tod":"engine-bilder/d83c3c5c859c.png","b_dp_lady-yueqin_walk":"engine-bilder/ae74d374e3f5.png","b_dp_lady-yueqin_angriff":"engine-bilder/94bad7d39529.png","b_dp_lady-yueqin_tod":"engine-bilder/803f3d558a90.png","b_dp_jihanna_walk":"engine-bilder/785cd2e80cc9.png","b_dp_jihanna_angriff":"engine-bilder/8086bf870603.png","b_dp_jihanna_tod":"engine-bilder/d8dc3a2d33ef.png","b_dp_katniss_walk":"engine-bilder/53f8f294de37.png","b_dp_katniss_angriff":"engine-bilder/6dc384aee19f.png","b_dp_katniss_tod":"engine-bilder/bf865b70543d.png","b_dp_eldara_walk":"engine-bilder/90102d7d4065.png","b_dp_eldara_angriff":"engine-bilder/82bea24d2ebf.png","b_dp_eldara_tod":"engine-bilder/d0e75f8ef6f0.png","b_dp_nahli-ke_walk":"engine-bilder/e40d0b5c2225.png","b_dp_nahli-ke_angriff":"engine-bilder/574990ef025a.png","b_dp_nahli-ke_tod":"engine-bilder/6a7e9daa0080.png","b_dp_belinda_walk":"engine-bilder/687332829f25.png","b_dp_belinda_angriff":"engine-bilder/f31c2b346657.png","b_dp_belinda_tod":"engine-bilder/a4ebdf0aafce.png","b_dp_yurei_walk":"engine-bilder/830977606162.png","b_dp_yurei_angriff":"engine-bilder/335e82508417.png","b_dp_yurei_tod":"engine-bilder/ddd52e522f5e.png","b_dp_ironhoof_walk":"engine-bilder/2724068d85df.png","b_dp_ironhoof_angriff":"engine-bilder/4dfc5a7dbf19.png","b_dp_ironhoof_tod":"engine-bilder/99023c446a1a.png","b_dp_enforcer_walk":"engine-bilder/a81a599701d6.png","b_dp_enforcer_angriff":"engine-bilder/a81a599701d6.png","b_dp_enforcer_tod":"engine-bilder/a81a599701d6.png","b_dp_omniclops_walk":"engine-bilder/90633acbf792.png","b_dp_omniclops_angriff":"engine-bilder/765cc8710a38.png","b_dp_omniclops_tod":"engine-bilder/673d6663b78b.png","b_dp_babuschinka_walk":"engine-bilder/ad664fdd6c84.png","b_dp_babuschinka_angriff":"engine-bilder/ad664fdd6c84.png","b_dp_babuschinka_tod":"engine-bilder/ad664fdd6c84.png","b_dp_xerathis_walk":"engine-bilder/d7793f84dc80.png","b_dp_xerathis_angriff":"engine-bilder/d7793f84dc80.png","b_dp_xerathis_tod":"engine-bilder/d7793f84dc80.png","b_dp_tropfina_walk":"engine-bilder/f84dbf0bee56.png","b_dp_tropfina_angriff":"engine-bilder/e0c4b09b59f2.png","b_dp_tropfina_tod":"engine-bilder/b052419df315.png","b_dp_melody_walk":"engine-bilder/6746a4cc2260.png","b_dp_melody_angriff":"engine-bilder/68db84b8f051.png","b_dp_melody_tod":"engine-bilder/8062f3b17765.png","b_dp_alarm_walk":"engine-bilder/ef77634148f1.png","b_dp_alarm_angriff":"engine-bilder/53c87d73d6dc.png","b_dp_alarm_tod":"engine-bilder/5fc77403357d.png","b_dp_aurora_walk":"engine-bilder/774de868f5da.png","b_dp_aurora_angriff":"engine-bilder/6d22667cb7da.png","b_dp_aurora_tod":"engine-bilder/7917a4e89887.png","b_mm_razorleaf_walk":"engine-bilder/67f6a6b92c33.png","b_mm_razorleaf_angriff":"engine-bilder/913927f0807c.png","b_mm_razorleaf_tod":"engine-bilder/8e8f9953409b.png","b_mm_ronin_walk":"engine-bilder/52c3ad3a3a77.png","b_mm_ronin_angriff":"engine-bilder/28aafbccf548.png","b_mm_ronin_tod":"engine-bilder/c800b3f665d3.png","b_mm_darkblade_walk":"engine-bilder/360b27c61a7a.png","b_mm_darkblade_angriff":"engine-bilder/34fc177362cf.png","b_mm_darkblade_tod":"engine-bilder/b2871dad8b32.png","b_mm_steelsentinel_walk":"engine-bilder/46f71497caae.png","b_mm_steelsentinel_angriff":"engine-bilder/4fddb9b99e53.png","b_mm_steelsentinel_tod":"engine-bilder/bde214c50a4a.png","b_mm_waechterbot_walk":"engine-bilder/9c2551c08b49.png","b_mm_waechterbot_angriff":"engine-bilder/cf0d6085e691.png","b_mm_waechterbot_tod":"engine-bilder/84b75d805895.png","b_mm_akalya_walk":"engine-bilder/2baf463d7872.png","b_mm_akalya_angriff":"engine-bilder/cdca437ca7e2.png","b_mm_akalya_tod":"engine-bilder/d6985c739fe4.png","b_mm_seraphelluxori_walk":"engine-bilder/67f3d652e87f.png","b_mm_seraphelluxori_angriff":"engine-bilder/eb0e119bd607.png","b_mm_seraphelluxori_tod":"engine-bilder/30b335921302.png","b_meerjungfrau":"../sprites/fisch/meerjungfrau_aal.png#b503f57976ef","b_katze": "../sprites/katze/katze_liegend.png#59952d9b09e5", "b_dryade": "../sprites/pflanze/dryade.png#e53c340381df", "b_treant": "../sprites/pflanze/treant.png#428e7a02446f", "b_zweihaender_bg": "../sprites/baukasten/zweihaender_bg.png#a6a738ecf97a","b_zweihaender_fg": "../sprites/baukasten/zweihaender_fg.png#8029f684fa92","b_schiff_pirat": "../sprites/schiff/pirat_schiff.png#66f70cd3d1f8","b_geist":"../sprites/monster/geist.png#a4ee02cf6e79","b_drache_gold":"../sprites/monster/drache_gold.png#dffd43c9ebf3","b_drache_zweikopf_rot":"../sprites/monster/drache_zweikopf_rot.png#4bb628cfdb77","b_froschmensch":"../sprites/fisch/froschmensch.png#3b7b0c73a10a","b_spinnenwesen": "../sprites/insekt/spinnenwesen_walk.png#94f53c299a78","b_roboter": "../sprites/monster/roboter_walk.png#8d458da97eab","b_g_shoot": "../sprites/baukasten/g_shoot.png#be14f60e4335", "b_g_walk": "../sprites/baukasten/g_walk.png#7e863954dc8c", "b_h_shoot": "../sprites/baukasten/h_shoot.png#1de7343e3693", "b_h_walk": "../sprites/baukasten/h_walk.png#c817d97bf441", "b_k_shoot": "../sprites/baukasten/k_shoot.png#9657e0fa29b1", "b_k_walk": "../sprites/baukasten/k_walk.png#1e0e8f0c11ba", "b_kopf_boarman": "../sprites/baukasten/kopf_boarman.png#2a007216da63", "b_kopf_jack": "../sprites/baukasten/kopf_jack.png#50481731c1e5", "b_kopf_mouse": "../sprites/baukasten/kopf_mouse.png#e1e6e8906729", "b_kopf_pig": "../sprites/baukasten/kopf_pig.png#f817399fa5cf", "b_kopf_rabbit": "../sprites/baukasten/kopf_rabbit.png#fa1d863da8d9", "b_kopf_rat": "../sprites/baukasten/kopf_rat.png#c0142d05615c", "b_kopf_sheep": "../sprites/baukasten/kopf_sheep.png#34579d4bb6f6", "b_kopf_wartotaur": "../sprites/baukasten/kopf_wartotaur.png#28dae89e3a83", "b_kopf_zombie": "../sprites/baukasten/kopf_zombie.png#2cf1a2d71dd0", "b_r_shoot": "../sprites/baukasten/r_shoot.png#31c565fdc60d", "b_r_walk": "../sprites/baukasten/r_walk.png#4ef811417e7c", "b_schild": "../sprites/baukasten/schild.png#f92631aff520", "b_t_body": "../sprites/baukasten/t_body.png#9e08026c201c", "b_t_hood": "../sprites/baukasten/t_hood.png#2c4a59b89d26", "b_t_leder": "../sprites/baukasten/t_leder.png#fd194ff445cc", "b_t_orc": "../sprites/baukasten/t_orc.png#0335d5c340a0", "b_z_body": "../sprites/baukasten/z_body.png#fbfe1225c84f", "b_z_lizard": "../sprites/baukasten/z_lizard.png#d4bdf121f434", "b_z_schwanz_bg": "../sprites/baukasten/z_schwanz_bg.png#294f1d9d8092", "b_z_schwanz_fg": "../sprites/baukasten/z_schwanz_fg.png#efa49653bffb", "b_k_slash": "../sprites/baukasten/k_slash.png#662e208502b0", "b_g_slash": "../sprites/baukasten/g_slash.png#cf804e711fe2", "b_r_slash": "../sprites/baukasten/r_slash.png#545015e4127f", "b_h_slash": "../sprites/baukasten/h_slash.png#7f2520a7be60", "b_leder_slash": "../sprites/baukasten/leder_slash.png#9a7d2d8daf8a", "b_beine": "../sprites/baukasten/beine.png#afac8cf1db05", "b_arme": "../sprites/baukasten/arme.png#a16599c4f972", "b_stiefel": "../sprites/baukasten/stiefel.png#d4f417bcf317", "b_schulter": "../sprites/baukasten/schulter.png#5b4040f0bf46", "b_krone": "../sprites/baukasten/krone.png#311a20b02999", "b_bart": "../sprites/baukasten/bart.png#90baa44e2a9b", "b_haar_lang": "../sprites/baukasten/haar_lang.png#134b68396432", "b_haar_mop": "../sprites/baukasten/haar_mop.png#881bfb4f2f6b", "b_haar_dread": "../sprites/baukasten/haar_dread.png#cdda8a2df70a", "b_binde": "../sprites/baukasten/binde.png#a2907c4b5f56", "b_helm": "../sprites/baukasten/helm.png#44d5e758b63c", "b_visier": "../sprites/baukasten/visier.png#0f95e71fcd2e", "b_helm_horn": "../sprites/baukasten/helm_horn.png#572eef5ab04a", "b_visier_horn": "../sprites/baukasten/visier_horn.png#4713f6fb99ae", "b_umhang_bg": "../sprites/baukasten/umhang_bg.png#73f2794d127a", "b_umhang_fg": "../sprites/baukasten/umhang_fg.png#e2979cd10ff2", "b_fetzen_bg": "../sprites/baukasten/fetzen_bg.png#a184a390c319", "b_fetzen_fg": "../sprites/baukasten/fetzen_fg.png#2229e1f2d327", "b_schild_bg": "../sprites/baukasten/schild_bg.png#3e1a8537560d", "b_schild_fg": "../sprites/baukasten/schild_fg.png#d62f618df43c", "b_axt_bg": "../sprites/baukasten/axt_bg.png#c96ef55d5bd7", "b_axt_fg": "../sprites/baukasten/axt_fg.png#de38d6ded81b", "b_sw_bg": "../sprites/baukasten/sw_bg.png#51ceabbb5835", "b_sw_fg": "../sprites/baukasten/sw_fg.png#7f9dc95ee8c4", "b_bogen": "../sprites/baukasten/bogen.png#84317796f0ea", "b_pfeil": "../sprites/baukasten/pfeil.png#f801794a220a", "b_t_stab_bg": "../sprites/baukasten/t_stab_bg.png#a157d4019eb5", "b_t_stab_fg": "../sprites/baukasten/t_stab_fg.png#0e8fccd28c71", "b_s_schwanz_bg": "../sprites/baukasten/s_schwanz_bg.png#2410f5965f99", "b_s_schwanz_fg": "../sprites/baukasten/s_schwanz_fg.png#7ea0058176cb", "b_z_fluegel_bg": "../sprites/baukasten/z_fluegel_bg.png#2d3cda686500", "b_z_fluegel_fg": "../sprites/baukasten/z_fluegel_fg.png#c15f450c671b", "b_z_hoerner": "../sprites/baukasten/z_hoerner.png#28ea92becfe8", "b_z_ohren": "../sprites/baukasten/z_ohren.png#b0588a850eee", "b_s_lizard": "../sprites/baukasten/kopf_lizard.png#97be31cc2c84", "b_kopf_alien": "../sprites/baukasten/kopf_alien.png#889f58fbf6d1", "b_kopf_lizard": "../sprites/baukasten/kopf_lizard.png#97be31cc2c84", "b_kopf_orc": "../sprites/baukasten/kopf_orc.png#df673a91461b", "b_kopf_wolf": "../sprites/baukasten/kopf_wolf.png#8666995efed7", "b_kopf_troll": "../sprites/baukasten/kopf_troll.png#29dd1a89657c", "b_kopf_skeleton": "../sprites/baukasten/kopf_skeleton.png#517ae2365507", "b_kopf_minotaur": "../sprites/baukasten/kopf_minotaur.png#767ef8ee5872", "b_kopf_goblin": "../sprites/baukasten/kopf_goblin.png#4c2b02b4efef", "b_kopf_frankenstein": "../sprites/baukasten/kopf_frankenstein.png#b6042e47682c", "b_kopf_human": "../sprites/baukasten/g_slash.png#cf804e711fe2", "b_kopf_vampire": "../sprites/baukasten/kopf_vampire.png#f9a02680d00b", "b_golem_walk": "../sprites/monster/golem_walk.png#417d2cecc79f", "b_kraken": "../sprites/monster/kraken.png#b2207eca1857", "b_werwolf": "../sprites/monster/werwolf.png#7893f6f6f2b6","b_mech_gross_walk": "../sprites/monster/mech_gross_walk.png#bb7462de759c","b_roboter_braun_walk": "../sprites/monster/roboter_braun_walk.png#b647f1974528","b_mech_transformer_walk": "../sprites/monster/mech_transformer_walk.png#0e3211a1ffa5","b_vogel_taube_walk":"../sprites/vogel/taube_walk.png#fd0f43089a24","b_vogel_singvogel_walk":"../sprites/vogel/singvogel_walk.png#b7eb7e2f3bdb", "b_krokodil": "../sprites/monster/krokodil.png#4e82878cff6f", "b_treant": "../sprites/pflanze/treant.png#428e7a02446f", "b_zweihaender_bg": "../sprites/baukasten/zweihaender_bg.png#a6a738ecf97a","b_zweihaender_fg": "../sprites/baukasten/zweihaender_fg.png#8029f684fa92","b_schiff_pirat": "../sprites/schiff/pirat_schiff.png#66f70cd3d1f8","b_geist":"../sprites/monster/geist.png#a4ee02cf6e79","b_drache_gold":"../sprites/monster/drache_gold.png#dffd43c9ebf3","b_drache_zweikopf_rot":"../sprites/monster/drache_zweikopf_rot.png#4bb628cfdb77","b_froschmensch":"../sprites/fisch/froschmensch.png#3b7b0c73a10a","b_spinnenwesen": "../sprites/insekt/spinnenwesen_walk.png#94f53c299a78","b_roboter": "../sprites/monster/roboter_walk.png#8d458da97eab","b_g_shoot": "../sprites/baukasten/g_shoot.png#be14f60e4335", "b_g_walk": "../sprites/baukasten/g_walk.png#7e863954dc8c", "b_h_shoot": "../sprites/baukasten/h_shoot.png#1de7343e3693", "b_h_walk": "../sprites/baukasten/h_walk.png#c817d97bf441", "b_k_shoot": "../sprites/baukasten/k_shoot.png#9657e0fa29b1", "b_k_walk": "../sprites/baukasten/k_walk.png#1e0e8f0c11ba", "b_kopf_boarman": "../sprites/baukasten/kopf_boarman.png#2a007216da63", "b_kopf_jack": "../sprites/baukasten/kopf_jack.png#50481731c1e5", "b_kopf_mouse": "../sprites/baukasten/kopf_mouse.png#e1e6e8906729", "b_kopf_pig": "../sprites/baukasten/kopf_pig.png#f817399fa5cf", "b_kopf_rabbit": "../sprites/baukasten/kopf_rabbit.png#fa1d863da8d9", "b_kopf_rat": "../sprites/baukasten/kopf_rat.png#c0142d05615c", "b_kopf_sheep": "../sprites/baukasten/kopf_sheep.png#34579d4bb6f6", "b_kopf_wartotaur": "../sprites/baukasten/kopf_wartotaur.png#28dae89e3a83", "b_kopf_zombie": "../sprites/baukasten/kopf_zombie.png#2cf1a2d71dd0", "b_r_shoot": "../sprites/baukasten/r_shoot.png#31c565fdc60d", "b_r_walk": "../sprites/baukasten/r_walk.png#4ef811417e7c", "b_schild": "../sprites/baukasten/schild.png#f92631aff520", "b_t_body": "../sprites/baukasten/t_body.png#9e08026c201c", "b_t_hood": "../sprites/baukasten/t_hood.png#2c4a59b89d26", "b_t_leder": "../sprites/baukasten/t_leder.png#fd194ff445cc", "b_t_orc": "../sprites/baukasten/t_orc.png#0335d5c340a0", "b_z_body": "../sprites/baukasten/z_body.png#fbfe1225c84f", "b_z_lizard": "../sprites/baukasten/z_lizard.png#d4bdf121f434", "b_z_schwanz_bg": "../sprites/baukasten/z_schwanz_bg.png#294f1d9d8092", "b_z_schwanz_fg": "../sprites/baukasten/z_schwanz_fg.png#efa49653bffb", "b_k_slash": "../sprites/baukasten/k_slash.png#662e208502b0", "b_g_slash": "../sprites/baukasten/g_slash.png#cf804e711fe2", "b_r_slash": "../sprites/baukasten/r_slash.png#545015e4127f", "b_h_slash": "../sprites/baukasten/h_slash.png#7f2520a7be60", "b_leder_slash": "../sprites/baukasten/leder_slash.png#9a7d2d8daf8a", "b_beine": "../sprites/baukasten/beine.png#afac8cf1db05", "b_arme": "../sprites/baukasten/arme.png#a16599c4f972", "b_stiefel": "../sprites/baukasten/stiefel.png#d4f417bcf317", "b_schulter": "../sprites/baukasten/schulter.png#5b4040f0bf46", "b_krone": "../sprites/baukasten/krone.png#311a20b02999", "b_bart": "../sprites/baukasten/bart.png#90baa44e2a9b", "b_haar_lang": "../sprites/baukasten/haar_lang.png#134b68396432", "b_haar_mop": "../sprites/baukasten/haar_mop.png#881bfb4f2f6b", "b_haar_dread": "../sprites/baukasten/haar_dread.png#cdda8a2df70a", "b_binde": "../sprites/baukasten/binde.png#a2907c4b5f56", "b_helm": "../sprites/baukasten/helm.png#44d5e758b63c", "b_visier": "../sprites/baukasten/visier.png#0f95e71fcd2e", "b_helm_horn": "../sprites/baukasten/helm_horn.png#572eef5ab04a", "b_visier_horn": "../sprites/baukasten/visier_horn.png#4713f6fb99ae", "b_umhang_bg": "../sprites/baukasten/umhang_bg.png#73f2794d127a", "b_umhang_fg": "../sprites/baukasten/umhang_fg.png#e2979cd10ff2", "b_fetzen_bg": "../sprites/baukasten/fetzen_bg.png#a184a390c319", "b_fetzen_fg": "../sprites/baukasten/fetzen_fg.png#2229e1f2d327", "b_schild_bg": "../sprites/baukasten/schild_bg.png#3e1a8537560d", "b_schild_fg": "../sprites/baukasten/schild_fg.png#d62f618df43c", "b_axt_bg": "../sprites/baukasten/axt_bg.png#c96ef55d5bd7", "b_axt_fg": "../sprites/baukasten/axt_fg.png#de38d6ded81b", "b_sw_bg": "../sprites/baukasten/sw_bg.png#51ceabbb5835", "b_sw_fg": "../sprites/baukasten/sw_fg.png#7f9dc95ee8c4", "b_bogen": "../sprites/baukasten/bogen.png#84317796f0ea", "b_pfeil": "../sprites/baukasten/pfeil.png#f801794a220a", "b_t_stab_bg": "../sprites/baukasten/t_stab_bg.png#a157d4019eb5", "b_t_stab_fg": "../sprites/baukasten/t_stab_fg.png#0e8fccd28c71", "b_s_schwanz_bg": "../sprites/baukasten/s_schwanz_bg.png#2410f5965f99", "b_s_schwanz_fg": "../sprites/baukasten/s_schwanz_fg.png#7ea0058176cb", "b_z_fluegel_bg": "../sprites/baukasten/z_fluegel_bg.png#2d3cda686500", "b_z_fluegel_fg": "../sprites/baukasten/z_fluegel_fg.png#c15f450c671b", "b_z_hoerner": "../sprites/baukasten/z_hoerner.png#28ea92becfe8", "b_z_ohren": "../sprites/baukasten/z_ohren.png#b0588a850eee", "b_s_lizard": "../sprites/baukasten/kopf_lizard.png#97be31cc2c84", "b_kopf_alien": "../sprites/baukasten/kopf_alien.png#889f58fbf6d1", "b_kopf_lizard": "../sprites/baukasten/kopf_lizard.png#97be31cc2c84", "b_kopf_orc": "../sprites/baukasten/kopf_orc.png#df673a91461b", "b_kopf_wolf": "../sprites/baukasten/kopf_wolf.png#8666995efed7", "b_kopf_troll": "../sprites/baukasten/kopf_troll.png#29dd1a89657c", "b_kopf_skeleton": "../sprites/baukasten/kopf_skeleton.png#517ae2365507", "b_kopf_minotaur": "../sprites/baukasten/kopf_minotaur.png#767ef8ee5872", "b_kopf_goblin": "../sprites/baukasten/kopf_goblin.png#4c2b02b4efef", "b_kopf_frankenstein": "../sprites/baukasten/kopf_frankenstein.png#b6042e47682c", "b_kopf_human": "../sprites/baukasten/g_slash.png#cf804e711fe2", "b_kopf_vampire": "../sprites/baukasten/kopf_vampire.png#f9a02680d00b", "b_golem_walk": "../sprites/monster/golem_walk.png#417d2cecc79f", "b_kraken": "../sprites/monster/kraken.png#b2207eca1857", "b_werwolf": "../sprites/monster/werwolf.png#7893f6f6f2b6","b_mech_gross_walk": "../sprites/monster/mech_gross_walk.png#bb7462de759c","b_roboter_braun_walk": "../sprites/monster/roboter_braun_walk.png#b647f1974528","b_mech_transformer_walk": "../sprites/monster/mech_transformer_walk.png#0e3211a1ffa5"};  const B_PAL={"light": ["#271920", "#99423c", "#cc8665", "#E4A47C", "#F9D5BA", "#FAECE7"], "amber": ["#281716", "#9E3E37", "#D28144", "#EA9F54", "#FDD082", "#FBE7A4"], "olive": ["#271920", "#442725", "#7F4C31", "#AE6B3F", "#D38B59", "#E4A47C"], "taupe": ["#271920", "#503734", "#785946", "#936849", "#BA8454", "#C7935F"], "bronze": ["#1A1213", "#442725", "#644133", "#7F4C31", "#AE6B3F", "#D38B59"], "brown": ["#120E10", "#412B29", "#5F4539", "#76513A", "#9C663E", "#B8773F"], "black": ["#000000", "#1A1213", "#2E1F1C", "#442725", "#603429", "#7F4C31"], "blue": ["#16171B", "#46425D", "#586B90", "#748DA4", "#A9C9CA", "#C8E8E8"], "bright_green": ["#02280E", "#06410E", "#255E1D", "#5B8F11", "#75AE23", "#99D248"], "dark_green": ["#011708", "#02280E", "#06410E", "#255E1D", "#508A48", "#509E59"], "fur_black": ["#040510", "#0A0E1B", "#0D1621", "#14212C", "#1B2C36", "#154259"], "fur_brown": ["#000000", "#1E120E", "#251B19", "#473730", "#624135", "#975B5A"], "fur_copper": ["#0F0506", "#300500", "#6A1A00", "#9C3B01", "#CC6901", "#FAA301"], "fur_gold": ["#200808", "#552B15", "#AC5D1F", "#E09E2B", "#FCCF56", "#FFE67D"], "fur_grey": ["#0F0F11", "#36363F", "#55585F", "#6A6E74", "#909699", "#B8BBBC"], "fur_tan": ["#222121", "#3A200E", "#663A1A", "#975F43", "#B88751", "#DB8E60"], "fur_white": ["#17171A", "#36363F", "#484E57", "#8B9498", "#B8BBBC", "#D8DCDC"], "green": ["#140C09", "#09320B", "#19541D", "#228236", "#39AA4E", "#53BF71"], "lavender": ["#16171B", "#393B44", "#787C8F", "#A0A5BC", "#C9D0EE", "#FBECE6"], "pale_green": ["#271920", "#314829", "#456238", "#5F874D", "#86B278", "#ADCCA6"], "zombie": ["#281820", "#6B5C40", "#928364", "#A79778", "#C5B38F", "#DBCBAB"], "zombie_green": ["#101925", "#074337", "#4A7A69", "#839F6E", "#D4D887", "#F2F0C4"]};
  const B_HAAR={"orange": ["#260D14", "#6A1108", "#A42600", "#BF4000", "#E55600", "#FF8A00"], "ash": ["#2D061B", "#642442", "#935065", "#C18F8A", "#EDDF95", "#FFF1C1"], "platinum": ["#1C0E06", "#7D5D5D", "#A87D52", "#C0AB81", "#EDDF95", "#F6F6F3"], "white": ["#1D1D21", "#484E57", "#8B9498", "#B8BBBC", "#D8DCDC", "#FFFFFF"], "gray": ["#0E0E0E", "#292929", "#4B4B4B", "#777777", "#AAAAAA", "#D9D9D9"], "blonde": ["#331313", "#552B15", "#AC5D1F", "#E09E2B", "#FCCF56", "#FFE67D"], "sandy": ["#1C0E06", "#633E2C", "#99622D", "#BF9D5A", "#EDDC7E", "#F6F6C2"], "strawberry": ["#300700", "#6A2800", "#9C5900", "#CCA000", "#FAF080", "#F6F6C2"], "gold": ["#5C0D00", "#902900", "#E47100", "#FFA913", "#FFE453", "#EEFE7E"], "ginger": ["#300500", "#6A1A00", "#9C3B01", "#CC6901", "#FAA301", "#FFE01E"], "carrot": ["#5A1500", "#8A2000", "#AC2800", "#EC673E", "#F68764", "#FFB39C"], "redhead": ["#260D14", "#3E111A", "#73171E", "#9E1F1F", "#C7341B", "#E74716"], "red": ["#300000", "#870000", "#A40712", "#CB0000", "#E21414", "#F1583A"], "light_brown": ["#1A0E04", "#301B07", "#60350F", "#7D4513", "#AE682A", "#C88D58"], "chestnut": ["#200C0D", "#3A130E", "#63200B", "#81310A", "#B6550E", "#D28102"], "dark_brown": ["#050100", "#160701", "#290E02", "#421603", "#5F1F04", "#792806"], "dark_gray": ["#000000", "#0E0E0E", "#1B1B1B", "#3B3B3B", "#7C7C7C", "#C1C1C1"], "black": ["#000000", "#080A0A", "#101414", "#1C2222", "#31313E", "#4A5057"], "raven": ["#010107", "#040B18", "#061421", "#071F2A", "#0D384D", "#1A5369"], "rose": ["#30051F", "#6A1E4B", "#9C4373", "#CC789D", "#FABBC6", "#FAE1E5"], "pink": ["#330410", "#71043A", "#B60A68", "#E941AA", "#E976C4", "#EA95D5"], "purple": ["#13112D", "#2B225A", "#402E82", "#7141B2", "#A966DD", "#D085ED"], "violet": ["#1E032E", "#30035C", "#380392", "#3C07D8", "#5662F3", "#5792F2"], "navy": ["#180716", "#20102B", "#281E41", "#322D6A", "#3C49AD", "#466AC9"], "blue": ["#000027", "#00005E", "#000091", "#0041B4", "#0074CB", "#1E85EF"], "green": ["#000400", "#001400", "#002D00", "#005000", "#007C00", "#00A700"]};
  const B_METALL={"ceramic": ["#181009", "#32251A", "#594435", "#7D604D", "#BA9069", "#FBE3B0"], "brass": ["#1A1213", "#61482C", "#836332", "#AF8A35", "#FDD082", "#FDF5CC"], "copper": ["#691503", "#7B2008", "#973C23", "#9D5427", "#EC855C", "#FFC95A"], "bronze": ["#4F2313", "#6D4A00", "#966600", "#BF8200", "#E7A820", "#FBE3B0"], "iron": ["#000000", "#1B192B", "#29253A", "#343043", "#484152", "#726B7E"], "steel": ["#1D131E", "#4D4A5D", "#726B7E", "#867E7F", "#C4B59F", "#FFFFFF"], "silver": ["#1D131E", "#31313E", "#4A5057", "#818B8B", "#D6E1D3", "#FFFFFF"], "gold": ["#2E2533", "#6D4A00", "#966600", "#DC6F35", "#FFC95A", "#FFFF61"]};
  const B_STOFF={"brown": ["#1d131e", "#411E05", "#4B2B13", "#62351C", "#744B30", "#996B4A"], "leather": ["#2b1c1d", "#311210", "#4B2B13", "#704325", "#75502D", "#9A6F37"], "walnut": ["#1d0f0e", "#3e2613", "#62351c", "#744b30", "#996b4a", "#a17c50"], "yellow": ["#301723", "#5F2F25", "#BA5B23", "#D99431", "#F3C03F", "#FFE360"], "tan": ["#3e2613", "#684415", "#986A20", "#B78C41", "#B7996A", "#CFC587"], "orange": ["#301723", "#5F1D1B", "#9C3F23", "#D75B1A", "#EF7E19", "#FFA749"], "rose": ["#1d131e", "#301723", "#562323", "#77372B", "#8A3D28", "#B05F3C"], "maroon": ["#1d131e", "#400B1F", "#551C22", "#682121", "#832121", "#AE424A"], "red": ["#1d131e", "#400B1F", "#651117", "#82171C", "#AB1E1E", "#CD2429"], "pink": ["#1d131e", "#54242E", "#6C3536", "#AE424A", "#C36072", "#E08080"], "lavender": ["#13112d", "#2B225A", "#402E82", "#7141B2", "#A966DD", "#D085ED"], "purple": ["#180716", "#13112D", "#261044", "#411357", "#621E78", "#813089"], "blue": ["#180716", "#281E41", "#322D6A", "#3C49AD", "#466AC9", "#61A0EF"], "navy": ["#180716", "#20102B", "#281E41", "#322D6A", "#3C49AD", "#466AC9"], "teal": ["#180716", "#1B2B47", "#0E4E72", "#156C99", "#0098B2", "#00CFDF"], "bluegray": ["#11150b", "#0B2B28", "#2E403A", "#315B49", "#557E85", "#79979D"], "forest": ["#09131d", "#07391D", "#0B1F25", "#0B2B28", "#134507", "#1B5502"], "green": ["#101820", "#192832", "#0B5C2F", "#214437", "#2F8136", "#64A42C"], "white": ["#281820", "#4D4A5D", "#958080", "#C4B59F", "#E5E6C7", "#FFFFFF"], "sky": ["#1a0d18", "#313148", "#586B90", "#9FBBCB", "#C6EEFD", "#FFFFFF"], "slate": ["#1d131e", "#31313E", "#4A5057", "#818B8B", "#B3AFA1", "#E5E6C7"], "gray": ["#0e0e18", "#201E2B", "#373340", "#585561", "#797580", "#A2A0A4"], "black": ["#000000", "#101414", "#1C2222", "#22282A", "#2A3034", "#4A5057"], "charcoal": ["#000000", "#130D14", "#1C2222", "#2A3034", "#4A5057", "#6E7675"]};

  const bBild={};
  for(const k in B_SPRITES)bBild[k]=engineBild(B_SPRITES[k],true);

  // Jede Kategorie hat ihre EIGENE Basisrampe: der Koerper liegt im Ton "light", das Haar
  // aber im Ton "orange", Metall in "steel", Stoff in seinem ersten Ton. Wer ueberall die
  // Koerperrampe anlegt, faerbt Haar und Metall nie um — es sieht nur zufaellig passend aus.
  const bHex=a=>a.map(h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)]);
  const B_RAMPEN={koerper:bHex(B_PAL.light), haar:bHex(B_HAAR.orange),
    stoff:bHex(B_STOFF[Object.keys(B_STOFF)[0]]), metall:bHex(B_METALL.steel)};
  const B_TOENE={koerper:B_PAL, haar:B_HAAR, stoff:B_STOFF, metall:B_METALL};
  const bGefaerbt={};
  // DIE KOERPERRAMPE IST NICHT IMMER `light`.
  //
  // Der Kommentar oben hat recht — jede Kategorie hat ihre eigene Basisrampe — nur reicht
  // das eine Ebene zu kurz: auch INNERHALB der Kategorie Koerper liegen die Blaetter in
  // verschiedenen Rampen. Ausgezaehlt ueber alle zwanzig Kopfblaetter:
  //
  //   light      alien 99 %, human 97 %, vampire 96 %
  //   green      lizard 97 %, orc 95 %, troll 95 %, goblin 80 %
  //   fur_brown  wolf 98 %, wartotaur 92 %, boarman 91 %
  //   keiner     skeleton 0 %, zombie 0 %, jack 2 %, minotaur 4 % (Sonderpaletten)
  //
  // Elf der zwanzig Koepfe liegen NICHT in `light` und wurden deshalb NIE umgefaerbt. Das
  // war unsichtbar, weil ein gruener Echsenkopf gruen aussieht, ob man ihn anfasst oder
  // nicht — und es machte die Zusage im Baukasten-README ("ein gruener Ork und eine blaue
  // Echse sind dieselbe Datei") fuer den Kopf zu einer Unwahrheit. Fuer den Koerper stimmt
  // sie: `k_slash` liegt zu 100 % in `light`.
  //
  // Jedes Koerperblatt bestimmt seine Quellrampe jetzt selbst, einmal, gemerkt am Bild.
  // Trifft keine Rampe mindestens 60 %, bleibt das Blatt unberuehrt — richtig so: ein
  // Knochenschaedel hat keinen Hautton, den man tauschen koennte.
  const bTrifft=(q,i,r)=>Math.abs(q[i]-r[0])<14&&Math.abs(q[i+1]-r[1])<14&&Math.abs(q[i+2]-r[2])<14;
  const B_KOERPER_RAMPEN=Object.keys(B_PAL).map(k=>bHex(B_PAL[k]));
  function bQuellRampe(img,d){
    if(img.__rampe!==undefined)return img.__rampe;
    const q=d.data; let gesamt=0;
    for(let i=0;i<q.length;i+=4)if(q[i+3]>200)gesamt++;
    let best=null,bestN=0;
    for(const r of B_KOERPER_RAMPEN){
      let n=0;
      for(let i=0;i<q.length;i+=4){
        if(q[i+3]<=200)continue;
        for(const c of r)if(bTrifft(q,i,c)){n++;break;}
      }
      if(n>bestN){bestN=n;best=r;}
    }
    return (img.__rampe=(bestN*100/Math.max(1,gesamt))>=60?best:null);
  }

  function bFaerbe(img,spec){
    let kat="koerper", ton=spec;
    if(spec&&spec.indexOf(":")>0){const t=spec.split(":");kat=t[0];ton=t[1];}
    const ziel=(B_TOENE[kat]||B_PAL)[ton]; if(!ziel||!img.width)return img;
    let basis=B_RAMPEN[kat]||B_RAMPEN.koerper; const zi=bHex(ziel);
    if(kat==="koerper"){
      const cc=document.createElement("canvas");cc.width=img.width;cc.height=img.height;
      const xx=cc.getContext("2d",{willReadFrequently:true});xx.drawImage(img,0,0);
      const erkannt=bQuellRampe(img,xx.getImageData(0,0,cc.width,cc.height));
      if(!erkannt)return img;
      basis=erkannt;
    }
    const c=document.createElement("canvas");c.width=img.width;c.height=img.height;
    const x=c.getContext("2d",{willReadFrequently:true});x.drawImage(img,0,0);
    const d=x.getImageData(0,0,c.width,c.height),q=d.data;
    for(let i=0;i<q.length;i+=4){
      if(q[i+3]===0)continue;
      for(let k=0;k<basis.length;k++){
        if(Math.abs(q[i]-basis[k][0])<14&&Math.abs(q[i+1]-basis[k][1])<14&&Math.abs(q[i+2]-basis[k][2])<14){
          q[i]=zi[k][0];q[i+1]=zi[k][1];q[i+2]=zi[k][2];break;}
      }
    }
    x.putImageData(d,0,0);return c;
  }
  function bHol(key,spec){
    const k="b_"+key;
    if(!spec)return bBild[k];
    const id=k+"|"+spec;
    if(!bGefaerbt[id]){
      const im=bBild[k];
      if(!im||!im.complete||!im.width)return im;
      bGefaerbt[id]=bFaerbe(im,spec);
    }
    return bGefaerbt[id];
  }

  // EINFAERBEN VON VOLLBILD-SPRITES (25.08., Chris zu Lava Golem: "Bekommst du es hin,
  // dass Lava Golem ne rot/schwarze Ruestung traegt ... einfaerben waere gut"). b.vollbild
  // ersetzt Kopf/Body/Ruestung durch ein FERTIGES Fremdblatt (golem_walk.png etc.) — bFaerbe/
  // bHol oben greifen dort nicht, die suchen eine der festen Baukasten-Rampen (B_PAL/B_HAAR/
  // B_METALL) im Bild, ein Vollbild-Sheet hat aber gar keine davon. Deshalb eine EIGENE,
  // simplere Technik statt Rampentausch:
  //   1. "multiply" der Zielfarbe ueber das Originalbild: helle Bereiche (Glanzlichter)
  //      bleiben hell UND nehmen die Zielfarbe an, dunkle Bereiche laufen Richtung Schwarz —
  //      die vorhandene Form/Schattierung bleibt als Hell-Dunkel-Verlauf erhalten.
  //   2. "destination-in" mit dem Original als Maske: schneidet auf die Sprite-Silhouette
  //      zurueck, sonst waere die Multiply-Fuellung ein rechteckiger Farbklecks.
  // PERFORMANCE: einmalig pro (Blatt, Farbe)-Kombination gebaut und in bGefaerbt gecacht
  // ("vb|"-Praefix gegen Namensraum-Kollision mit den Baukasten-Spec-Strings). Alle
  // Folgeframes zeichnen nur noch das fertige gecachte Canvas.
  // GENERISCH: jedes b.vollbild-BAU-Flag kann ein optionales vollbildFarbe:"#rrggbb"
  // bekommen — nicht Lava-Golem-spezifisch.
  // modus (13.10., Sprite-Fit-Nachlieferung, Abysskraken-Fund): "multiply" (Standard,
  // unveraendert) kann eine Zielfarbe nur SCHWAECHEN, nie HINZUFUEGEN — ein reinrotes Blatt
  // (kraken.png, kein Gruen-/Blauanteil in keinem Pixel) multipliziert mit Tuerkis bleibt
  // rein rot-schwarz, weil es in den fehlenden Kanaelen schlicht nichts zu multiplizieren
  // gibt (0*irgendwas=0). Neuer optionaler zweiter Modus "farbe": globalCompositeOperation
  // "color" uebernimmt Farbton+Saettigung der Zielfarbe komplett, behaelt aber die
  // Original-LUMINANZ (Hell-Dunkel-Verlauf) als Schattierung bei — damit faerbt sich auch
  // ein komplett falsch-farbiges Blatt in die Zielfarbe um, nicht nur eine Tonung davon.
  function bHolEingefaerbt(key,farbe,modus,zellH){
    if(!farbe)return bHol(key,null);
    const id="vb|"+key+"|"+farbe+"|"+(modus||"multiply")+"|"+(zellH||0);
    if(!bGefaerbt[id]){
      const im=bBild["b_"+key];
      if(!im||!im.complete||!im.width)return im;
      const c=document.createElement("canvas");c.width=im.width;c.height=im.height;
      const x=c.getContext("2d");
      x.drawImage(im,0,0);
      // Dritter Modus "regenbogen" (16.10., Sprite-Fit 4-Sterne-Batch A, Butterfly: Portrait
      // zeigt einen Drachen mit einem ROT-ORANGE-GELB-GRUEN-BLAU-VIOLETT-Farbverlauf auf den
      // Fluegeln statt der bisherigen goldbraunen Einfaerbung, s. public/portraits/
      // butterfly.jpg). "multiply"/"farbe" oben nehmen beide nur EINE Zielfarbe — fuer einen
      // echten Regenbogen braucht es einen Gradienten statt eines Flat-Fills. Technik bleibt
      // dieselbe (Fuellung ueber "color"-Blend, dann destination-in als Silhouetten-Maske),
      // nur die Fuellung selbst ist ein CanvasGradient statt eines Hex-Strings. Faerbt wie
      // jede vollbildFarbe das GANZE Blatt (keine Teilbereichs-Maskierung fuer "nur die
      // Fluegel" moeglich, dasselbe Preis wie bei jedem anderen vollbildFarbe-Fix).
      // zellH (neu, 16.10.): ein Vollbild-Blatt ist ein ganzes Raster aus mehreren Zeilen
      // (eine je Blickrichtung) uebereinander — ein einziger Gradient ueber die GESAMTE
      // Bildhoehe (erster Entwurf) zeigt in einer einzelnen 64-128px hohen Zeile deshalb nur
      // einen schmalen Ausschnitt der sieben Farben, nicht den vollen Regenbogen (nachgeprueft
      // per renderProbe: Butterfly wirkte fast einfarbig gruen statt regenbogenfarben). Mit
      // zellH (die Zeilenhoehe des Blatts, von aussen uebergeben, s. Aufrufer) wird der
      // Gradient stattdessen auf ein 1px breites, zellH hohes Hilfscanvas gezeichnet und per
      // "repeat"-Pattern gekachelt — jede Zeile des Blatts bekommt dadurch denselben vollen
      // Verlauf von oben nach unten, unabhaengig davon, welche Blickrichtung/Zeile gerade
      // gezeichnet wird. Ohne zellH (Aufrufer kennt die Zeilenhoehe nicht) faellt die Funktion
      // auf den alten Vollbild-Gradienten zurueck, statt zu brechen.
      if(modus==="regenbogen"){
        x.globalCompositeOperation="color";
        const bogen=["#ff3b30","#ff9500","#ffd400","#34c759","#30b0ff","#5e5ce6","#c837ab"];
        if(zellH){
          const kachel=document.createElement("canvas");kachel.width=1;kachel.height=zellH;
          const kx=kachel.getContext("2d");
          const kg=kx.createLinearGradient(0,0,0,zellH);
          bogen.forEach((ton,i)=>kg.addColorStop(i/(bogen.length-1),ton));
          kx.fillStyle=kg;kx.fillRect(0,0,1,zellH);
          x.fillStyle=x.createPattern(kachel,"repeat");
        }else{
          const g=x.createLinearGradient(0,0,0,c.height);
          bogen.forEach((ton,i)=>g.addColorStop(i/(bogen.length-1),ton));
          x.fillStyle=g;
        }
      }else{
        x.globalCompositeOperation=modus==="farbe"?"color":"multiply";
        x.fillStyle=farbe;
      }
      x.fillRect(0,0,c.width,c.height);
      x.globalCompositeOperation="destination-in";
      x.drawImage(im,0,0);
      x.globalCompositeOperation="source-over";
      bGefaerbt[id]=c;
    }
    return bGefaerbt[id];
  }

  // KAMERA-KOPF-REQUISITE (01.09., Vigil: Portrait zeigt eine kaputte/verwitterte
  // Ueberwachungskamera ALS KOPF — "setz danach eine Kamera-Requisite auf den Kopf", Chris'
  // eigener Auftrag). Kein Blatt im Baukasten zeigt sowas, anders als Krone/Helm/Kapuze also
  // KEIN Sprite-Layer, sondern dieselbe Idee rein aus Formen (Rechteck+Kreise) nachgebaut —
  // Rechteck als Gehaeuse, ein dunkler Kreis als Objektiv mit kleinem hellem Glanzpunkt, eine
  // rote Aufnahme-LED, dazu ein duenner Tropf-Faden mit Tropfen (Portrait: "tropft
  // Fluessigkeit"). EIN Bild fuer alle Blickrichtungen — reicht, weil Chris nur "klar als
  // Kamera erkennbar" verlangt hat, keine perspektivische Kamera je Blickwinkel. Aufrufbar
  // sowohl aus zeichneSprite (Arena, s.dort) als auch aus figur() (Kader-/Board-Vorschau,
  // s.dort) — EIN Charakter, ein Bild, wie beim Rest des Baukastens. s = Skalierung (1 in
  // der Arena bei einem 64px-Sprite, kleiner in der 40x50-Kader-Ikone).
  // Nachgebessert (01.09., Chris' Fund: "Vigil müsste die Kamera STATT dem Gesicht sein" —
  // die erste Fassung SASS auf dem Kopf wie ein Hut, klein genug, dass Auge und Schnabel
  // der Taube darunter weiter sichtbar blieben). Groesse/Position jetzt aus dem echten
  // Kopf-Umriss von pigeon-NESW.png ausgemessen (Pixel-Scan je Zeile, nicht geschaetzt):
  // Kopfball liegt in allen vier Ansichten zwischen nativ y=7 und y=19 (Ruecken enger,
  // Front/Profil mit Schnabel/Kinn bis y~19), das Gehaeuse deckt diese Spanne jetzt
  // komplett ab statt nur ihre obere Haelfte. breite/hoehe erlauben abweichende Masse fuer
  // die Profilpose (dort steht der Schnabel seitlich ueber den Kopfball hinaus).
  // Zweite Nachbesserung (01.09., Chris' Fund: "müsste man bei Vigil die Kamera nicht
  // seitlich sehen statt von vorne?" — das rund aufgemalte Objektiv sass bisher IMMER
  // mittig und blickte immer den Betrachter an, auch wenn die Taube seitlich lief; wirkte
  // wie ein Objektiv, das sich staendig zum Betrachter dreht). blick (optional, +1 rechts/
  // -1 links/0 Front-Ruecken) schaltet fuer die Profilposen auf einen SEITLICH
  // VORSTEHENDEN Objektiv-Tubus an der Vorderkante (in Blickrichtung) um, statt des
  // mittigen Rund-Objektivs — dieselbe Kamera, von der Seite gesehen zeigt sie ihr
  // Objektiv seitlich herausragend, nicht frontal zum Betrachter gedreht.
  function zeichneKameraKopf(cctx,cx,cy,s,breite,hoehe,blick){
    const w=(breite||16)*s,h=(hoehe||18)*s;
    cctx.fillStyle="#26262a";
    cctx.fillRect(cx-w/2,cy-h/2,w,h);
    cctx.fillStyle="#45454c";
    cctx.fillRect(cx-w/2,cy-h/2,w,Math.max(1,2.4*s));
    if(blick){
      const tubusL=4.6*s, tubusR=3.1*s, kanteX=cx+blick*(w/2);
      cctx.fillStyle="#1a1a1e";
      cctx.fillRect(blick>0?kanteX:kanteX-tubusL,cy-tubusR*0.7,tubusL,tubusR*1.4);
      cctx.fillStyle="#0d0f13";
      cctx.beginPath();cctx.arc(kanteX+blick*tubusL,cy,tubusR*0.62,0,Math.PI*2);cctx.fill();
      cctx.fillStyle="#5b6b78";
      cctx.beginPath();cctx.arc(kanteX+blick*tubusL-blick*0.7*s,cy-0.5*s,0.9*s,0,Math.PI*2);cctx.fill();
    }else{
      cctx.fillStyle="#0d0f13";
      cctx.beginPath();cctx.arc(cx,cy+1.5*s,4.2*s,0,Math.PI*2);cctx.fill();
      cctx.fillStyle="#5b6b78";
      cctx.beginPath();cctx.arc(cx-1.3*s,cy+0.3*s,1.3*s,0,Math.PI*2);cctx.fill();
    }
    cctx.fillStyle="#c8241e";
    cctx.beginPath();cctx.arc(cx+w/2-1.8*s,cy-h/2+1.8*s,Math.max(0.7,1.1*s),0,Math.PI*2);cctx.fill();
    // Sprite-Fit-Nachlieferung Batch B (16.10.): der Tropf-Faden war seit der ersten
    // Fassung (01.09.) schon da, aber in dunklem Olivgruen (#232f23/#2c3a2c) auf dem fast
    // gleich dunklen Gehaeuse (#26262a) — am renderProbe-Abbild (public/sprites/preview/
    // vigil.png, 8x nachvergroessert) praktisch unsichtbar, obwohl der Code ihn zeichnet.
    // Portrait zeigt mehrere deutlich GLAENZENDE, helle Tropfen (s. public/portraits/
    // vigil.jpg). Farbe auf ein helles Blaugrau mit Glanzpunkt angehoben (echtes
    // "nasses"/oeliges Glitzern statt dunkler Silhouette) — reine Farbkorrektur, keine neue
    // Form.
    cctx.strokeStyle="#aebfc9";cctx.lineWidth=Math.max(1,0.9*s);
    cctx.beginPath();cctx.moveTo(cx-w/2+2*s,cy+h/2);cctx.lineTo(cx-w/2+2*s,cy+h/2+3.2*s);cctx.stroke();
    cctx.fillStyle="#7fa0ae";
    cctx.beginPath();cctx.arc(cx-w/2+2*s,cy+h/2+3.6*s,Math.max(0.8,1.1*s),0,Math.PI*2);cctx.fill();
    cctx.fillStyle="#e8f3f7";
    cctx.beginPath();cctx.arc(cx-w/2+1.6*s,cy+h/2+3.2*s,Math.max(0.35,0.4*s),0,Math.PI*2);cctx.fill();
  }

  // ZWIEBELKOPF-REQUISITE (13.10., Sprite-Fit-Nachlieferung, Byrd: Portrait zeigt ein
  // anthropomorphes GEMUESE-WESEN mit einer roten ZWIEBEL als Kopf, dazu Schutzbrille,
  // s. public/portraits/byrd.jpg) — genau dieselbe Lage wie Vigils Kamera-Kopf oben: kein
  // Sprite im Baukasten zeigt sowas (kuerbis.png ist ein abgeschlossenes Kuerbis-MONSTER
  // mit eigenem Koerper, keine aufsetzbare Kopf-Ebene fuer einen sonst humanoiden Koerper
  // — passt strukturell nicht), also rein aus Formen nachgebaut statt liegengelassen
  // (Chris' Grundsatz "beste verfuegbare Naeherung einbauen"). Zwiebelknolle als Oval in
  // zwei Rottoenen (dunkler Grundton + hellerer Glanzpunkt oben links, wie die echte
  // Zwiebelschale im Bild), duenne vertikale Linien als Schalen-/Papierhaut-Textur, ein
  // kleiner buendiger Wurzel-/Spross-Busch oben, darunter zwei dunkle Brillenglaeser mit
  // hellem Rand — EIN Bild fuer alle Blickrichtungen, wie bei der Kamera (Chris verlangt
  // nur "klar als Zwiebelkopf erkennbar", keine perspektivische Neuzeichnung je Richtung).
  function zeichneZwiebelKopf(cctx,cx,cy,s){
    const rx=9*s, ry=10.5*s;
    cctx.save();
    cctx.beginPath();cctx.ellipse(cx,cy,rx,ry,0,0,Math.PI*2);
    cctx.fillStyle="#7a2430";cctx.fill();
    cctx.clip();
    // Glanzpunkt oben links, heller Rotton — dieselbe Multiply-freie Highlight-Technik wie
    // sonst im Baukasten nur per vollbildFarbe erreicht, hier direkt als zweite Ellipse.
    cctx.beginPath();cctx.ellipse(cx-rx*0.35,cy-ry*0.4,rx*0.6,ry*0.55,0,0,Math.PI*2);
    cctx.fillStyle="#a84652";cctx.globalAlpha=0.55;cctx.fill();cctx.globalAlpha=1;
    // Papierhaut-Streifen: duenne, leicht unregelmaessige Senkrechte in dunklerem Rot.
    cctx.strokeStyle="#5a1a23";cctx.lineWidth=Math.max(0.6,0.5*s);
    for(let i=-2;i<=2;i++){
      const lx=cx+i*rx*0.33;
      cctx.beginPath();cctx.moveTo(lx,cy-ry*0.9);cctx.lineTo(lx+i*0.6*s,cy+ry*0.9);cctx.stroke();
    }
    cctx.restore();
    // Wurzel-/Spross-Busch oben auf der Knolle (abgeschnittenes Zwiebelgruen).
    cctx.strokeStyle="#8a7a3a";cctx.lineWidth=Math.max(0.8,0.6*s);
    for(const dx of [-2.4,-0.8,0.8,2.4]){
      cctx.beginPath();cctx.moveTo(cx+dx*s,cy-ry*0.95);
      cctx.lineTo(cx+dx*1.3*s,cy-ry*1.55-Math.abs(dx)*0.3*s);cctx.stroke();
    }
    // Schutzbrille: zwei dunkle Glaeser mit hellem Rand, mittig im unteren Drittel der
    // Knolle (Bildbefund: Brille sitzt tief, direkt ueber der "Nase"-Andeutung).
    const by=cy+ry*0.15, bo=rx*0.42;
    for(const seite of [-1,1]){
      const bx=cx+seite*bo;
      cctx.beginPath();cctx.arc(bx,by,rx*0.33,0,Math.PI*2);
      cctx.fillStyle="#2a2420";cctx.fill();
      cctx.lineWidth=Math.max(0.8,0.7*s);cctx.strokeStyle="#c9b87a";cctx.stroke();
      cctx.beginPath();cctx.arc(bx-rx*0.1,by-rx*0.1,rx*0.1,0,Math.PI*2);
      cctx.fillStyle="#7a8fa0";cctx.fill();
    }
    cctx.strokeStyle="#c9b87a";cctx.lineWidth=Math.max(0.8,0.7*s);
    cctx.beginPath();cctx.moveTo(cx-bo+rx*0.33,by);cctx.lineTo(cx+bo-rx*0.33,by);cctx.stroke();
    // NACHTRAG (16.10., Sprite-Fit 4-Sterne-Batch A): Bildbefund zeigt Byrd zusaetzlich mit
    // einem Besen UND einem Kehrblech in den Haenden sowie einer Perlenkette um den Hals
    // (s. public/portraits/byrd.jpg) — kein eigener Requisiten-/Haltepunkt-Slot fuer
    // Vierbeiner- oder Zusatz-Gegenstaende im Baukasten vorhanden (nachgeprueft, s. auch
    // HOCKEY_HAND/HEBEN_HAND oben: beide Tabellen sind je EIN Requisit fuer den STANDARD-
    // Koerper, keine zwei gleichzeitigen Requisiten, kein generischer Slot). Statt die Luecke
    // unausgefuellt zu lassen (Grundsatz "eine unvollstaendige Naeherung schlaegt immer
    // keinen Fix", docs/design/sprite-fit-bewertungssystem.md), EIN festes Bild fuer alle
    // Blickrichtungen wie bei der Zwiebel selbst: Perlenkette als Punktreihe am Hals (direkt
    // unterhalb der Knolle, wo im Bild der Kragen sitzt) plus Besen schraeg an der rechten
    // Seite, nicht an eine echte Handposition verankert (dieselbe Vereinfachung wie beim
    // Zwiebelkopf selbst, der auch nicht blickwinkelspezifisch gezeichnet wird).
    // Perlen MIT dunklem Rand statt reiner Fuellung (Nachbesserung): per renderProbe
    // gegengeprueft wirkten reine helle Punkte ohne Kontur auf dem goldenen Cardigan direkt
    // darunter kaum sichtbar (aehnliche Helligkeit, verschwimmt beim Downscaling auf 64px) —
    // ein dunkler Rand haelt die Perlenkette als eigene Form erkennbar, unabhaengig vom
    // Hintergrundton.
    const halsY=cy+ry*1.1;
    for(let i=0;i<=6;i++){
      const a=0.15*Math.PI+(0.7*Math.PI)*(i/6);
      const px=cx+Math.cos(a)*rx*0.7, py=halsY-1.5*s+Math.sin(a)*rx*0.7;
      cctx.beginPath();cctx.arc(px,py,Math.max(0.9,0.85*s),0,Math.PI*2);
      cctx.fillStyle="#fff6e4";cctx.fill();
      cctx.lineWidth=Math.max(0.5,0.4*s);cctx.strokeStyle="#4a2a20";cctx.stroke();
    }
    // Besen: Stiel schraeg von der Schulter nach unten rechts, Borsten als Faecher am Ende.
    const stielX0=cx+rx*0.95, stielY0=halsY+1*s, stielX1=cx+rx*2.3, stielY1=halsY+ry*2.1;
    cctx.strokeStyle="#8a6a3a";cctx.lineWidth=Math.max(0.9,0.8*s);cctx.lineCap="round";
    cctx.beginPath();cctx.moveTo(stielX0,stielY0);cctx.lineTo(stielX1,stielY1);cctx.stroke();
    cctx.strokeStyle="#d9c878";cctx.lineWidth=Math.max(0.6,0.5*s);
    for(const spread of [-2.2,-1.1,0,1.1,2.2]){
      cctx.beginPath();cctx.moveTo(stielX1,stielY1);
      cctx.lineTo(stielX1+spread*s,stielY1+3.2*s);cctx.stroke();
    }
    // Kehrblech: flaches Trapez links, dunkles Metall mit hellem Rand — liegt an statt
    // gegriffen, dieselbe feste Vereinfachung wie der Besen.
    const kbY=halsY+ry*1.7, kbX=cx-rx*2.1;
    cctx.fillStyle="#9aa2ab";
    cctx.beginPath();
    cctx.moveTo(kbX-2.6*s,kbY);cctx.lineTo(kbX+2.6*s,kbY);
    cctx.lineTo(kbX+1.6*s,kbY+3.4*s);cctx.lineTo(kbX-1.6*s,kbY+3.4*s);
    cctx.closePath();cctx.fill();
    cctx.strokeStyle="#5f666d";cctx.lineWidth=Math.max(0.6,0.5*s);cctx.stroke();
  }

  // EIMER-/BECHER-KOPF-REQUISITE (13.10., Sprite-Fit-Nachlieferung, Orakelpfropf: Portrait
  // zeigt eine fotorealistische getigerte Katze mit einem durchsichtigen Plastikbecher
  // verkehrt herum auf dem Kopf, s. public/portraits/orakelpfropf.jpg) — DRITTE Requisite
  // nach demselben Muster wie Kamera (Vigil) und Zwiebel (Byrd): kein Sprite im Baukasten
  // zeigt ein durchsichtiges Gefaess, also wieder rein aus Formen. Anders als bei Byrd wird
  // hier NICHT der ganze Kopf ersetzt — der Becher ist laut Bild durchsichtig, Katzenkopf/
  // -ohren bleiben durchscheinend sichtbar darunter (anders als Kamera/Zwiebel, die blickdicht
  // sind) — deshalb niedrige Deckkraft statt voller Fuellung, UEBER dem bereits vorhandenen
  // Wolf-Kopf+Katzenohren-Bauplan (kopf:"wolf",ohren:"katze", s. BAU/Orakelpfropf-Kommentar:
  // naechstliegende Katzen-Naeherung im Baukasten, echtes Tier-Vierbeiner-Rig existiert
  // nicht). Kegelstumpf-Form (oben schmaler Becherboden, unten breitere Oeffnung zum Hals
  // hin, wie im Bild) statt Kreis/Ellipse wie bei der Zwiebel — eigene Form, kein Kopiat.
  function zeichneEimerKopf(cctx,cx,cy,s){
    const oben=5.5*s, unten=8*s, top=cy-9*s, bot=cy+7*s;
    cctx.save();
    cctx.beginPath();
    cctx.moveTo(cx-oben,top);cctx.lineTo(cx+oben,top);
    cctx.lineTo(cx+unten,bot);cctx.lineTo(cx-unten,bot);
    cctx.closePath();
    cctx.fillStyle="#eef6fa";cctx.globalAlpha=0.42;cctx.fill();cctx.globalAlpha=1;
    // Glanzstreifen (durchscheinendes Plastik, typisches Lichtband an der Seite).
    cctx.beginPath();
    cctx.moveTo(cx-unten*0.5,top+1*s);cctx.lineTo(cx-unten*0.25,top+1*s);
    cctx.lineTo(cx-unten*0.45,bot-1*s);cctx.lineTo(cx-unten*0.7,bot-1*s);
    cctx.closePath();
    cctx.fillStyle="#ffffff";cctx.globalAlpha=0.35;cctx.fill();cctx.globalAlpha=1;
    cctx.restore();
    // Umriss (Becherkanten) + Boden-/Oeffnungs-Ellipsen, damit die Form auch bei 64px klar
    // als Gefaess statt als vager Schimmer lesbar bleibt (dieselbe Lehre wie bei Tavascron:
    // ein zu schwacher Effekt ohne feste Kontur verschwindet bei kleiner Groesse).
    cctx.strokeStyle="#b8ccd6";cctx.globalAlpha=0.8;cctx.lineWidth=Math.max(0.8,0.7*s);
    cctx.beginPath();cctx.moveTo(cx-oben,top);cctx.lineTo(cx-unten,bot);cctx.stroke();
    cctx.beginPath();cctx.moveTo(cx+oben,top);cctx.lineTo(cx+unten,bot);cctx.stroke();
    cctx.beginPath();cctx.ellipse(cx,top,oben,1.6*s,0,0,Math.PI*2);cctx.stroke();
    cctx.beginPath();cctx.ellipse(cx,bot,unten,2.1*s,0,0,Math.PI);cctx.stroke();
    cctx.globalAlpha=1;
  }

  // KUCHEN-KOPF-REQUISITE (13.10., Sprite-Fit-Nachlieferung, Byrnja: Portrait zeigt ein
  // blasses Maedchen in schwarzem Kleid, auf dessen Kopf statt eines Gesichts-Oberteils ein
  // aufgeschnittener Tortenboden mit rosa Zuckerguss sitzt, ein Messer schneidet gerade ein
  // Stueck heraus, s. public/portraits/byrnja.jpg) — VIERTE Requisite nach demselben Muster
  // wie Kamera/Zwiebel/Becher oben: kein Kuchen-Sprite im Baukasten, rein aus Formen.
  // Blickdicht wie die Zwiebel (der Kuchen ERSETZT den Kopf komplett, kein durchscheinendes
  // Material wie beim Becher). Tortenboden als flacher Zylinder (Ellipse oben = Zuckerguss-
  // Deckel, Rechteck/Trapez darunter = cremefarbener Boden), ein fehlender Keil (Pfeil-
  // Ausschnitt per Pfad-Luecke) naehert den angeschnittenen Blick aus dem Bild an, dazu
  // bunte Streusel-Punkte auf dem Zuckerguss.
  function zeichneKuchenKopf(cctx,cx,cy,s){
    const rx=9*s, ry=9.5*s, bodenH=7*s;
    const topY=cy-ry, botY=cy-ry+bodenH;
    // Cremefarbener Tortenboden-Zylinder (Seitenwand) — Rechteckflanke zwischen den beiden
    // Ellipsen-Deckeln, wie bei einer klassischen Zylinder-Projektion.
    cctx.fillStyle="#e8c99a";
    cctx.beginPath();
    cctx.moveTo(cx-rx,topY);cctx.lineTo(cx-rx,botY);
    cctx.ellipse(cx,botY,rx,2.6*s,0,Math.PI,0,true);
    cctx.lineTo(cx+rx,topY);
    cctx.closePath();cctx.fill();
    cctx.strokeStyle="#b88c54";cctx.lineWidth=Math.max(0.6,0.5*s);cctx.stroke();
    // Rosa Zuckerguss-Deckel oben, mit einem fehlenden Tortenstueck (Keil-Luecke, Bildbefund
    // "Messer schneidet ein Stueck heraus") statt eines geschlossenen Kreises.
    const keilA=-0.35, keilB=0.55; // Bogenmass-Grenzen der fehlenden Ecke (Bildbefund: vorne rechts)
    cctx.fillStyle="#f6c9d9";
    cctx.beginPath();
    cctx.moveTo(cx,topY);
    cctx.arc(cx,topY,rx,keilB,Math.PI*2+keilA,false);
    cctx.closePath();cctx.fill();
    cctx.strokeStyle="#d98fae";cctx.lineWidth=Math.max(0.7,0.6*s);cctx.stroke();
    // Schnittflaeche des fehlenden Stuecks (helle cremefarbene Kante, wo der Guss fehlt).
    cctx.strokeStyle="#fff6ea";cctx.lineWidth=Math.max(0.9,0.8*s);
    cctx.beginPath();
    cctx.moveTo(cx,topY);cctx.lineTo(cx+rx*Math.cos(keilA),topY+rx*Math.sin(keilA));cctx.stroke();
    cctx.beginPath();
    cctx.moveTo(cx,topY);cctx.lineTo(cx+rx*Math.cos(keilB),topY+rx*Math.sin(keilB));cctx.stroke();
    // Streusel: kleine bunte Punkte verteilt auf dem Zuckerguss.
    const streuselFarben=["#e8433a","#3fae5c","#f2c230","#4a8fd6"];
    const streuselPos=[[-0.45,-0.3],[-0.1,-0.5],[0.3,-0.35],[-0.35,0.15],[0.05,0.0],[-0.5,-0.05]];
    for(let i=0;i<streuselPos.length;i++){
      const[dx,dy]=streuselPos[i];
      cctx.fillStyle=streuselFarben[i%streuselFarben.length];
      cctx.beginPath();cctx.arc(cx+dx*rx*1.4,topY+dy*ry*1.4,Math.max(0.6,0.55*s),0,Math.PI*2);cctx.fill();
    }
    // NACHTRAG (16.10., Sprite-Fit 4-Sterne-Batch A): Bildbefund zeigt eine fremde Hand, die
    // mit einem Messer genau das fehlende Tortenstueck herausschneidet (s. public/portraits/
    // byrnja.jpg) — der Keil-Ausschnitt oben naehert den SCHNITT an, aber das Messer selbst
    // fehlte bislang. Blatt zeigt genau zum Keil (Mittelwinkel aus keilA/keilB oben), von
    // aussen oben rechts kommend, wie im Bild. Eigene duestere Augenringe/Lippen bleiben
    // dokumentiert UNGELOEST: der Kuchen ERSETZT den Kopf komplett (s. Funktionskommentar
    // oben, "blickdicht wie die Zwiebel"), darunter liegt kein Gesicht, auf das sich Augen-
    // ringe/Lippen malen liessen, ohne die Kopf-Ersetzung selbst aufzugeben — eine zweite,
    // groessere Aenderung als dieser punktuelle Nachtrag.
    const keilMitte=(keilA+keilB)/2;
    const spitzeX=cx+Math.cos(keilMitte)*rx*0.8, spitzeY=topY+Math.sin(keilMitte)*rx*0.8;
    const griffX=cx+rx*2.7, griffY=topY-ry*2.0;
    const klingeX=griffX-(griffX-spitzeX)*0.28, klingeY=griffY-(griffY-spitzeY)*0.28;
    cctx.strokeStyle="#9aa2ab";cctx.lineWidth=Math.max(1.1,1.1*s);cctx.lineCap="round";
    cctx.beginPath();cctx.moveTo(klingeX,klingeY);cctx.lineTo(spitzeX,spitzeY);cctx.stroke();
    cctx.strokeStyle="#e4eaef";cctx.lineWidth=Math.max(0.5,0.45*s);
    cctx.beginPath();cctx.moveTo(klingeX,klingeY);cctx.lineTo(spitzeX,spitzeY);cctx.stroke();
    cctx.strokeStyle="#2a241f";cctx.lineWidth=Math.max(1.4,1.5*s);
    cctx.beginPath();cctx.moveTo(griffX,griffY);cctx.lineTo(klingeX,klingeY);cctx.stroke();
  }

  // RING-/VOID-GESICHT-REQUISITE (16.10., Sprite-Fit-Zweistern-Runde A, Lady Mournvale:
  // Portrait zeigt eine viktorianisch gekleidete Frau OHNE Gesicht — an dessen Stelle ein
  // elfenbeinfarbener, geriffelter Ring sitzt, durch den nur vollkommene Schwaerze zu sehen
  // ist, s. public/portraits/lady-mournvale.jpg) — FUENFTE Requisite nach demselben Muster
  // wie Kamera/Zwiebel/Becher/Kuchen oben: kein Sprite im Baukasten zeigt ein leeres
  // Ring-Gesicht (strukturelle Grenze, ausdruecklich im Auftrag als moeglicher Fall
  // benannt), rein aus Formen. Blickdicht wie Zwiebel/Kuchen (der Ring ERSETZT das Gesicht
  // komplett, kein durchscheinendes Material wie beim Becher). Drei konzentrische Rillen
  // naehern die geriffelte Metall-/Knochenstruktur aus dem Bild an, der schwarze Kern in
  // der Mitte ist die namensgebende Leere.
  function zeichneRinggesicht(cctx,cx,cy,s){
    const rx=8.5*s, ry=9.5*s;
    cctx.fillStyle="#d9cdb0";
    cctx.beginPath();cctx.ellipse(cx,cy,rx,ry,0,0,Math.PI*2);cctx.fill();
    cctx.strokeStyle="#a8966a";cctx.lineWidth=Math.max(0.6,0.5*s);
    for(const f of [0.88,0.68,0.5]){
      cctx.beginPath();cctx.ellipse(cx,cy,rx*f,ry*f,0,0,Math.PI*2);cctx.stroke();
    }
    cctx.fillStyle="#070509";
    cctx.beginPath();cctx.ellipse(cx,cy,rx*0.38,ry*0.42,0,0,Math.PI*2);cctx.fill();
  }

  // UEBERGROSSER PUPPENKOPF-REQUISITE (16.10., Sprite-Fit-Zweistern-Runde A, Lys
  // Puppenkopf: Portrait zeigt ein kleines Maedchen, ueber dem ein riesiger, bleicher,
  // rissiger Puppenkopf mit hohlen dunklen Augen schwebt, aus denen dunkle Traenenspuren
  // laufen, s. public/portraits/lys-puppenkopf.jpg) — SECHSTE Requisite nach demselben
  // Muster: kein Sprite im Baukasten zeigt einen uebergrossen Puppenkopf (strukturelle
  // Grenze, ausdruecklich im Auftrag als moeglicher Fall benannt), rein aus Formen. Anders
  // als Zwiebel/Kuchen/Ring bewusst GROESSER als die anderen Kopf-Requisiten (rx/ry ueber
  // dem normalen Kopfmass), weil das genau der Bildbefund ist ("der Kopf ist groesser als
  // der Koerper") — blickdicht, ersetzt den Kopf komplett. Zwei hohle Augenhoehlen mit
  // jeweils einer dunklen Tropflinie nach unten (die "tropfenden Augen"), duenne Risslinien
  // im bleichen Porzellanton, ein kleiner geschlossener Mund.
  function zeichnePuppenKopf(cctx,cx,cy,s){
    const rx=11*s, ry=12*s;
    cctx.fillStyle="#ece3d6";
    cctx.beginPath();cctx.ellipse(cx,cy,rx,ry,0,0,Math.PI*2);cctx.fill();
    cctx.strokeStyle="#b7a898";cctx.lineWidth=Math.max(0.5,0.4*s);
    cctx.beginPath();cctx.moveTo(cx-rx*0.3,cy-ry*0.7);cctx.lineTo(cx-rx*0.1,cy-ry*0.1);cctx.stroke();
    cctx.beginPath();cctx.moveTo(cx+rx*0.5,cy-ry*0.3);cctx.lineTo(cx+rx*0.3,cy+ry*0.3);cctx.stroke();
    const ey=cy-ry*0.1, eoff=rx*0.33;
    for(const seite of [-1,1]){
      const ex=cx+seite*eoff;
      cctx.fillStyle="#1a1410";
      cctx.beginPath();cctx.ellipse(ex,ey,rx*0.18,ry*0.22,0,0,Math.PI*2);cctx.fill();
      cctx.strokeStyle="#241c14";cctx.lineWidth=Math.max(0.8,0.6*s);
      cctx.beginPath();cctx.moveTo(ex,ey+ry*0.2);cctx.lineTo(ex,cy+ry*1.6);cctx.stroke();
      cctx.beginPath();cctx.arc(ex,cy+ry*1.6,Math.max(0.8,0.7*s),0,Math.PI*2);cctx.fillStyle="#241c14";cctx.fill();
    }
    cctx.strokeStyle="#8a6a5a";cctx.lineWidth=Math.max(0.6,0.5*s);
    cctx.beginPath();cctx.moveTo(cx-rx*0.18,cy+ry*0.55);cctx.lineTo(cx+rx*0.18,cy+ry*0.55);cctx.stroke();
  }

