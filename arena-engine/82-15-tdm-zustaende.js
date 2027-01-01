  // <hash-aus> ZUSTANDS-ICONS (31.12., Chris: "so kleine Icons, die eindeutig sagen, was ist"): reine Anzeige, kein rr(), nichts davon rechnet.
  // EINE Meldestelle fuer alle Quellen (heutige Kampfereignisse, spaeter das Skill-System): `zustandMelden(figur, art, dauerSek)` sagt
  // Zustand, Figur und Dauer (Sekunden der Zuschauer-Uhr, null = bis `zustandLoeschen`). Icons ueber der Figur (hier) und im Charakterfeld
  // (ArenaHudZustaende.tsx) lesen beide `zustaendeVon`. Bilder: /ui/zustand/<art>.svg. Reihenfolge der Tabelle = Vorrang, wenn mehr als drei.
  const TDM_ZUSTAND=Object.freeze({
    betaeubt:Object.freeze({name:"Betäubt", farbe:"#ffe25c", text:"verliert die nächste Aktion"}),
    eingefroren:Object.freeze({name:"Eingefroren", farbe:"#a8ecff", text:"steckt im Eis"}),
    gefesselt:Object.freeze({name:"Gefesselt", farbe:"#d3dbe8", text:"kann nicht weg"}),
    brennt:Object.freeze({name:"Brennt", farbe:"#ff8a3c", text:"steht in Flammen"}),
    vergiftet:Object.freeze({name:"Vergiftet", farbe:"#9be15a", text:"Gift wirkt"}),
    verlangsamt:Object.freeze({name:"Verlangsamt", farbe:"#e2b877", text:"bewegt sich langsamer"}),
    geschwaecht:Object.freeze({name:"Geschwächt", farbe:"#c9a2ff", text:"schlägt und läuft schwächer"}),
    geschuetzt:Object.freeze({name:"Geschützt", farbe:"#7fb4ff", text:"ein Schild hält Schaden ab"}),
    gestaerkt:Object.freeze({name:"Gestärkt", farbe:"#ffb43a", text:"kämpft stärker"}),
    geheilt:Object.freeze({name:"Geheilt", farbe:"#5fe08f", text:"hat gerade Leben zurückbekommen"}),
  });
  const TDM_ZUSTAND_MAX=3;
  const tdmZustaende=new WeakMap();   // Figur (Anzeigeobjekt) -> Map art -> {ab, bis (Spielzeit t | null), text}
  const tdmZustandBilder=new Map();
  const tdmZustandFigur=(f)=>typeof f==="number"?U[f]:f;
  function zustandMelden(figur,art,dauerSek,text){
    const u=tdmZustandFigur(figur); if(!u||!TDM_ZUSTAND[art]||u.down)return false;
    let m=tdmZustaende.get(u); if(!m)tdmZustaende.set(u,m=new Map());
    const alt=m.get(art);
    m.set(art,{ab:alt&&(alt.bis==null||alt.bis>t)&&dauerSek==null?alt.ab:t, bis:dauerSek==null?null:t+dauerSek/zeitFaktor(), text:text||TDM_ZUSTAND[art].text});
    return true;
  }
  function zustandLoeschen(figur,art){ const u=tdmZustandFigur(figur), m=u&&tdmZustaende.get(u); if(!m)return; if(art)m.delete(art); else tdmZustaende.delete(u); }
  // Was JETZT an der Figur wirkt, nach Vorrang: {art, name, farbe, text, anteil (Restzeit 1..0, null = ohne Ende), restSek}.
  function zustaendeVon(figur){
    const u=tdmZustandFigur(figur); if(!u)return [];
    if(u.down){ tdmZustaende.delete(u); return []; }   // wer liegt, traegt keinen Zustand (auch nach der Rueckkehr nicht)
    const m=tdmZustaende.get(u);
    const aus=[];
    for(const art in TDM_ZUSTAND){
      let e=m&&m.get(art);
      if(e&&(e.ab>t+0.01||(e.bis!=null&&e.bis<=t))){ m.delete(art); e=null; }   // abgelaufen oder die Uhr wurde zurueckgesetzt
      // Schutz nach der Rueckkehr: steht schon an der Figur (`invuln` = Ablaufzeit), braucht keine Meldung.
      if(!e&&art==="geschuetzt"&&tdmReplay&&tdmReplay.respawn&&u.invuln>t){
        const D=tdmReplay.respawn.schutz*tdmReplay.respawn.taktSek; e={ab:u.invuln-D, bis:u.invuln, text:"gerade zurück: teilt nichts aus, nimmt nichts an"};
      }
      if(!e)continue;
      const d=TDM_ZUSTAND[art];
      aus.push({art, name:d.name, farbe:d.farbe, text:e.text||d.text,
        anteil:e.bis==null?null:Math.round(Math.max(0,Math.min(1,(e.bis-t)/Math.max(0.001,e.bis-e.ab)))*40)/40,
        restSek:e.bis==null?null:Math.max(1,Math.ceil((e.bis-t)*zeitFaktor()))});
    }
    return aus;
  }
  function tdmZustandBild(art){
    let im=tdmZustandBilder.get(art);
    if(!im){ im=new Image(); im.src="/ui/zustand/"+art+".svg"; tdmZustandBilder.set(art,im); }
    return im.complete&&im.naturalWidth>0?im:null;
  }
  // Ein Plaettchen: dunkle Scheibe, ablaufender Rand in der Zustandsfarbe, Symbol (Form allein unterscheidet, Farbe hilft nur).
  function tdmZustandMarke(z,cx,cy,r){
    ctx.fillStyle="#0b101b"; ctx.beginPath(); ctx.arc(cx,cy,r+1,0,6.283); ctx.fill();
    ctx.lineWidth=Math.max(2,r*0.2); ctx.lineCap="butt";
    ctx.strokeStyle="#2a3346"; ctx.beginPath(); ctx.arc(cx,cy,r-0.5,0,6.283); ctx.stroke();
    ctx.strokeStyle=z.farbe; ctx.beginPath(); ctx.arc(cx,cy,r-0.5,-1.5708,-1.5708+6.283*(z.anteil==null?1:z.anteil)); ctx.stroke();
    const im=tdmZustandBild(z.art), s=r*1.42; if(im)ctx.drawImage(im,cx-s/2,cy-s/2,s,s);
  }
  // Name beim Drueberfahren: ein Zuhoerer an der Leinwand, die Felder kommen aus dem letzten Bild.
  const tdmZustandFelder=[];
  let tdmZustandHoert=false;
  function tdmZustandHover(){
    if(tdmZustandHoert)return; tdmZustandHoert=true;
    cv.addEventListener("mousemove",(ev)=>{
      const b=cv.getBoundingClientRect(), x=(ev.clientX-b.left)*W/b.width, y=(ev.clientY-b.top)*H/b.height;
      const f=tdmZustandFelder.find(q=>Math.hypot(q.x-x,q.y-y)<=q.r), titel=f?f.titel:"";
      if(cv.title!==titel)cv.title=titel;
    });
  }
  // Reihe ueber dem Kopf jeder stehenden Figur (liste = {u,x,y} wie die Lebensbalken), hoechstens drei, der Rest als "+1".
  function tdmZustandZeichnen(liste,kr,duell){
    const k=kr?Math.max(1,Math.min(1.25,kr.fig||1)):1, r=Math.round(10*k);
    tdmZustandFelder.length=0; tdmZustandHover();
    ctx.save(); ctx.globalAlpha=1; ctx.textAlign="center"; ctx.textBaseline="middle";
    for(const {u,x,y} of liste){
      const alle=zustaendeVon(u); if(!alle.length)continue;
      // Die Icons blenden mit ihrer Figur: in der Duellsicht treten alle ausser dem Paar zurueck, und am oberen Rand laeuft das Bild weich in den unscharfen Hintergrund.
      const hinten=duell&&u!==duell.a&&u!==duell.z;
      const zeigen=alle.slice(0,TDM_ZUSTAND_MAX), mehr=alle.length-zeigen.length, schritt=2*r+3;
      const n=zeigen.length+(mehr?1:0), x0=x-(n-1)*schritt/2, cy=y-(kr?44*kr.fig:44)-r;
      ctx.globalAlpha=(hinten?0.45:1)*Math.max(0.25,Math.min(1,(cy-r)/48));
      zeigen.forEach((z,i)=>{ const cx=x0+i*schritt; tdmZustandMarke(z,cx,cy,r); tdmZustandFelder.push({x:cx,y:cy,r:r+2,titel:z.name+": "+z.text+(z.restSek==null?"":" (noch "+z.restSek+" s)")}); });
      if(mehr){
        const cx=x0+zeigen.length*schritt;
        ctx.fillStyle="#0b101b"; ctx.beginPath(); ctx.arc(cx,cy,r+1,0,6.283); ctx.fill();
        ctx.fillStyle="#f4efe2"; ctx.font="700 "+Math.round(r*1.2)+"px 'Barlow Condensed',sans-serif"; ctx.fillText("+"+mehr,cx,cy+1);
      }
    }
    ctx.restore();
  }
  function sondenTdmZustaende(){ return {
    // Vorfuehren und Sichtpruefung (reine Anzeige): `kampfZustand(nummer, art, dauerSek)`; `kampfZustandStand()` liest, was gerade angezeigt wird.
    kampfZustand:(figur,art,dauerSek,text)=>zustandMelden(figur,art,dauerSek,text),
    kampfZustandStand:()=>U.map((u,i)=>({i, n:u.n, seite:u.side, raus:!!u.down, zustaende:zustaendeVon(u)})),
  }; }
  // </hash-aus>
