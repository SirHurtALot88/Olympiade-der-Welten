  // <hash-aus> CLIMBING GESPRAECH (26.12., docs/regeln/kommentar-gespraech.md): Saetze zum Bild an der Wand und das "Blatt", das je Szene Momente
  // und Stand aus Drehbuch (65-06) und stummem Mitschnitt liest. Den Ablauf plant der Kern (70-04). Nur Text, reine Anzeige, ohne Zufall.
  // KG-REIN-ANFANG (tests/climbing-gespraech.test.ts loest diesen Block heraus)
  // Bilder an der Wand. rolle: g/v = Gorraks/Vex' Wahl ist {a}, gb/vb = ist {b}; ohne rolle fuer alle.
  const KG_WORTE={beim:"Beim Klettern", ziel:"Buzzer", einheit:["ein Meter","Meter"]};
  const KG_BILD={
    vorschau:[{z:["G:Canyon, Eisfall, Halle! Dann der Buzzer!"]},{z:["V:Drei Wände. Wer zuerst drückt, gewinnt."]}],
    dach:[{z:["G:Jetzt kommt das Dach! Reine Armkraft!"]},{z:["V:Das Dach. Ab hier hängt man nur noch."]}],
    eisdach:[{z:["G:Jetzt das Eisdach! Das ist glatt!"]},{z:["V:Eis über dem Kopf. Ungemütlich."]}],
    rotewand:[{z:["G:Die rote Wand! Jetzt zählt nur Tempo!","V:Vorsprung: {vorn}. {urteil}"]},{z:["G:Da ist die Speed-Wand! Hoch jetzt!","V:{vornGross} Vorsprung. {urteil}"]}],
    sturz:[
      {rolle:"g",z:["V:{a}! Da fällt dein Einsatz, Gorrak.","G:Hoch da! Sofort weiter!"]},
      {rolle:"v",z:["G:{a}! Abgestürzt! Dein Einsatz, Vex!","V:Ich habe es gesehen. Leider."]},
      {z:["G:{a}! Abgestürzt! Das kostet Zeit!","V:Und ein gutes Stück Höhe."]},
      {z:["G:{a}! Das Dach wirft einen ab!","V:Verständlich. Es wird ständig angefasst."]}],
    sturz_auch:[{z:["G:{a}! Auch gefallen! Dasselbe Dach!","V:Zwei Stürze. Das Dach liegt vorn."]}],
    sturz_wieder:[{z:["G:{a}! Schon wieder gefallen!","V:Sturz Nummer {n}. Ich zähle mit."]}],
    rutsch:[{z:["G:{a}! An der Kante abgerutscht!","V:Kurz vor oben. Das ist bitter."]}],
    rutsch_nach_sturz:[{z:["G:{a}! Und jetzt noch abgerutscht!","V:Erst das Dach, dann die Kante."]}],
    wackel:[
      {rolle:"g",z:["V:{a}! Dein Einsatz schwankt, Gorrak.","G:Festhalten! Schritt für Schritt!"]},
      {rolle:"v",z:["G:{a}! Da schwankt dein Einsatz!","V:Nur die Brücke. Hoffe ich."]},
      {z:["G:{a}! Die Hängebrücke schwankt!","V:Wer hat diese Brücke geprüft?"]},
      {z:["V:{a}! Auf der Brücke wird es wacklig.","G:Festhalten! Weiter! Nicht stehen bleiben!"]}],
    rangel:[
      {rolle:"gb",z:["V:{b}! Zur Seite geschoben. Dein Einsatz.","G:Das war ein Foul!"]},
      {rolle:"vb",z:["G:{b}! Zur Seite geschoben! Ha!","V:Das Gesicht merke ich mir."]},
      {z:["G:{a}! Schiebt sich einfach vorbei!","V:{b}! Der Griff ist jetzt besetzt."]},
      {z:["V:{a}! Setzt den Ellbogen ein.","G:Kein Foul! Das ist Handwerk!"]}],
    ueberholt:[
      {rolle:"gb",z:["V:{b}! Dein Einsatz wurde überholt.","G:Den Platz holen wir zurück!"]},
      {rolle:"vb",z:["G:{b}! Überholt! Ha!","V:Das war Höflichkeit."]},
      {z:["G:{a}! Vorbeigezogen!","V:{b}! Da fehlt jetzt ein Platz."]}],
    lippe:[{z:["G:{a}! Über die Kante! Dach geschafft!","V:Das war der schwerste Teil hier."]}],
    fehlgriff:[{z:["G:{a}! Danebengegriffen!","V:Das kostet wertvolle Sekunden."]}],
    umplan:[{z:["V:{a}! Sucht sich einen anderen Weg.","G:Hauptsache nach oben!"]}],
    zieht:[{z:["G:{a}! Zieht am Seil! Hoch damit!","V:{b}! Ohne Hilfe wäre hier Schluss."]}],
    schiebt:[{z:["G:{a}! Schiebt von unten nach!","V:{b}! Das nennt man Rückenwind."]}],
    wackel_kante:[{z:["G:{a}! Wankt oben am Dachrand!","V:Nicht nach unten sehen. Zu spät."]}],
    gleichauf:[{z:["G:{f}! {g}! Fast gleiche Höhe!","V:Kaum ein Meter dazwischen. Ich bleibe ruhig."]}],
    rueckstand:[{z:["G:{a}! {vorn} Rückstand!","V:Das holt man auf. Theoretisch."]},{z:["V:{a}! {vorn} Rückstand.","G:Dann aber Beine in die Hand!"]}],
    kurz_vor_ziel:[{z:["G:{a}! Nur noch {rest} bis zum Buzzer!"]}],
    erster_buzzer:[
      {braucht:"steigerung",z:["G:{a}! Buzzer! Vor allen anderen!","V:Beim Klettern Platz {p1}, dann {p2}, jetzt ganz oben."]},
      {z:["G:{a}! Buzzer! Vor allen anderen!","V:{t}! Das erste Duell gewonnen."]}],
    buzzer:[{z:["G:{a}! Buzzer! Wieder jemand oben!","V:{t}! Duell gewonnen."]}],
    noch_unten:[{z:["G:{a}! Noch {rest} bis nach oben!","V:Und oben ist schon Feierabend."]},{z:["G:{a}! Noch {rest} bis nach oben!","V:Der Buzzer ist schon warm."]}],
    letzte_halle:[{z:["V:{a}! Schon in der letzten Halle.","G:Da fehlt nicht mehr viel!"]}],
    zuletzt_gestuerzt:[{z:["V:{a}! {malGross} gefallen und immer noch dran.","G:So gehört sich das!"]}],
    zuletzt:[{z:["V:{a}! Seit über {min} Minuten unterwegs.","G:Ankommen zählt auch!"]}]
  };
  // ---------------- Blatt: je Szene Momente und Stand aus Drehbuch und Mitschnitt ----------------
  const KG_WORT=["null","eins","zwei","drei","vier","fünf","sechs","sieben","acht","neun","zehn","elf","zwölf"];
  const kgWort=(n)=>KG_WORT[n]||String(n), kgGross=(s)=>s.charAt(0).toUpperCase()+s.slice(1);
  const kgMeter=(m)=>m===1?KG_WORTE.einheit[0]:(KG_WORT[m]||m)+" "+KG_WORTE.einheit[1];
  // Hoehe am Namensschild (0 bis 20 m je Gebiet) und Rest bis nach ganz oben. Aeltere Mitschnitte ohne das Feld: aus der Motor-Hoehe geschaetzt.
  const kgHoehe=(l)=>l.length>6?l[6]:Math.round(l[5]>352?10.3*(588-l[5])/236:10.3+(352-l[5])/338*9.7);
  const kgRest=(l)=>(2-l[3])*20+Math.max(0,20-kgHoehe(l));
  const kgSek=(t)=>String(Math.round(t*10)/10).replace(".",",");

  // Sichtbar wie die Kamera (kfaKamZiel): um Akteur und Ziel, waehrend der Reaktion nur um die reagierende Figur.
  function kgSicht(sz,g,ms){
    const id=(n)=>{ const u=ms.laeufer.find(x=>x.n===n); return u?u.id:null; };
    return (name,rel)=>{
      const p=g.bei(sz.von+Math.max(0,rel)/g.Z), wo=(i)=>p.l[i];
      let kern=[sz.akteur,sz.ziel].filter(Boolean).map(w=>w.id);
      if(!kern.length)kern=(sz.beteiligt||[]).slice();
      if(kern.length===2&&sz.art!=="vorstellung"){ const a=wo(kern[0]), b=wo(kern[1]); if(a&&b&&Math.hypot(a[4]-b[4],a[5]-b[5])>2000)kern=[kern[0]]; }
      const ab=sz.art==="finale"?sz.aktionRel+4:sz.reaktionRel, dauer=sz.art==="finale"?99:2;
      if(sz.reaktionAuf!=null&&rel>=ab&&rel<ab+dauer)kern=[sz.reaktionAuf];
      // Weitere Beteiligte nimmt die Kamera dazu, wenn sie nah genug sind (Ansturm auf den Buzzer)
      else if(sz.beteiligt&&sz.beteiligt.length>2){ const Q=[...new Set(kern.concat(sz.beteiligt))].map(wo).filter(Boolean).map(q=>q[4]); if(Math.max(...Q)-Math.min(...Q)<=650)kern=[...new Set(kern.concat(sz.beteiligt))]; }
      const P=kern.map(wo).filter(Boolean), l=wo(id(name));
      if(!P.length||!l||l.length<6)return true;
      return l[4]>=Math.min(...P.map(q=>q[4]))-420&&l[4]<=Math.max(...P.map(q=>q[4]))+420
        &&l[5]>=Math.min(...P.map(q=>q[5]))-260&&l[5]<=Math.max(...P.map(q=>q[5]))+260;
    };
  }

  function kgBlatt(dreh,ms,welt){
    const g=kfLage(ms), Z=g.Z, F=dreh.haupt.favorit, V=dreh.haupt.gegner, E=dreh.haupt.entscheid||null;
    const meterJe=20*(ms.proben.some(q=>Object.values(q.l).some(x=>x[3]>0))?3:1);
    const {duelle}=kfDuelle(ms), fest=kfSiegFest(ms), noetig=Math.floor(duelle.length/2)+1;
    const zielEr=ms.laeufer.filter(u=>u.ziel!=null&&u.ziel<=ms.ende+1e-6).sort((a,b)=>a.ziel-b.ziel||a.rang-b.rang);
    const lf=ms.laeufer.find(u=>u.id===F.id), lv=ms.laeufer.find(u=>u.id===V.id);
    const tz=Math.min(lf.ziel==null?Infinity:lf.ziel, lv.ziel==null?Infinity:lv.ziel, ms.ende);
    const siegerId=E&&E.sieger===-1?V.id:F.id;
    const szenen=dreh.szenen.map((sz,i)=>{
      const von=sz.von, bis=sz.bis, rel=(t)=>Math.round((t-von)*Z*100)/100, sichtbar=kgSicht(sz,g,ms), M=[];
      const art=sz.art==="vorstellung"&&i===0?"auftakt":i===dreh.szenen.length-1?"schluss":"mitte";
      const push=(o)=>M.push(o);
      const ereig=(t,a,gewicht,extra,id)=>{
        const r=rel(t); if(!a||!sichtbar(a.n,r))return false;
        push(Object.assign({art:id, rel:r, a, gewicht, quelle:"Mitschnitt: "+id+" "+a.n+" bei "+kgSek(t)+" s"},extra||{})); return true;
      };
      const E_=ms.ereignisse.filter(e=>e.t>=von-1e-6&&e.t<=bis+1e-6);
      const gs=(t,id)=>{ const l=g.bei(t).l[id]; return l?l[3]:0; };
      const gefallen=[];
      for(const e of E_){
        const a=g.wer(e.id), b=e.m>=0?g.wer(e.m):null;
        if(e.typ==="sturz"){
          const n=ms.ereignisse.filter(x=>x.typ==="sturz"&&x.id===e.id&&x.t<=e.t).length;
          const auch=gefallen.some(x=>x.id!==e.id&&x.gs===gs(e.t,e.id));
          ereig(e.t,a,70,{pech:a, w:{n:kgWort(n)}},n>=2?"sturz_wieder":auch?"sturz_auch":"sturz");
          gefallen.push({id:e.id, gs:gs(e.t,e.id)});
        } else if(e.typ==="rutsch")ereig(e.t,a,60,{pech:a},gefallen.some(x=>x.id===e.id)?"rutsch_nach_sturz":"rutsch");
        else if((e.typ==="rangel"||e.typ==="ueberholt")&&b&&a.seite!==b.seite&&kfNah(ms,e))ereig(e.t,a,e.typ==="rangel"?45:44,{b, pech:b, glueck:a},e.typ);
        else if(e.typ==="lippe"&&!ms.ereignisse.some(x=>x.typ==="rutsch"&&x.id===e.id&&x.t<=e.t&&e.t-x.t<2))ereig(e.t,a,25,null,"lippe");
        else if(e.typ==="fehlgriff")ereig(e.t,a,20,null,"fehlgriff");
        else if(e.typ==="umplan")ereig(e.t,a,18,null,"umplan");
        else if((e.typ==="zieht"||e.typ==="schiebt")&&b&&ms.modus==="team"&&kfNah(ms,e))ereig(e.t,a,22,{b},e.typ);
      }
      // Ankunft: Aufloesung der Wette vor Sieg vor Buzzer
      if(E&&E.nr===sz.nr){
        const w=g.wer(siegerId), andere=g.wer(siegerId===F.id?V.id:F.id);
        push({art:"loesung", rel:rel(tz), rolle:E.sieger===-1?"v":"g", a:w, gewicht:100, glueck:w, pech:andere, quelle:"Mitschnitt: "+w.n+" zuerst oben bei "+kgSek(tz)+" s"});
      }
      for(const u of zielEr){
        if(u.ziel<von-1e-6||u.ziel>bis+1e-6)continue;
        const a=g.wer(u.id);
        if(E&&E.nr===sz.nr&&u.id===siegerId&&Math.abs(u.ziel-tz)<1e-3)continue;
        if(fest&&u.id===fest.id&&Math.abs(u.ziel-fest.t)<1e-3)continue;
        const erster=zielEr[0].id===u.id;
        if(erster||duelle.some(d=>d.id===u.id&&d.t===u.ziel))ereig(u.ziel,a,erster?80:75,{glueck:Object.assign({erster},a), erster, team:a.seite},erster?"erster_buzzer":"buzzer");
      }
      if(fest&&fest.t>=von-1e-6&&fest.t<=bis+1e-6){
        const st=kfEntschieden(ms,fest.t), s=st[ms.sieger], n=st[1-ms.sieger], pk=welt.siegPunkte;
        const vor=kfEntschieden(ms,Math.min(...fest.ansturm.map(id=>g.L.get(id).ziel))-0.01), viele=fest.ansturm.length>=3, wende=viele&&vor[ms.sieger]<vor[1-ms.sieger];
        push({art:wende?"siegfest_wende":viele?"siegfest_ansturm":"siegfest", rel:rel(fest.t), team:ms.sieger, gewicht:90, glueck:{n:null, seite:ms.sieger}, pech:{n:null, seite:1-ms.sieger},
          w:Object.assign({s:kgGross(kgWort(s)), s2:kgWort(s), n:kgWort(n), s0:kgWort(vor[ms.sieger]), n0:kgWort(vor[1-ms.sieger]), zahlGross:kgGross(kgWort(fest.ansturm.length))},pk?{punkteGross:kgGross(pk===1?"ein Punkt":kgWort(pk)+" Punkte")}:{punkteGross:"Zwei Punkte"}),
          quelle:"Duellstand "+s+" zu "+n+", Sieg steht bei "+kgSek(fest.t)+" s"});
      }
      // Drei Ankuenfte eines Teams binnen 4 s
      for(const u of zielEr){
        if(u.ziel<von-1e-6||u.ziel>bis+1e-6)continue;
        const nah=zielEr.filter(x=>x.seite===u.seite&&x.ziel<=u.ziel&&(u.ziel-x.ziel)*Z<=4);
        if(nah.length!==3||fest&&fest.ansturm.length>=3&&fest.t>=von&&fest.t<=bis+1e-6)continue;
        const st=kfEntschieden(ms,u.ziel);
        push({art:"ansturm", rel:rel(u.ziel), team:u.seite, gewicht:72, w:{zahlGross:"Drei", s:kgGross(kgWort(st[u.seite])), n:kgWort(st[1-u.seite])}, quelle:"Drei Ankünfte in 4 s bei "+kgSek(u.ziel)+" s"});
      }
      // Proben im Fenster: Zustaende
      const P=g.P.filter(p=>p.t>=von-1e-6&&p.t<=bis+1e-6);
      const wackelt=new Set(), span={};
      const zustand=(art,key,p,gewicht,extra)=>{
        const r=rel(p.t), k=art+"|"+key, v=span[k];
        if(v&&r-v.letzte<=Z*0.3){ v.letzte=r; v.m.bis=r; return; }
        const m=Object.assign({art, von:r, bis:r, gewicht},extra); push(m); span[k]={m,letzte:r};
      };
      for(const p of P){
        const r=rel(p.t), nichtOben=(id)=>p.l[id]&&p.l[id][0]<1;
        for(const u of ms.laeufer){
          const l=p.l[u.id]; if(!l||l.length<6)continue;
          const a=g.wer(u.id), davor=g.P[g.idx(p.t)-1];
          if(l[1]==="wackel"&&!(davor&&davor.l[u.id]&&davor.l[u.id][1]==="wackel")&&!wackelt.has(u.id)&&ereig(p.t,a,40,null,l[3]===0&&l[4]<1250?"wackel_kante":"wackel"))wackelt.add(u.id);
          if(!nichtOben(u.id)||!sichtbar(a.n,r))continue;
          const quelle="Mitschnitt: "+a.n+" bei "+kgSek(p.t)+" s";
          if(l[3]===0&&l[4]>=1000&&l[4]<=1250&&l[5]>200&&l[5]<340)zustand("dach",u.id,p,8,{a, quelle});
          if(l[3]===1&&l[4]>=2680&&l[4]<=2950&&l[5]>200&&l[5]<340)zustand("eisdach",u.id,p,8,{a, quelle});
          if(l[3]===2&&l[4]>=4860&&l[4]<=4940&&l[5]>=60&&l[5]<=360){
            const gegner=p.rang.find(id=>g.L.get(id).seite!==u.seite), m=Math.round(Math.max(0,l[0]-g.anteil(p,gegner))*meterJe);
            if(gegner!==undefined&&m>0&&g.platz(p,u.id)<g.platz(p,gegner))
              zustand("rotewand",u.id+"|"+Math.floor(r/1.5),p,9,{a, einmal:"rotewand|"+u.id, w:{vorn:kgMeter(m), vornGross:kgGross(kgMeter(m)), urteil:m>=8?"Das ist bequem.":m>=3?"Das kann reichen.":"Das ist nichts."}, quelle:"Speed-Wand: "+a.n+" "+m+" m vor "+g.name(gegner)+" bei "+kgSek(p.t)+" s"});
          }
          if(l[3]===2&&sz.akteur&&sz.akteur.id===u.id){
            const rest=kgRest(l); if(rest>=2&&rest<=6)zustand("kurz_vor_ziel",u.id+"|"+rest,p,2,{a, w:{rest:kgMeter(rest)}, quelle});
          }
          if(l[3]===2&&ms.laeufer.every(x=>x.seite===u.seite||nichtOben(x.id)))zustand("letzte_halle",u.id,p,3,{a, quelle});
        }
        // Mehrere aus einem Team zusammen kurz vor dem Ziel
        if(ms.modus==="solo"&&art==="mitte")for(const s of [0,1]){
          const L=ms.laeufer.filter(u=>u.seite===s&&nichtOben(u.id)&&p.l[u.id][3]===2&&(1-p.l[u.id][0])*meterJe<=8&&sichtbar(u.n,r));
          if(L.length<3)continue;
          const st=kfEntschieden(ms,p.t), hinten=st[s]<st[1-s];
          zustand(hinten?"pulk_hinten":"pulk",s+"|"+L.length,p,9,{team:s, w:{zahl:kgWort(L.length), s:kgWort(st[s]), n:kgWort(st[1-s])}, quelle:L.map(u=>u.n).join(", ")+" je unter 8 m vor dem Ziel, Duellstand "+st[s]+" zu "+st[1-s]});
        }
        // Die Wettfiguren
        const x=p.l[F.id], y=p.l[V.id];
        if(x&&y&&x[0]<1&&y[0]<1){
          const f=g.platz(p,F.id)<g.platz(p,V.id), vorn=f?F.id:V.id, hinten=f?V.id:F.id, d=Math.abs(x[0]-y[0])*meterJe;
          if(d<=1.5&&x[3]===y[3]&&Math.abs(kgHoehe(x)-kgHoehe(y))<=1&&sichtbar(F.n,r)&&sichtbar(V.n,r)&&art==="mitte")zustand("gleichauf","wette",p,9.5,{a:F, b:V, quelle:"Abstand der Wettfiguren "+kgSek(d)+" m bei "+kgSek(p.t)+" s"});
          // Nach dem Schwenk auf die hintere Wettfigur: ihr Rueckstand
          if(d>=3&&art==="mitte"&&sichtbar(g.wer(hinten).n,r)&&!sichtbar(g.wer(vorn).n,r))zustand("rueckstand",hinten+"|"+Math.round(d),p,2,{a:g.wer(hinten), einmal:"rueckstand|"+hinten, w:{vorn:kgGross(kgMeter(Math.round(d)))}, quelle:"Abstand der Wettfiguren "+Math.round(d)+" m bei "+kgSek(p.t)+" s"});
          if(kfSichtbarVorn(p,vorn,hinten)){
            if(d>=3&&art==="mitte")push({art:"fuehrt", rolle:f?"g":"v", von:r, bis:r+0.6, gewicht:6, w:{vorn:kgGross(kgMeter(Math.round(d)))}, quelle:"Abstand der Wettfiguren "+Math.round(d)+" m bei "+kgSek(p.t)+" s"});
          }
        } else if(x&&y&&(x[0]<1)!==(y[0]<1)){
          const oben=x[0]>=1?F:V, unten=oben===F?V:F, l=p.l[unten.id], rest=kgRest(l);
          if(rest>1&&sichtbar(unten.n,r)&&!sichtbar(oben.n,r))
            zustand("noch_unten",unten.id+"|"+Math.floor(r/1.5),p,9.4,{a:g.wer(unten.id), einmal:"noch_unten|"+unten.id, w:{rest:kgMeter(rest)}, quelle:"Mitschnitt: "+unten.n+" "+rest+" m unter dem Ziel bei "+kgSek(p.t)+" s"});
        }
        // Stand: einem Team fehlt genau ein Duell
        if(ms.modus==="solo"&&noetig>=2&&!(fest&&p.t>=fest.t)){
          const st=kfEntschieden(ms,p.t);
          for(const s of [0,1])if(st[s]===noetig-1&&ms.laeufer.some(u=>u.seite===s&&nichtOben(u.id)&&sichtbar(u.n,r)))zustand("noch_eins",s,p,9.2,{team:s, quelle:"Duellstand "+st[0]+" zu "+st[1]+", "+noetig+" reichen"});
        }
      }
      // Schluss: die letzte Figur
      if(art==="schluss"){
        const l=ms.laeufer.slice().sort((a,b)=>b.rang-a.rang)[0], a=g.wer(l.id);
        const stuerze=ms.ereignisse.filter(e=>e.typ==="sturz"&&e.id===l.id);
        for(const p of P){
          const min=Math.floor(p.t*Z/60); if(!p.l[l.id]||p.l[l.id][0]>=1||!sichtbar(a.n,rel(p.t)))continue;
          const n=stuerze.filter(e=>e.t<=p.t).length;
          if(n>=2)zustand("zuletzt_gestuerzt",l.id,p,8,{a, w:{malGross:kgGross(n===2?"zweimal":n===3?"dreimal":kgWort(n)+"mal")}, quelle:"Mitschnitt: "+a.n+" "+n+" Stürze"});
          else if(min>=2)zustand("zuletzt",l.id,p,8,{a, w:{min:kgWort(min)}, quelle:"Mitschnitt: "+a.n+" seit "+min+" Minuten unterwegs"});
        }
      }
      if(art==="auftakt"){
        push({art:"vorschau", von:0, bis:sz.dauer, gewicht:1, quelle:"Kurs: Canyon, Eisfall, Halle, Buzzer"});
        const n=duelle.length;
        if(ms.modus==="solo"&&n>=3&&welt.siegPunkte)push({art:"duelle", von:0, bis:sz.dauer, gewicht:5, viele:n>=5,
          w:{duelleGross:kgGross(kgWort(n)), noetigGross:kgGross(kgWort(noetig)), punkte:welt.siegPunkte===1?"ein Punkt":kgWort(welt.siegPunkte)+" Punkte"}, quelle:n+" Duelle, "+noetig+" Siege reichen, "+welt.siegPunkte+" Punkte für den Sieg"});
      }
      return {nr:sz.nr, art, dauer:sz.dauer, nachlauf:art==="schluss"?3.1:0, momente:M, sichtbar, fokus:[sz.akteur,sz.ziel].filter(Boolean).map(w=>w.n), fokusSeiten:[sz.akteur,sz.ziel].filter(Boolean).map(w=>w.seite)};
    });
    return szenen;
  }

  // Einstieg: Drehbuch (65-06), Mitschnitt und Welt ({fakten, siegPunkte, teams}) hinein, alle Zeilen heraus.
  function kfGespraech(dreh,ms,welt){
    if(!dreh||!ms||!dreh.haupt||!Array.isArray(dreh.szenen)||!dreh.szenen.length)return {wette:null, zeilen:[]};
    welt=welt||{};
    const namen=new Set(ms.laeufer.map(u=>u.n));
    let fakten=(welt.fakten||[]).filter(f=>!f.spieler||namen.has(f.spieler));
    // MVP-Rennen: nur die bestplatzierte Person dieses Spiels
    const spitze=fakten.find(f=>f.art==="mvp_spitze"), mvp=fakten.filter(f=>f.art==="mvp");
    if(mvp.length>1){ const rang=(f)=>{ const i=KG_WORT.indexOf(f.w.p); return i>=0?i:Number(f.w.p); }; const best=mvp.slice().sort((a,b)=>rang(a)-rang(b))[0]; fakten=fakten.filter(f=>f.art!=="mvp"||f===best); }
    return gkPlane({szenen:kgBlatt(dreh,ms,welt), wette:{f:dreh.haupt.favorit, g:dreh.haupt.gegner}, weltfakten:fakten,
      teams:welt.teams||["",""], worte:KG_WORTE, bild:KG_BILD, saat:parseInt(String(dreh.kennung||"0").slice(0,7),16)||0, punkte:welt.siegPunkte});
  }
  // KG-REIN-ENDE
  // </hash-aus>
