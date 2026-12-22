  // ================== SPEED-SCHACH: EIGENES BUEHNENBILD (Fable-Plan 05.09., Teil A) ==================
  // Ein Fokus-Brett gross in der Mitte, beide Spieler daneben, zwei Schachuhren, ein
  // Bewertungsbalken (lichess-Art), der letzte Zug mit Pfeil und Annotation (!/?!), eine
  // Zugliste, und die uebrigen fuenf Bretter klein am unteren Rand — dasselbe Muster wie
  // zeichneHeben (Abschnitt A.1 des Plans: "aktives Duell" wird "Fokus-Brett", "Hantel"
  // wird "Brett mit Figuren", "wartende Paare" werden "die anderen fuenf Bretter").
  //
  // WAS ECHT IST UND WAS KULISSE: Punkte und Vorteil (a.verlauf/a.vorteil) kommen
  // unveraendert aus dem Durchgangs-Rechner oben (baueDuell/stepBuehne) — hier wird
  // NICHTS davon gelesen ausser zur ANZEIGE. Die Stellung ist eine von sechs echten
  // Eroeffnungen (SCHACH_PARTIEN), Brett i spielt Partie i; sie zeigt nur, WO gerade
  // gezogen wird, nicht WARUM ein Zug stark oder schwach ist. Die Annotation (!/?!) und
  // die Uhr sind dagegen WAHR: sie lesen das Ereignis des zuletzt enthuellten Zuges
  // (r.ereignis === art.erfolgWort) direkt aus derselben Simulation.
  const SCHACH_PARTIEN=[
    {name:"Opera-Partie (Morphy 1858)", z:"e2e4 e7e5 g1f3 d7d6 d2d4 c8g4 d4e5 g4f3 d1f3 d6e5 f1c4 g8f6 f3b3 d8e7 b1c3 c7c6 c1g5 b7b5 c3b5 c6b5"},
    {name:"Unsterbliche Partie (Anderssen 1851)", z:"e2e4 e7e5 f2f4 e5f4 f1c4 d8h4 e1f1 b7b5 c4b5 g8f6 g1f3 h4h6 d2d3 f6h5 f3h4 h6g5 h4f5 c7c6 g2g4 h5f6"},
    {name:"Immergrüne Partie (Anderssen 1852)", z:"e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 b2b4 c5b4 c2c3 b4a5 d2d4 e5d4 e1g1 d4d3 d1b3 d8f6 e4e5 f6g6 f1e1 g8e7"},
    {name:"Damengambit, Orthodox", z:"d2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 f8e7 e2e3 e8g8 g1f3 b8d7 a1c1 c7c6 f1d3 d5c4 d3c4 f6d5 g5e7 d8e7"},
    {name:"Sizilianisch, Najdorf", z:"e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6 c1e3 e7e5 d4b3 c8e6 f2f3 f8e7 d1d2 e8g8 e1c1 b8d7"},
    {name:"Spanisch, geschlossen", z:"e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1 f8e7 f1e1 b7b5 a4b3 d7d6 c2c3 e8g8 h2h3 c6a5 b3c2 c7c5"}
  ].map(P=>({...P, zuege:P.z.split(" ")}));
  // schachStellung() liest Halbzuege in Koordinatennotation (z.B. "e2e4"): Start-/
  // Zielfeld, keine Zugart noetig (Schlag/Rochade folgen aus der Stellung selbst). Alle
  // sechs Partien vorab durchgespielt und auf "Zugfeld besetzt, Farbe am Zug" geprueft
  // (Plan A.4) — hier nur noch angewendet, kein Motor, kein Risiko.
  const SCHACH_IDX={p:0,r:1,n:2,b:3,q:4,k:5};
  function schachGrund(){
    const B=[]; const r="rnbqkbnr";
    for(let y=0;y<8;y++){B.push([]);for(let x=0;x<8;x++){
      let p=null; if(y===0)p="b"+r[x]; if(y===1)p="bp"; if(y===6)p="wp"; if(y===7)p="w"+r[x];
      B[y].push(p);
    }}
    return B;
  }
  function schachStellung(partie,halbzuege){
    const B=schachGrund(); let letzter=null;
    const f=(c)=>c.charCodeAt(0)-97, r=(c)=>8-Number(c);
    for(let i=0;i<Math.min(halbzuege,partie.zuege.length);i++){
      const z=partie.zuege[i];
      const x0=f(z[0]),y0=r(z[1]),x1=f(z[2]),y1=r(z[3]); const p=B[y0][x0]; if(!p)continue;
      const schlag=!!B[y1][x1]; B[y1][x1]=p; B[y0][x0]=null;
      // Rochade als Koenigszug ueber zwei Felder — der Turm folgt aus derselben Zeile.
      if(p[1]==="k"&&Math.abs(x1-x0)===2){
        if(x1===6){B[y0][5]=B[y0][7];B[y0][7]=null;} else {B[y0][3]=B[y0][0];B[y0][0]=null;}
      }
      letzter={x0,y0,x1,y1,p,schlag,z,nr:i};
    }
    return {B,letzter};
  }
  // Feld des Koenigs einer Farbe ("w"/"b") in der aktuellen Stellung -- fuers
  // Sieger-Glow (s. zeichneSchach): Heim ist immer Weiss, Gast immer Schwarz (dieselbe
  // Zuordnung wie die "Weiß"/"Schwarz"-Beschriftung neben den Spielern unten), also ist der
  // Koenig der GEWINNENDEN Seite eindeutig "w" oder "b".
  function schachKoenigsfeld(B,farbe){
    for(let y=0;y<8;y++)for(let x=0;x<8;x++)if(B[y][x]===farbe+"k")return {x,y};
    return null;
  }
  // Zeichnet EIN Brett (Fokus oder Mini) an (bx,by) mit Feldgroesse q. `gross` schaltet
  // Figuren-Sprites und den Zug-Pfeil zu — auf 6-px-Mini-Feldern traegt ohnehin keine
  // 48er-Figur, dort bleiben es Kreise (derselbe Rueckfall wie ohne geladenes Blatt).
  // `gleit` (Ziel 5, M2, optional): {frac 0..1, x0,y0,x1,y1} — waehrend frac<1 wird die
  // Figur auf dem ZIELFELD des zuletzt enthuellten Zuges beim normalen Durchlauf
  // uebersprungen (s. unten) und stattdessen separat an einer zwischen Start- und Zielfeld
  // interpolierten Position gezeichnet: sie GLEITET herueber statt zu springen. Nur am
  // Fokus-Brett wirksam (gross&&gleit) — die Minis zeigen weiterhin sofort die fertige
  // Stellung, s. stepSchach()-Kommentar ("nur das Fokus-Brett bekommt eine Animation").
  function zeichneSchachBrett(bx,by,q,B,letzter,gross,gleit){
    for(let y=0;y<8;y++)for(let x=0;x<8;x++){
      ctx.fillStyle=((x+y)%2===0)?"#e9dcc3":"#7a5236"; ctx.fillRect(bx+x*q,by+y*q,q,q);
      if(letzter&&((x===letzter.x0&&y===letzter.y0)||(x===letzter.x1&&y===letzter.y1))){
        ctx.fillStyle="rgba(255,214,90,.55)"; ctx.fillRect(bx+x*q,by+y*q,q,q);
      }
    }
    ctx.strokeStyle="#2b2016"; ctx.lineWidth=gross?3:1; ctx.strokeRect(bx-1,by-1,8*q+2,8*q+2);
    const gleitAktiv=gross&&gleit&&gleit.frac<1?gleit:null;
    const zeichneFigur=(p,fx,fy)=>{
      const blatt=p[0]==="w"?"schach_weiss":"schach_schwarz";
      if(gross&&sbDa(blatt)){
        ctx.imageSmoothingEnabled=false;
        ctx.drawImage(sbBild[blatt],SCHACH_IDX[p[1]]*48,0,48,48,bx+fx*q,by+fy*q-q*0.15,q,q);
        ctx.imageSmoothingEnabled=true;
      } else {
        ctx.fillStyle=p[0]==="w"?"#fff6e6":"#26221f";
        ctx.beginPath(); ctx.arc(bx+fx*q+q/2,by+fy*q+q/2,q*0.32,0,6.283); ctx.fill();
        ctx.strokeStyle=p[0]==="w"?"#6b5a45":"#000"; ctx.lineWidth=0.7; ctx.stroke();
      }
    };
    for(let y=0;y<8;y++)for(let x=0;x<8;x++){
      if(gleitAktiv&&x===gleitAktiv.x1&&y===gleitAktiv.y1)continue; // separat unten gezeichnet
      const p=B[y][x]; if(!p)continue;
      zeichneFigur(p,x,y);
    }
    if(gleitAktiv){
      const p=B[gleitAktiv.y1][gleitAktiv.x1];
      if(p){
        const f=gleitAktiv.frac;
        zeichneFigur(p, gleitAktiv.x0+(gleitAktiv.x1-gleitAktiv.x0)*f, gleitAktiv.y0+(gleitAktiv.y1-gleitAktiv.y0)*f);
      }
    }
    if(letzter&&gross){
      // Pfeil vom Start- zum Zielfeld — nur am Fokus-Brett, die Minis bleiben ruhig.
      const ax=bx+letzter.x0*q+q/2, ay=by+letzter.y0*q+q/2, zx=bx+letzter.x1*q+q/2, zy=by+letzter.y1*q+q/2;
      ctx.save(); ctx.strokeStyle="rgba(40,120,60,.85)"; ctx.fillStyle="rgba(40,120,60,.85)";
      ctx.lineWidth=4; ctx.lineCap="round";
      ctx.beginPath(); ctx.moveTo(ax,ay); ctx.lineTo(zx,zy); ctx.stroke();
      const w=Math.atan2(zy-ay,zx-ax);
      ctx.beginPath(); ctx.moveTo(zx,zy);
      ctx.lineTo(zx-10*Math.cos(w-0.5),zy-10*Math.sin(w-0.5));
      ctx.lineTo(zx-10*Math.cos(w+0.5),zy-10*Math.sin(w+0.5));
      ctx.closePath(); ctx.fill(); ctx.restore();
    }
  }
  // Ist ein Klick auf ein Mini-Brett / einen Kadernamen gerade sinnvoll? Nur bei
  // laufendem Speed-Schach — dieselbe Torwaechter-Idee wie fokusAuswahlMoeglich/
  // rennplanMoeglich daneben.
  function schachKlickMoeglich(){ return istBuehne(disc)&&!!BB().schach; }
  // Klick pinnt/loest ein Brett fest — EIN Zustand (schachPin), kein Stapel: derselbe
  // Klick auf dasselbe Brett loest wieder, ein Klick auf ein anderes wechselt.
  function schachPinUmschalten(i){
    if(!schachKlickMoeglich())return;
    schachPin=(schachPin===i)?null:i;
  }
  function zeichneSchach(art){
    if(!TEILNEHMER.length)return;
    const bretter=Math.max(1,...TEILNEHMER.map(u=>(u.brett??0)+1));
    const paar=(b)=>[TEILNEHMER.find(u=>u.side===0&&u.brett===b),TEILNEHMER.find(u=>u.side===1&&u.brett===b)];
    const fertig=(u)=>u.aktuell+1>=art.rundenN;
    const gueltigesBrett=(b)=>{const [x,y]=paar(b); return !!x&&!!y;};

    // REGIE. Ein Klick auf ein Mini-Brett pinnt es fest und schaltet die Automatik ab
    // (schachPinUmschalten, ueber den #cv-Klick-Handler); geloest oder auf ein
    // ungueltiges/fertiges Brett gezeigt, uebernimmt die Automatik wieder: alle 3 s
    // springt der Fokus auf das Brett mit dem engsten laufenden Vorteil — kein Sprung
    // je Enthuellung, kein Flackern. Sind alle Bretter fertig, zeigt der Fokus das
    // Brett des eigenen (Seite 0) besten Spielers (hoechste u.summe) — das Ergebnis,
    // das man am Ende ansehen will.
    const alleFertig=Array.from({length:bretter},(_,b)=>b).every(b=>{
      const [x,y]=paar(b); return !x||!y||(fertig(x)&&fertig(y));
    });
    if(schachPin!=null&&gueltigesBrett(schachPin)){
      schachFokus=schachPin;
    } else if(alleFertig){
      let best=schachFokus,bs=-Infinity;
      for(let b=0;b<bretter;b++){const [x]=paar(b); if(!x)continue; if(x.summe>bs){bs=x.summe;best=b;}}
      schachFokus=best;
    } else if(duellLaufendesBrett()!=null&&gueltigesBrett(duellLaufendesBrett())){
      // DUELLE NACHEINANDER (28.11.): das laufende Brett, nicht alle drei Sekunden das knappste.
      schachFokus=duellLaufendesBrett();
    } else if(Math.floor(buehneT/3)!==Math.floor((buehneT-1/60)/3)||buehneT<1/30){
      // S-B2 -- REGIE SPRINGT ZUR ZEITNOT (Broadcast-Optik-Dokument 27-09, Abschnitt 4,
      // Prioritaet 2): "Jede Blitz-Regie schneidet auf das Brett mit der knappsten Uhr."
      // VOR der Wahl "knappster laufender Vorteil" zuerst ein noch laufendes Brett, auf
      // dem eine Uhr unter der S-B1-Schwelle (<30s, dieselbe Konstante wie die
      // Zeitnot-Warnfarbe an der Uhr selbst) steht. `schachUhrWert()` ist reine
      // Ableitung aus bereits enthuellten `runden[]` (kein neuer Zustand, kein rr()) --
      // exakt dieselbe Funktion, die die Uhr-Anzeige selbst benutzt, hier nur fuer ALLE
      // Bretter statt nur des aktuellen Fokus-Bretts ausgewertet (stepSchach() pflegt
      // u.vizUhrAnzeige nur fuer das jeweils fokussierte Brett, s. dortiger Kommentar --
      // die rohe Formel bleibt dagegen fuer jedes Brett jederzeit berechenbar). Erstes
      // Brett in Reihenfolge gewinnt (kein weiteres Tiebreak-Kriterium noetig, Zeitnot ist
      // laut Dokument-Tabelle selten genug, dass zwei gleichzeitig kaum vorkommen).
      //
      // S-F2 -- KAMERA MEIDET VORZEITIG ENTSCHIEDENE BRETTER (s. buehneMaxRestPunkte()-/
      // "DAS LETZTE BRETT ENTSCHEIDET"-Kommentar in stepBuehne()): `u.vizSchachAufgegeben`
      // ist ein reines Anzeige-Flag, hier nur GELESEN. Beide Kandidatenlisten unten
      // (Zeitnot wie "knappster Vorteil") schliessen aufgegebene Bretter aus, SOLANGE es
      // noch mindestens ein offenes, nicht aufgegebenes Brett gibt -- bleiben nur noch
      // aufgegebene Bretter uebrig (Sonderfall, z.B. beide letzten Bretter kippen im selben
      // Zug), faellt die Automatik auf ALLE offenen Bretter zurueck, statt den Fokus auf
      // nichts zeigen zu lassen.
      const offenNichtAufgegeben=[];
      for(let b=0;b<bretter;b++){
        const [x,y]=paar(b); if(!x||!y||(fertig(x)&&fertig(y))||x.vizSchachAufgegeben)continue;
        offenNichtAufgegeben.push(b);
      }
      const kandidaten=offenNichtAufgegeben.length?offenNichtAufgegeben:
        Array.from({length:bretter},(_,b)=>b).filter(b=>{const [x,y]=paar(b); return x&&y&&!(fertig(x)&&fertig(y));});
      let zeitnotBrett=null;
      for(const b of kandidaten){
        const [x,y]=paar(b);
        if(schachUhrWert(x,art)<30||schachUhrWert(y,art)<30){ zeitnotBrett=b; break; }
      }
      if(zeitnotBrett!=null){
        schachFokus=zeitnotBrett;
      } else {
        let best=kandidaten.includes(schachFokus)?schachFokus:kandidaten[0],bv=Infinity;
        for(const b of kandidaten){
          const [a]=paar(b);
          const v=(a.aktuell>=0&&a.verlauf)?Math.abs(a.verlauf[a.aktuell]):0;
          if(v<bv){bv=v;best=b;}
        }
        schachFokus=best;
      }
    }
    const fb=schachFokus, [a,b]=paar(fb); if(!a||!b)return;
    // BUEHNE MEHR INHALT (29.11.): Match ueber drei Partien -- das Brett zeigt die LAUFENDE Partie (eigene Zugfolge je Partie,
    // Halbzuege innerhalb der Partie gezaehlt). Bei einer Partie: partieNr 0, halb wie bisher.
    const schachMatchAn=bnBloecke(art)>1;
    const partieNr=schachMatchAn?bnBlockVon(art,Math.max(a.aktuell,b.aktuell,0)):0;
    const lokalAnz=(u)=>schachMatchAn?Math.max(0,Math.min(bnBlockN(art),u.aktuell+1-partieNr*bnBlockN(art))):(u.aktuell+1);
    const partie=SCHACH_PARTIEN[(fb+partieNr)%SCHACH_PARTIEN.length];
    const halb=lokalAnz(a)+lokalAnz(b);
    const {B,letzter}=schachStellung(partie,halb);

    // DUELLSTAND gross wie beim Heben: gewonnene Bretter je Seite. Die Zahl selbst wird NICHT
    // mehr hier oben gezeichnet (F1-Broadcast-Audit Runde 2, 30.09., Punkt 6, Bild 20,
    // "speed-schach bug ueber canvas"): bei H*0.075 stand sie exakt unter dem HTML-Score-Bug
    // (.bbug, top:8px), der dieselbe "bretter(0):bretter(1)"-Zahl bereits zeigt
    // (updateHudBuehne()s BB().duell-Zweig) -- zwei identische Zahlen uebereinander. `gew()`
    // bleibt als reine Ableitung stehen: die Sieger-Kennung unten (SIEG-Rahmen/-Text) braucht
    // sie weiterhin.
    //
    // S-F1: `duellBrettPunkte()` statt `duellBrettSieg()` -- `gew()` summiert jetzt echte
    // Brettpunkte (1/½/0) statt gewonnener Bretter zu zaehlen, sonst wuerde ein Remis fuer
    // BEIDE Seiten verschwinden (0 statt ½), und 2 Siege + 2 Remis + 2 Niederlagen zeigte
    // "2:2" statt der korrekten "3:3".
    const gew=(s)=>{let n=0;for(let i=0;i<bretter;i++){const [x,y]=paar(i); if(x&&y&&fertig(x)&&fertig(y))n+=duellBrettPunkte(BB(),s===0?x:y);}return n;};
    ctx.textAlign="center";ctx.textBaseline="middle";
    // Opus-Review-Fund (06.09.): dass die Regie gerade ABGESCHALTET ist, war nirgends zu
    // sehen — der gelbe Rahmen unten wird nur an Mini-Brettern gezeichnet, und das
    // gepinnte Brett ist nie eines. Ohne Hinweis sieht ein stehender Fokus aus wie eine
    // haengende Automatik. Der Zusatz haengt an derselben Kopfzeile, damit er nicht mit
    // den Uhren (by-38) kollidiert.
    // SIEGER AUF DEM BRETT (Chris' Wunsch 06.09.: "man den sieger dann auch auf dem brett
    // erkennen kann"), nicht nur im HUD-Score oder im generischen #endstand-Overlay (das
    // fuer Buehne bislang ohnehin nie aufgerufen wird, s. finish()/renderEndstand -- reiner
    // Kampf-Pfad). Erst wenn ALLE Bretter fertig sind (`alleFertig`, oben schon fuer die
    // Regie berechnet) gilt das Duell als entschieden -- derselbe `gew()` von oben
    // ("gewonnene Bretter", u.vorteil>0) wie die grosse Duellstand-Zeile, dieselbe Zaehlung
    // wie updateHudBuehne()s BB().duell-Zweig. Heim ist per Konvention immer Weiss, Gast
    // immer Schwarz (dieselbe Zuordnung wie die Beschriftung neben den Spielern unten) --
    // Rahmen-Glow und Koenigs-Glow nutzen deshalb dieselben --home/--away-Tokens wie
    // ueberall sonst im Motor (kein neuer Farbbegriff), der Koenig der siegreichen Farbe
    // ("w" fuer Heim/Weiss, "b" fuer Gast/Schwarz) ist damit eindeutig bestimmt.
    const siegSeite=alleFertig?(gew(0)>gew(1)?0:gew(1)>gew(0)?1:null):undefined;
    const siegGlueh=alleFertig?(siegSeite!=null?css(siegSeite===0?"--home":"--away"):"#f2d75a"):null;
    // TON (A4, Ziel 5): "matt" feuert genau einmal je Spiel, sobald das gesamte Duell
    // entschieden ist (alle Bretter fertig UND ein eindeutiger Sieger, kein Unentschieden)
    // — schachMattGehoert wird in bauBuehne() bei jedem neuen Match zurueckgesetzt (s.
    // dortiger Kommentar), sonst wuerde jeder weitere Frame nach dem Sieg den Ton erneut
    // abspielen.
    if(alleFertig&&siegSeite!=null&&!schachMattGehoert){ schachMattGehoert=true; sfx("speed-schach","matt"); }
    if(alleFertig){
      // ERSETZT die Brett/Zug-Info-Zeile statt eine zweite Zeile daneben zu setzen --
      // sonst kollidiert der Text mit den Schachuhren direkt darunter (by-38).
      ctx.font="700 13px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle=siegGlueh; ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.9)";
      const siegTxt=(siegSeite!=null?"SIEG — "+VEREIN[siegSeite].name:"UNENTSCHIEDEN")+" ("+gew(0)+":"+gew(1)+")";
      const siegY=H*0.225+8*24+60;   // QA 16.11.: wie die Brett/Zug-Zeile unter dem Tisch (s. dort), nicht hinter dem Anzeige-Kasten
      ctx.strokeText(siegTxt,W/2,siegY); ctx.fillText(siegTxt,W/2,siegY);
    } else {
      ctx.font="400 11px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle=schachPin!=null?"#f2d75a":"#8a93a3";
      // S-F2: nur sichtbar, wenn ein ANGEHEFTETES (schachPin) Brett trotz Regie-Meidung im
      // Fokus steht -- die Automatik selbst zeigt ein aufgegebenes Brett ja gar nicht mehr an.
      // QA 16.11. (Fix-Paket C): bei 59px (H*0.125) lag die Zeile hinter dem mittleren
      // Anzeige-Kasten (Unterkante ~69px), zwischen Kasten und Schachuhren (Oberkante ~68px) ist
      // aber kein Platz -- die Zeile steht jetzt als Unterschrift unter dem Tisch (zwischen den
      // Tischbeinen/Mannschaftsleiste und der Miniaturreihe bei H*0.80), mit dunkler Kontur.
      const schInfo="Brett "+(fb+1)+" von "+bretter
        +(schachMatchAn
          ?" · Partie "+(partieNr+1)+" von "+bnBloecke(art)+" · Zug "+Math.max(1,Math.max(lokalAnz(a),lokalAnz(b)))+"/"+bnBlockN(art)
            +" · Match "+(()=>{const st=schachMatchStandLaufend(art,a); return fmtBrettpunkte(st.pa)+":"+fmtBrettpunkte(st.pb);})()
          :" · Zug "+Math.min(art.rundenN,Math.max(a.aktuell,b.aktuell)+1)+"/"+art.rundenN)
        +" · "+partie.name
        +(schachPin!=null?"  ·  angeheftet, Klick aufs Brett löst":"")
        +(a.vizSchachAufgegeben?"  ·  vorzeitig entschieden":"");
      // 22.12.: +60 statt +48 -- die Verlaufskurve endet bei +47, die Zeile lag mit ihrer oberen Haelfte darauf.
      const schInfoY=H*0.225+8*24+60;
      ctx.save(); ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.75)"; ctx.strokeText(schInfo,W/2,schInfoY); ctx.restore();
      ctx.fillText(schInfo,W/2,schInfoY);
    }

    // TISCH + BRETT — zwei braune Rechtecke und zwei Beine, wie die Hantel beim Heben:
    // keine neue Sprite-Pipeline, nur Primitiven.
    const q=24, bw=8*q, bx=W/2-bw/2, by=H*0.225;
    ctx.fillStyle="#3b2a1c"; ctx.fillRect(bx-26,by-14,bw+52,bw+30);
    ctx.fillStyle="#5a3f2a"; ctx.fillRect(bx-22,by-10,bw+44,bw+22);
    ctx.fillStyle="#2a1d13"; ctx.fillRect(bx-20,by+bw+16,10,22); ctx.fillRect(bx+bw+10,by+bw+16,10,22);
    // GLEITEN (Ziel 5, M2): stepSchach() zaehlt a.vizSchachGlideT von SCHACH_GLEIT_T auf 0
    // herunter, sobald dieses Brett einen neuen Halbzug enthuellt bekommt — waehrend das
    // laeuft, interpoliert zeichneSchachBrett() die zuletzt gezogene Figur zwischen Start-
    // und Zielfeld, statt sie sofort auf dem Zielfeld zu zeigen. `a` ist derselbe
    // TEILNEHMER, auf dem stepSchach() das Feld fuehrt (s. dortiger Kommentar).
    const gleit=(letzter&&a.vizSchachGlideT>0)
      ? {frac:Math.max(0,Math.min(1,1-a.vizSchachGlideT/SCHACH_GLEIT_T)),x0:letzter.x0,y0:letzter.y0,x1:letzter.x1,y1:letzter.y1}
      : null;
    zeichneSchachBrett(bx,by,q,B,letzter,true,gleit);
    // Fuer den Loese-Klick merken (s. verdrahteSchachPin): nur die Brettflaeche selbst,
    // nicht die Tischplatte — daneben liegen Bewertungsbalken und Zugliste.
    schachFokusRect={x0:bx,y0:by,x1:bx+bw,y1:by+bw};
    // Glow-Ring UEBER dem Koenig der siegreichen Farbe, wie ein Scheinwerfer auf dem Feld,
    // das gerade "gewonnen" hat — MUSS NACH zeichneSchachBrett gemalt werden (Opus-Review-Fund
    // auf PR #838: vorher malte dieser Block VOR dem Brett, dessen opake Feld-Rechtecke den
    // Glow sofort wieder zudeckten — die Figur landete "normal obendrauf", aber der Glow selbst
    // war unsichtbar). "lighter" statt normalem alpha-Blend, damit die Koenigsfigur selbst unter
    // dem additiv aufgehellten Glow erkennbar bleibt statt zugedeckt zu werden.
    if(alleFertig&&siegSeite!=null){
      const kf=schachKoenigsfeld(B,siegSeite===0?"w":"b");
      if(kf){
        ctx.save();
        const cx=bx+kf.x*q+q/2, cy=by+kf.y*q+q/2;
        const grad=ctx.createRadialGradient(cx,cy,q*0.12,cx,cy,q*0.9);
        grad.addColorStop(0,siegGlueh); grad.addColorStop(1,"rgba(0,0,0,0)");
        ctx.globalCompositeOperation="lighter"; ctx.globalAlpha=0.75; ctx.fillStyle=grad;
        ctx.beginPath(); ctx.arc(cx,cy,q*0.9,0,6.283); ctx.fill();
        ctx.restore();
      }
    }

    if(alleFertig){
      // Goldener/Team-farbener Gluehrahmen ums ganze Brett -- auf den ersten Blick sichtbar,
      // auch ohne die Kopfzeile zu lesen, und unabhaengig vom Koenigs-Glow oben (der nur bei
      // eindeutigem Sieger erscheint, dieser Rahmen auch bei Unentschieden).
      ctx.save();
      ctx.shadowColor=siegGlueh; ctx.shadowBlur=20;
      ctx.strokeStyle=siegGlueh; ctx.lineWidth=5;
      ctx.strokeRect(bx-4,by-4,bw+8,bw+8);
      ctx.restore();
    }

    // ANNOTATION am Zielfeld: ! bei starkem Zug, ?! bei Zeitverlust — das Ereignis des
    // zuletzt enthuellten Zuges dieses Bretts, dieselbe Information, die sonst nur im
    // Feed steht.
    const letzterZieher=(halb%2===1)?a:b; const rr_=letzterZieher.runden[letzterZieher.aktuell];
    if(letzter&&rr_){
      const gut=rr_.ereignis===art.erfolgWort;
      // S-B4 -- ??/!! BEIM KIPP-ZUG STATT IMMER ?!/! (Broadcast-Optik-Dokument 27-09,
      // Abschnitt 4, Prioritaet 2): dieselbe Bedingung wie `vorteilKipptBig` im
      // feed()-Kommentar von stepBuehne() (":16443" ff.), hier rein aus dem bereits
      // enthuellten `verlauf`-Paar dieses Zuges abgeleitet -- kein neuer Zustand, kein
      // rr(). Konvention (Dokument-Tabelle Abschnitt 4): `??` ist der Patzer, der die
      // Partie dreht, `!!` der starke Zug, der sie zurueckdreht; alle anderen Zuege
      // behalten `!`/`?!`.
      const vNach=(letzterZieher.aktuell>=0&&letzterZieher.verlauf)?letzterZieher.verlauf[letzterZieher.aktuell]:0;
      const vVor=(letzterZieher.aktuell>0&&letzterZieher.verlauf)?letzterZieher.verlauf[letzterZieher.aktuell-1]:0;
      const kipptBig=letzterZieher.aktuell>0&&bnLokal(art,letzterZieher.aktuell)>0&&Math.sign(vNach)!==Math.sign(vVor);
      const symbol=kipptBig?(gut?"!!":"??"):(gut?"!":"?!");
      ctx.font="800 16px 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.fillStyle=gut?css("--ok"):css("--crit"); ctx.strokeStyle="rgba(8,10,14,.9)"; ctx.lineWidth=3;
      const tx=bx+letzter.x1*q+q-2, ty=by+letzter.y1*q+4;
      ctx.strokeText(symbol,tx,ty); ctx.fillText(symbol,tx,ty);
      // TON (A4, Ziel 5): Figurenklack (oder Schlagklack bei einem Schlagzug,
      // `letzter.schlag` steht schon in schachStellung()) plus der Druck auf die
      // Schachuhr, an derselben Stelle, wo die !/?!-Annotation dasselbe Ereignis liest.
      // `_tonHalb` auf dem tatsaechlichen Zieher (a/b sind persistente TEILNEHMER, keine
      // transiente Zugkarte wie letzterHebenZug beim Gewichtheben) verhindert Wiederholung,
      // wenn die Regie (alle 3s) zwischenzeitlich auf ein anderes Brett springt und
      // spaeter zu diesem Halbzug zurueckkehrt.
      if(letzterZieher._tonHalb!==halb){
        letzterZieher._tonHalb=halb;
        sfx("speed-schach",letzter.schlag?"schlag":"zug");
        sfx("speed-schach","uhr");
        // S-B4 -- BLITZ-ZEITSTEMPEL: `buehneT` ist dieselbe bereits vorhandene, rein
        // praesentationale Zeitbasis, die auch die 3s-Fokus-Regie nutzt. Nur beim ERSTEN
        // Zeichnen dieses Halbzugs gesetzt (derselbe `_tonHalb`-Guard) -- ein spaeterer
        // Regie-Ruecksprung auf dieses Brett loest den Blitz nicht erneut aus.
        if(kipptBig)letzterZieher.vizKippFlashSeit=buehneT;
      }
    }

    // BEWERTUNGSBALKEN links vom Brett (lichess-Art): Weiss-Anteil aus dem laufenden
    // Vorteil — exakt die Zahl, die im Reihenbild als "+X Vorteil" unter der Figur steht.
    const v=(a.aktuell>=0&&a.verlauf)?a.verlauf[a.aktuell]:0;
    const maxV=Math.max(60,...TEILNEHMER.map(x=>Math.abs(x.vorteil||0)));
    const anteil=0.5+0.5*Math.max(-1,Math.min(1,v/maxV));
    ctx.fillStyle="#1a1a1a"; ctx.fillRect(bx-42,by,12,bw); ctx.fillStyle="#f4f0e8"; ctx.fillRect(bx-42,by+bw*(1-anteil),12,bw*anteil);
    ctx.strokeStyle="#000"; ctx.lineWidth=1; ctx.strokeRect(bx-42,by,12,bw);
    // S-B4 -- WEISSER BLITZ auf dem Balken, 0,4s nach einem Kipp-Zug (Zeitstempel oben) --
    // rein zeitbasiert aus `buehneT`, kein weiterer Zustand, keine Wertung beruehrt.
    if(letzterZieher.vizKippFlashSeit!=null){
      const seit=buehneT-letzterZieher.vizKippFlashSeit;
      if(seit>=0&&seit<0.4){
        ctx.save(); ctx.globalAlpha=1-(seit/0.4); ctx.fillStyle="#fff";
        ctx.fillRect(bx-42,by,12,bw); ctx.restore();
      }
    }
    ctx.font="600 10px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle=v>0?css("--ok"):(v<0?css("--crit"):"#8a93a3"); ctx.fillText((v>0?"+":"")+v,bx-36,by-10);

    // Q2 -- MANNSCHAFTS-LEISTE (Broadcast-Optik-Dokument 27-09, Abschnitt 3/4, S-B5): ein
    // Kaestchen je Brett, Olympiade-Schach-Konvention "1 / ½ / 0". `fertig(x)&&fertig(y)`
    // (Dokument Abschnitt 3, Q2) -- erst dann ist das Brettergebnis kein Spoiler mehr;
    // laufend zeigt sie den Vorteil des Heim-Spielers dieses Bretts, exakt derselbe Wert,
    // der im Reihenbild schon als "+X Vorteil" unter der Figur steht. UNTER dem Brett statt
    // in der Kopfzeile (Opus-Review-Fund dieser PR): die Kopfzeile hat zwischen der grossen
    // Duellstand-Zahl und den Schachuhren keinen Platz mehr uebrig. Direkt unter dem Brett
    // (by+bw), NOCH VOR den Tischbeinen (die erst bei by+bw+16 einsetzen und ohnehin nur an
    // den beiden aeusseren Raendern liegen, nicht in der Mitte) bis kurz vor den
    // Mini-Brettern (deren Kachel bei ry-kw/2 beginnt, ry=H*0.80, NICHT bei H*0.80 selbst --
    // ry ist ihre MITTE, ein zweiter Opus-Review-Fund dieser PR: die erste Fassung nahm
    // H*0.80 faelschlich als Kachel-Oberkante und liess Q1 in die Mini-Bretter hineinlaufen).
    const leisteBoxen=Array.from({length:bretter},(_,i)=>i).map(i=>{
      const [pa,pb]=paar(i);
      if(!pa||!pb)return {fertig:false,text:"–",farbVar:null,fokus:i===fb};
      const brettFertig=fertig(pa)&&fertig(pb);
      if(brettFertig){
        // S-F1: `duellBrettPunkte()` statt des rohen `pa.vorteil`-Vorzeichens -- deckt neben
        // dem seltenen echten Punktgleichstand jetzt auch ein durch die Mannschaftstaktik
        // erzwungenes Remis (`u.schachRemis`) und ein auf Zeit entschiedenes Brett
        // (`u.zeitSieg`) ab, statt nur den internen `vorteil` zu lesen.
        const pkt=duellBrettPunkte(art,pa);
        return {fertig:true,text:pkt>0.5?"1":pkt<0.5?"0":"½",farbVar:pkt>0.5?"--home":pkt<0.5?"--away":null,fokus:i===fb};
      }
      const vLauf=(pa.aktuell>=0&&pa.verlauf)?pa.verlauf[pa.aktuell]:0;
      return {fertig:false,text:(vLauf>0?"+":"")+vLauf,farbVar:null,fokus:i===fb};
    });
    zeichneMannschaftsLeiste(W/2,by+bw+4,Math.min(bw+80,bretter*46),leisteBoxen,14);

    // Q1 -- VERLAUFSKURVE unter dem Brett (Broadcast-Optik-Dokument 27-09, Abschnitt 3/4,
    // S-B3): macht aus dem Balken oben (Zustand) eine Geschichte (Verlauf) -- derselbe `a`,
    // Breite des Bretts, direkt unter der Mannschafts-Leiste, endet klar vor der
    // Mini-Bretter-Oberkante (H*0.80-24).
    zeichneVerlaufKurve(bx,by+bw+21,bw,26,a);

    // SCHACHUHREN ueber dem Brett: 3:00 Blitz, ein starker Zug kostet 8 s, ein
    // verpatzter 20 s — wer am Zug ist, hat die helle Uhr. `uhr()` selbst ist unveraendert
    // (jetzt schachUhrWert(), s. stepSchach()-Kommentar) — die ANZEIGE liest bevorzugt
    // u.vizUhrAnzeige (Ziel 5, M2: stepSchach() naehert sie stetig an denselben Wert an,
    // statt bei jedem Zug in 8er/20er-Spruengen zu springen — "sichtbar heruntertickend"),
    // mit Rueckfall auf den harten Wert, solange stepSchach() noch nie gelaufen ist (Pause
    // vor dem ersten "Kampf starten").
    const uhr=(u)=>schachUhrWert(u,art);
    const mmss=(t)=>Math.floor(t/60)+":"+String(Math.floor(t)%60).padStart(2,"0");
    const amZug=(halb%2===0)?a:b;
    [[a,bx+bw*0.25],[b,bx+bw*0.75]].forEach(([u,x])=>{
      const dran=u===amZug;
      const rest=u.vizUhrAnzeige!=null?u.vizUhrAnzeige:uhr(u);
      // S-B1 -- ZEITNOT-WARNFARBE (Broadcast-Optik-Dokument 27-09, Abschnitt 4, Prioritaet 1):
      // liest ausschliesslich `rest` (dieselbe bereits vorhandene Uhr-Anzeige wie vorher),
      // schreibt nichts -- reine Farbentscheidung nach Lichess-Vorbild (Dokument-Tabelle:
      // <60s Gelb-Rand, <30s Rot mit weissen Ziffern, <10s rot blinkend mit 2 Hz). `buehneT`
      // ist dieselbe bereits vorhandene, rein praesentationale Zeitbasis, die auch die
      // 3s-Fokus-Regie oben nutzt -- kein neuer Zustand, kein rr()-Aufruf.
      const rot=rest<30, gelb=!rot&&rest<60, kritisch=rest<10;
      const blinkAn=!kritisch||Math.floor(buehneT*4)%2===0;
      ctx.fillStyle=rot?(blinkAn?"#3a1414":"#160707"):(dran?"#f2e9d8":"#2a2233");
      ctx.fillRect(x-34,by-38,68,22);
      ctx.strokeStyle=rot?(blinkAn?"#ff6b5c":"#7a2620"):(gelb?"#e6c34d":"#000");
      ctx.lineWidth=rot?2.2:(gelb?1.8:1);
      ctx.strokeRect(x-34,by-38,68,22);
      ctx.font="700 14px 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.fillStyle=rot?(blinkAn?"#fff":"#e0463c"):(dran?"#111":"#8a93a3");
      ctx.fillText(mmss(rest),x,by-27);
    });

    // DIE ZWEI SPIELER am Tisch (Sitz-Animation ist bewusst nicht Teil dieser Runde —
    // Chris/Fable-Entscheidung, s. Plan A.3/A.6 Schritt 5; blickAus() laesst sie ueber
    // ihre Seite ohnehin schon einander zugewandt stehen: Seite 0 blickt rechts, Seite 1
    // links, genau zueinander).
    // TAUZIEH-VERSATZ (Chris, 22.09., s. buehneTauziehVersatz()-Kommentar oben): dieselbe
    // Funktion, dieselben `v`/`maxV` wie der Bewertungsbalken zwei Zeilen ueber diesem
    // Kommentar — ein fuehrender Spieler rueckt naeher ans Brett, der zurueckliegende weiter
    // weg. 25px: die Zugliste beginnt bei bx+bw+34, Schwarz steht bei bx+bw+110 — selbst der
    // volle Vorruecke-Versatz (-25) laesst 51px Luft zur Zugliste; Weiss (bx-110) hat zur
    // Bewertungsbalken-Saeule (bx-42) bei vollem Versatz (+25) 43px Luft. Groesser waere an
    // dieser Geometrie schon knapp, s. PR-Beschreibung.
    const schachVersatzPx=25;
    const zug=buehneTauziehVersatz(v,maxV,schachVersatzPx);
    const py=by+bw*0.55;
    [[a,bx-110+zug,"--home","Weiß"],[b,bx+bw+110+zug,"--away","Schwarz"]].forEach(([u,x,farbVar,farbe])=>{
      const c=css(farbVar); ctx.fillStyle=c; ctx.globalAlpha=0.22; ctx.beginPath();ctx.ellipse(x,py+26,22,8,0,0,6.3);ctx.fill(); ctx.globalAlpha=1;
      // `true` (Ziel 5, A3) erzwingt dieselbe Weiche, die zeichneHeben() schon nutzt (s.
      // Kommentar dort): schaltet den istSchach()-Requisitenblock in zeichneSprite() frei
      // (die Schachuhr an der Hand, DISZIPLIN_PROP["speed-schach"]) und waehlt bei
      // u.lunge>0 die "shoot"-Ueberkopf-Pose statt eines Schwert-/Bogen-Schwungs.
      zeichneSprite(ctx,u,x,py,true);
      const schrift=(txt,dy,f,g)=>{ctx.font="400 "+g+"px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.lineWidth=3;ctx.strokeStyle="rgba(8,10,14,.85)";ctx.strokeText(txt,x,py+dy);ctx.fillStyle=f;ctx.fillText(txt,x,py+dy);};
      schrift(u.n.length>16?u.n.slice(0,15)+"…":u.n,58,c,11); schrift(farbe+" · "+u.summe+" Pkt",72,"#8a93a3",8.5);
      // Q3 -- SPIELERKACHEL/"SPIELER-KAMERA" (Broadcast-Optik-Dokument 27-09, Abschnitt 3):
      // in Hoehe des Figuren-Schattens (py+26), nach aussen versetzt (weg vom Brett) --
      // ausserhalb der Schattenellipse (rx=22) und weit vor Bewertungsbalken/Zugliste.
      zeichneSpielerKachel(u,u===a?x-46:x+46,py+26,24,farbVar);
    });
    // Q3 -- BAUCHBINDE beim Fokuswechsel: unten im Bild wie ein echtes Lower-Third, zeigt
    // den Heim-Spieler des neu fokussierten Bretts (Broadcast-Optik-Dokument Abschnitt 3).
    zeichneBauchbinde("schach-"+fb,a,art,W/2,H-16,260);

    // ZUGLISTE rechts vom Brett -- die letzten vier Zugpaare wie auf einem Partieformular. 22.12.: eigene dunkle Tafel
    // (grau auf Sand war nicht lesbar), zwei Spalten statt acht Zeilen, damit sie ueber dem Kopf von Schwarz endet.
    // Oben auf Hoehe der Uhren (nicht am Tisch): auch mit vier Zeilen bleibt Abstand zum Kopf grosser Figuren (Fuss bei by+bw*0.55)
    // und zu den Punkte-Einblendungen darueber (ab by+bw*0.55-60).
    const zlX=bx+bw+34, zlY=by-56, zlB=150, zlZeile=15;
    const zlErste=Math.max(0,Math.ceil(halb/2)-4);
    // Die Tafel ist nur so hoch wie die gezeigten Zugpaare.
    const zlHoehe=8+zlZeile*(Math.ceil(halb/2)-zlErste);
    if(halb>0){
      ctx.fillStyle="rgba(14,12,20,.84)"; ctx.fillRect(zlX,zlY,zlB,zlHoehe);
      ctx.strokeStyle="rgba(255,255,255,.14)"; ctx.lineWidth=1; ctx.strokeRect(zlX,zlY,zlB,zlHoehe);
    }
    ctx.textAlign="left"; ctx.font="600 11px 'RaniraSeason',Georgia,'Times New Roman',serif";
    for(let i=zlErste*2;i<halb;i++){
      const z=partie.zuege[i]; if(!z)break;   // rundenN*2 == 20 Halbzuege je Partie; laeuft
      // rundenN je hoeher, endet die Zugliste hier still statt an z.slice() zu werfen.
      const zeile=Math.floor(i/2); const zieher=i%2===0?a:b; const idx=Math.floor(i/2)+partieNr*bnBlockN(art); const r=zieher.runden[idx];
      const gut=r&&r.ereignis===art.erfolgWort;
      // S-B4 -- dieselben ??/!!-Zeichen wie die Zielfeld-Annotation oben, aus demselben
      // `verlauf`-Vorzeichenvergleich, hier je Zug der Liste wiederholt.
      const zvN=(idx>=0&&zieher.verlauf)?zieher.verlauf[idx]:0;
      const zvV=(idx>0&&zieher.verlauf)?zieher.verlauf[idx-1]:0;
      const zKipptBig=idx>0&&bnLokal(art,idx)>0&&Math.sign(zvN)!==Math.sign(zvV);
      const zSymbol=zKipptBig?(gut?"!!":"??"):(gut?"!":"?!");
      const zy=zlY+4+zlZeile/2+(zeile-zlErste)*zlZeile;
      if(i%2===0){ ctx.fillStyle="#9aa3b3"; ctx.fillText((zeile+1)+".",zlX+7,zy); }
      ctx.fillStyle=i===halb-1?"#f2d75a":"#e8e4da";
      ctx.fillText(z.slice(0,2)+"–"+z.slice(2)+" "+zSymbol,zlX+(i%2===0?28:90),zy);
    }
    ctx.textAlign="center";

    // DIE ANDEREN BRETTER klein am unteren Rand — Kreise auf 48x48 px mit zwei
    // Textzeilen, wie die wartenden Paare beim Heben. Klick pinnt (schachPinUmschalten
    // ueber den #cv-Handler); die Rechtecke werden hier fuer den Trefftest gemerkt.
    schachMiniRects=[];
    const klein=[]; for(let i=0;i<bretter;i++){ if(i===fb)continue; klein.push(i); }
    const kq=6, kw=8*kq, ry=H*0.80, spanne=W-160;
    klein.forEach((i,k)=>{
      const [pa,pb]=paar(i); if(!pa||!pb)return;
      const rx=80+spanne*(klein.length>1?k/(klein.length-1):0.5);
      schachMiniRects.push({i,rx,ry,halbW:Math.max(kw/2,26),halbH:kw/2+22});
      // S-F2 -- "BILD": ein vorzeitig entschiedenes Brett dimmt sich in der Miniaturreihe
      // (reines ctx.globalAlpha, kein neuer Zustand, save/restore haelt es auf dieses eine
      // Brett begrenzt) und traegt den Zusatz "entschieden" in seiner Beschriftungszeile --
      // dieselbe Information, die auch die Kamera-Regie oben schon nutzt (u.vizSchachAufgegeben).
      const aufgegeben=!!pa.vizSchachAufgegeben;
      if(aufgegeben){ ctx.save(); ctx.globalAlpha=0.5; }
      // BUEHNE MEHR INHALT (29.11.): auch die Mini-Bretter zeigen die laufende Partie des Matches.
      const kNr=bnBloecke(art)>1?bnBlockVon(art,Math.max(pa.aktuell,pb.aktuell,0)):0;
      const kLok=(u)=>bnBloecke(art)>1?Math.max(0,Math.min(bnBlockN(art),u.aktuell+1-kNr*bnBlockN(art))):(u.aktuell+1);
      const P=SCHACH_PARTIEN[(i+kNr)%SCHACH_PARTIEN.length]; const h=kLok(pa)+kLok(pb); const {B:KB,letzter:kl}=schachStellung(P,h);
      zeichneSchachBrett(rx-kw/2,ry-kw/2,kq,KB,kl,false);
      if(i===schachPin){ ctx.strokeStyle="#f2d75a"; ctx.lineWidth=2; ctx.strokeRect(rx-kw/2-3,ry-kw/2-3,kw+6,kw+6); }
      const kv=(pa.aktuell>=0&&pa.verlauf)?pa.verlauf[pa.aktuell]:0;
      ctx.font="400 8.5px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#c7ccd6";
      ctx.fillText("Brett "+(i+1)+" · "+pa.n.split(" ")[0]+" – "+pb.n.split(" ")[0]+(aufgegeben?" (entschieden)":""),rx,ry+kw/2+10);
      ctx.fillStyle=kv>0?css("--ok"):(kv<0?css("--crit"):"#8a93a3"); ctx.fillText((kv>0?"+":"")+kv+(bnBloecke(art)>1
        ?" · P"+(kNr+1)+" Zug "+Math.max(kLok(pa),kLok(pb))+"/"+bnBlockN(art)
        :" · Zug "+(Math.max(pa.aktuell,pb.aktuell)+1)+"/"+art.rundenN),rx,ry+kw/2+21);
      const bwk=kw, halb2=Math.min(bwk/2,(bwk/2)*Math.abs(kv)/maxV); ctx.fillStyle=css("--line"); ctx.fillRect(rx-bwk/2,ry+kw/2+26,bwk,3);
      ctx.fillStyle=kv>=0?css("--ok"):css("--crit"); ctx.fillRect(kv>=0?rx:rx-halb2,ry+kw/2+26,halb2,3);
      if(aufgegeben)ctx.restore();
    });

    // SCHWEBETEXTE nur fuer das Fokus-Brett, am jeweiligen Spieler.
    for(const f of floats){
      if(f._teilnehmer!==a.id&&f._teilnehmer!==b.id)continue;
      ctx.globalAlpha=Math.max(0,f.life); ctx.fillStyle=f.crit?css("--ok"):css("--ink"); ctx.font=(f.crit?"700 15px":"600 13px")+" 'RaniraSeason',Georgia,'Times New Roman',serif";
      // +zug: derselbe Tauzieh-Versatz wie bei den Spieler-Sprites oben, damit der
      // Schwebetext ueber dem tatsaechlich gezeichneten Kopf schwebt statt an der alten,
      // unverschobenen Stelle.
      const x=(f._teilnehmer===a.id?bx-110:bx+bw+110)+zug; ctx.fillText(f.txt,x,py-30-((1-f.life)*20)); ctx.globalAlpha=1;
    }
  }

