  // ===================================================================================
  // KAMPF-ROLLEN (23.12.) -- Rollen, Hinterreihe, Assassinen und Abstand in Mini-DM und Battlefield.
  //
  // Chris 23.12.: „Dann beim Team Deathmatch sowieso nebeneinander stehen, aber nicht alle auf einem Klumpen. Wenn es
  // Heiler oder Fernkaempfer gibt, stehen die natuerlich weiter hinten." und „wie ist es mit, ich sage mal so Assassinen-Types?"
  //
  // Gemeinsamer Baustein mit dem TDM: dieselbe Rollenquelle (`tdmKoerperRolleVon`, KAMPFROLLEN), dieselbe Einteilung
  // (`kzwKoerperArt`: Nahkampf, Assassine, Fern/Magie, Heiler) und dieselben Zielgewichte (`KZW_KOERPER.ziel`). Das TDM
  // selbst rechnet unveraendert.
  //
  // Die Regel gilt nur mit Stempel (`seasonState.kampfRollen`, lib/resolve/kampf-rollen.ts): Umschlag
  // `formatByDisciplineId.kampfRollen="an"` bzw. Event-Option `kampfRollen:"an"`; Messhebel
  // `window.__arena.kampfRollen("an"|"alt"|null)`. Ohne sie rechnet jeder Takt Zeichen fuer Zeichen wie vorher.
  // Die Rolle steht in einer WeakMap (kein neues Feld am Kaempfer-Objekt).
  // ===================================================================================
  let KR_EXPLIZIT=null, KR_LAUF=null;
  function krAktiv(){
    if(KR_EXPLIZIT!=null)return KR_EXPLIZIT==="an";
    if(KR_LAUF!=null)return KR_LAUF==="an";
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.kampfRollen;
    return f==="an";
  }
  const KR_ROLLE=new WeakMap(), KR_WARTE=new WeakMap();
  const krMerke=(k,p)=>{ KR_ROLLE.set(k,tdmKoerperRolleVon(p)); return k; };
  const krRolle=(k)=>KR_ROLLE.get(k)||"nahkampf";
  const krArt=(k)=>kzwKoerperArt({rolle:krRolle(k)});              // "nah" | "assassine" | "fern" | "heiler"
  const krVorn=(k)=>{ const a=krArt(k); return a==="nah"||a==="assassine"; };
  const krDist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const KR_VERSATZ=[0,0.95,-0.95,1.9,-1.9,Math.PI];                 // mehrere Angreifer verteilen sich um ihr Ziel

  // ---- MINI-DM (vier Einzelkaempfer, Protokollpunkte um 0/0) ------------------------------------------------------------
  // `nah`: Standplatz neben dem Ziel, `treffer`: Schlagreichweite; `halt`/`reich`: Schussabstand und Reichweite;
  // `gefahr`/`weg`/`warte`: ein Schuetze weicht einem Nahkaempfer aus (schiesst in dem Takt nicht), danach Pause.
  const KR_MD=Object.freeze({start:Object.freeze({vorn:110, hinten:160}), rand:170, nah:56, treffer:70, abstand:56,
    fern:Object.freeze({halt:180, reich:250}), heiler:Object.freeze({halt:170, reich:210}), gefahr:90, weg:90, warte:3});
  function krMiniDmStart(kaempfer,duell){
    kaempfer.forEach((k)=>{
      const w=duell?Math.PI*(1-k.side):-Math.PI/2+k.side*Math.PI/2, r=krVorn(k)?KR_MD.start.vorn:KR_MD.start.hinten;
      k.x=Math.round(Math.cos(w)*r); k.y=Math.round(Math.sin(w)*r); k.startX=k.x; k.startY=k.y; KR_WARTE.set(k,0);
    });
  }
  // Zielwahl nach Rolle, als Zusatz zur Abwaegung von kzwWahl: Assassinen jagen Fernkaempfer, Magier und Heiler, ein
  // Schuetze wehrt den ab, der ihn angeht, ein Heiler nimmt den Naechsten.
  function krZusatz(A){
    const Z=KZW_KOERPER.ziel, a=krArt(A);
    return (B,d)=>{
      let w=0;
      if(a==="assassine"&&!krVorn(B))w+=Z.jagd;
      if(a==="fern"&&B.kzwZiel===A.kzwI)w+=Z.bedroht;
      if(a==="heiler")w+=Z.naheHeiler*(1-Math.min(1,d/KZW["mini-dm"].naehe));
      return w;
    };
  }
  // Ein Schritt von `e` weg; am Rand der Kampfflaeche an ihm entlang.
  function krWeg(a,e,L){
    const d=krDist(a,e)||1, ux=(a.x-e.x)/d, uy=(a.y-e.y)/d;
    const p={x:a.x+ux*L, y:a.y+uy*L};
    if(Math.hypot(p.x,p.y)<=KR_MD.rand)return p;
    const s=(uy*a.x-ux*a.y)>=0?1:-1, r=Math.hypot(a.x,a.y)||1;
    return {x:a.x-a.y/r*s*L, y:a.y+a.x/r*s*L};
  }
  // Laufwege eines Takts: Schuetzen halten Abstand, Nahkaempfer gehen an ihr Ziel, Assassinen in dessen Ruecken.
  // Setzt k.x/k.y und `reicht` je Angriff (Nahkampf nur bei echter Naehe, Schuss nur in Reichweite).
  function krMiniDmBewegen(angriffe,alle){
    const M=KR_MD, K=KZW["mini-dm"];
    const alt=new Map(alle.map(k=>[k,{x:k.x,y:k.y}]));
    const von=new Map(angriffe.map(x=>[x.A,x]));
    const neu=new Map(), weicht=new Set();
    const stehend=alle.filter(k=>!k.raus);
    for(const k of stehend)KR_WARTE.set(k,Math.max(0,(KR_WARTE.get(k)||0)-1));
    for(const x of angriffe){
      const A=x.A; if(krVorn(A))continue;
      const a=alt.get(A), b=alt.get(x.ziel), R=krArt(A)==="heiler"?M.heiler:M.fern;
      const E=stehend.filter(k=>k!==A&&krVorn(k)&&krDist(a,alt.get(k))<M.gefahr)
        .sort((p,q)=>krDist(a,alt.get(p))-krDist(a,alt.get(q))||p.kzwI-q.kzwI)[0];
      if(E&&!KR_WARTE.get(A)){ neu.set(A,krWeg(a,alt.get(E),M.weg)); weicht.add(A); KR_WARTE.set(A,M.warte); continue; }
      const d=krDist(a,b);
      if(d<=R.reich&&d>=R.halt*0.7){ neu.set(A,a); continue; }      // wer schiessen kann, steht
      const w=Math.atan2(a.y-b.y,a.x-b.x);
      neu.set(A,{x:b.x+Math.cos(w)*R.halt, y:b.y+Math.sin(w)*R.halt});
    }
    const platz=new Map();
    const setze=(x,besucht)=>{
      const A=x.A, B=x.ziel; if(neu.has(A))return;
      besucht.add(A);
      const y=von.get(B), a=alt.get(A);
      if(y&&y.ziel===A&&krVorn(B)&&!neu.has(B)){                     // beide gehen sich an: sie treffen sich in der Mitte
        const b=alt.get(B), dd=krDist(a,b)||1, mx=(a.x+b.x)/2, my=(a.y+b.y)/2, h=M.nah/2;
        neu.set(A,{x:mx-(b.x-a.x)/dd*h, y:my-(b.y-a.y)/dd*h}); neu.set(B,{x:mx+(b.x-a.x)/dd*h, y:my+(b.y-a.y)/dd*h});
        return;
      }
      if(y&&krVorn(B)&&!neu.has(B)&&!besucht.has(B))setze(y,besucht); // das Ziel zuerst, sonst liefe A an dessen alten Platz
      const z=neu.get(B)||alt.get(B);
      let w=Math.atan2(a.y-z.y,a.x-z.x);
      if(krArt(A)==="assassine"){                                     // in den Ruecken: die Seite, auf die das Ziel nicht schaut
        const c=y&&y.ziel!==A?alt.get(y.ziel):{x:0,y:0};
        w=Math.atan2(z.y-c.y,z.x-c.x);
      }
      const j=platz.get(B)||0; platz.set(B,j+1); w+=KR_VERSATZ[j%KR_VERSATZ.length];
      let p={x:z.x+Math.cos(w)*M.nah, y:z.y+Math.sin(w)*M.nah};
      if(Math.hypot(p.x,p.y)>M.rand){ w+=(Math.cos(w)*z.y-Math.sin(w)*z.x)>0?-Math.PI/2:Math.PI/2; p={x:z.x+Math.cos(w)*M.nah, y:z.y+Math.sin(w)*M.nah}; }
      neu.set(A,p);
    };
    for(const x of angriffe.filter(x=>krVorn(x.A)).sort((u,v)=>krDist(alt.get(u.A),alt.get(u.ziel))-krDist(alt.get(v.A),alt.get(v.ziel))||u.A.kzwI-v.A.kzwI))setze(x,new Set());
    for(const k of stehend){
      const z=neu.get(k); if(!z)continue;
      const a=alt.get(k), d=krDist(a,z), f=d>K.schritt?K.schritt/d:1;
      k.x=a.x+(z.x-a.x)*f; k.y=a.y+(z.y-a.y)*f;
    }
    // Abstand halten (kein Stapeln) wie im TDM: hoch gemessen staerker, Figuren sind hoeher als breit.
    for(let it=0;it<4;it++)for(let i=0;i<stehend.length;i++)for(let j=i+1;j<stehend.length;j++){
      const p=stehend[i], o=stehend[j], dx=o.x-p.x, dy=(o.y-p.y)*KZW_HOCH, dd=Math.hypot(dx,dy);
      if(dd>=M.abstand)continue;
      const ux=dd>1e-6?dx/dd:Math.cos(i+j), uy=dd>1e-6?dy/dd:Math.sin(i+j), schub=(M.abstand-dd)/2;
      p.x-=ux*schub; p.y-=uy*schub/KZW_HOCH; o.x+=ux*schub; o.y+=uy*schub/KZW_HOCH;
    }
    for(const k of stehend){ const r=Math.hypot(k.x,k.y); if(r>M.rand){ k.x*=M.rand/r; k.y*=M.rand/r; } k.x=Math.round(k.x*10)/10; k.y=Math.round(k.y*10)/10; }
    for(const x of angriffe){
      const d=krDist(x.A,x.ziel);
      x.reicht=weicht.has(x.A)?false:krVorn(x.A)?d<=M.treffer:d<=(krArt(x.A)==="heiler"?M.heiler.reich:M.fern.reich);
    }
  }

  // ---- BATTLEFIELD (vier Teams, Kampf je Ort) ---------------------------------------------------------------------------
  // Plaetze in Welteinheiten (etwa Meter) um die Ortsmitte, je Team in seinem Viertel: vorn Nahkampf und Assassinen,
  // dahinter Fernkampf und Magie, ganz hinten die Heiler. Ein Nahkampf-Schlag zaehlt nur bis `treffer`.
  // `ring`: Zweikaempfe liegen auf einem Kreis um die Ortsmitte (acht Plaetze und die Mitte) statt alle aufeinander.
  // Gerechnet wird in Bild-Achsen der Iso-Raute: u = quer im Bild, v = in die Tiefe (im Bild halb so hoch). Der Abstand
  // in Weltmetern ist in beiden Achsensystemen derselbe. `paar`: Nahkampf steht QUER nebeneinander, sonst verdecken sich
  // die Figuren. `quer`/`tief`: Mindestabstand je Achse. `brunnen`: die Mitte bleibt um den Brunnen frei.
  const KR_BF=Object.freeze({paar:1.5, treffer:2, quer:1.7, tief:2.4, rand:3.2, randMitte:4.4, brunnen:1.6});
  const KR_VIERTEL=Object.freeze([[-1,-1],[1,-1],[-1,1],[1,1]]);   // je Seite ein Bildviertel: oben links, oben rechts, unten links, unten rechts
  const KR_REIHE=Object.freeze([[1.4,1.1],[2.8,1.9],[3,2.6]]);      // [u, v] je Reihe: Front, Fernkampf, Heiler
  const KR_SLOTS=Object.freeze([[0,0],[-2,-1.3],[2,-1.3],[-2,1.3],[2,1.3],[0,-2.6],[0,2.6]]);
  const KR_SLOTS_MITTE=Object.freeze([[-2.9,0],[2.9,0],[-2,2.4],[2,2.4],[-2,-2.4],[2,-2.4],[0,3.5],[0,-3.5]]);
  // Wen `A` angehen darf: Nahkaempfer muessen an der gegnerischen Front vorbei (steht dort eine, trifft er nur sie),
  // Assassinen umgehen sie und nehmen die Hinterreihe, Schuetzen und Heiler waehlen frei.
  function krBfZiele(A,feinde){
    const a=krArt(A);
    if(a==="assassine"){ const h=feinde.filter(B=>!krVorn(B)); return h.length?h:feinde; }
    if(a==="nah"){ const f=feinde.filter(B=>krVorn(B)||!feinde.some(C=>C.side===B.side&&krVorn(C))); return f.length?f:feinde; }
    return feinde;
  }
  function krBfPlaetze(kaempfer,angriffe){
    const P=KR_BF, pos=new Map(), reihen=new Map();
    for(const k of kaempfer){
      if(k.raus||k.ort==null)continue;
      const r=krVorn(k)?0:krArt(k)==="heiler"?2:1, key=k.ort+"|"+k.side+"|"+r;
      if(!reihen.has(key))reihen.set(key,{r,l:[]});
      reihen.get(key).l.push(k);
    }
    for(const {r,l} of reihen.values()){
      const [qu,qv]=KR_VIERTEL[l[0].side%4], [u,v]=KR_REIHE[r];
      l.forEach((k,i)=>pos.set(k,{x:qu*(u+(i%2)*P.paar*0.5), y:qv*(v+i*0.8)}));
    }
    // Zweikaempfe: das Paar bekommt den freien Platz, der seinen beiden Teams am naechsten liegt.
    const fest=new Set(), anzahl=new Map(), belegt=new Map(), paare=[];
    const nebenan=(A,B,ruecken)=>{
      const b=pos.get(B), j=anzahl.get(B)||0; anzahl.set(B,j+1);
      let s=KR_VIERTEL[(ruecken?B:A).side%4][0]; if(j%2)s=-s;
      paare.push([A,B]);
      pos.set(A,j<2?{x:b.x+s*P.paar, y:b.y}:{x:b.x+s*0.7, y:b.y+(j<4?1.6:-1.6)});
    };
    const platzFuer=(A,B)=>{
      const liste=B.ort===BF_D5F.mitte?KR_SLOTS_MITTE:KR_SLOTS;
      const [au,av]=KR_VIERTEL[A.side%4], [bu,bv]=KR_VIERTEL[B.side%4], wunsch={x:(au+bu)*0.8, y:(av+bv)*0.8};
      let voll=belegt.get(B.ort); if(!voll){ voll=new Set(); belegt.set(B.ort,voll); }
      let best=null, bd=Infinity;
      liste.forEach(([u,v],i)=>{ const d=krDist({x:u,y:v},wunsch); if(!voll.has(i)&&d<bd-1e-9){ bd=d; best=i; } });
      if(best==null)return {x:wunsch.x, y:wunsch.y};
      voll.add(best);
      // der Verteidiger steht auf seiner Bildseite des Platzes, der Angreifer kommt von der anderen
      return {x:liste[best][0]-KR_VIERTEL[A.side%4][0]*P.paar/2, y:liste[best][1]};
    };
    // Ein Verratsstich (82-07) wird zuerst gestellt: der Verraeter steht sicher neben seinem Opfer.
    const nahe=angriffe.filter(x=>krVorn(x.A)).sort((u,v)=>(v.verrat?1:0)-(u.verrat?1:0)||(krVorn(u.ziel)?1:0)-(krVorn(v.ziel)?1:0)||u.A.idx-v.A.idx);
    for(const x of nahe){
      const A=x.A, B=x.ziel; if(!pos.has(A)||!pos.has(B))continue;
      if(!fest.has(A)){
        if(krVorn(B)&&!fest.has(B))pos.set(B,platzFuer(A,B));
        nebenan(A,B,krArt(A)==="assassine"); fest.add(A); fest.add(B);
      }
      else if(krDist(pos.get(A),pos.get(B))>P.treffer&&!fest.has(B)&&krVorn(B)){ nebenan(B,A,false); fest.add(B); }
    }
    // Entzerren: niemand steht im Bild auf einem anderen, die Mitte bleibt um den Brunnen frei, alle bleiben am Ort.
    const da=[...pos.keys()];
    for(let it=0;it<6;it++){
      for(let i=0;i<da.length;i++)for(let j=i+1;j<da.length;j++){
        if(da[i].ort!==da[j].ort)continue;
        const a=pos.get(da[i]), b=pos.get(da[j]), n=Math.hypot((b.x-a.x)/P.quer,(b.y-a.y)/P.tief); if(n>=1)continue;
        const ux=n>1e-6?(b.x-a.x)*(1/n-1)/2:(i<j?0.6:-0.6), uy=n>1e-6?(b.y-a.y)*(1/n-1)/2:0;
        a.x-=ux; a.y-=uy; b.x+=ux; b.y+=uy;
      }
      for(const [k,p] of pos){
        const mitte=k.ort===BF_D5F.mitte, rand=mitte?P.randMitte:P.rand, r=Math.hypot(p.x,p.y);
        if(r>rand){ p.x*=rand/r; p.y*=rand/r; }
        else if(mitte&&r<P.brunnen){ if(r<1e-6)p.x=KR_VIERTEL[k.side%4][0]*P.brunnen; else { p.x*=P.brunnen/r; p.y*=P.brunnen/r; } }
      }
      // Wer in einem Zweikampf steht, bleibt in Reichweite: notfalls ruecken die Paare enger als die anderen.
      for(const [A,B] of paare){ const a=pos.get(A), b=pos.get(B), d=krDist(a,b); if(d>P.treffer-0.1){ const s=(P.treffer-0.1)/d; a.x=b.x+(a.x-b.x)*s; a.y=b.y+(a.y-b.y)*s; } }
    }
    // Bild-Achsen -> Weltachsen
    for(const p of pos.values()){ const u=p.x, v=p.y; p.x=Math.round((u+v)*70.71)/100; p.y=Math.round((v-u)*70.71)/100; }
    return pos;
  }
  // Anzeige: welche Figur steht auf einem gerechneten Platz (dann verschiebt die Iso-Buehne sie nicht zusaetzlich).
  const KR_AM_PLATZ=new WeakSet();
  // Gerechneter Platz -> Leinwandpunkt (Umkehrung von bfiWelt, 61-22).
  function krBfLeinwand(ortXY,p){ return {x:ortXY.x+p.x*W*0.3/8, y:ortXY.y+p.y*H*0.225/8}; }
