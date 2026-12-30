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
  function tdmFaelltParameter(P){
    if(!tdmFaelltAktiv())return P;
    const Q=JSON.parse(JSON.stringify(P));
    Q.stand=TDM_FAELLT.stand; Q.hebel.deckung=TDM_FAELLT.deckung; Q.standVorsprung=TDM_FAELLT.standVorsprung; Q.wuchtVorsprung=TDM_FAELLT.wuchtVorsprung;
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
        if(gruppe.length>=2)ereignisse.push({typ:"sturm", side:s, wer:gruppe[0].idx, n:gruppe.length});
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

  // <hash-aus> SAMMELN IM BILD (reine Anzeige): Ruf an der Figur, Bodenring um die Wartenden und ihr gemeinsamer Aufbruch.
  function tdmSamAnzeige(e,still){
    if(still)return;
    const Z=U[e.wer]; if(!Z)return;
    if(e.typ==="sammeln"){ schwebe({x:Z.x,y:Z.y-42,txt:"Sammeln!",life:1.3,crit:true}); return; }
    const verein=VEREIN[e.side]?VEREIN[e.side].name:"Eine Seite";
    schwebe({x:Z.x,y:Z.y-42,txt:"Zusammen rein!",life:1.4,crit:true});
    feedEreignis(e.side,verein+" hat sich gesammelt und geht zu "+e.n+" gemeinsam vor.");
  }
  // Die Wartenden des gezeigten Taktes: ein gemeinsamer Ring am Boden je Seite, beschriftet "SAMMELN n".
  function zeichneTdmSammeln(R,pkt){
    const D=tdmTaktSek(R), tl=t-(R.tStart||0)-TDM_REPLAY_ANMARSCH; if(tl<0)return;
    const takt=Math.min(R.g.gefecht.takte.length,1+Math.floor(tl/D)), tk=R.g.gefecht.takte[takt-1]; if(!tk)return;
    for(let s=0;s<2;s++){
      const orte=[]; U.forEach((u,i)=>{ if(u.side===s&&!u.down&&tk.k[i]&&tk.k[i].sm)orte.push(pkt(u.x,u.y)); });
      if(!orte.length)continue;
      const cx=orte.reduce((a,p)=>a+p[0],0)/orte.length, cy=orte.reduce((a,p)=>a+p[1],0)/orte.length;
      const rx=Math.max(34,...orte.map(p=>Math.abs(p[0]-cx)+30)), ry=Math.max(16,...orte.map(p=>Math.abs(p[1]-cy)+14));
      ctx.save(); ctx.setLineDash([8,6]); ctx.lineWidth=3; ctx.strokeStyle=kampfSeitenFarbe(s); ctx.lineDashOffset=-jetztMs()/60;
      ctx.beginPath(); ctx.ellipse(cx,cy,rx,ry,0,0,Math.PI*2); ctx.stroke(); ctx.setLineDash([]);
      const txt="SAMMELN "+orte.length; ctx.font="800 15px 'Barlow Condensed',sans-serif"; ctx.textAlign="center"; ctx.textBaseline="middle";
      const w=ctx.measureText(txt).width+16, y=cy+ry+12;
      ctx.fillStyle="rgba(10,13,19,.9)"; ctx.fillRect(cx-w/2,y-10,w,20); ctx.fillStyle="#f6e08a"; ctx.fillText(txt,cx,y+1); ctx.restore();
    }
  }
  // </hash-aus>
