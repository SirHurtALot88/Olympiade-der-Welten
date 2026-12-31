  // ==================== MISCHPULT: Gesamt, Effekte, Kommentar, Publikum (Chris 31.12., nur Ton) ====================
  // Knopf "Mischen" in der Bedienleiste (.tonmix, auch Mini-DM); die Leiste zieht im Spieltag nach oben um (ArenaHudErlebnis),
  // das Feld haengt deshalb am Knopf selbst. Stile bringt das Modul mit, weil .oly-battle-arena dort nicht mehr umschliesst.
  // Die Pegel rechnet bkPegel (61-01). Gemerkt je Browser (localStorage). Musik gibt es in der Arena keine.
  const TM_REGLER=[["gesamt","Gesamt"],["effekte","Effekte"],["kommentar","Kommentar"],["publikum","Publikum"]];
  const TM_CSS=".tonmix{position:relative;display:inline-flex}"
    +".tonmix-feld{position:absolute;right:0;bottom:calc(100% + 8px);z-index:60;display:grid;gap:8px;width:264px;padding:12px 14px;"
    +"background:#14161c;border:1px solid rgba(255,255,255,.18);border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,.55);"
    +"font:700 14px/1 var(--zahl,'Barlow Condensed',sans-serif);letter-spacing:.08em;text-transform:uppercase;color:#eee}"
    +".tonmix-feld[hidden]{display:none}.oly-arena-buehne-bedien .tonmix-feld{top:calc(100% + 8px);bottom:auto}"
    +".tonmix-feld label{display:grid;grid-template-columns:86px 1fr 40px;align-items:center;gap:8px}"
    +".tonmix-feld input{width:100%;min-width:0;accent-color:var(--gold,#d9a93a)}"
    +".tonmix-feld output{text-align:right;font-variant-numeric:tabular-nums}"
    +".tonmix-zaehler{display:grid;gap:4px;font-weight:600;letter-spacing:.02em;text-transform:none;color:#b9bdc7;font-variant-numeric:tabular-nums}"
    +".tonmix-zaehler:empty{display:none}";
  function tmWert(k){ return Math.round((k==="gesamt"?bkVolume:tonKanal[k])*100); }
  // Zaehler der Live-Stimmen (70-05): nur beim Oeffnen des Felds gelesen, kostet nichts.
  const tmGeld=v=>Number(v)>0&&Number(v)<0.01?"unter 0,01 $":Number(v||0).toFixed(2).replace(".",",")+" $";
  function tmZaehlerZeilen(s){
    if(!s)return [];
    if(!s.aktiv)return ["Live-Stimmen: auf dem Server ausgeschaltet"];
    const n=s.heuteSaetze||0;
    return ["Live-Stimmen: "+n+(n===1?" Satz":" Sätze")+" heute",
      "Heute: "+tmGeld(s.heuteUsd)+" von "+tmGeld(s.tagUsd),
      "7 Tage: "+tmGeld(s.wocheUsd)+" von "+tmGeld(s.wocheGrenzeUsd)];
  }
  function tmZaehlerLaden(w){
    const ziel=w.querySelector(".tonmix-zaehler"); if(!ziel||typeof fetch!=="function")return;
    fetch(STIMME_URL,{cache:"no-store"}).then(r=>r.ok?r.json():null).then(s=>{
      ziel.textContent="";
      for(const z of tmZaehlerZeilen(s)){ const d=document.createElement("div"); d.textContent=z; ziel.appendChild(d); }
    }).catch(()=>{});
  }
  function tonMischerVerdrahten(){
    const tonBtn=document.getElementById("ton"), wurzeln=[...document.querySelectorAll(".tonmix")];
    if(!document.getElementById("tonmixStil")){ const s=document.createElement("style"); s.id="tonmixStil"; s.textContent=TM_CSS; document.head.appendChild(s); }
    const anzeigen=()=>{
      if(tonBtn){ tonBtn.textContent=bkMuted?"🔇 Ton":"🔊 Ton"; tonBtn.setAttribute("aria-pressed",bkMuted?"true":"false"); }
      for(const w of wurzeln){
        for(const i of w.querySelectorAll("input")){ i.value=String(tmWert(i.dataset.kanal)); i.nextElementSibling.textContent=i.value; }
        const stumm=w.querySelector(".tonmix-stumm");
        if(stumm){ stumm.textContent=bkMuted?"Ton ist aus, einschalten":"Alles stumm"; stumm.setAttribute("aria-pressed",bkMuted?"true":"false"); }
        const kom=w.querySelector(".tonmix-kom");
        if(kom){ kom.textContent=komSchalter?"Kommentar ausschalten":"Kommentar ist aus, einschalten"; kom.setAttribute("aria-pressed",komSchalter?"false":"true"); }
      }
    };
    const stummSchalten=()=>{
      bkMuted=!bkMuted; localStorage.setItem("bkMuted",bkMuted?"1":"0");
      anzeigen(); bkLoopLautstaerkeAnwenden();
      if(bkMuted)stimmeAbbrechen();
    };
    if(tonBtn)tonBtn.addEventListener("click",stummSchalten);
    for(const w of wurzeln){
      w.innerHTML='<button class="btn g tonmix-knopf" type="button" aria-expanded="false" title="Lautstärke mischen">Mischen</button>'
        +'<div class="tonmix-feld" role="group" aria-label="Lautstärke mischen" hidden>'
        +TM_REGLER.map(([k,n])=>'<label><span>'+n+'</span><input type="range" min="0" max="100" data-kanal="'+k+'" aria-label="'+n+'"><output></output></label>').join("")
        +'<button class="btn g tonmix-kom" type="button"></button>'
        +'<button class="btn g tonmix-stumm" type="button"></button>'
        +'<div class="tonmix-zaehler"></div></div>';
      const knopf=w.querySelector(".tonmix-knopf"), feld=w.querySelector(".tonmix-feld");
      // Oben in der Spieltags-Leiste laege das Feld sonst unter der Anzeigetafel: die Leiste solange nach vorn holen.
      const zeigen=an=>{
        feld.hidden=!an; knopf.setAttribute("aria-expanded",an?"true":"false");
        if(an)tmZaehlerLaden(w);
        const leiste=w.closest&&w.closest(".oly-arena-buehne-leiste");
        if(leiste){ leiste.style.zIndex=an?"90":""; leiste.style.position=an&&getComputedStyle(leiste).position==="static"?"relative":""; }
      };
      knopf.addEventListener("click",()=>zeigen(feld.hidden));
      w.addEventListener("keydown",e=>{ if(e.key==="Escape"&&!feld.hidden){ e.stopPropagation(); zeigen(false); knopf.focus(); } else if(feld.contains(e.target))e.stopPropagation(); });
      w.querySelector(".tonmix-stumm").addEventListener("click",stummSchalten);
      w.querySelector(".tonmix-kom").addEventListener("click",()=>{ kommentarSchalten(!komSchalter); anzeigen(); });
      for(const i of w.querySelectorAll("input"))i.addEventListener("input",()=>{
        const k=i.dataset.kanal, v=Number(i.value)/100;
        if(k==="gesamt"){ bkVolume=v; localStorage.setItem("bkVolume",String(v)); }
        else { tonKanal[k]=v; localStorage.setItem(TON_KANAL_SCHLUESSEL[k],String(v)); }
        anzeigen(); bkLoopLautstaerkeAnwenden();
        if(!(bkVolume>0&&tonKanal.kommentar>0))stimmeAbbrechen();
      });
      const draussen=e=>{ if(instanzGestoppt){ document.removeEventListener("pointerdown",draussen,true); return; } if(!w.contains(e.target))zeigen(false); };
      document.addEventListener("pointerdown",draussen,true);
    }
    anzeigen();
  }
