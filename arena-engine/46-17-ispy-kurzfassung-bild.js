  // <hash-aus> I-SPY KURZFASSUNG BILD (27.12.): der Adapter fuer den gemeinsamen Abspieler (65-07) -- Uhr, Proben, Kamera auf Akteur und Ziel,
  // Stand-Tafel nach dem Schnitt. Reine Anzeige: liest nur, was die Halle (46-15) und das Drehbuch (46-16) schon haben.
  const kfiSt={kam:null, uz:0, acc:0};
  // In der Kurzfassung? (try: die Halle kann gezeichnet werden, bevor der Abspieler aufgesetzt ist)
  function kfiFilmLaeuft(){ try{ return disc==="i-spy"&&kfaLaeuft(); }catch(e){ return false; } }

  // Kamera: Rechteck um die Figuren des Fokus und ihre Faecher, in den freien Teil der Leinwand (ohne Anzeigetafel und Gespraech), weich nachgefuehrt.
  // Liefert wie isiZoom() {z,x,y}.
  function kfiKamera(liste,orte){
    const sz=kfaSzene(), rel=kfaRel(), rand=kfaRand();
    const oben=rand.oben+4, unten=H-rand.unten-4, hoch=Math.max(120,unten-oben), mitteY=(oben+unten)/2;
    const F=sz.fokus&&(sz.fokus.find(f=>rel>=f.ab&&rel<f.bis)||sz.fokus.find(f=>f.ab>rel)||sz.fokus[sz.fokus.length-1]);
    const punkte=[];
    if(F&&!sz.weit)for(const id of F.ids){
      const o=liste.find(q=>q.u.id===id); if(!o)continue;
      punkte.push([o.x,o.y-78],[o.x,o.y+30]);
      if(o.s.idx!=null&&orte.has(o.s.idx)){ const p=isiFach(orte.get(o.s.idx),o.u.side); punkte.push([p.x,p.y-56],[p.x,p.y+34]); }
    }
    let ziel;
    if(punkte.length){
      const xs=punkte.map(p=>p[0]), ys=punkte.map(p=>p[1]), x0=Math.min(...xs), x1=Math.max(...xs), y0=Math.min(...ys), y1=Math.max(...ys);
      const z=Math.max(1,Math.min(1.85,(W-40)/(x1-x0+300),hoch/(y1-y0+70)));
      ziel={z, cx:(x0+x1)/2, cy:(y0+y1)/2};
    } else {
      // Ganze Halle: alles zwischen dem Kopf der obersten Figur und dem unteren Rand der Faecher
      const z=Math.max(0.86,Math.min(1.1,hoch/330));
      ziel={z, cx:W/2, cy:278};
    }
    const clk=isiUhr(), dtv=Math.max(0,(clk-kfiSt.uz)*zeitFaktor()); kfiSt.uz=clk;
    let k=kfiSt.kam;
    if(!k)k=kfiSt.kam={z:ziel.z, cx:ziel.cx, cy:ziel.cy};
    else { const a=1-Math.exp(-dtv/0.4); k.z+=(ziel.z-k.z)*a; k.cx+=(ziel.cx-k.cx)*a; k.cy+=(ziel.cy-k.cy)*a; }
    const z=k.z;
    const x=Math.max(W/2/z,Math.min(W-W/2/z,k.cx)), xf=z<1?W/2:x;
    // Bildpunkt der Ziel-Mitte = Mitte des freien Bereichs; die Halle soll den freien Bereich fuellen (oben/unten nicht leer)
    let y=k.cy-(mitteY-H/2)/z;
    const min=(H/2-oben)/z, max=H-(unten-H/2)/z;
    y=min<=max?Math.max(min,Math.min(max,y)):(min+max)/2;
    return {z, x:xf, y};
  }

  function kfiBilderFertig(){
    isiBilderStart();
    return ISI_NAMEN.every(n=>{ const im=isi.bilder[n]; return !!im&&im.complete; });
  }
  // Ein Tick der sichtbaren Halle: die Figuren laufen wie im Mitschnitt, auch waehrend eines Schnitts
  function kfiStandTick(){
    const art=BB();
    if(TEILNEHMER.length)isiFigurenStand(art,isiOrte(art));
  }
  function kfiTafelHtml(sz){
    const T=sz.tafel||{}, f=ispyFuehrung()||{heim:0,gast:0};
    const k=(s)=>(VEREIN[s]&&(VEREIN[s].kurz||VEREIN[s].name))||(s?"Gast":"Heim"), esc=(t)=>lsEsc(t==null?"":String(t));
    const kopf=T.hallen>1?"Halle "+T.halle+" · Zug "+T.zug+" von "+T.zuege:"Zug "+T.zug+" von "+T.zuege;
    const d=Math.abs(f.heim-f.gast), v=f.heim>=f.gast?0:1;
    const vorn=d===0?"Gleichstand":"Vorn: <b>"+esc(k(v))+"</b>, "+d+" Punkte vor <b>"+esc(k(1-v))+"</b>";
    const seit=(T.seit||[]).join(" · ");
    return "<div class=\"z1\"><span class=\"uhr\">"+esc(kopf)+"</span><span class=\"st\">"+esc(k(0)+" "+f.heim+" : "+f.gast+" "+k(1))+"</span></div>"
      +"<div class=\"z2\">"+vorn+"</div>"+(seit?"<div class=\"z3\">Seitdem: "+esc(seit)+"</div>":"");
  }
  function kfiAdapter(){
    return {
      disc:"i-spy",
      da:()=>ispyIsoAktiv()&&typeof kfiMitschnitt==="function"&&typeof kfiDrehbuch==="function",
      mitschnitt:(saat)=>kfiMitschnitt(saat), drehbuch:(m)=>kfiDrehbuch(m),
      gespraech:(d,m,w)=>typeof kiGespraech==="function"?kiGespraech(d,m,w):null,
      zeit:()=>buehneT,
      tick:()=>{ kfiStandTick(); updateHudBuehne(); },
      // Nach der letzten Enthuellung laeuft die Halle weiter, bis der letzte Zug im Bild zu Ende ist
      nachTick:(dt)=>{
        let n=0; kfiSt.acc+=dt;
        while(kfiSt.acc>=1/60){ kfiSt.acc-=1/60; anzeigeSechzigstel(zeitFaktor()); stepFloats(); kfiStandTick(); n++; }
        updateHudBuehne(); return n;
      },
      nachMin:ispyVizZyklus(BB())*zeitFaktor()+0.6, nachMax:Math.max(ispyVizZyklus(BB())*zeitFaktor()+3.4,12), haeltEndstand:true,
      probe:(q)=>{ const f=ispyFuehrung()||{heim:0,gast:0}; return q.seiten[0]!==f.heim||q.seiten[1]!==f.gast?"Spielstand bei "+Math.round(q.t*10)/10+" s weicht ab":null; },
      abweichung:()=>null,
      aufraeumen:()=>{ floats.length=0; EFFEKTE=[]; calloutAus(); hudEinblenderWeg(); isi.kam=null; kfiSt.kam=null; kfiSt.uz=isiUhr(); },
      frei:()=>{},
      tafelHtml:(sz)=>kfiTafelHtml(sz),
      bilder:()=>kfiBilderFertig()
    };
  }
  // </hash-aus>
