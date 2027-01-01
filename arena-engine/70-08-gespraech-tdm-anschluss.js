  // <hash-aus> TDM-GESPRAECH AM KAMPF (31.12., Chris: "die Kommentatoren gehen auf Dinge und aufeinander ein"): reine Anzeige und Ton; kein rr(),
  // kein Feld an Figuren oder Protokollobjekten. Plant mit 70-06/70-07 aus dem gezeigten Gefecht (`tdmReplay.g`) und den Weltfakten der App
  // (`__olyArenaKader.meta.tdmGespraech`), holt die Stimmen beim Dienst (70-05), spielt sie nacheinander und nennt der Kamera die Figur (82-14).
  // Ohne Meta, mit ausgeschaltetem Dienst oder nach dem Tageslimit sprechen die bisherigen Einzelsaetze (70-02).
  // ==================== TDM: DAS GESPRAECH AM LAUFENDEN KAMPF ====================
  const TGA=Object.freeze({
    takt:100,          // ms zwischen zwei Blicken auf die Uhr
    pause:0.2,         // Sekunden Luft zwischen zwei Saetzen
    spaet:1.5,         // ein Satz, der verfallen darf, kommt hoechstens so viel spaeter
    spaetBild:4,       // Saetze zu Ausschaltungen und anderem Bild duerfen laenger warten
    fehler:3,          // so viele Fehlschlaege hintereinander: zurueck zu den Einzelsaetzen
    blickVor:3,        // Sekunden, die die Kamera eine Figur im Voraus erfaehrt
    schnell:2          // ab diesem Tempo nur noch Saetze zum Bild und zum Ende, darueber Stille
  });
  var tga=null;        // Zustand dieses Spiels (var: kommentarEreignis fragt tgaStumm() schon frueh)
  const tgaStumm=()=>!!tga&&disc==="tdm"&&tga.R===tdmReplay&&!tga.aus;
  const tgaMeta=()=>(echterKader&&echterKader.meta&&echterKader.meta.tdmGespraech)||null;
  function tgaStarten(vorlauf){
    try{
      if(disc!=="tdm"||!tdmReplay||(tga&&tga.R===tdmReplay))return false;
      const M=tgaMeta();
      if(!M||speed>TGA.schnell||!tdmReplay.mitOrt||!tdmReplay.respawn||tdmReplay.serie||!stimmeErlaubt())return false;
      // Mitten im Spiel (Ton erst spaeter eingeschaltet) beginnt kein neues Gespraech.
      if(t*zeitFaktor()>2)return false;
      const drehbuch=tdmDrehbuchAus(tdmReplay.g); if(!drehbuch)return false;
      const saat=rgHash(drehbuch.figuren.map(f=>f.n).join("|"));
      const plan=tgPlane(Object.assign({},M,{drehbuch,saat,vorlauf}));
      tgaStopp();
      tga={R:tdmReplay, vorlauf, zeilen:plan.zeilen.map(z=>Object.assign({},z,{tSpiel:z.t})), i:0, ton:null, laedt:null, endeAb:0,
        aus:false, fehler:0, ende:drehbuch.ende, blick:new Set(), protokoll:[], timer:0};
      tga.timer=setInterval(tgaTick,TGA.takt);
      tgaTick();
      return true;
    }catch(e){ console.warn("TDM-Gespraech nicht gestartet",e); tga={R:tdmReplay,aus:true,timer:0}; return false; }   // nicht in jedem Takt neu versuchen
  }
  // Gespraechs-Uhr in Zuschauersekunden ab Anpfiff; waehrend Einlauf und "Kampf!" liegt sie davor.
  function tgaUhr(){
    if(tdmEinlaufLauf)return tdmEinlaufLauf.sek-tga.vorlauf;
    if(anpfiffLauf&&t===0)return -TDM_EINLAUF.kampfMs/2000;
    return t*zeitFaktor();
  }
  const tgaSteht=()=>!running&&!done&&!tdmEinlaufLauf&&!anpfiffLauf;
  const tgaGeduld=(z)=>z.anlass==="bild"?TGA.spaetBild:TGA.spaet;
  const tgaWichtig=(z)=>z.anlass==="bild"||z.anlass==="ende"||z.anlass==="einstieg";
  function tgaTonAus(){
    const a=tga&&tga.ton; if(!a)return;
    tga.ton=null; tga.endeAb=wandMs();
    try{ a.au.pause(); }catch(e){}
  }
  function tgaStopp(){
    if(!tga)return;
    tgaTonAus(); clearInterval(tga.timer); tga=null;
    stimmeAbbrechen();
  }
  // Dienst aus, Tageslimit oder wiederholt kein Ton: die Einzelsaetze uebernehmen, ohne Pause.
  function tgaRueckfall(){
    if(!tga||tga.aus)return;
    tga.aus=true; clearInterval(tga.timer);
    if(t*zeitFaktor()<5&&!done&&tdmReplay===tga.R)kommentarEreignis("tdm_ansage",{});
  }
  function tgaBlick(z,ab,dauer){
    if(z.figur&&ab>=0)tdmKommentarBlick({id:z.id,figur:z.figur,t:ab,dauer});
  }
  function tgaSpielen(z,ton){
    const au=new Audio(ton.url), a={au,z};
    au.volume=komVol();
    const fertig=()=>{ if(tga&&tga.ton===a){ tga.ton=null; tga.endeAb=wandMs(); } };
    au.addEventListener("ended",fertig); au.addEventListener("error",fertig);
    a.bis=wandMs()+(ton.dauerMs||z.dauer*1000)+4000;   // Notbremse, falls "ended" ausbleibt
    tga.ton=a;
    const uhr=done?t*zeitFaktor():tgaUhr(), dauer=(ton.dauerMs||z.dauer*1000)/1000;
    tga.protokoll.push({id:z.id,uhr:Math.round(uhr*100)/100,geplant:z.t,dauer,sprecher:z.sprecher,stimmung:z.stimmung,text:z.text,figur:z.figur||null,anlass:z.anlass});
    // Das Gespraech braucht die Leitung: ein noch laufender Einzelsatz blendet aus.
    komQueue=[]; komAbbrechen();
    tgaBlick(z,Math.max(z.t,uhr),dauer*speed);
    const p=au.play(); if(p&&p.catch)p.catch(fertig);
  }
  function tgaLaden(z){
    const g=tga; g.laedt=z;
    stimmeHolen(z).then(ton=>{
      if(tga!==g||g.laedt!==z)return;
      g.laedt=null;
      if(!ton){
        if(Date.now()<stimmeStillBis||++g.fehler>=TGA.fehler)tgaRueckfall();
        return;
      }
      g.fehler=0;
      // Pause oder Tempo waehrend des Ladens: der Satz bleibt dran und kommt beim naechsten Blick.
      if(tgaSteht()||speed>TGA.schnell||!stimmeErlaubt()){ g.i=Math.max(0,g.i-1); return; }
      if(z.verfaellt&&!done&&tgaUhr()-z.t>tgaGeduld(z)+0.5)return;
      tgaSpielen(z,ton);
    });
  }
  function tgaTick(){
    const g=tga; if(!g||g.aus)return;
    try{
      if(instanzGestoppt||disc!=="tdm"||tdmReplay!==g.R||cv.isConnected===false){ tgaStopp(); return; }
      if(!stimmeErlaubt()){ tgaTonAus(); if(Date.now()<stimmeStillBis)tgaRueckfall(); return; }
      const a=g.ton;
      if(tgaSteht()){ if(a&&!a.halt){ a.halt=wandMs(); a.au.pause(); } return; }
      if(a&&a.halt){ a.bis+=wandMs()-a.halt; a.halt=0; const p=a.au.play(); if(p&&p.catch)p.catch(()=>{}); }
      const uhr=done?Infinity:tgaUhr();
      if(speed>TGA.schnell){ tgaTonAus(); while(g.i<g.zeilen.length&&g.zeilen[g.i].t<=uhr)g.i++; return; }
      if(a){ a.au.volume=komVol(); if(wandMs()>a.bis)tgaTonAus(); }
      if(!done){
        stimmeVorausladen(g.zeilen.slice(g.i).filter(z=>speed<TGA.schnell||tgaWichtig(z)),uhr);
        for(const z of g.zeilen.slice(g.i)){
          if(z.t>uhr+TGA.blickVor)break;
          if(z.t>uhr&&!g.blick.has(z.id)){ g.blick.add(z.id); tgaBlick(z,z.t,z.dauer); }
        }
      }
      if(g.ton||g.laedt||wandMs()-g.endeAb<TGA.pause*1000)return;
      while(g.i<g.zeilen.length){
        const z=g.zeilen[g.i];
        if(z.t>uhr)return;
        g.i++;
        if(done){ if(z.t<g.ende-0.5)continue; }   // nach dem Schluss nur noch der Abgesang
        else if(z.verfaellt&&uhr-z.t>tgaGeduld(z))continue;
        if(z.t<0&&uhr>=0&&uhr-z.t>4)continue;   // Einlauf uebersprungen: der Vorspann wird nicht nachgeholt
        if(speed>=TGA.schnell&&!tgaWichtig(z))continue;
        tgaLaden(z); return;
      }
      if(done&&!g.ton&&!g.laedt)clearInterval(g.timer);
    }catch(e){ console.warn("TDM-Gespraech",e); tgaRueckfall(); }
  }
  // Lesesonde (Abnahme): was gesprochen wurde und wann; aendert nichts.
  function tdmGespraechStand(){
    if(!tga)return null;
    return {aus:tga.aus, uhr:tgaUhr(), laeuft:tga.ton?tga.ton.z.id:null, offen:tga.zeilen.length-tga.i, gesamt:tga.zeilen.length, protokoll:tga.protokoll.slice()};
  }
  // </hash-aus>
