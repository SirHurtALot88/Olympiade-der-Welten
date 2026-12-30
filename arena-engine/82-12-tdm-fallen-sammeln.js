  // TDM FAELLT SCHNELLER UND SAMMELT SICH (30.12., Chris): zwei Regeln des Respawn-Formats, jede mit eigenem Stempel (nur neue Spiele,
  // lib/resolve/tdm-faellt.ts und tdm-sammeln.ts) und eigenem Umschlag `formatByDisciplineId.tdmFaellt` / `.tdmSammeln` = "an".
  // Ohne Umschlag (und ohne Messhebel) rechnet das Gefecht Zeichen fuer Zeichen wie vorher. Kein Wuerfelaufruf.
  let TDM_FAELLT_EXPLIZIT=null, TDM_SAMMELN_EXPLIZIT=null;   // Messhebel `window.__arena.tdmFaellt("an"|"aus"|null)` bzw. tdmSammeln
  function tdmRegelAn(explizit,feld){
    if(explizit!=null)return explizit==="an";
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId[feld];
    return f==="an";
  }
  const tdmFaelltAktiv=()=>tdmRegelAn(TDM_FAELLT_EXPLIZIT,"tdmFaellt");
  const tdmSammelnAktiv=()=>tdmRegelAn(TDM_SAMMELN_EXPLIZIT,"tdmSammeln");
  // FAELLT SCHNELLER (Variante B): weniger Grundleben, der Lebensvorsprung ueber der Mitte zaehlt nur zu einem Viertel, der Schadensvorsprung
  // 1,3-fach, Deckung wirkt weniger. Alles weiche Faktoren, kein Deckel.
  const TDM_FAELLT=Object.freeze({stand:85, standVorsprung:0.25, wuchtVorsprung:1.3, deckung:2});
  // ANTEILE (30.12., Stempel tdmAnteile, nur neue Spiele): gemessen zaehlten Spirit (Deckung) und Health (Lebensvorsprung) unter "faellt schneller"
  // deutlich weniger als in der Matrix (7,4 statt 12 bzw. 15,6 statt 20). Deckung und Lebensvorsprung wirken wieder mehr, dafuer etwas weniger
  // Grundleben, damit gleich schnell gefallen wird. Messhebel `window.__arena.tdmAnteile("an"|"aus"|{stand,standVorsprung,deckung}|null)`.
  const TDM_ANTEILE=Object.freeze({stand:70, standVorsprung:0.4, wuchtVorsprung:1.3, deckung:3.5});
  let TDM_ANTEILE_EXPLIZIT=null;
  function tdmFaelltWerte(){
    if(TDM_ANTEILE_EXPLIZIT&&typeof TDM_ANTEILE_EXPLIZIT==="object")return Object.assign({},TDM_ANTEILE,TDM_ANTEILE_EXPLIZIT);
    return tdmRegelAn(TDM_ANTEILE_EXPLIZIT,"tdmAnteile")?TDM_ANTEILE:TDM_FAELLT;
  }
  function tdmFaelltParameter(P){
    if(!tdmFaelltAktiv())return P;
    const Q=JSON.parse(JSON.stringify(P)), V=tdmFaelltWerte();
    Q.stand=V.stand; Q.hebel.deckung=V.deckung; Q.standVorsprung=V.standVorsprung; Q.wuchtVorsprung=V.wuchtVorsprung;
    return Q;
  }
  const tdmVorsprung=(k,faktor)=>faktor!=null&&k>0?k*faktor:k;
  // SAMMELN: liegt die Seite in Unterzahl oder klar hinten, wartet ein Zurueckgekehrter vor dem eigenen Tor auf Mitspieler, die in Kuerze
  // zurueckkommen, und geht mit ihnen gemeinsam vor. Hoechstens `maxTakte`, nie in die letzten 30 Sekunden hinein. Wer sammelt, ist noch nicht im
  // Kampf (schlaegt nicht und ist kein Ziel); ebenso ist der frisch Zurueckgekehrte unter Schutz kein Ziel: am Tor wird niemand abgefangen.
  const TDM_SAMMELN=Object.freeze({maxTakte:4, genug:3, rueckstand:3, vor:85, spreiz:46, stille:5});
  function tdmSamTakt(kaempfer,t,Q,punkte,ereignisse,N){
    const zu=t>Q.rueckLetzt;
    for(let s=0;s<N;s++){
      const eigene=kaempfer.filter(k=>k.side===s);
      const neu=eigene.filter(k=>!k.raus&&!k.sam&&k.geboren===t&&k.zurueck===t);
      const unterwegs=(bis)=>eigene.some(k=>k.raus&&!k.strafe&&k.rueckTakt!=null&&k.rueckTakt>t&&k.rueckTakt<=Math.min(bis,Q.rueckLetzt));
      if(neu.length&&!zu){
        const vorn=eigene.filter(k=>!k.raus&&!k.sam&&!neu.includes(k)).length;
        const gegner=kaempfer.filter(k=>k.side!==s&&!k.raus&&!k.sam).length;
        const hinten=Math.max(...punkte.filter((_,i)=>i!==s))-punkte[s]>=TDM_SAMMELN.rueckstand;
        const wartende=eigene.filter(k=>k.sam);
        const seit=wartende.length?Math.min(...wartende.map(k=>k.sam.seit)):t;
        if((vorn<gegner||hinten)&&(wartende.length||unterwegs(seit+TDM_SAMMELN.maxTakte)))for(const k of neu){ k.sam={seit:t}; ereignisse.push({typ:"sammeln", wer:k.idx, x:k.x, y:k.y}); }
      }
      const gruppe=eigene.filter(k=>k.sam&&!k.raus);
      if(!gruppe.length)continue;
      const seit=Math.min(...gruppe.map(k=>k.sam.seit));
      if(zu||gruppe.length>=TDM_SAMMELN.genug||t-seit>=TDM_SAMMELN.maxTakte||!unterwegs(seit+TDM_SAMMELN.maxTakte)){
        for(const k of gruppe)k.sam=null;
        if(gruppe.length>=2)ereignisse.push({typ:"sturm", side:s, wer:gruppe[0].idx, n:gruppe.length, alle:gruppe.map(k=>k.idx)});
      }
    }
  }
  // Lenkt jeden Angriff auf eine wartende oder frisch zurueckgekehrte Figur auf den naechsten anderen Gegner um (ohne einen: kein Angriff).
  function tdmSamZiele(angriffe,kaempfer){
    for(let i=angriffe.length-1;i>=0;i--){
      const x=angriffe[i]; if(!(x.ziel.sam||x.ziel.schutz))continue;
      const frei=kaempfer.filter(B=>!B.raus&&B.side!==x.A.side&&!B.sam&&!B.schutz).sort((p,q)=>kzwDist(p,x.A)-kzwDist(q,x.A)||p.kzwI-q.kzwI)[0];
      if(!frei){ angriffe.splice(i,1); continue; }
      x.ziel=frei; x.schwach=false; delete x.einsatz; delete x.grund;
    }
  }
  // Der Weg zum Sammelplatz (nach den Laufwegen des Taktes): vor dem eigenen Tor, untereinander gefaechert.
  function tdmSamBewegen(kaempfer,N,F){
    for(let s=0;s<N;s++){
      const gruppe=kaempfer.filter(k=>k.side===s&&k.sam&&!k.raus);
      gruppe.forEach((k,i)=>{
        const zx=k.tor.x+(s%2===0?1:-1)*TDM_SAMMELN.vor, zy=kzwKlemme(F.mitteY+(i-(gruppe.length-1)/2)*TDM_SAMMELN.spreiz,F.y0,F.y1);
        const dx=zx-k.x, dy=zy-k.y, d=Math.hypot(dx,dy), f=d>KZW.tdm.schritt?KZW.tdm.schritt/d:1;
        k.x+=dx*f; k.y+=dy*f; k.kzwZiel=null;
      });
    }
  }

  // KEIN STILLSTAND: faellt `stille` Takte lang kein Treffer (gegenseitiges Zurueckweichen: Beschuetzer bleiben bei ihren Schuetzen, Schuetzen hinter
  // den Beschuetzern), geht jeder Angreifer geradewegs auf sein Ziel zu, bis wieder getroffen wird. `alt` = Orte vom Taktbeginn.
  function tdmSamDrang(angriffe,alt){
    for(const x of angriffe){
      const A=x.A; if(x.heilen||x.reicht)continue;
      const a=alt.get(A), z=x.ziel, reich=kzwKoerperArt(A)==="fern"?KZW_KOERPER.fern.reich:KZW_KOERPER.flaeche.nahMax;
      const dx=z.x-a.x, dy=z.y-a.y, d=Math.hypot(dx,dy)||1, weg=Math.min(KZW.tdm.schritt,Math.max(0,d-reich*0.8));
      A.x=Math.round((a.x+dx/d*weg)*10)/10; A.y=Math.round((a.y+dy/d*weg)*10)/10;
      delete x.schutz; delete x.bez; x.linie=false; x.reicht=kzwDist(A,z)<=reich;
    }
  }

  // <hash-aus> SAMMELN IM BILD (reine Anzeige): Bodenring um die Wartenden, beim Aufbruch ein Ring unter jedem, der mitgeht. Immer hoechstens EINE Beschriftung
  // fuer den Aufbruch ("ZUSAMMEN REIN!") oder die Wartenden ("SAMMELN n"), in der Farbe des eigenen Teams. Die Kamera dazu steckt in 82-09.
  const TDM_STURM_SEK=2.8;   // Zuschauersekunden: so lange stehen Ringe und Ruf nach dem Aufbruch
  function tdmSamAnzeige(e,still){
    if(still||e.typ!=="sturm")return;
    const verein=VEREIN[e.side]?VEREIN[e.side].name:"Eine Seite";
    feedEreignis(e.side,verein+" hat sich gesammelt und geht zu "+e.n+" gemeinsam vor.");
  }
  function tdmSamSchild(cx,y,txt,farbe,groesse){
    ctx.font="800 "+groesse+"px 'Barlow Condensed',sans-serif"; ctx.textAlign="center"; ctx.textBaseline="middle";
    const w=ctx.measureText(txt).width+18, h=groesse+8;
    ctx.fillStyle="rgba(10,13,19,.92)"; ctx.fillRect(cx-w/2,y-h/2,w,h);
    ctx.lineWidth=2; ctx.strokeStyle=farbe; ctx.strokeRect(cx-w/2,y-h/2,w,h);
    ctx.fillStyle=farbe; ctx.fillText(txt,cx,y+1);
  }
  // Was in diesem Bild zu zeigen ist: der juengste noch sichtbare Aufbruch (mit seinem Alter 0..1) und die Wartenden je Seite.
  function tdmSamStand(R){
    const D=tdmTaktSek(R), tl=t-(R.tStart||0)-TDM_REPLAY_ANMARSCH; if(tl<0)return null;
    const takte=R.g.gefecht.takte, takt=Math.min(takte.length,1+Math.floor(tl/D)), tk=takte[takt-1]; if(!tk)return null;
    const fenster=TDM_STURM_SEK/Math.max(0.01,zeitFaktor());
    let sturm=null, alter=0;
    for(let i=takt-1;i>=0&&!sturm&&tl-i*D-0.02*D<=fenster;i--){
      sturm=takte[i].ereignisse.find(e=>e.typ==="sturm"&&tl>=i*D+0.02*D)||null;
      if(sturm)alter=(tl-i*D-0.02*D)/fenster;
    }
    const wartend=[0,1].map(s=>U.map((u,i)=>i).filter(i=>U[i].side===s&&!U[i].down&&tk.k[i]&&tk.k[i].sm));
    return {sturm,alter,wartend};
  }
  // NUR BILD: wer gemeinsam wartet oder losgeht, wird quer zum Blick aufgefaechert, damit keiner den anderen verdeckt. Die Rechnung bleibt, wo sie ist;
  // gegen Ende des Rufs laeuft der Versatz aus. Ergebnis je Figur (Objekt aus U) -> Bildpunkte waagerecht.
  function tdmSamVersatz(kr){
    const m=new Map(), R=tdmReplay; if(!kr||!R||!R.respawn||!tdmReplayAktiv())return m;
    const z=tdmSamStand(R); if(!z)return m;
    const faecher=(leute,f)=>{
      const l=leute.map(i=>U[i]).filter(u=>u&&!u.down).map(u=>({u,x:kernPunkt(kr,u.x,u.y)[0]})).sort((a,b)=>a.x-b.x); if(l.length<2)return;
      const mitte=l.reduce((a,o)=>a+o.x,0)/l.length, abstand=kr.ringRx*3.2;
      l.forEach((o,i)=>m.set(o.u,(mitte+(i-(l.length-1)/2)*abstand-o.x)*f));
    };
    for(const l of z.wartend)faecher(l,1);
    if(z.sturm&&z.sturm.alle)faecher(z.sturm.alle,Math.max(0,Math.min(1,(1-z.alter)/0.4)));
    return m;
  }
  function zeichneTdmSammeln(R,pkt){
    const z=tdmSamStand(R); if(!z)return;
    const kr=kernAktuell, versatz=tdmSamVersatz(kr), sturm=z.sturm;
    const ort=(u)=>{ const p=pkt(u.x,u.y); return [p[0]+(versatz.get(u)||0),p[1]]; };
    const hoch=kr&&kr.ringRx?kr.ringRx*7:100;   // das Schild steht ueber den Koepfen
    ctx.save();
    for(let s=0;s<2;s++){
      const orte=z.wartend[s].map(i=>ort(U[i]));
      if(!orte.length)continue;
      const cx=orte.reduce((a,p)=>a+p[0],0)/orte.length, cy=orte.reduce((a,p)=>a+p[1],0)/orte.length;
      const rx=Math.max(34,...orte.map(p=>Math.abs(p[0]-cx)+30)), ry=Math.max(16,...orte.map(p=>Math.abs(p[1]-cy)+14));
      ctx.setLineDash([8,6]); ctx.lineWidth=3; ctx.strokeStyle=kampfSeitenFarbe(s); ctx.lineDashOffset=-jetztMs()/60;
      ctx.beginPath(); ctx.ellipse(cx,cy,rx,ry,0,0,Math.PI*2); ctx.stroke(); ctx.setLineDash([]);
      if(!sturm)tdmSamSchild(cx,Math.min(...orte.map(p=>p[1]))-hoch,"SAMMELN "+orte.length,kampfSeitenFarbe(s),15);
    }
    if(sturm&&sturm.alle){
      const orte=sturm.alle.map(i=>U[i]).filter(u=>u&&!u.down).map(ort);
      if(orte.length){
        const farbe=kampfSeitenFarbe(sturm.side), rx=kr&&kr.ringRx?kr.ringRx*1.5:24, ry=kr&&kr.ringRy?kr.ringRy*1.5:11;
        for(const p of orte){ ctx.lineWidth=7; ctx.strokeStyle="rgba(8,10,14,.8)"; ctx.beginPath(); ctx.ellipse(p[0],p[1],rx,ry,0,0,Math.PI*2); ctx.stroke(); ctx.lineWidth=4; ctx.strokeStyle=farbe; ctx.stroke(); }
        const cx=orte.reduce((a,p)=>a+p[0],0)/orte.length;
        tdmSamSchild(cx,Math.min(...orte.map(p=>p[1]))-hoch,"ZUSAMMEN REIN!",farbe,22);
      }
    }
    ctx.restore();
  }
  // </hash-aus>
