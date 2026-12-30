  // ==================== TREFFER-KLANG NACH WAFFE UND RUESTUNG (nur Ton, 30.12.) ====================
  // <hash-aus> nur Ton: liest Waffe (KAMPFROLLEN) und Ruestungsstufe (KAMPFRUESTUNG), kein rr(), keine Felder am Spiel.
  // Chris 30.12.: je getroffener Ruestung ein anderer Klang, je Waffe ein anderer Angriff. Dateien unter
  // public/sound/treffer/ sind einzeln austauschbar (gleicher Name, kein Code; Wunschliste docs/design/klang-wunschliste.md).

  // <rein> -- Tabellen und Auswahl ohne Engine-Zustand (Test tests/treffer-klang.test.ts wertet genau diesen Block aus)
  const TK_PFAD="/sound/treffer/";
  const TK_SATZ={haut:3,leder:3,kette:3,platte:3,klinge_hieb:3,wucht:2,pfeil_ein:3,bogen:3,schuss:3,kanone:3,zauber:3,zauber_ein:2,
    heil:2,schwung:3,peitsche:2,parade:3,saege:1,zisch:1,knirsch:1};
  // Ruestungsstufe 0 keine (Stoff, Haut), 1 leicht (Leder, Fell), 2 mittel (Kette, Schuppen, Chitin), 3 schwer (Platte, Stein, Metall).
  const TK_RUESTUNG=["haut","leder","kette","platte"];
  // Je Waffe: Klang beim Angriff, Zusatz beim Einschlag (liegt ueber dem Ruestungsklang) und dessen Lautstaerke.
  const TK_WAFFE={
    schwert:{angriff:"schwung",zusatz:"klinge_hieb",z:0.8}, dolch:{angriff:"schwung",zusatz:"klinge_hieb",z:0.7},
    axt:{angriff:"schwung",zusatz:"klinge_hieb",z:0.9}, sense:{angriff:"schwung",zusatz:"klinge_hieb",z:0.9},
    speer:{angriff:"schwung",zusatz:"klinge_hieb",z:0.6}, klauen:{angriff:"schwung",zusatz:"klinge_hieb",z:0.5},
    hammer:{angriff:"schwung",zusatz:"wucht",z:1}, keule:{angriff:"schwung",zusatz:"wucht",z:0.9},
    schild:{angriff:"schwung",zusatz:"parade",z:0.5}, faeuste:{angriff:"schwung",zusatz:null,z:0},
    instrument:{angriff:"schwung",zusatz:"wucht",z:0.5}, peitsche:{angriff:"peitsche",zusatz:null,z:0},
    bogen:{angriff:"bogen",zusatz:"pfeil_ein",z:1,fern:true}, armbrust:{angriff:"bogen",zusatz:"pfeil_ein",z:1,fern:true},
    schusswaffe:{angriff:"schuss",zusatz:null,z:0,fern:true}, kanone:{angriff:"kanone",zusatz:"wucht",z:0.8,fern:true},
    zauber:{angriff:"zauber",zusatz:"zauber_ein",z:0.7,fern:true}, stab:{angriff:"zauber",zusatz:"zauber_ein",z:0.7,fern:true}
  };
  // fern=true: das Bild zeigt ein Geschoss. Passt die Waffe nicht dazu (Schwert, aber Fernrolle), fliegt im Bild eine
  // Zauberkugel; umgekehrt schlaegt ein Nahkaempfer mit Stab oder Zauber zu wie mit einer Keule.
  function tkArt(waffe,fern){
    const w=TK_WAFFE[waffe]?waffe:"faeuste";
    if(fern===true&&!TK_WAFFE[w].fern)return TK_WAFFE.zauber;
    if(fern===false&&TK_WAFFE[w].fern)return w==="zauber"||w==="stab"?TK_WAFFE.keule:TK_WAFFE.faeuste;
    return TK_WAFFE[w];
  }
  function tkAngriffTeile(waffe,fern){ return [{satz:tkArt(waffe,fern).angriff,laut:0.8}]; }
  function tkEinschlagTeile(waffe,stufe,fern){
    const a=tkArt(waffe,fern), s=TK_RUESTUNG[stufe]||TK_RUESTUNG[0];
    const l=[{satz:s,laut:1}];
    if(a.zusatz)l.push({satz:a.zusatz,laut:a.z*(stufe>=3&&a.zusatz==="klinge_hieb"?0.4:0.8)});
    return l;
  }
  // Folterbank (Breaking): je Geraet ein eigener Klang ueber dem Koerper des Opfers.
  const TK_GERAET={STRICK:"leder",RUTE:"peitsche",PEITSCHE:"peitsche",DAUMENSCHRAUBE:"knirsch",ZANGE:"knirsch",BRANDEISEN:"zisch",
    KEIL:"wucht",NAGELKEULE:"wucht","SÄGE":"saege",VORSCHLAGHAMMER:"wucht"};
  function tkGeraetTeile(name,stufe){
    const s=TK_RUESTUNG[stufe]||TK_RUESTUNG[0];
    return [{satz:TK_GERAET[name]||"wucht",laut:1},{satz:s,laut:0.6}];
  }
  // </rein>

  // Breaking: die alten Rausch- und Synth-Toene ("komische Hintergrundgeraeusche", Chris 30.12.) weg, die Folterbank klingt
  // jetzt aus den Geraete-Klaengen.
  if(TON_KATALOG.breaking)for(const k of ["hieb","freeze","abbruch","herzschlag"])delete TON_KATALOG.breaking[k];
  const tkPool={}, tkZaehler={}, tkZuletzt={};
  let tkLaeuft=[];
  const TK_PEGEL=0.5;
  const tkEigen=(o,n)=>Object.prototype.hasOwnProperty.call(o,n)?o[n]:null;
  const tkWaffe=(name)=>{ const e=tkEigen(KAMPFROLLEN,name); return e?e[1]:"faeuste"; };
  const tkStufe=(name)=>tkEigen(KAMPFRUESTUNG,name)||0;
  function tkDatei(satz){
    const n=TK_SATZ[satz]||1, i=tkZaehler[satz]=((tkZaehler[satz]??-1)+1)%n;
    return TK_PFAD+satz+"_"+(i+1)+".mp3";
  }
  function tkSpiel(teile,was){
    try{
      // Kein `running`: der Vier-Ecken-Kampf (Mini-DM) hat eine eigene Uhr. Aufgerufen wird nur aus laufenden Szenen.
      if(!klMoeglich()||document.hidden)return;
      const jetzt=jetztMs()/1000;
      for(const t of teile){
        // Gegen Dauerfeuer: derselbe Klang hoechstens alle 70 ms, zusammen hoechstens 8 gleichzeitig.
        if(jetzt-(tkZuletzt[t.satz]??-1e9)<0.07)continue;
        tkLaeuft=tkLaeuft.filter(a=>!a.paused&&!a.ended);
        if(tkLaeuft.length>=8)return;
        tkZuletzt[t.satz]=jetzt;
        const datei=tkDatei(t.satz);
        const pool=tkPool[datei]||(tkPool[datei]=[0,1,2].map(()=>{const a=new Audio(datei); a.preload="auto"; return a;}));
        const a=pool.find(x=>x.paused||x.ended)||pool[0];
        a.currentTime=0; a.volume=Math.min(1,bkPegel(TK_PEGEL*t.laut*klDuck()));
        const p=a.play(); if(p&&p.catch)p.catch(()=>{});
        tkLaeuft.push(a);
        klLog({was,datei:datei.slice(TK_PFAD.length),pegel:+a.volume.toFixed(3)});
      }
    }catch(e){}
  }
  // Vorladen, sobald die erste Kampfszene laeuft: sonst kaeme der erste Treffer zu spaet.
  let tkGeladen=false;
  function tkVorladen(){
    if(tkGeladen||!klMoeglich())return; tkGeladen=true;
    for(const satz in TK_SATZ)for(let i=1;i<=TK_SATZ[satz];i++){
      const datei=TK_PFAD+satz+"_"+i+".mp3";
      if(!tkPool[datei])tkPool[datei]=[0,1,2].map(()=>{const a=new Audio(datei); a.preload="auto"; return a;});
    }
  }
  const tkNach=(ms,f)=>{ if(ms>0&&typeof window!=="undefined"&&window.setTimeout)window.setTimeout(f,ms); else f(); };
  // Aufrufe aus den Disziplinen. `fern` sagt, ob im Bild ein Geschoss fliegt (undefined = nach der Waffe).
  function klangAngriff(name,fern){ tkVorladen(); tkSpiel(tkAngriffTeile(tkWaffe(name),fern),"angriff:"+tkWaffe(name)); }
  function klangEinschlag(angreifer,ziel,fern,ms){
    tkNach(ms,()=>tkSpiel(tkEinschlagTeile(tkWaffe(angreifer),tkStufe(ziel),fern),"einschlag:"+tkWaffe(angreifer)+">"+TK_RUESTUNG[tkStufe(ziel)]));
  }
  function klangParade(ms){ tkNach(ms,()=>tkSpiel([{satz:"parade",laut:0.8}],"parade")); }
  function klangHeil(){ tkSpiel([{satz:"heil",laut:0.5}],"heil"); }
  function klangFolter(geraet,opfer){ tkVorladen(); tkSpiel(tkGeraetTeile(geraet,tkStufe(opfer)),"folter:"+geraet+">"+TK_RUESTUNG[tkStufe(opfer)]); }
  // Fechten: alle fuehren den Degen, die Ruestung des Getroffenen bleibt die eigene.
  function klangDegen(ziel){ tkSpiel(tkEinschlagTeile("dolch",tkStufe(ziel),false),"einschlag:degen>"+TK_RUESTUNG[tkStufe(ziel)]); }
  // Fuer Bilder, die jeden Takt neu gezeichnet werden: true genau dann, wenn die Uhr den Zeitpunkt seit dem letzten Bild
  // ueberschritten hat. Spruenge (Spulen, Neustart) loesen nichts aus.
  const tkKante=(vorher,jetzt,t)=>vorher!=null&&vorher<t&&jetzt>=t&&jetzt-vorher<0.3;
  // </hash-aus>
