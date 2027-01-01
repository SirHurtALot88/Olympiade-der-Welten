  // <hash-aus> TDM-KOMMENTAR-BLICK (31.12., Chris: redet der Kommentar ueber eine Figur, sieht man sie): reine Anzeige (Kamera); kein rr(), kein Feld an Figuren.
  // ==================== TDM: DIE KAMERA FOLGT DEM KOMMENTAR ====================
  // Schnittstelle fuer die Gespraechsregie: `tdmKommentarBlick({id, figur, t, dauer})` = "Satz `id` ueber Figur `figur` (Name) beginnt um `t`" (Zuschauersekunden seit
  // Start der Wiedergabe, wie `t` der Zeilen aus 70-07). Liste oder Einzelsatz; `tdmKommentarBlickLeeren()` verwirft alles. Die Kamera schwenkt `vorlauf` Sekunden frueher.
  // Vorrang: freie Kamera des Zuschauers, dann Ausschaltungen, Verletzungen, Karten, Fallen und Treffer mit Wirkung; hoechstens ein Schwenk je `abstand` Sekunden.
  // Wer gefallen ist, wird nicht angeschaut (er geht zum Tor, das Bild spraenge dorthin): die Regie nennt bei Ausschaltungen den Taeter.
  const TDM_BLICK=Object.freeze({
    vorlauf:1.5,   // so lange vor dem Satz beginnt der Schwenk
    halt:5,        // so lange nach Satzbeginn bleibt die Kamera hoechstens (kuerzere Saetze: ihre Dauer, mindestens 1,5 s)
    abstand:6,     // Sekunden zwischen zwei Schwenks
    sperreVor:1.0, sperreNach:2.0,   // um ein entscheidendes Ereignis herum gehoert das Bild der Regie
    startFrei:2.0, spaet:1.0,   // ein Schwenk beginnt nur, wenn so lange nichts Entscheidendes ansteht; nachholen hoechstens so lange nach Satzbeginn
  });
  let tdmBlickSaetze=[], tdmBlickZ={aktiv:null,zuletzt:-1e9,uhr:null,R:null};
  function tdmKommentarBlick(saetze){
    let n=0;
    for(const s of [].concat(saetze||[])){
      if(!s||!s.figur||!Number.isFinite(s.t))continue;
      const id=s.id!=null?String(s.id):s.figur+"@"+s.t;
      tdmBlickSaetze=tdmBlickSaetze.filter(x=>x.id!==id);
      tdmBlickSaetze.push({id,figur:s.figur,t:s.t,dauer:Number.isFinite(s.dauer)?s.dauer:TDM_BLICK.halt}); n++;
    }
    tdmBlickSaetze.sort((a,b)=>a.t-b.t);
    return n;
  }
  function tdmKommentarBlickLeeren(){ tdmBlickSaetze=[]; tdmBlickZ={aktiv:null,zuletzt:-1e9,uhr:null,R:null}; }
  // Reine Funktion: welcher Satz haelt jetzt die Kamera? `ereignisse` wie tdmRegieEreignisseAus, `liegt(name)` = gefallen oder nicht da.
  // Gibt den neuen Zustand; `aktiv` ist {id, figur, t, bis} oder null.
  function tdmBlickWahl(z,saetze,ereignisse,uhr,liegt){
    const vorrang=(tt,vor)=>(ereignisse||[]).some(e=>e.meta&&TDM_DUELL_RANG[e.meta.typ]>=2&&e.zeit>=tt-TDM_BLICK.sperreNach&&e.zeit<=tt+(vor||TDM_BLICK.sperreVor));
    let aktiv=z.aktiv, zuletzt=z.zuletzt;
    if(aktiv&&(uhr>aktiv.bis||liegt(aktiv.figur)||vorrang(uhr)))aktiv=null;
    if(!aktiv&&uhr-zuletzt>=TDM_BLICK.abstand&&!vorrang(uhr,TDM_BLICK.startFrei)){
      const s=saetze.find(x=>uhr>=x.t-TDM_BLICK.vorlauf&&uhr<=x.t+TDM_BLICK.spaet&&!liegt(x.figur)&&x.id!==z.letzteId);
      if(s){ aktiv={id:s.id,figur:s.figur,t:s.t,bis:s.t+Math.max(1.5,Math.min(TDM_BLICK.halt,s.dauer))}; zuletzt=uhr; }
    }
    return {aktiv,zuletzt,letzteId:aktiv?aktiv.id:z.letzteId,uhr,R:z.R};
  }
  // Namensschild (das gelbe der Duellsicht) an der besprochenen Figur: solange ihr Satz laeuft oder die Kamera fuer ihn auf ihr steht.
  function tdmKommentarSchild(u){
    if(!tdmBlickSaetze.length||u.down)return false;
    const a=tdmBlickZ.aktiv; if(a&&a.figur===u.n)return true;
    const uhr=t*zeitFaktor();
    return tdmBlickSaetze.some(x=>x.figur===u.n&&uhr>=x.t&&uhr<=x.t+x.dauer);
  }
  // Steht die Figur im laufenden Bild schon etwa im mittleren Drittel?
  function tdmBlickMittig(u){
    const kr=kernAktuell; if(!kr)return false;
    const p=kernKoerper(kr,u.x,u.y);
    return p[0]>=W/3&&p[0]<=W*2/3&&p[1]>=H*0.25&&p[1]<=H*0.8;
  }
  // Aus kernRegieKameraFuer() (82-04): die Kamera auf die besprochene Figur, oder null (dann entscheidet die Regie).
  function tdmKommentarBlickKamera(basis,uhr,dtU){
    if(tdmBlickZ.R!==tdmReplay||(tdmBlickZ.uhr!=null&&uhr<tdmBlickZ.uhr-0.01))tdmBlickZ={aktiv:null,zuletzt:-1e9,uhr:null,R:tdmReplay};
    const idx=(n)=>U.findIndex(u=>u.n===n);
    const vorher=tdmBlickZ.aktiv;
    // Zeigt das laufende Duell die Figur schon mittig, wird nicht geschwenkt (das Schild traegt sie trotzdem).
    const d=tdmDuellJetzt&&tdmDuellJetzt.seg, imDuell=(i)=>!!d&&!vorher&&(i===d.a||i===d.z);
    tdmBlickZ=tdmBlickWahl(tdmBlickZ,tdmBlickSaetze,regieEv,uhr,(n)=>{ const i=idx(n), u=U[i]; return !u||u.down||tdmStrafeAus.has(u)||(imDuell(i)&&tdmBlickMittig(u)); });
    const a=tdmBlickZ.aktiv; if(!a)return null;
    const i=idx(a.figur), u=U[i], b=KERN_BUEHNEN.tdm, mx=b.breite/W, my=b.tiefe/H, ni=1;   // weniger Randabstand als die Regie: die Figur soll in die Bildmitte
    const gx=Math.max(ni,Math.min(b.breite-ni,u.x*mx)), gy=Math.max(ni,Math.min(b.tiefe-ni,u.y*my));
    const neu=!vorher||vorher.id!==a.id||!regieKam||regieKam.blick!==a.id;
    if(neu){
      // Schwenk: von dort, wo die Kamera gerade ist, weich hinueber; aus der Totale direkt auf die Figur.
      regieKam={naehe:"mittel",blick:a.id,id:null,gx:regieKam?regieKam.gx:gx,gy:regieKam?regieKam.gy:gy};
    }
    const q=1-Math.exp(-dtU*REGIE_FAHRT_RATE);
    regieKam.gx+=(gx-regieKam.gx)*q; regieKam.gy+=(gy-regieKam.gy)*q;
    tdmDuellJetzt=null;
    const ziel={gx:regieKam.gx,gy:regieKam.gy,figuren:[i]}, text="Im Gespräch: "+u.n;
    regieZ={aktuell:{naehe:"mittel",ziel,text,grund:text,ortName:tdmRegieOrtName(gx,gy),etiketten:[],wichtigkeit:0,ereignisId:null,seit:a.t-TDM_BLICK.vorlauf,art:"kommentar"},
      letzterHart:-1e9,geplant:null,fenster:null,fensterAus:null,kamera:{naehe:"mittel",ziel,text,grund:text,quelle:"regie"},ansage:null,uhr};
    regieKrAbgeleitet=kernRegieKrBauen(basis,REGIE_NAEHEN.mittel.zoom,regieKam.gx,regieKam.gy,W/2,H*0.54,regieKrAbgeleitet);
    return regieKrAbgeleitet;
  }
  // </hash-aus>
