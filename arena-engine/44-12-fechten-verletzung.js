  // ================== FECHTEN: VERLETZUNG ALS MOMENT (30.12.) ==================
  // Muster 34-06 (Hockey) und 33-06 (Football). Ohne Plan (`spieler.vm.fechten`) passiert hier nichts: kein rr(), keine Felder am Teilnehmer (alles in WeakMaps).
  // Der Plan gibt den Anteil `ab` (0..1) und den `faktor`: ab diesem Gang ficht der Verletzte mit den gekuerzten Werten; bei faktor 0 trifft er nicht mehr
  // (ausgeschieden) und liegt in der Schau am Ende seiner Plankenhaelfte. Gezeigt wird der Moment, wenn beide Stoesse dieses Gangs gefallen sind (Enthuellung
  // des zweiten Fechters), gebucht wird er im Ergebnis (`r.verletzungen`).
  let fechtVm=new WeakMap(), fechtVmGang=new WeakMap(), fechtVmAusGang=new WeakSet();   // Fechter -> {plan,k,gezeigt}; Gang-Eintrag -> Vorfall; Gaenge Ausgeschiedener
  function fechtVmNeu(){ fechtVm=new WeakMap(); fechtVmGang=new WeakMap(); fechtVmAusGang=new WeakSet(); }
  const fechtVmGangNr=(plan,art)=>Math.max(0,Math.min(art.rundenN-1,Math.floor(plan.ab*art.rundenN)));
  // Beim Bau: der Teilnehmer mit Plan. Gibt die gekuerzte Kopie (nur die Sub-Skills des Rezepts) fuer die Gaenge ab `k` zurueck.
  function fechtVmBau(L,plan,art,R2){
    const s={...L}; for(const x in R2)if(typeof s[x]==="number")s[x]=Math.max(0,Math.min(99,Math.round(s[x]*plan.faktor*100)/100));
    const v={plan,k:fechtVmGangNr(plan,art),stark:L,schwach:s,gezeigt:false,raus:plan.faktor<=0};
    fechtVm.set(L,v); return v;
  }
  const fechtVmVon=(u)=>fechtVm.get(u)||null;
  // Ausgeschieden und in der Schau schon gestuerzt.
  const fechtVmLiegt=(u)=>{ const v=fechtVm.get(u); return !!(v&&v.raus&&v.gezeigt); };
  // Nach der Gefechts-Auswertung (beide `runden[]` stehen fest): Vorfall je Verletztem mit Verursacher (Gegner, wenn sein Stoss in diesem Gang sitzt).
  function fechtVmGefecht(art,a,b){
    for(const [u,o] of [[a,b],[b,a]]){
      const v=fechtVm.get(u); if(!v||v.plan.ab<=0)continue;   // schon verletzt angetreten: geschwaecht, aber kein zweiter Moment
      const g=o.runden[v.k], sitzt=!!g&&g.ereignis===art.erfolgWort;
      const von=sitzt?o.n:null, art2=sitzt?"treffer":"unfall";
      const vorfall={...vmVorfall(u.n,von,art2,v.k+1,v.k/art.rundenN,v.plan,von?1.0:null), side:u.side};
      buehneVorfaelle.push(vorfall);
      // Die Schau: der Moment haengt am Eintrag des Gast-Fechters dieses Gangs (er wird als Zweiter enthuellt).
      const marke=b.runden[v.k]; if(marke){ const liste=fechtVmGang.get(marke)||[]; liste.push({u,vorfall}); fechtVmGang.set(marke,liste); }
    }
  }
  // Beim Enthuellen eines Gangs: faellt hier jemand?
  function fechtVmEnthuellen(r){
    const liste=r&&fechtVmGang.get(r); if(!liste)return;
    for(const x of liste){ const v=fechtVm.get(x.u); v.gezeigt=true; v.t0=buehneT; buehneVmEnthuellen(x.vorfall,null); }
  }
  const FECHT_VM_ABGANG=1.2;   // so lange wird der Ausgeschiedene nach dem Halt von der Planke geholt
  // 0 = liegt noch, 1 = weg von der Planke.
  const fechtVmWeg=(u)=>{ const v=fechtVm.get(u); return v&&fechtVmLiegt(u)?Math.max(0,Math.min(1,(buehneT-v.t0-BUEHNE_VM.halt)/FECHT_VM_ABGANG)):0; };
  // Wird gerade einer geholt? (Die Regie spult so lange nicht vor.)
  const fechtVmAbgang=(a,b)=>[a,b].some(u=>fechtVmLiegt(u)&&fechtVmWeg(u)<1);
  // Der laufende Moment (Buehnenzeit), mit dem Verletzten als Objekt.
  function fechtVmSzene(a,b){
    const s=buehneVmAktiv(); if(!s)return null;
    const u=[a,b].find(x=>x.n===s.n&&fechtVm.has(x)); return u?{...s,u,alter:buehneT-s.t0}:null;
  }
  // Figur in der Iso-Planke: Sturz und Liegenbleiben bzw. Aufstehen (Angeschlagene). `dir` = Fallrichtung vom Gegner weg.
  function fechtVmFigur(h,szene){
    const liegt=fechtVmLiegt(h.u), jetzt=szene&&szene.u===h.u;
    if(!liegt&&!jetzt)return;
    const P=VM_POSE, a=jetzt?szene.alter:P.ende, pose=liegt?(a<P.fall?vmPoseAlter(a):{winkel:P.winkel,hoehe:1}):vmPoseAlter(Math.min(a,P.ende-0.01));
    if(!pose)return;
    h.sicht=fiRuhe(h.u,false); h.dreh=(h.side?1:-1)*pose.winkel; h.geht=false; h.z=0; h.neigung=0; h.ohneDegen=true;
    // Ausgeschiedene werden nach dem Halt zur Galerie geholt und ausgeblendet; die Front wandert ohne sie weiter.
    const k=liegt?fiSanft(fechtVmWeg(h.u)):0; if(k>0){ h.y-=1.6*k; h.alpha=1-k; h.schatten=false; h.ring=null; }
  }
  // Schild ueber dem Verletzten: "VERLETZT" und die Diagnose.
  function fechtVmSchild(kr,q,szene){
    const y=q[1]-kr.fig*(fechtVmLiegt(szene.u)?44:70);
    fiText("VERLETZT",q[0],y,"#ff6a5a",Math.round(kr.fig*11),"800");
    if(szene.name)fiText(szene.name,q[0],y+kr.fig*11,"#f2e9d8",Math.round(kr.fig*7.5),"800");
  }
