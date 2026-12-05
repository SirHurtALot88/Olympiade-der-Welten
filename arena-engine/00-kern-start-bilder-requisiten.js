(async () => {
  "use strict";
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
  function engineBilderAngekommen(){
    if(instanzGestoppt)return;
    try{ hoehenKorrSpeicher.clear(); blattSpanneSpeicher.clear(); sandsackHandFarbeSpeicher.clear(); }catch{}
    if(!engineStartFertig)return;
    try{ renderAll(); renderProfile(); }catch{}
    try{ if(!running)draw(); }catch{}
  }
  function engineBildStarten(im,url){
    engineBilderOffen++;
    let offen=true;
    const fertig=()=>{ if(!offen)return; offen=false; if(--engineBilderOffen===0)engineBilderAngekommen(); };
    im.addEventListener("load",fertig);
    im.addEventListener("error",fertig);
    im.src=url;
  }
  function engineBildProbeStarten(url){
    if(engineBildProbe!==0)return;
    engineBildProbe=1;
    const entscheide=(lesbar)=>{
      engineBildProbe=lesbar?2:3;
      const warte=engineBildWarte.splice(0);
      if(lesbar){ for(const [im,u] of warte)engineBildStarten(im,u); }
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
  function engineBild(wert){
    const im=new Image();
    if(typeof wert!=="string"||!wert)return im;
    if(wert.startsWith("data:")){ im.src=wert; return im; }
    const url=ENGINE_BILD_BASIS+wert;
    if(engineBildProbe===2)engineBildStarten(im,url);
    else if(engineBildProbe!==3){ engineBildWarte.push([im,url]); engineBildProbeStarten(url); }
    return im;
  }
  // Fuer den Anpfiff (spielLaeuft wartet wie auf die PixelLab-Figuren) und die Sonde figurenStand.
  const engineBilderGeladen=()=>engineBilderOffen===0&&engineBildWarte.length===0;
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
  for(const k in SPRITES)sprBild[k]=engineBild(SPRITES[k]);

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
  for(const k in B_SPRITES)bBild[k]=engineBild(B_SPRITES[k]);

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

  // HOCKEYSCHLAEGER (02.09., Chris: "Hockeyschlaeger in die Haende der Figuren"). Reine
  // Zeichenfunktion, dieselbe Idee wie zeichneKameraKopf/zeichneReiherMech oben: kein
  // Sprite-Layer, sondern Formen aus Canvas-Befehlen, aus denselben zwei Gruenden — kein
  // CC0-Requisitenblatt trifft "duenner Schaft + abgewinkelte Kelle" in vier Blickrichtungen
  // UND vier Haltungen zugleich, und ein prozedural gezeichnetes Requisit bleibt scharfkantig
  // ohne Weichzeichnung, wie es imageSmoothingEnabled=false verlangt.
  //
  // NACHTRAG (02.09., Folgeauftrag "auch die Golems/Vollbild-Kreaturen brauchen einen"):
  // ausser dem NORMALEN Zeichenpfad (Standardkoerper body_walk/bodyw_walk) verdrahtet jetzt
  // auch der b.vollbild-Zweig und b.reiherMech (Seraph-11) sowie die Kader-Vorschau (figur())
  // einen Schlaeger, s. VOLLBILD_SCHLAEGER unten und die drei Aufrufstellen in zeichneSprite/
  // figur(). Chris' eigener Vorschlag fuer Kreaturen ohne Haende ("quer im Mund, quer im
  // Schnabel") ist die neue Phase "quer" (s. HOCKEY_PHASEN).
  //
  // Winkel werden "von der Senkrechten" gemessen (0 = schnurgerade nach unten), nicht "von
  // der Waagerechten" — sin() liefert dann den seitlichen Versatz, cos() den nach unten. Der
  // Vorteil: ein Vorzeichenwechsel bei "blick" spiegelt Schaft UND Kelle in einem Rutsch
  // richtig, weil sin() ungerade und cos() gerade ist (sin(blick*a)=blick*sin(a) faellt
  // exakt auf die andere Seite, cos(blick*a)=cos(a) bleibt gleich hoch) — kein zweiter
  // Formelsatz fuer die Spiegelseite noetig, wie schon bei zeichneReiherMechs Schnabel.
  const HOCKEY_PHASEN={
    // schaftA/kelleA: Winkel ab der Senkrechten (s.o.) bei Blick nach RECHTS (blick=+1) —
    // Linksblick spiegelt sich daraus automatisch, Front/Ruecken (kein echter Blick
    // vorhanden) nutzt dieselbe Tabelle mit einer festen Standardseite.
    // schaftL: Laenge Hand->Kellenferse. Bei halten absichtlich so bemessen, dass die
    // Kelle auf einer 64px-Figur (Fuesse auf y+18..19, s. Kommentar bei "Massstab 1" oben)
    // mit einer realistisch gegriffenen Hand (~24-28 Einheiten ueber dem Eis) GENAU auf dem
    // Eis aufsetzt statt in der Luft zu haengen — Chris' Vorgabe, "Schlaeger halten" statt
    // "Stock halten".
    halten:  {schaftA:0.16, schaftL:26, kelleA:1.62},
    // Kelle deutlich vom Eis abgehoben (kelleA jenseits von PI/2 -> cos wird negativ,
    // die Kelle wandert nach OBEN statt weiter nach unten) UND der Schaft weit zur Seite
    // gezogen — ein Ausholschwung reisst die Kelle sichtbar hoch und nach hinten.
    ausholen:{schaftA:-0.85,schaftL:27, kelleA:-1.9},
    // Durchzug: Schaft nach VORN (gleiches Vorzeichen wie blick) statt nach hinten, Kelle
    // fegt knapp ueber Eishoehe durch statt hoch in der Luft zu bleiben.
    schuss:  {schaftA:0.68, schaftL:29, kelleA:1.75},
    // NEU (02.09., "quer im Mund" fuer alle Kreaturen OHNE Haende — Kraken, Drachen, Spinne,
    // Schiff, Vogel/Taube, Krokodil, Seraph-11): schaftA=PI/2 ist die echte Waagerechte
    // (sin(PI/2)=1, cos(PI/2)=0 in der "ab der Senkrechten"-Konvention von oben), und zwar
    // ABSICHTLICH UNABHAENGIG von "blick" (s. eff-Sonderfall in zeichneHockeyschlaeger) — ein
    // quer im Maul haengender Gegenstand liegt gleich, ob die Kreatur nach links oder rechts
    // blickt, anders als ein gegriffener Schlaeger. kelleA nur leicht dagegen verkantet (statt
    // exakt gleicher Winkel), damit die Kelle als etwas dickerer, dunklerer Abschnitt neben
    // dem Schaft erkennbar bleibt statt in einer einzigen geraden Linie zu verschwinden.
    quer:    {schaftA:Math.PI/2, schaftL:22, kelleA:Math.PI/2+0.3}
  };
  // x/y IST DIE HAND — kommt von aussen (ein zweiter Agent misst sie am Sprite), diese
  // Funktion kennt die Hand selbst nicht und muss sie auch nicht kennen: Schaft und Kelle
  // haengen als reine Vektorkette an genau diesem einen Punkt.
  // richtung: 0 hinten, 1 links, 2 vorn, 3 rechts — dieselbe Zaehlung wie blickAus(). Im
  // Profil (1/3) zeigt die Kelle seitlich vom Koerper weg; in Front/Ruecken (0/2) ist sie
  // per Definition stark verkuerzt (man blickt fast die Schmalseite an) und bekommt deshalb
  // einen kurzen Stummel statt der vollen Laenge — keine Vereinfachung, sondern dieselbe
  // Perspektive, die auch ein echter Schlaeger von vorne zeigen wuerde.
  // phase: "halten"/"ausholen"/"schuss" (s. HOCKEY_PHASEN); eine unbekannte Phase faellt
  // auf "halten" zurueck, damit ein Tippfehler beim Aufrufer nie eine leere/kaputte Pose
  // zeichnet.
  // Ausgemessen am Sprite-Blatt, nicht geschaetzt: docs/design/sprite-handpunkte.md
  // haelt Verfahren, Zahlen und Beweisbilder. Reihenfolge wie blickAus(): 0 hinten,
  // 1 links, 2 vorn, 3 rechts.
  const HOCKEY_HAND=[
    {x:44,y:47}, // hinten — die rechte Hand, von hinten gesehen die rechte Bildhaelfte
    {x:20,y:45}, // links  — die vordere Hand im Profil
    {x:44,y:47}, // vorn
    {x:43,y:45}  // rechts — die vordere Hand im Profil
  ];
  function zeichneHockeyschlaeger(ctx,x,y,s,richtung,phase){
    // "quer" (s. HOCKEY_PHASEN-Kommentar): x/y ist hier NICHT das Griffende wie bei den drei
    // gegriffenen Posen, sondern die MITTE des Schafts (Mund/Schnabel) — sonst haengt der
    // Stock einseitig heraus statt symmetrisch quer zu liegen. Deshalb startet der Schaft
    // einen halben schaftL VOR dem Ankerpunkt statt direkt an ihm.
    const istQuer=phase==="quer";
    const blick=richtung===3?1:richtung===1?-1:0;
    const seitlich=blick!==0||istQuer;
    // Front/Ruecken: kein Blick zum Spiegeln da, feste Seite als Vorgabe. "quer" ignoriert
    // blick ganz bewusst (s. HOCKEY_PHASEN-Kommentar bei "quer") — eff bleibt fest 1.
    const eff=istQuer?1:(blick||1);
    const p=HOCKEY_PHASEN[phase]||HOCKEY_PHASEN.halten;
    const schaftWinkel=p.schaftA*eff, kelleWinkel=p.kelleA*eff;
    const startX=istQuer?x-Math.sin(schaftWinkel)*p.schaftL*s*0.5:x;
    const startY=istQuer?y-Math.cos(schaftWinkel)*p.schaftL*s*0.5:y;
    const ferseX=startX+Math.sin(schaftWinkel)*p.schaftL*s, ferseY=startY+Math.cos(schaftWinkel)*p.schaftL*s;
    const kelleLaenge=(seitlich?9:4)*s; // Front/Ruecken (gegriffen): Schmalseite, kuerzer.
    const spitzeX=ferseX+Math.sin(kelleWinkel)*kelleLaenge, spitzeY=ferseY+Math.cos(kelleWinkel)*kelleLaenge;
    // Schaft: dunkles Holz, dazu eine duenne hellere Kante parallel versetzt fuer Rundung
    // im Pixel-Look ohne Weichzeichner-Verlauf (dieselbe Idee wie das helle Ruecken-Oval
    // bei zeichneReiherMech oder die helle Gehaeusekante bei zeichneKameraKopf).
    const senkrechtX=Math.cos(schaftWinkel)*0.6*s, senkrechtY=-Math.sin(schaftWinkel)*0.6*s;
    ctx.strokeStyle="#4a2f16"; ctx.lineWidth=Math.max(1,2.2*s); ctx.lineCap="round";
    ctx.beginPath();ctx.moveTo(startX,startY);ctx.lineTo(ferseX,ferseY);ctx.stroke();
    ctx.strokeStyle="#6b4523"; ctx.lineWidth=Math.max(1,0.8*s);
    ctx.beginPath();ctx.moveTo(startX+senkrechtX,startY+senkrechtY);ctx.lineTo(ferseX+senkrechtX,ferseY+senkrechtY);ctx.stroke();
    // Griffband: heller Punkt genau am Ankerpunkt — bei "quer" die Mitte des Schafts
    // (Mund/Schnabel), sonst die Hand, wo der obere Handschuh den Schaft fasst.
    ctx.fillStyle="#e8e2d0";
    ctx.beginPath();ctx.arc(x,y,Math.max(0.9,1.3*s),0,Math.PI*2);ctx.fill();
    // Kelle: kurzer, dickerer dunkler Strich ab der Ferse. Im Profil (bzw. immer bei "quer")
    // fast waagerecht mit leicht angehobener Spitze (s. HOCKEY_PHASEN-Kommentar), in Front/
    // Ruecken (nur gegriffen) ein kurzer Stummel.
    ctx.strokeStyle="#161616"; ctx.lineWidth=Math.max(1,(seitlich?2.4:3.2)*s); ctx.lineCap="round";
    ctx.beginPath();ctx.moveTo(ferseX,ferseY);ctx.lineTo(spitzeX,spitzeY);ctx.stroke();
    return {startX,startY,ferseX,ferseY,spitzeX,spitzeY};
  }

  // ================== GEWICHTHEBEN: HANTEL AN DER HAND (Ziel 1, 10.09.) ==================
  // Vorbild ist zeichneHockeyschlaeger()/HOCKEY_HAND direkt oberhalb: x/y ist wieder die
  // HAND, nicht ein freischwebender Bildpunkt (Chris' Fund, 06.09.: "da ist gar kein
  // gewicht als asset was die spieler versuchen zu stämmen"). Ausgemessen an der
  // "shoot"-Pose — die zeichneHeben() ohnehin fuer jeden enthuellten Versuch erzwingt,
  // s. der feste vierte Parameter `true` am zeichneSprite()-Aufruf dort — ueber
  // window.__arena.renderProbe(name,"shoot",true,dir,lunge,256), Pixelscan der Alpha-
  // kontur statt Schaetzung. Verfahren und Rohbilder: docs/design/sprite-handpunkte.md,
  // Abschnitt "Gewichtheben". Reihenfolge wie blickAus(): 0 hinten, 1 links, 2 vorn, 3 rechts.
  //
  // SEIT 13.09. LIEST DER HANTEL-PFAD NUR NOCH `y` DARAUS. Die x-Werte bleiben unveraendert
  // stehen, weil sie gemessen und richtig sind — sie beschreiben eine Faust, und der
  // DISZIPLIN_PROP-Vertrag verlangt genau das. Fuer eine HANTEL ist eine Faust aber der
  // falsche Aufhaengepunkt: sie wird zweihaendig symmetrisch gegriffen, ihre Mitte gehoert
  // auf die Koerpermittelachse. Die Begruendung und die Messung stehen an hantelAnPunkt()
  // in zeichneSprite() bzw. in docs/design/gewichtheben-hantel-recherche-13-09.md
  // Abschnitt 6; hier nur der Hinweis, damit niemand die x-Werte fuer tot haelt.
  const HEBEN_HAND=[
    {x:39,y:38}, // hinten
    {x:11,y:32}, // links
    {x:24,y:37}, // vorn
    {x:52,y:32}, // rechts
  ];
  // Stangenhoehe RELATIV zur Hand (dy, positiv = tiefer) und Neigung je Phase — dieselbe
  // Idee wie HOCKEY_PHASEN (schaftA/kelleA relativ zum Handpunkt), nur fuer eine gerade
  // Stange statt Schaft+Kelle. Das Sprite-Blatt kennt keine eigene Hebe-Animation — die
  // Stange wandert an der Hand vorbei, genau das Bild, das die alte freistehende Hantel
  // schon zeigte (buehneAkt-Fortschritt, s. hebePhase() bei zeichneHeben), jetzt an einen
  // echten Koerperpunkt verankert statt an der Bildmitte.
  //
  // ALLE VIER dy NEU VERMESSEN (13.09., Chris' Befund: "dann hat nur einer eine hantel. die
  // ist viel zu weit unten und beim heben wird sie quasi weit ueber den kopf geworfen. Das
  // muss sich viel mehr am modell orientieren."). Die alten Zahlen waren nie an einer Figur
  // gemessen, sondern am freien Bildeindruck der Vorgaenger-Hantel gewaehlt — nachgemessen
  // per scripts/messe-heben-geometrie.mjs (Alpha-Differenz zweier echter renderProbe-
  // Renderings, Verfahren und volle Zahlen in docs/design/gewichtheben-hantel-recherche-13-09.md):
  //
  //   Phase    dy alt   Stange lag bei (Koerperanteil 0=Scheitel, 1=Sohle)
  //   boden      34     1,065  — also UNTER den Fuessen, im Boden
  //   zug         2     0,417  — unterhalb des Brustbeins, nicht im Front-Rack
  //   hoch      -49    -0,545  — eine halbe Koerperhoehe ueber dem Scheitel ("geworfen")
  //   ablage     40     1,181  — noch tiefer im Boden als "boden"
  //
  // Die neuen Zahlen sind aus den GEMESSENEN Koerperlandmarken des Standardblatts gerechnet
  // (Zellkoordinaten, Groesse 5: Scheitel 11,4 · Schulter 26,8 · Brustbein 30,6 · Huefte 43,1
  // · Sohle 62,3 · Koerperhoehe 51,0 Zellen; Handanker HEBEN_HAND liegt bei 32, also bei 0,40
  // der Koerperhoehe). Weil dy in ZELLEINHEITEN steht und die Koerperhoehe ~51 Zellen betraegt,
  // ist dy/51 direkt der Anteil der Koerperhoehe, um den die Stange vom Handanker abweicht —
  // unabhaengig von Z und damit von der Modellgroesse.
  //
  // ==== KORREKTUR 13.09., ZWEITE RUNDE: ANTEIL STATT ABSOLUTER ZELLEN ==================
  // Die erste Fassung dieser Tabelle stand in ABSOLUTEN Zelleinheiten relativ zum
  // Griffpunkt (dy). Das ist genau so lange richtig, wie jede Figur den Standardkoerper
  // benutzt — 51 Zellen hoch, Scheitel 11,4, Sohle 62,3. Die unabhaengige Review zu DIESER
  // PR hat nachgewiesen, dass das fuer die zwei ANDEREN Zeichenpfade nicht stimmt, und die
  // eigene Sonde scripts/pruefe-heben-hantel-vollzaehlig.mjs hatte es auch schon gezeigt:
  //
  //   Tidesprinter (vollbild)   boden 1,5 Zellen UNTER der Sohle · hoch 19,5 ueber Scheitel
  //   Seraph-11 (reiherMech)    boden 2,0 Zellen UNTER der Sohle · hoch 11,0 ueber Scheitel
  //   Inefinna (vollbild)       boden auf halber Rumpfhoehe SCHWEBEND (27,5 ueber Sohle)
  //   King Arlen/Krolach/...    hoch 2..3 Zellen UNTER dem Scheitel, Stange IM Kopf/Helm
  //
  // ZWEI unabhaengige Ursachen, beide dieselbe Wurzel "absolute Zellen an einem fremden
  // Blatt":
  //   1. DIE BLATTHOEHE. zeichneReiherMech zeichnet von cy-19*Z bis cy+19*Z, also 38 statt
  //      51 Zellen. Ein +25 aus der Standardkoerper-Kalibrierung schiesst an einem 38-Zellen-
  //      Koerper zwangslaeufig unter die Sohle, ein -27 zwangslaeufig weit ueber den Kopf.
  //      Ein anderer ANKERPUNKT haette daran nichts geaendert: kein einzelner fester Punkt
  //      kann "boden" UND "hoch" zugleich treffen, wenn die Hoehe selbst abweicht.
  //   2. DER ANKERPUNKT SELBST. Der vollbild-Pfad las die Griffhoehe aus VOLLBILD_SCHLAEGER
  //      — einer Tabelle mit FAUSTpunkten fuer den Hockeyschlaeger, deren y ueber die
  //      Blaetter von 8 (Inefinna) bis 45 (kraken) streut. Damit hing die Stangenhoehe an
  //      einer Groesse, die mit der Koerperhoehe gar nichts zu tun hat — bis zu einer
  //      viertel Koerperhoehe Fehler, je nachdem welches Blatt eine Figur benutzt.
  //
  // BEIDE Ursachen verschwinden, wenn die Stangenhoehe als ANTEIL DER KOERPERHOEHE des
  // JEWEILIGEN Blattes ausgedrueckt wird, gemessen vom Scheitel nach unten (0 = Scheitel,
  // 1 = Sohle). Der Griffpunkt geht in die Stangenhoehe dann ueberhaupt nicht mehr ein —
  // was richtig ist: eine zweihaendig gegriffene Hantel haengt am Koerper, nicht an einer
  // Faust (dieselbe Einsicht wie bei der x-Achse, s. hantelAnPunkt).
  //
  // DIE ZAHLEN SIND DIESELBE GEOMETRIE WIE VORHER, nur umgerechnet: anteil = (32+dy-11,4)/50,9
  // aus den Standardkoerper-Landmarken darueber. Fuer den Standardkoerper zeichnet das
  // deshalb PIXELGLEICH wie die dy-Fassung (nachgerechnet: boden 11,4+0,896*50,9 = 57,0
  // gegen 32+25 = 57; hoch 11,4-0,126*50,9 = 4,99 gegen 32-27 = 5) — die Aenderung wirkt
  // ausschliesslich auf die Blaetter, deren Hoehe von 51 Zellen abweicht.
  const HEBEN_PHASEN={
    // BODEN: Stangenmitte einen Scheibenradius ueber der Sohle (Sohle 62,3 minus ~5,5 Zellen
    // Scheibenradius = 56,8; 56,8-32 = 24,8). Genau so liegt eine belegte Stange auf der
    // Plattform: die Scheiben tragen, die Stange schwebt auf Scheibenmitte. Vorher lag sie
    // 3 Zellen UNTER der Sohle.
    boden:  {anteil:0.896, neigung:0.03}, // Stange auf der Plattform, Heber (praesentational) gebueckt
    // ANTRITT (Opus-Plan Zehn-Disziplinen 09-10, Abschnitt 4.1/Ziel 1, ueber stepHeben()
    // unten): der Heber tritt an die Plattform — die Stange liegt noch am Boden wie in
    // "boden", aber ohne dessen leichte Grund-Neigung (0 statt 0.03), damit der Uebergang
    // "boden"(Gegner wartet)->"antritt"(eigener Antritt) trotz gleicher Hoehe sichtbar bleibt.
    antritt:{anteil:0.896, neigung:0},
    // ZUG: Umsetzen, Stange im Front-Rack auf den Schluesselbeinen — Schulterlinie liegt bei
    // Zelle 26,8, das Schluesselbein gut eine Zelle darunter (28); 28-32 = -4. Vorher (dy 2)
    // lag sie unterhalb des Brustbeins, also eine knappe Handbreit zu tief fuer ein Umsetzen.
    zug:    {anteil:0.326, neigung:0},
    // HOCH: Ausstossen/Streckung. Scheitel liegt bei Zelle 11,4; die Stange steht ~6 Zellen
    // (0,12 Koerperhoehen) darueber, also klar ueber dem Kopf, aber noch in Reichweite der
    // Figur. -27 statt -49: die alte Zahl hob sie auf 0,545 Koerperhoehen ueber den Scheitel
    // — das ist der von Chris beschriebene "Wurf". Warum nicht die anatomisch korrekten ~0,25
    // Koerperhoehen einer echten Ausstossung: das Blatt hat gar keine Ueberkopf-Pose (die
    // erzwungene "shoot"-Pose ist ein seitlicher Stossgriff auf Brusthoehe, s. Kommentar an
    // HEBEN_HAND) — je hoeher die Stange ueber diesen Haenden steht, desto mehr schwebt sie
    // frei. 0,12 ist der Kompromiss, der "ueber Kopf" liest, ohne sich vom Modell zu loesen.
    hoch:   {anteil:-0.126,neigung:0},
    abwurf: {anteil:0.916, neigung:0.5},  // faellt, kippt zur Seite, Scheiben prallen — nur
                                   // noch vom LEGACY-Fallback hebePhase() genutzt (s. dort)
    // ABLAGE (wie ANTRITT): der gemeinsame Schlusszustand von stepHeben() nach "hoch",
    // ob der Versuch gueltig war oder nicht — im echten Gewichtheben wird die Stange nach
    // JEDEM Versuch aus der Ueberkopfposition fallen gelassen, nicht nur bei einem Fehlversuch
    // (s. Kommentar bei stepHeben). Eine Zelle tiefer als "boden" und staerker gekippt: die
    // Stange ist gefallen und liegt schief, aber weiterhin AUF der Plattform statt darunter.
    ablage: {anteil:0.916, neigung:0.4},
  };
  // Koerperspanne des STANDARDKOERPERS in Zellkoordinaten des 64er-Rahmens (die gemessenen
  // Landmarken oben: Scheitel 11,4 · Sohle 62,3). Zugleich der Rueckfall fuer jedes Blatt,
  // dessen Spanne sich nicht messen laesst — dann zeichnet es wie bisher.
  const HEBEN_KOERPER_STD={oben:11.4, unten:62.3};
  // Scheibengroesse/-anzahl AUS kg — schwerere Last = mehr/dickere Scheiben, statt der
  // alten vier immer gleich grossen Punkte. Schwellen grob am internen HEBEN_KG_BASIS/
  // HEBEN_KG_PRO_LAST-Bereich orientiert (s. dort), nicht an einer Formel — rein optisch.
  const HEBEN_SCHEIBEN_STUFEN=[
    {ab:0,   r:[6]},
    {ab:120, r:[8]},
    {ab:200, r:[10,7]},
    {ab:300, r:[11,9,6]},
    {ab:400, r:[12,10,8,6]},
  ];
  function scheibenFuer(kg){
    let stufe=HEBEN_SCHEIBEN_STUFEN[0];
    for(const s of HEBEN_SCHEIBEN_STUFEN) if(kg>=s.ab) stufe=s;
    return stufe.r;
  }
  // x/y ist die Hand (aus HEBEN_HAND), s die Groesse (Z), richtung 0..3 wie blickAus(),
  // phase einer der vier HEBEN_PHASEN-Schluessel (unbekannt faellt auf "zug" zurueck,
  // dasselbe Sicherheitsnetz wie bei zeichneHockeyschlaeger), kg die aktuell anzuzeigende
  // Last (u._vizKg, rein praesentational). Perspektive wie beim Schlaeger: im Profil die
  // volle Laenge, in Front/Ruecken ein verkuerzter Stummel.
  // y IST SEIT DEM 13.09. (zweite Runde) DER SCHEITEL, nicht mehr der Griffpunkt, und
  // koerperHoehe die Koerperhoehe DIESER Figur in Bildschirmpixeln (also bereits mit Z
  // multipliziert). Aus beidem zusammen ergibt sich die Stangenhoehe als Anteil der
  // Koerperhoehe — s. die ausfuehrliche Herleitung an HEBEN_PHASEN oben. Fehlt der Wert,
  // greift die Standardkoerper-Hoehe, dann rechnet es wie vor der Aenderung.
  // Der DISZIPLIN_PROP-Vertrag deckt das ab: "der Verankerungspunkt selbst kann je
  // Requisite ein anderer Koerperteil sein" (s. dort).
  function zeichneHantel(ctx,x,y,s,richtung,phase,kg,koerperHoehe){
    const p=HEBEN_PHASEN[phase]||HEBEN_PHASEN.zug;
    const kh=(typeof koerperHoehe==="number"&&koerperHoehe>0)
      ? koerperHoehe : (HEBEN_KOERPER_STD.unten-HEBEN_KOERPER_STD.oben)*s;
    const by=y+p.anteil*kh;
    const blick=richtung===3?1:richtung===1?-1:0;
    const seitlich=blick!==0;
    const halbLaenge=(seitlich?34:18)*s;
    const kippung=p.neigung*(blick||1);
    const ux=Math.cos(kippung), uy=Math.sin(kippung);
    const x1=x-ux*halbLaenge, y1=by-uy*halbLaenge;
    const x2=x+ux*halbLaenge, y2=by+uy*halbLaenge;
    ctx.strokeStyle="#9098a8"; ctx.lineWidth=Math.max(1,3*s); ctx.lineCap="round";
    ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke();
    // ZWEI GRIFFBAENDER statt einem (13.09.). Bis dahin sass genau ein Band auf dem
    // Ankerpunkt — richtig, solange der Ankerpunkt EINE Faust war (HEBEN_HAND, Pixelscan
    // 10.09.). Seit der Anker die Koerpermittelachse ist (s. Kommentar an HEBEN_HAND), waere
    // ein einzelnes Band in der Stangenmitte sinnlos: dort ist beim Gewichtheben nichts, die
    // Haende liegen links und rechts davon. Zwei symmetrische Baender auf Schulterbreite
    // (+-9 Zellen im Profil, ~die gemessene Rumpfbreite der Standardfigur; in Front/Ruecken
    // ist die Stange nur ein verkuerzter Stummel, dort entsprechend +-5) zeigen einen
    // zweihaendigen Griff — genau das, was Chris mit "muss sich viel mehr am modell
    // orientieren" meint.
    const griffAbstand=(seitlich?9:5)*s;
    ctx.fillStyle="#e8e2d0";
    for(const seite of [-1,1]){
      ctx.beginPath();
      ctx.arc(x+ux*seite*griffAbstand,by+uy*seite*griffAbstand,Math.max(0.9,1.6*s),0,Math.PI*2);
      ctx.fill();
    }
    const radien=scheibenFuer(kg||0);
    const IWF_FARBEN=["#c0392b","#2f6fd1","#e2c23a","#3a9450"]; // 25/20/15/10 kg-Staffel
    [-1,1].forEach(seite=>{
      let entlang=halbLaenge*0.8;
      radien.forEach((r,i)=>{
        const rs=Math.max(2,r*s*0.6);
        const px=x+ux*seite*entlang, py=by+uy*seite*entlang;
        ctx.fillStyle=IWF_FARBEN[i%IWF_FARBEN.length];
        ctx.beginPath(); ctx.arc(px,py,rs,0,Math.PI*2); ctx.fill();
        ctx.strokeStyle="rgba(0,0,0,.35)"; ctx.lineWidth=1; ctx.stroke();
        entlang+=rs*1.3;
      });
    });
  }

  // ================== SPEED-SCHACH: SCHACHUHR AN DER HAND (Ziel 5, Opus-Plan 09-10
  // Abschnitt 5.1/7.1, A3 20->25) ==================
  // Drittes Requisit nach demselben Muster wie HOCKEY_HAND/zeichneHockeyschlaeger und
  // HEBEN_HAND/zeichneHantel direkt oberhalb: x/y ist die HAND, per Pixelscan der
  // Alphakontur an der STAND-Pose gemessen (nicht geschaetzt) — Speed-Schach zwingt seine
  // Spieler anders als Gewichtheben NIE in die "shoot"-Pose (u.lunge ist die meiste Zeit
  // 0), deshalb ist die stehende Pose die richtige Referenz, dieselbe, die HOCKEY_HAND
  // schon nutzt. Verfahren, Beweisbilder und die vollstaendige Messung:
  // scripts/messe-schach-uhr-handpunkt.mjs, docs/design/speed-schach-fable-recherche-12-09.md
  // Abschnitt 3. Reihenfolge wie blickAus(): 0 hinten, 1 links, 2 vorn, 3 rechts.
  const SCHACH_HAND=[
    {x:46,y:44}, // hinten
    {x:23,y:44}, // links
    {x:46,y:44}, // vorn
    {x:40,y:44}, // rechts
  ];
  // Zwei Phasen statt der drei/vier bei Hantel/Schlaeger: eine Schachuhr haengt ruhig an
  // der Hand ("ruhend"), bis ein Zug enthuellt wird -- dann schlaegt die Hand kurz auf den
  // Knopf ("schlag", getrieben von u.vizUhrSchlagT, s. stepSchach() weiter unten). dy ist
  // relativ zur Hand wie bei HEBEN_PHASEN; schlagY hebt den Knopf beim Schlag kurz an, statt
  // ihn nur einzufaerben, damit die Bewegung auch im Standbild eines Screenshots sichtbar ist.
  const SCHACH_UHR_PHASEN={
    ruhend: {dy:20, schlagY:0},
    schlag: {dy:20, schlagY:1.2},
  };
  // x/y ist die Hand (aus SCHACH_HAND), s die Groesse (Z), richtung 0..3 wie blickAus()
  // (hier ungenutzt -- die Uhr haengt symmetrisch, anders als Schlaeger/Hantel kein
  // Laengenprofil, das sich mit der Blickrichtung streckt), phase "ruhend"/"schlag"
  // (unbekannt faellt auf "ruhend" zurueck, dasselbe Sicherheitsnetz wie bei den anderen
  // beiden Requisiten).
  function zeichneSchachuhr(ctx,x,y,s,richtung,phase){
    const p=SCHACH_UHR_PHASEN[phase]||SCHACH_UHR_PHASEN.ruhend;
    const by=y+p.dy*s;
    const bw=11*s, bh=6.5*s;
    ctx.fillStyle="#1c1f27"; ctx.fillRect(x-bw/2,by-bh/2,bw,bh);
    ctx.strokeStyle="#000"; ctx.lineWidth=Math.max(0.6,0.8*s); ctx.strokeRect(x-bw/2,by-bh/2,bw,bh);
    // Zwei Zifferblaetter, wie eine echte Doppel-Schachuhr.
    ctx.fillStyle="#e8e2d0";
    ctx.fillRect(x-bw*0.42,by-bh*0.26,bw*0.36,bh*0.52);
    ctx.fillRect(x+bw*0.06,by-bh*0.26,bw*0.36,bh*0.52);
    // Knopf obenauf, mittig — golden und kurz angehoben waehrend "schlag" (M4: die Hand,
    // die auf den Uhrenknopf schlaegt, s. DISZIPLIN_PROP-Aufrufstelle in zeichneSprite).
    ctx.fillStyle=phase==="schlag"?"#f2d75a":"#8a93a3";
    ctx.beginPath(); ctx.arc(x,by-bh/2-p.schlagY*s,Math.max(0.8,1.1*s),0,Math.PI*2); ctx.fill();
    // Die schlagende Hand selbst — ein kleiner heller Kreis, der beim Schlag naeher an den
    // Knopf heranrueckt, sonst knapp darueber ruht (nie ganz weg, sonst saehe es aus, als
    // wuerde die Hand jedes Mal neu ins Bild springen).
    ctx.fillStyle="#e0b48a";
    ctx.beginPath(); ctx.arc(x,by-bh/2-p.schlagY*s-2.6*s,Math.max(0.9,1.3*s),0,Math.PI*2); ctx.fill();
  }

  // ================== EISKUNSTLAUF: KUFE AM FUSSPUNKT (Welle 1, Opus-Plan 09-10 Abschnitt
  // 4.4, DISZIPLIN_PROP-Vorlage aus PR 0.2) ==================
  // ANDERER VERANKERUNGSPUNKT ALS HOCKEY/GEWICHTHEBEN: eine Kufe sitzt am FUSS, nicht an der
  // Hand — DISZIPLIN_PROP-Eintraege sind freie Objektliteral-Felder, die Tabelle selbst
  // verlangt kein festes "hand"-Feld (s. Kommentar bei DISZIPLIN_PROP: „hand ist der
  // Tabellenname aus dem Plan; der Verankerungspunkt selbst kann je Requisite ein anderer
  // Koerperteil sein"). Dieser Eintrag traegt deshalb `fuss` statt `hand` — bestehende
  // Konsumenten (`DISZIPLIN_PROP.gewichtheben.hand` an der istHeben()-Stelle) lesen ihr
  // eigenes Feld unveraendert, nichts davon wird hier angefasst.
  //
  // KORRIGIERT (Opus-Overseer-Review PR #903, Fund 1): die erste Fassung leitete cy=64
  // (Blattunterkante) aus "Massstab 1"/"Fuesse auf y+18..19" ab, OHNE das Blatt selbst
  // anzusehen — eine Verwechslung von "die Figur steht auf dem Schatten am unteren
  // Rahmenrand" mit "die unterste KOeRPERZEILE liegt auf dem Rahmenrand". Der Reviewer hat
  // `body_walk`/`bodyw_walk` per echtem Pixelscan der Alphakontur ueber alle 4 Richtungen x
  // 9 Laufbilder vermessen: die unterste Koerperzeile (Sohle) liegt bei cy=60..62, der
  // Schatten selbst nimmt die restlichen 2-4 Zeilen bis 64 ein. cy=64 liess die Kufe
  // sichtbar im Schatten unter der Sohle schweben. Auf den gemessenen Mittelwert **61**
  // korrigiert.
  //
  // x IST KEINE KONSTANTE, sondern wandert im Laufzyklus ueber x=21..42 (derselbe
  // Reviewer-Pixelscan) — anders als bei HEBEN_HAND/HOCKEY_HAND (an einer EINZELNEN
  // festen Pose gemessen, "shoot"/"halten") gibt es fuer den Fuss keine einzelne
  // repraesentative Pose, weil stepKuer()/zeichneDuett() ausschliesslich mit dem
  // Standard-"walk"-Zyklus zeichnen (kein fester "shoot"-Frame wie beim Hantel-/
  // Schlaeger-Griff) und diese Aufrufstelle keinen Zugriff auf den aktuellen
  // Animationsframe hat, um den Punkt frame-genau nachzufuehren. Die Werte unten (25/39
  // im Profil) sind EIN Punkt aus der gemessenen Bandbreite (21..42), kein Extremwert und
  // kein Mittelwert — eine bewusste Vereinfachung: die Kufe ist ein kleiner, rein
  // kosmetischer Knoechel-/Klingen-Akzent ohne Wirkung auf `rr()`/Rangtreue, ein paar Pixel
  // Wackeln relativ zum tatsaechlichen Laufzyklus-Fuss ist der akzeptierte Kompromiss
  // gegenueber einer frame-genauen Nachverfolgung (die einen eigenen Motor-Umbau braeuchte,
  // um den aktuellen Frame-Index an diese Aufrufstelle durchzureichen). Front/Ruecken
  // bleiben bei x=32 (Sprite-Mitte, keine Profilseite zum Verschieben).
  // Reihenfolge wie blickAus(): 0 hinten, 1 links, 2 vorn, 3 rechts.
  const FUSS_EISKUNSTLAUF=[
    {x:32,y:61}, // hinten
    {x:25,y:61}, // links  — ein Punkt aus der gemessenen Bandbreite x=21..42, s. Kommentar oben
    {x:32,y:61}, // vorn
    {x:39,y:61}, // rechts — ein Punkt aus der gemessenen Bandbreite x=21..42, s. Kommentar oben
  ];
  // Kufenwinkel relativ zum Fusspunkt je vizPhase (s. stepKuer()) — "gleiten"/"einlauf"
  // flach am Eis, "pirouette" auf der Kante (staerkere Neigung), "hebung"/"wurf" leicht
  // angehoben (das Bein ist in der Luft), "schlusspose" wieder flach.
  const KUFE_PHASEN={
    einlauf:    {neigung:0.05, laenge:15},
    gleiten:    {neigung:0.05, laenge:15},
    pirouette:  {neigung:0.55, laenge:13},
    hebung:     {neigung:0.30, laenge:12},
    wurf:       {neigung:0.30, laenge:12},
    schlusspose:{neigung:0.05, laenge:15},
  };
  // x/y ist der Fuss (aus FUSS_EISKUNSTLAUF), s die Groesse (Z), richtung 0..3 wie
  // blickAus(), phase einer der KUFE_PHASEN-Schluessel (unbekannt faellt auf "gleiten"
  // zurueck, dasselbe Sicherheitsnetz wie bei zeichneHockeyschlaeger/zeichneHantel).
  // `farbe` ist der vierte, freie DISZIPLIN_PROP-Nutzwert (wie `kg` bei der Hantel) — hier
  // die Kostuemfarbe des Paares (A3, s. Aufrufstelle), gemalt als kurzer Bund am Knoechel
  // direkt ueber der Kufe, statt eines zweiten, unabhaengigen Zeichenpfads.
  function zeichneKufe(ctx,x,y,s,richtung,phase,farbe){
    const p=KUFE_PHASEN[phase]||KUFE_PHASEN.gleiten;
    const blick=richtung===3?1:richtung===1?-1:0;
    const laenge=(blick!==0?p.laenge:p.laenge*0.6)*s;
    const winkel=p.neigung*(blick||1);
    const spitzeX=x+Math.cos(winkel)*laenge, spitzeY=y+Math.sin(winkel)*laenge*0.35;
    const fersenX=x-Math.cos(winkel)*laenge*0.35, fersenY=y-Math.sin(winkel)*laenge*0.12;
    // Kostuembund am Knoechel, direkt ueber dem Fusspunkt — der einzige Ort, an dem die
    // Paarfarbe (A3, Kostuem) auf dem Sprite selbst sichtbar wird.
    ctx.fillStyle=farbe||"#c7cedb";
    ctx.beginPath(); ctx.arc(x,y-3*s,Math.max(1,1.8*s),0,Math.PI*2); ctx.fill();
    // Kufe: helle, schmale Klinge knapp unter dem Fuss, mit dunklerem Schlittschuhstiefel
    // am Ansatz.
    ctx.strokeStyle="#2b2f3a"; ctx.lineWidth=Math.max(1,2*s); ctx.lineCap="round";
    ctx.beginPath(); ctx.moveTo(fersenX,fersenY); ctx.lineTo(x,y); ctx.stroke();
    ctx.strokeStyle="#e6edf5"; ctx.lineWidth=Math.max(0.8,1.1*s); ctx.lineCap="round";
    ctx.beginPath(); ctx.moveTo(fersenX,fersenY); ctx.lineTo(spitzeX,spitzeY); ctx.stroke();
  }
  // KOSTUEMFARBE JE PAAR (A3), EINMAL gebaut statt an beiden Kufen-Aufrufstellen in
  // zeichneSprite() dupliziert (normaler LPC-Koerper UND b.vollbild-Zweig, s. beide
  // istEis()-Bloecke dort, Opus-Overseer-Review PR #903 Fund 2). Derselbe paarId-Hash wie in
  // stepKuer() (kuerHash(paarId,...), Paar-ID = die kleinere der beiden u.id) — ein
  // Solo-Rest (ungerade Feldgroesse) bekommt seine eigene, ebenso stabile Farbe
  // (paarId=eigene u.id). Nur gelesen, nie rr(), deshalb rangtreue-neutral wie jede andere
  // PROP-Zeichnung hier.
  function eiskunstlaufKostuemfarbe(u){
    const partner=u.duettN?TEILNEHMER.find(x=>x.side===u.side&&x.n===u.duettN):null;
    const paarId=partner?Math.min(u.id,partner.id):u.id;
    return "hsl("+Math.floor(kuerHash(paarId,11)*360)+" 70% 55%)";
  }
  // ================= E-F4 — "JEDES PAAR HAT EIN PROGRAMM" (Fable-Ideen Buehne-Auftritt ========
  // Paket 3, 01.10., docs/design/fable-ideen-buehne-auftritt-30-09.md Abschnitt 2 "E-F4",
  // Klasse A, klein) =============================================================================
  // Reine Identitaet, "nach dem Showcase-Act-Muster" (actVon(), weiter unten): ein
  // Programmtitel und eine Stimmung, deterministisch aus Klasse/Rasse/Traits -- als
  // Einblender beim Betreten des Eises (zeichneDuett(), GRUPPEN-ETIKETTEN). Kein Punkt,
  // kein Wuerfel: eiskunstlaufProgramm() liest ausschliesslich u.c/u.r/u.tp/u.tn (dieselben
  // Showcase-Adapterfelder, auch auf Eiskunstlauf-Teilnehmern gesetzt, s. actVon()-
  // Kommentar "dieselben, die `p` im Kader traegt") und kuerHash() -- KEIN rr(), KEIN
  // Einfluss auf eig/wert()/rundenN, exakt derselbe Vertrag wie actVon()/
  // eiskunstlaufKostuemfarbe() oben.
  //
  // MOOD-GRUPPEN: dieselbe Vierer-Farbgruppierung wie KLASSENFARBE (s. dort) statt einer
  // neuen Kategorisierung -- vier bestehende Archetyp-Gruppen, keine fuenfte Tabelle.
  // Sprinter/Rogue/Charger (KLASSENFARBE "gruen") fallen bewusst auf den Default "elegant":
  // schnell/leichtfuessig liegt naeher an elegant als an einer der drei anderen Stimmungen,
  // eine eigene vierte Gruppe fuer drei Klassen waere fuer ein "klein, ein halber Tag"-
  // Feature reiner Mehraufwand ohne Mehrwert.
  const EISKUNSTLAUF_PROGRAMM_MOOD_KLASSE={
    Berserker:"kraftvoll", Warlord:"kraftvoll", Tank:"kraftvoll",
    Mage:"mystisch", Overseer:"mystisch", Templar:"mystisch",
    Bard:"verspielt", Hero:"verspielt", Badass:"verspielt", Tactician:"verspielt"
  };
  const EISKUNSTLAUF_PROGRAMM_MOOD_RASSE={
    Divine:"mystisch", Voidborn:"mystisch",
    Demon:"kraftvoll", Orc:"kraftvoll", Tauren:"kraftvoll", Construct:"kraftvoll",
    Elf:"elegant", Aqua:"elegant", Plant:"elegant", Animal:"elegant",
    Goblin:"verspielt", Lizard:"verspielt", Alien:"verspielt"
    // Human traegt wie jede unbekannte Rasse keinen Punkt (s. add() in
    // eiskunstlaufProgrammMood() -- `if(!mood)return;`).
  };
  const EISKUNSTLAUF_PROGRAMM_MOOD_TRAIT={
    Eloquent:"verspielt", FanFavorite:"verspielt", Flexible:"verspielt", Cool:"verspielt",
    Stoic:"kraftvoll", Fearless:"kraftvoll", Loyal:"kraftvoll"
  };
  // Drei Programme je Stimmung -- "Nocturne" und "Sturm über den Klippen" sind woertlich
  // die beiden Beispiele aus dem Konzeptpapier (Abschnitt 2, E-F4).
  const EISKUNSTLAUF_PROGRAMME={
    kraftvoll:[
      {titel:"Sturm über den Klippen", stimmung:"kraftvoll, aufwühlend"},
      {titel:"Eiserner Thron", stimmung:"wuchtig, entschlossen"},
      {titel:"Lawine", stimmung:"roh, unaufhaltsam"}
    ],
    mystisch:[
      {titel:"Nocturne", stimmung:"mystisch, schwebend"},
      {titel:"Nebelgesang", stimmung:"geheimnisvoll, leise"},
      {titel:"Sternenschleier", stimmung:"verträumt, fern"}
    ],
    verspielt:[
      {titel:"Funkenregen", stimmung:"verspielt, leichtfüßig"},
      {titel:"Karussell", stimmung:"übermütig, bunt"},
      {titel:"Lausbubenstück", stimmung:"frech, humorvoll"}
    ],
    elegant:[
      {titel:"Schwanenfeder", stimmung:"elegant, fließend"},
      {titel:"Morgentau", stimmung:"zart, ruhig"},
      {titel:"Seidenlinie", stimmung:"geschmeidig, präzise"}
    ]
  };
  // Wie lange der Einblender in zeichneDuett() steht (Sekunden), die letzten 0,6s davon als
  // Ausblendung -- reine Taktzahl, aendert nichts an rundenDauer/rundenN.
  const EISKUNSTLAUF_PROGRAMM_DAUER=3.2;
  function eiskunstlaufProgrammMood(u){
    const punkte={};
    const add=(mood,n)=>{ if(!mood)return; punkte[mood]=(punkte[mood]||0)+n; };
    add(EISKUNSTLAUF_PROGRAMM_MOOD_KLASSE[u.c],3);
    add(EISKUNSTLAUF_PROGRAMM_MOOD_RASSE[u.r],1);
    (u.tp||[]).forEach(t=>add(EISKUNSTLAUF_PROGRAMM_MOOD_TRAIT[t],1));
    (u.tn||[]).forEach(t=>add(EISKUNSTLAUF_PROGRAMM_MOOD_TRAIT[t],1));
    let best="elegant", bestP=0;
    for(const m in punkte)if(punkte[m]>bestP){bestP=punkte[m];best=m;}
    return best;
  }
  // paarId wie eiskunstlaufKostuemfarbe() oben (die KLEINERE der beiden u.id, Solo-Rest
  // traegt seine eigene) -- dasselbe Paar zeigt bei zwei Besuchen (E-F1, Kurzprogramm+Kuer)
  // deshalb immer DENSELBEN Titel. Die Mood kommt vom "Fuehrer" des Paares (der mit der
  // kleineren u.id) statt von beiden gemischt -- ein Programm hat EINEN Titel, kein
  // Mittelwert aus zwei Stimmungen.
  function eiskunstlaufProgramm(u){
    const partner=u.duettN?TEILNEHMER.find(x=>x.side===u.side&&x.n===u.duettN):null;
    const paarId=partner?Math.min(u.id,partner.id):u.id;
    const fuehrer=(!partner||u.id===paarId)?u:partner;
    const mood=eiskunstlaufProgrammMood(fuehrer);
    const pool=EISKUNSTLAUF_PROGRAMME[mood]||EISKUNSTLAUF_PROGRAMME.elegant;
    return pool[Math.floor(kuerHash(paarId,31)*pool.length)%pool.length];
  }

  // GRIFFPUNKTE FUER VOLLBILD-/REIHERMECH-KREATUREN (02.09.). Reihenfolge je Eintrag wie
  // blickAus(): 0 hinten, 1 links, 2 vorn, 3 rechts. Koordinaten sind Zell-Koordinaten
  // (0..63) IM SELBEN 64x64-Rahmen, in dem renderProbe zeichnet — unabhaengig von der
  // nativen Blattgroesse (cw/ch) jedes einzelnen Vollbild-Eintrags, weil der b.vollbild-
  // Zweig IMMER auf dh=64*Z skaliert (s. Kommentar dort). Gemessen per Augenschein an
  // hochskalierten renderProbe-PNGs mit 8px-Gitter, NICHT per automatischem Pixel-Scan wie
  // bei body_walk (docs/design/sprite-handpunkte.md) — diese Blaetter sind zu klein/zu
  // wenige Frames fuer einen verlaesslichen Silhouetten-Scan, und mehrere davon haben gar
  // keine eigene Hand-/Maulkontur (s. Markdown fuer die einzelnen Faelle und die
  // Beweisbilder): docs/design/vollbild-schlaeger-griffpunkte.md.
  //
  // modus:"gegriffen" nutzt dieselbe Schaft/Kelle-Mechanik wie der Standardkoerper (Hand
  // haelt das Griffende). modus:"quer" nutzt die neue "quer"-Phase (Ankerpunkt = Mitte des
  // Schafts, s. HOCKEY_PHASEN) fuer alles ohne Haende.
  const VOLLBILD_SCHLAEGER={
    // --- GEGRIFFEN --------------------------------------------------------------------
    // golem: Faust klar als eigene Form am Blatt sichtbar (blockiger Arm, s. Beweisbild).
    // Front/Ruecken nutzen dieselbe (rechte) Faust wie HOCKEY_HAND es beim Standardkoerper
    // tut — beide Blattzeilen zeigen ohnehin symmetrisch zwei Fäuste, welche Seite man
    // nimmt, ist gleichwertig.
    golem:            {modus:"gegriffen", punkte:[{x:54,y:32},{x:22,y:33},{x:54,y:32},{x:42,y:33}]},
    // froschmensch: KEINE eigene Handkontur am Blatt (kleiner geduckter Koerper, Arme eng
    // am Rumpf wie beim Standardkoerper-Ruheframe, s. sprite-handpunkte.md) — Naeherung an
    // der Rumpfseite auf Schulterhoehe, keine Messung.
    froschmensch:     {modus:"gegriffen", punkte:[{x:48,y:38},{x:24,y:38},{x:48,y:38},{x:40,y:38}]},
    // werwolf: Front zeigt eine klar abgesetzte haengende Pranke (gemessen). Profil zeigt
    // stattdessen eine geduckte Vierbeiner-Laufpose ohne freie Pranke — dort Naeherung
    // (gleiche Hoehe, etwas nach vorn verschoben), keine Messung.
    werwolf:          {modus:"gegriffen", punkte:[{x:47,y:42},{x:20,y:40},{x:47,y:42},{x:44,y:40}]},
    // roboter (Alarm): Front zeigt beide Faeuste angehoben auf Kopfhoehe (gemessen, eigene
    // Pose dieses Blatts). Profil zeigt eine gesenkte Faust seitlich am Torso (gemessen).
    roboter:          {modus:"gegriffen", punkte:[{x:56,y:8}, {x:44,y:36},{x:56,y:8}, {x:20,y:36}]},
    // mech_gross (Robofighter): eine Seite hat eine Faust (gemessen), die andere eine
    // eingebaute Kanone statt einer Hand — deshalb wie bei golem dieselbe (Faust-)Seite fuer
    // Front/Ruecken. Profil: Greifpunkt am Gewehrschaft (gemessen, dort haelt die Figur
    // ohnehin schon etwas Laengliches).
    mech_gross:       {modus:"gegriffen", punkte:[{x:13,y:23},{x:28,y:24},{x:13,y:23},{x:36,y:24}]},
    // mech_transformer (Tavascron): Front zeigt zwei Faeuste (gemessen). Profil zeigt eine
    // ungewoehnliche, schwer lesbare Haltung (s. Beweisbild) — Greifpunkt dort eine
    // vorsichtige Naeherung, keine praezise Messung.
    mech_transformer: {modus:"gegriffen", punkte:[{x:50,y:14},{x:26,y:26},{x:50,y:14},{x:38,y:26}]},
    // treant: Front zeigt eine hochgereckte Asthand mit Blattbuendel (gemessen). Profil
    // zeigt keinen frei stehenden Ast — Naeherung (gleiche Hoehe, Richtung Bewegung
    // verschoben), keine Messung.
    treant:           {modus:"gegriffen", punkte:[{x:50,y:26},{x:22,y:26},{x:50,y:26},{x:40,y:33}]},
    // --- QUER (kein Griff, Schaft liegt quer auf Maul-/Kopfhoehe) ----------------------
    // geist (Nocture): trotz aufrechter Silhouette KEINE Arm-/Handkontur — eine reine
    // schwebende Robe ohne Gliedmassen (s. Beweisbild). Genau der Fall, fuer den der
    // Auftrag die Rueckfallregel vorsieht ("mittig, quer, auf Rumpfhoehe") — deshalb hier
    // bei QUER statt bei GEGRIFFEN, auch wenn Chris' eigene Aufzaehlung "Geist" bei den
    // gegriffenen Beispielen nennt.
    geist:            {modus:"quer", punkte:[{x:32,y:26},{x:32,y:26},{x:32,y:26},{x:32,y:26}]},
    // kraken: bauchiger Mantelkoerper, keine Tentakel-"Hand" — Ansatzpunkt der Tentakel am
    // Mantel (sichtbar als Verengung/Augenpaar) ist ueber alle vier Richtungen fast gleich
    // (gemessen, das Blatt ist in allen Richtungen fast dieselbe Kugel).
    kraken:           {modus:"quer", punkte:[{x:32,y:45},{x:32,y:45},{x:32,y:45},{x:32,y:45}]},
    // drache_gold/drache_hydra: Front/Ruecken zeigen die Kreatur von oben mit der
    // Kopfspitze oben mittig (gemessen, beide Richtungen sehen auf diesem Blatt nahezu
    // gleich aus). Profil zeigt Kopf/Maul klar an einem Ende (gemessen).
    drache_gold:      {modus:"quer", punkte:[{x:30,y:12},{x:16,y:30},{x:30,y:12},{x:48,y:30}]},
    drache_hydra:     {modus:"quer", punkte:[{x:30,y:12},{x:16,y:30},{x:30,y:12},{x:48,y:30}]},
    // schiff_pirat: KEINE Anatomie ueberhaupt — ein einzelnes Standbild ohne Figur/Gesicht
    // (rows:1, s. VOLLBILD-Eintrag). Reine Rueckfallregel (Mitte des Rumpfs), keine
    // Messung moeglich, gilt deshalb fuer alle vier Richtungen gleich.
    schiff_pirat:     {modus:"quer", punkte:[{x:32,y:42},{x:32,y:42},{x:32,y:42},{x:32,y:42}]},
    // spinne: Kopf/Kieferpartie klar als eigene Form vom Hinterleib abgesetzt (gemessen,
    // beide Richtungen deutlich).
    spinne:           {modus:"quer", punkte:[{x:32,y:20},{x:16,y:20},{x:32,y:20},{x:48,y:20}]},
    // krokodil: Front/Ruecken (Draufsicht) zeigen die Schnauzenspitze oben mittig
    // (gemessen). Profil zeigt Kopf klar an einem Ende, ACHTUNG seitenverkehrt zur
    // Blickrichtung (rechts-Blick zeigt den Kopf links im Bild und umgekehrt, s.
    // Beweisbild-Markdown) — beide Werte trotzdem direkt am gerenderten Bild gemessen.
    krokodil:         {modus:"quer", punkte:[{x:32,y:6}, {x:58,y:27},{x:32,y:6}, {x:10,y:27}]},
    // taube (Vigil): dieselbe gemessene Kamera-Kopf-Position wie b.kamera (s. dort,
    // "kameraVersatz"), nur auf Schnabelhoehe (etwas tiefer) statt Kameramitte — sonst
    // liegt der Schlaeger mitten in der Kamera-Requisite statt darunter am Schnabel.
    taube:            {modus:"quer", punkte:[{x:32,y:45},{x:24,y:45},{x:32,y:45},{x:40,y:45}]}
  };

  // WELCHE RAMPE STEHT IM BLATT? Nachgemessen, nicht angenommen.
  //
  // faerbe() suchte fest die HELLE Hautrampe und tauschte sie gegen die Zielrampe. Fuer
  // den Koerper stimmt das — `k_slash` liegt zu 100 % in `light`. Fuer die KOEPFE stimmt
  // es nicht, und das war unsichtbar, weil ein gruener Echsenkopf gruen aussieht, ob man
  // ihn nun umfaerbt oder gar nicht anfasst.
  //
  // Ausgezaehlt ueber alle zwanzig Kopfblaetter, Anteil der Pixel je Rampe:
  //
  //   light      alien 99, human 97, vampire 96
  //   green      lizard 97, orc 95, troll 95, goblin 80
  //   fur_brown  wolf 98, wartotaur 92, boarman 91
  //   keiner     skeleton 0, zombie 0, jack 2, minotaur 4 (eigene Sonderpaletten)
  //
  // Elf der zwanzig Koepfe liegen also NICHT in `light` und wurden nie umgefaerbt. Die
  // Zusage im Baukasten-README — "ein gruener Ork und eine blaue Echse sind dieselbe
  // Datei" — galt fuer den Koerper und war fuer den Kopf schlicht falsch.
  //
  // Jetzt bestimmt jedes Blatt seine Quellrampe selbst, einmal, und merkt sie sich am
  // Bild. Trifft keine Rampe (Skelett, Zombie, Kuerbiskopf), bleibt das Blatt unberuehrt —
  // richtig so: ein Knochenschaedel hat keinen Hautton, den man tauschen koennte.
  const RAMPEN=Object.keys(HAUT).map(k=>({name:k,
    rgb:HAUT[k].map(h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)])}));
  const trifft=(q,i,r)=>Math.abs(q[i]-r[0])<10&&Math.abs(q[i+1]-r[1])<10&&Math.abs(q[i+2]-r[2])<10;
  function quellRampe(q){
    if(q.__rampe!==undefined)return q.__rampe;
    let best=null,bestN=0,gesamt=0;
    for(let i=0;i<q.data.length;i+=4)if(q.data[i+3]>200)gesamt++;
    for(const r of RAMPEN){
      let n=0;
      for(let i=0;i<q.data.length;i+=4){
        if(q.data[i+3]<=200)continue;
        for(const c of r.rgb)if(trifft(q.data,i,c)){n++;break;}
      }
      if(n>bestN){bestN=n;best=r;}
    }
    // Unter 60 % ist es keine Hautrampe, sondern eine eigene Palette. Dann lieber nichts.
    return (bestN*100/Math.max(1,gesamt))>=60?best.rgb:null;
  }

  function faerbe(img,ton){
    const ziel=HAUT[ton]; if(!ziel||!img.width) return img;
    const c=document.createElement("canvas");c.width=img.width;c.height=img.height;
    const x=c.getContext("2d",{willReadFrequently:true});x.drawImage(img,0,0);
    const d=x.getImageData(0,0,c.width,c.height),q=d.data;
    const quelle=img.__rampe!==undefined?img.__rampe:(img.__rampe=quellRampe(d));
    if(!quelle)return img;
    const zi=ziel.map(h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)]);
    for(let i=0;i<q.length;i+=4){
      if(q[i+3]===0)continue;
      for(let k=0;k<quelle.length;k++){
        if(trifft(q,i,quelle[k])){
          q[i]=zi[k][0];q[i+1]=zi[k][1];q[i+2]=zi[k][2];break;}
      }
    }
    x.putImageData(d,0,0);return c;
  }
  // ===================================================================================
  // RUESTUNG UMFAERBEN.
  //
  // faerbe() oben tauscht HAUTtoene: es sucht die sechs Farben der hellen Hautrampe und
  // ersetzt sie. Auf eine Platte greift das nicht — die ist stahlgrau und trifft keine
  // einzige Hautfarbe. Deshalb hier eine zweite, eigene Rampe.
  //
  // Die sechs Farben sind NICHT geschaetzt, sondern aus dem Blatt plate_walk ausgezaehlt:
  // #1D131E (2022 px), #4D4A5D (888), #726B7E (2397), #867E7F (2079), #C4B59F (549) und
  // #FFFFFF (279). Mehr Farben hat die Ruestung nicht.
  //
  // Chris zu King Arlen Morgolor: "da hatten wir doch schon den alten goldenen Ritter mit
  // Krone." Eine KRONE gibt es unter den 59 Blaettern nicht — die naechste Ebene waeren
  // Hoerner, und das ist etwas anderes. Was geht, ist das Gold: derselbe Vollhelm, dieselbe
  // Platte, in Goldtoenen statt Stahl. Ein Koenig mit Charisma 95 und Unterklasse Royalty
  // sah als grauer Fussknecht schlicht falsch aus.
  const RUEST_RAMPE=[[0x1D,0x13,0x1E],[0x4D,0x4A,0x5D],[0x72,0x6B,0x7E],
                     [0x86,0x7E,0x7F],[0xC4,0xB5,0x9F],[0xFF,0xFF,0xFF]];
  // Opus-Review-Fund (Sprite-Sichtcheck, 24.08.): spriteRuest nahm IMMER RUEST_RAMPE
  // (die Stahl/Platte-Palette) als Quelle an — bei ruest:"leder" trifft davon kein
  // einziger Pixel (andere Rohfarben), `ruestTon` blieb also fuer JEDE Lederruestung
  // wirkungslos, egal was eingetragen war (repoweit >8 Betroffene, mehrfach unabhaengig
  // gefunden). Zweite Quellrampe aus leder_walk ausgezaehlt (dieselbe Methode wie oben
  // bei plate_walk): #2B1C1D, #4B2B13, #704325, #75502D, #9A6F37, #C4B59F.
  const RUEST_QUELLEN=[
    {name:"plate",rgb:RUEST_RAMPE},
    {name:"leder",rgb:[[0x2B,0x1C,0x1D],[0x4B,0x2B,0x13],[0x70,0x43,0x25],
                        [0x75,0x50,0x2D],[0x9A,0x6F,0x37],[0xC4,0xB5,0x9F]]},
    // 04.09., Chris' Fund ("haben wir wirklich keine weiblichen Koerper fuer zb Lulu oder
    // Cassandra?"): beide trugen b.ruest:"leder" — dieselbe MAENNLICH GESCHNITTENE
    // Bruststueck-Silhouette wie Jorund/Greybeard, die den Torso komplett ueberdeckt und
    // damit den ohnehin vorhandenen weiblichen Koerper (kw_*/gw_*) unsichtbar macht (per
    // renderProbe nachgemessen, s. PR). Neue Ebene "leder_frau" (quellen.json) macht daraus
    // eine echte, taillierte Damenschnitt-Ruestung, dieselbe Loesung wie schon bei Inefinnas
    // plate_frau/beine_frau. OHNE diesen Eintrag hier wuerde spriteBeine() (unten) fuer
    // ruestKey:"leder_frau" nichts finden und auf nackte, hautfarbene Beine zurueckfallen —
    // ein Rueckschritt gegenueber dem status quo. Rampe AUSGEZAEHLT aus female/walk.png
    // (dieselbe Methode wie bei "leder" oben), nicht angenommen: #2B1C1D, #704325, #75502D,
    // #4B2B13, #9A6F37, #C4B59F — exakt dieselben sechs Toene wie die maennliche Rampe, die
    // weibliche Fassung ist ein reiner Silhouetten-Recolor derselben Basisfarben.
    {name:"leder_frau",rgb:[[0x2B,0x1C,0x1D],[0x4B,0x2B,0x13],[0x70,0x43,0x25],
                             [0x75,0x50,0x2D],[0x9A,0x6F,0x37],[0xC4,0xB5,0x9F]]},
    // 05.09., Football-Assets-Recherche ("football-matrix-und-assets-recherche-05-09.md"
    // Abschnitt 3.3/3.4): fb_trikot/fb_schulter/fb_hose (quellen.json) teilen sich EINE
    // Stofframpe — ausgezaehlt (nicht angenommen) aus fb_trikot_walk.png, wo alle sechs
    // Toene vorkommen; fb_schulter/fb_hose nutzen je nur eine Teilmenge davon, exakt
    // getroffen. Dunkel->hell sortiert wie RUEST_RAMPE oben, damit footballTeamRampe()
    // (s. unten) dieselbe Indexreihenfolge (Schatten->Glanzlicht) erzeugen kann.
    {name:"football_stoff",rgb:[[0x28,0x18,0x20],[0x4D,0x4A,0x5D],[0x95,0x80,0x80],
                                 [0xC4,0xB5,0x9F],[0xE5,0xE6,0xC7],[0xFF,0xFF,0xFF]]}
  ];
  function quellRampeRuest(q){
    let best=null,bestN=0,gesamt=0;
    for(let i=0;i<q.data.length;i+=4)if(q.data[i+3]>200)gesamt++;
    for(const r of RUEST_QUELLEN){
      let n=0;
      for(let i=0;i<q.data.length;i+=4){
        if(q.data[i+3]<=200)continue;
        for(const c of r.rgb)if(trifft(q.data,i,c)){n++;break;}
      }
      if(n>bestN){bestN=n;best=r;}
    }
    // Niedrigere Schwelle als bei Haut (60 %): Leder-Blaetter mischen Gurte/Schnallen in
    // einer zweiten, absichtlich UNGEFAERBTEN Materialfarbe — 50 % reicht, um "das ist
    // eindeutig eine der beiden bekannten Ruestungspaletten" zu erkennen, wie bei Haar.
    return (bestN*100/Math.max(1,gesamt))>=50?best.rgb:null;
  }
  const RUEST_TON={
    gold:  ["#2A1B08","#6B4A12","#A87524","#D19B2E","#F0C858","#FFF0B8"],
    bronze:["#241408","#5A3418","#8A5424","#AD6E31","#D2954F","#F0D2A0"],
    dunkel:["#0A0A0E","#1E1E28","#33333F","#454552","#6E6E7C","#A8A8B4"],
    // Nachgetragen (13.10., Sprite-Fit-Nachlieferung, Brobot: Portrait zeigt eine blau-
    // violette Tech-Ruestung, s. public/portraits/brobot.jpg) — bislang gab es nur
    // gold/bronze/dunkel(grau), kein kuehler Blau-Violett-Ton fuer Ruestung/Hose. Rein
    // additiv (neuer Schluessel, keine bestehende Ramp angetastet), gleiche 6-Stufen-Struktur
    // dunkel->hell wie die anderen drei Rampen.
    violett:["#140B28","#2B1850","#432878","#5F3EA0","#8560C8","#B494E8"],
    // Nachgetragen (16.10., Sprite-Fit 4-Sterne-Batch A, Mavra: Portrait zeigt ein ROTES
    // Lederoberteil mit dunklen Riemen, s. public/portraits/mavra.jpg — der Sprite trug
    // bislang die unveraenderte "leder_frau"-Grundrampe, also natuerliches Braun, nie Rot).
    // Rein additiv wie "violett" oben (neuer Schluessel, keine bestehende Rampe angetastet),
    // gleiche 6-Stufen-Struktur dunkel->hell.
    rot:   ["#2A0A08","#5A1410","#8A1F18","#B32A20","#D94A38","#F08068"],
    // Nachgetragen (16.10., Sprite-2-Stern-Batch B): Orichalcos (dunkelblaue Robe mit roter
    // Schaerpe, s. public/portraits/orichalcos.jpg) und Pinkypie (dunkelblaues Hexen-Ornat,
    // s. public/portraits/pinkypie.jpg) brauchen beide einen kuehlen Navy-Ton, den es bisher
    // nicht gab (gold/bronze/dunkel(grau)/violett, aber kein reines Blau) — dieselbe additive
    // Erweiterung wie "violett" fuer Brobot (13.10.), kein neuer Layer, nur eine sechste
    // Rampe in derselben Tabelle, sofort fuer beliebig viele weitere Charaktere wiederverwendbar
    // (Grundsatz "keine Asset-Exklusivitaet", s. sprite-fit-bewertungssystem.md).
    blau:  ["#0A1228","#152450","#203878","#2C4FA2","#4A74C8","#86AEEA"],
    // Nachgetragen (16.10., Sprite-Fit 3-Sterne-Batch A): Cassandra und Elara (beide
    // "gruene Lederruestung" laut eigenem fehlendesDetail, s. public/portraits/cassandra.jpg
    // und public/portraits/elara.jpg) brauchten beide einen Waldgruen-Ton, den es bisher
    // nicht gab (gold/bronze/dunkel/violett/rot/blau, aber kein Gruen) — dieselbe additive
    // Erweiterung wie "violett"/"rot"/"blau" oben, sofort fuer beliebig viele weitere
    // Charaktere wiederverwendbar (keine Asset-Exklusivitaet).
    gruen: ["#0F2210","#1D3D1A","#2F5C26","#4A7A37","#79A855","#B9D98C"],
    // Nachgetragen (16.10., Sprite-Fit 3-Sterne-Batch A, Clara: Portrait zeigt eine
    // Eiskoenigin in HELLEM Eisblau-Weiss mit Gold-Filigran, nicht in durchgehendem Gold,
    // s. public/portraits/clara.jpg) — "blau" oben ist ein saettigtes Marineblau (dunkelster
    // Ton fast schwarz), kein passender heller Eis-Ton. Rein additiv, eigene 6-Stufen-Rampe
    // von dunklem Stahlblau bis fast weissem Eis.
    eis:   ["#1A2A38","#2E4A5C","#4A7490","#6FA0B8","#A8D4E0","#EAFBFF"],
    // Nachgetragen (16.10., Sprite-Fit 3-Sterne-Batch B): Lady Yueqin (smaragd-/jadegruene
    // Seidenrobe, s. public/portraits/lady-yueqin.jpg) braucht einen dunklen Jade-/Tuerkiston,
    // den es bisher nicht gab (gold/bronze/dunkel/violett/rot/blau, aber kein Gruen). Dieselbe
    // additive Erweiterung wie "violett"/"rot"/"blau" oben (neuer Schluessel, keine bestehende
    // Rampe angetastet), gleiche 6-Stufen-Struktur dunkel->hell, aus dem Portrait abgetastet
    // (dunkles Jadegruen bis helles Seegruen).
    tuerkis:["#071A16","#123B30","#1D5C4A","#2C7F68","#4AAB8F","#7FD4BB"]
  };
  const ruestGefaerbt={};
  function spriteRuest(key,ton){
    if(!ton||!RUEST_TON[ton])return sprBild[key];
    const id=key+"|r"+ton;
    if(!ruestGefaerbt[id]){
      const im=sprBild[key];
      if(!im||!im.complete||!im.width)return im;
      const c=document.createElement("canvas");c.width=im.width;c.height=im.height;
      const x=c.getContext("2d",{willReadFrequently:true});x.drawImage(im,0,0);
      const d=x.getImageData(0,0,c.width,c.height),q=d.data;
      const quelle=im.__ruestRampe!==undefined?im.__ruestRampe:(im.__ruestRampe=quellRampeRuest(d));
      if(!quelle)return im;
      const ziel=RUEST_TON[ton].map(h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)]);
      for(let i=0;i<q.length;i+=4){
        if(q[i+3]===0)continue;
        for(let k=0;k<quelle.length;k++){
          if(trifft(q,i,quelle[k])){q[i]=ziel[k][0];q[i+1]=ziel[k][1];q[i+2]=ziel[k][2];break;}
        }
      }
      x.putImageData(d,0,0);ruestGefaerbt[id]=c;
    }
    return ruestGefaerbt[id];
  }

  // ===================================================================================
  // FOOTBALL-TRIKOT IN TEAMFARBE (05.09., Recherche Abschnitt 3.4 Stufe 2, Chris' Auftrag
  // "die 24 verfuegbaren Stofffarben sollten nach Team eingefaerbt werden koennen"). Anders
  // als RUEST_TON (drei FESTE Tabellen: gold/bronze/dunkel) ist die Zielfarbe hier NICHT
  // vorher bekannt — --home/--away sind pro Match/Theme verschiedene Akzentfarben (s.
  // css()-Kommentar oben, "Spielernamen auf dem Feld in Teamfarbe"). Statt 24 vorgerechnete
  // Rampen (eine je moegliche Stoff-Ausgangsfarbe des LPC-Sets) wird deshalb EINE Rampe aus
  // der jeweiligen Akzentfarbe SELBST erzeugt — sechs Stufen dunkel->hell, wie jede
  // RUEST_TON-Tabelle, nur algorithmisch statt von Hand ausgesucht. Die Lightness-Stufen
  // sind an den drei bestehenden RUEST_TON-Rampen abgelesen (HSL nachgerechnet: L laeuft
  // dort von ~0,09 auf ~0,8, S faellt zum hellen Ende hin leicht ab, damit der hellste Ton
  // nicht in reinweiss "auswaescht") — keine neu erfundene Formel, sondern derselbe Verlauf,
  // den der Baukasten fuer Metall/Leder schon benutzt.
  function hexZuHsl(hex){
    const h=hex.replace("#","");
    const r=parseInt(h.slice(0,2),16)/255,g=parseInt(h.slice(2,4),16)/255,b=parseInt(h.slice(4,6),16)/255;
    const mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2;
    let hue=0,s=0;
    if(mx!==mn){
      const d=mx-mn;
      s=l>0.5?d/(2-mx-mn):d/(mx+mn);
      if(mx===r)hue=(g-b)/d+(g<b?6:0);
      else if(mx===g)hue=(b-r)/d+2;
      else hue=(r-g)/d+4;
      hue*=60;
    }
    return [hue,s,l];
  }
  function hslZuRgb(h,s,l){
    h=((h%360)+360)%360;
    const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs((h/60)%2-1)),m=l-c/2;
    let r=0,g=0,b=0;
    if(h<60){r=c;g=x;b=0;}else if(h<120){r=x;g=c;b=0;}else if(h<180){r=0;g=c;b=x;}
    else if(h<240){r=0;g=x;b=c;}else if(h<300){r=x;g=0;b=c;}else{r=c;g=0;b=x;}
    return [Math.round((r+m)*255),Math.round((g+m)*255),Math.round((b+m)*255)];
  }
  // Stufen [Lightness, Saettigungsfaktor] dunkel->hell, sechs Eintraege wie
  // "football_stoff" (RUEST_QUELLEN) — Index i der Rampe ersetzt Index i der Quellrampe,
  // dieselbe Zuordnung wie ziel[k] in spriteRuest oben.
  const FOOTBALL_STOFF_STUFEN=[[0.10,1.00],[0.24,1.00],[0.38,0.96],[0.52,0.90],[0.68,0.78],[0.86,0.55]];
  const teamRampenCache={};
  function footballTeamRampe(hex){
    if(!hex)return null;
    if(teamRampenCache[hex])return teamRampenCache[hex];
    const [hue,s]=hexZuHsl(hex);
    const rampe=FOOTBALL_STOFF_STUFEN.map(([l,sFak])=>hslZuRgb(hue,Math.min(1,s*sFak),l));
    return teamRampenCache[hex]=rampe;
  }
  const stoffGefaerbt={};
  function spriteTeamStoff(key,teamHex){
    if(!teamHex)return sprBild[key];
    const id=key+"|t"+teamHex;
    if(!stoffGefaerbt[id]){
      const im=sprBild[key];
      if(!im||!im.complete||!im.width)return im;
      const c=document.createElement("canvas");c.width=im.width;c.height=im.height;
      const x=c.getContext("2d",{willReadFrequently:true});x.drawImage(im,0,0);
      const d=x.getImageData(0,0,c.width,c.height),q=d.data;
      const quelle=RUEST_QUELLEN.find(r=>r.name==="football_stoff").rgb;
      const ziel=footballTeamRampe(teamHex);
      for(let i=0;i<q.length;i+=4){
        if(q[i+3]===0)continue;
        for(let k=0;k<quelle.length;k++){
          if(trifft(q,i,quelle[k])){q[i]=ziel[k][0];q[i+1]=ziel[k][1];q[i+2]=ziel[k][2];break;}
        }
      }
      x.putImageData(d,0,0);stoffGefaerbt[id]=c;
    }
    return stoffGefaerbt[id];
  }

  // ===================================================================================
  // BEINE/HOSE UEBER DIE RUESTUNGSFARBE — Chris' Meldung "viele Spieler haben gar keine
  // Hose oder Beinkleidung, oder da stimmt was nicht".
  //
  // Nachgemessen, nicht vermutet: keins der 266 Blaetter im ANIMIERTEN Baukasten (walk/
  // slash/shoot/hurt) traegt eine eigene Bein-/Hosenebene — nur die STEHENDE Vorschau
  // (B_FIGUR, "beine"/"stiefel") kennt so etwas, fuer die animierte Kampfansicht (zeichne-
  // Sprite/BAU) gibt es sie nicht. "plate_walk" und "leder_walk" sind reine BRUSTSTUECKE
  // (Bildbefund): keins der beiden Blaetter deckt mehr als die obere Haelfte der Zelle ab.
  // Was darunter zu sehen ist, ist ausnahmslos body_walk/bodyw_walk selbst — ein nackter,
  // hautfarbener Koerper. JEDE Ruestung endete an der Taille, gleich ob Platte oder Leder,
  // gleich welcher der 144 Charaktere: keine Einzelfaelle in BAU, sondern eine Luecke im
  // Baukasten selbst, seit es die Ebene gibt.
  //
  // Der Fix haengt sich an das, was es schon gibt: dieselbe Materialrampe, die den
  // Brustharnisch faerbt (RUEST_QUELLEN/RUEST_TON), faerbt jetzt auch die BEIN-Pixel der
  // Koerperebene ein — automatisch, fuer jeden mit gesetztem `ruest`, ohne dass eine
  // einzelne BAU-Zeile angefasst werden muss. Ein Ritter in goldener Platte bekommt damit
  // goldene Beine, ein Haeuptling in dunklem Leder dunkle Lederbeine, im selben Ton wie
  // sein Oberkoerper — genau Chris' zweite Vorgabe ("wenn oben schwere Ruestung, soll das
  // unten mitgehen").
  //
  // Wo "Bein" beginnt, ist am Blatt selbst nachgemessen: bei y<=48 (innerhalb der 64px-
  // Zelle) bildet body_walk in JEDER der vier Blickrichtungen und JEDEM Laufbild einen
  // einzigen zusammenhaengenden Klumpen (Torso+Arme, nach der Armspreizung um y~41 wieder
  // vereint) — ab y=51 teilt er sich zuverlaessig in zwei getrennte Beine. 48 nimmt die
  // Huefte noch mit ins Bein, sonst bliebe ein heller hautfarbener Guertelrand stehen.
  const BEIN_Y=48;
  const beineGefaerbt={};
  function spriteBeine(key,hautTon,ruestKey,ruestTon){
    const hautZiel=HAUT[hautTon];
    const quelleDef=RUEST_QUELLEN.find(r=>r.name===ruestKey);
    if(!hautZiel||!quelleDef)return sprite(key,hautTon);
    const id=key+"|"+hautTon+"|"+ruestKey+"|"+(ruestTon||"-");
    if(beineGefaerbt[id])return beineGefaerbt[id];
    const roh=sprBild[key];
    if(!roh||!roh.complete||!roh.width)return roh;
    const c=document.createElement("canvas");c.width=roh.width;c.height=roh.height;
    const x=c.getContext("2d",{willReadFrequently:true});x.drawImage(roh,0,0);
    const d=x.getImageData(0,0,c.width,c.height),q=d.data;
    const quelle=roh.__rampe!==undefined?roh.__rampe:(roh.__rampe=quellRampe(d));
    if(!quelle)return sprite(key,hautTon);
    const hz=hautZiel.map(h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)]);
    const beinTon=(ruestTon&&RUEST_TON[ruestTon])
      ? RUEST_TON[ruestTon].map(h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)])
      : quelleDef.rgb;
    const w=c.width;
    for(let i=0;i<q.length;i+=4){
      if(q[i+3]===0)continue;
      const py=Math.floor((i/4)/w)%64; // Zeile INNERHALB der 64px-Zelle, unabhaengig von Blattzeile/Spalte.
      const ziel=py>=BEIN_Y?beinTon:hz;
      for(let k=0;k<quelle.length;k++){
        if(trifft(q,i,quelle[k])){q[i]=ziel[k][0];q[i+1]=ziel[k][1];q[i+2]=ziel[k][2];break;}
      }
    }
    x.putImageData(d,0,0);
    beineGefaerbt[id]=c;
    return c;
  }

  function sprite(key,ton){
    if(!ton)return sprBild[key];
    const id=key+"|"+ton;
    if(!sprGefaerbt[id]){
      const im=sprBild[key];
      if(!im||!im.complete||!im.width)return im;
      sprGefaerbt[id]=faerbe(im,ton);
    }
    return sprGefaerbt[id];
  }

  // WAFFEN-EINFAERBUNG per Flat-Color (16.10., Chris' Fund: Aeon Flux traegt laut Portrait ein
  // ROSA leuchtendes Energieschwert, s. public/portraits/aeon-flux.jpg — der bisherige
  // "arkan"-Partikel-Effekt faerbt nur die Luft NEBEN der Klinge, nicht die Klinge selbst).
  // sprite()/faerbe() oben sind RAMPEN-Tausch (suchen eine bekannte Quellfarbfolge im Bild und
  // ersetzen sie 1:1) — fuer ein ungefaerbtes Stahlschwert, das komplett in einer Zielfarbe
  // LEUCHTEN soll, ist das die falsche Technik (keine passende Quellrampe zu suchen). Stattdessen
  // dieselbe Flat-Color-Technik wie bHolEingefaerbt() (s. dort, Zeile ~193: "color"/"multiply"-
  // Blend ueber das ganze Blatt plus destination-in als Silhouetten-Maske) — hier nur auf
  // sprBild (den ueber sprite()/zeichne() geladenen Baukasten-Bestand) statt bBild angewendet,
  // weil Schwert/Bogen aus SPRITES/sprBild kommen, nicht aus B_SPRITES/bBild (s. zeichneB-
  // Kommentar weiter unten: Axt/Stab/Zweihaender liegen dagegen in bBild und nutzen
  // bHolEingefaerbt() direkt, unveraendert).
  const sprGefaerbtFlaeche={};
  function sprEingefaerbt(key,farbe,modus){
    if(!farbe)return sprite(key,null);
    const id="farbe|"+key+"|"+farbe+"|"+(modus||"farbe");
    if(!sprGefaerbtFlaeche[id]){
      const im=sprBild[key];
      if(!im||!im.complete||!im.width)return im;
      const c=document.createElement("canvas");c.width=im.width;c.height=im.height;
      const cx=c.getContext("2d");
      cx.drawImage(im,0,0);
      cx.globalCompositeOperation=modus==="multiply"?"multiply":"color";
      cx.fillStyle=farbe;
      cx.fillRect(0,0,c.width,c.height);
      cx.globalCompositeOperation="destination-in";
      cx.drawImage(im,0,0);
      cx.globalCompositeOperation="source-over";
      sprGefaerbtFlaeche[id]=c;
    }
    return sprGefaerbtFlaeche[id];
  }

  // HAAR-/BART-EINFAERBUNG fuer die animierte Ansicht — dieselbe Idee wie spriteRuest,
  // nur gegen B_HAAR (bereits fuer die Kader-Vorschau vorhanden) statt HAUT/RUEST_TON.
  // Erkennt die Quellrampe im Blatt automatisch (wie quellRampe() fuer Haut), statt sie
  // zu erfinden — dieselbe Vorsicht wie beim Hautrampen-Fund oben.
  const HAAR_RAMPEN=Object.keys(B_HAAR).map(k=>({name:k,
    rgb:B_HAAR[k].map(h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)])}));
  function quellRampeHaar(q){
    let best=null,bestN=0,gesamt=0;
    for(let i=0;i<q.data.length;i+=4)if(q.data[i+3]>200)gesamt++;
    for(const r of HAAR_RAMPEN){
      let n=0;
      for(let i=0;i<q.data.length;i+=4){
        if(q.data[i+3]<=200)continue;
        for(const c of r.rgb)if(trifft(q.data,i,c)){n++;break;}
      }
      if(n>bestN){bestN=n;best=r;}
    }
    return (bestN*100/Math.max(1,gesamt))>=50?best.rgb:null;
  }
  const haarGefaerbt={};
  function spriteHaar(key,ton){
    if(!ton||!B_HAAR[ton])return sprBild[key];
    const id=key+"|h"+ton;
    if(!haarGefaerbt[id]){
      const im=sprBild[key];
      if(!im||!im.complete||!im.width)return im;
      const c=document.createElement("canvas");c.width=im.width;c.height=im.height;
      const x=c.getContext("2d",{willReadFrequently:true});x.drawImage(im,0,0);
      const d=x.getImageData(0,0,c.width,c.height),q=d.data;
      const quelle=im.__haarRampe!==undefined?im.__haarRampe:(im.__haarRampe=quellRampeHaar(d));
      if(!quelle)return im;
      const ziel=B_HAAR[ton].map(h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)]);
      for(let i=0;i<q.length;i+=4){
        if(q[i+3]===0)continue;
        for(let k=0;k<quelle.length;k++){
          if(trifft(q,i,quelle[k])){q[i]=ziel[k][0];q[i+1]=ziel[k][1];q[i+2]=ziel[k][2];break;}
        }
      }
      x.putImageData(d,0,0);haarGefaerbt[id]=c;
    }
    return haarGefaerbt[id];
  }

