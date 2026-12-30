  // ===================================================================================
  // RUESTUNG UMFAERBEN.
  //
  // faerbe() oben tauscht HAUTtoene: es sucht die sechs Farben der hellen Hautrampe und
  // ersetzt sie. Auf eine Platte greift das nicht — die ist stahlgrau und trifft keine
  // einzige Hautfarbe. Deshalb hier eine zweite, eigene Rampe.
  //
  // Die sechs Farben sind NICHT geschaetzt, sondern aus dem Blatt plate_walk ausgezaehlt:
  // #1D131E (2022 px), #4D4A5D (888), #726B7E (2397), #867E7F (2079), #C4B59F (549) und
  // #FFFFFF (279). Mehr Farben hat die Ruestung nicht.
  //
  // Chris zu King Arlen Morgolor: "da hatten wir doch schon den alten goldenen Ritter mit
  // Krone." Eine KRONE gibt es unter den 59 Blaettern nicht — die naechste Ebene waeren
  // Hoerner, und das ist etwas anderes. Was geht, ist das Gold: derselbe Vollhelm, dieselbe
  // Platte, in Goldtoenen statt Stahl. Ein Koenig mit Charisma 95 und Unterklasse Royalty
  // sah als grauer Fussknecht schlicht falsch aus.
  const RUEST_RAMPE=[[0x1D,0x13,0x1E],[0x4D,0x4A,0x5D],[0x72,0x6B,0x7E],
                     [0x86,0x7E,0x7F],[0xC4,0xB5,0x9F],[0xFF,0xFF,0xFF]];
  // Opus-Review-Fund (Sprite-Sichtcheck, 24.08.): spriteRuest nahm IMMER RUEST_RAMPE
  // (die Stahl/Platte-Palette) als Quelle an — bei ruest:"leder" trifft davon kein
  // einziger Pixel (andere Rohfarben), `ruestTon` blieb also fuer JEDE Lederruestung
  // wirkungslos, egal was eingetragen war (repoweit >8 Betroffene, mehrfach unabhaengig
  // gefunden). Zweite Quellrampe aus leder_walk ausgezaehlt (dieselbe Methode wie oben
  // bei plate_walk): #2B1C1D, #4B2B13, #704325, #75502D, #9A6F37, #C4B59F.
  const RUEST_QUELLEN=[
    {name:"plate",rgb:RUEST_RAMPE},
    {name:"leder",rgb:[[0x2B,0x1C,0x1D],[0x4B,0x2B,0x13],[0x70,0x43,0x25],
                        [0x75,0x50,0x2D],[0x9A,0x6F,0x37],[0xC4,0xB5,0x9F]]},
    // 04.09., Chris' Fund ("haben wir wirklich keine weiblichen Koerper fuer zb Lulu oder
    // Cassandra?"): beide trugen b.ruest:"leder" — dieselbe MAENNLICH GESCHNITTENE
    // Bruststueck-Silhouette wie Jorund/Greybeard, die den Torso komplett ueberdeckt und
    // damit den ohnehin vorhandenen weiblichen Koerper (kw_*/gw_*) unsichtbar macht (per
    // renderProbe nachgemessen, s. PR). Neue Ebene "leder_frau" (quellen.json) macht daraus
    // eine echte, taillierte Damenschnitt-Ruestung, dieselbe Loesung wie schon bei Inefinnas
    // plate_frau/beine_frau. OHNE diesen Eintrag hier wuerde spriteBeine() (unten) fuer
    // ruestKey:"leder_frau" nichts finden und auf nackte, hautfarbene Beine zurueckfallen —
    // ein Rueckschritt gegenueber dem status quo. Rampe AUSGEZAEHLT aus female/walk.png
    // (dieselbe Methode wie bei "leder" oben), nicht angenommen: #2B1C1D, #704325, #75502D,
    // #4B2B13, #9A6F37, #C4B59F — exakt dieselben sechs Toene wie die maennliche Rampe, die
    // weibliche Fassung ist ein reiner Silhouetten-Recolor derselben Basisfarben.
    {name:"leder_frau",rgb:[[0x2B,0x1C,0x1D],[0x4B,0x2B,0x13],[0x70,0x43,0x25],
                             [0x75,0x50,0x2D],[0x9A,0x6F,0x37],[0xC4,0xB5,0x9F]]},
    // 05.09., Football-Assets-Recherche ("football-matrix-und-assets-recherche-05-09.md"
    // Abschnitt 3.3/3.4): fb_trikot/fb_schulter/fb_hose (quellen.json) teilen sich EINE
    // Stofframpe — ausgezaehlt (nicht angenommen) aus fb_trikot_walk.png, wo alle sechs
    // Toene vorkommen; fb_schulter/fb_hose nutzen je nur eine Teilmenge davon, exakt
    // getroffen. Dunkel->hell sortiert wie RUEST_RAMPE oben, damit footballTeamRampe()
    // (s. unten) dieselbe Indexreihenfolge (Schatten->Glanzlicht) erzeugen kann.
    {name:"football_stoff",rgb:[[0x28,0x18,0x20],[0x4D,0x4A,0x5D],[0x95,0x80,0x80],
                                 [0xC4,0xB5,0x9F],[0xE5,0xE6,0xC7],[0xFF,0xFF,0xFF]]}
  ];
  function quellRampeRuest(q){
    let best=null,bestN=0,gesamt=0;
    for(let i=0;i<q.data.length;i+=4)if(q.data[i+3]>200)gesamt++;
    for(const r of RUEST_QUELLEN){
      let n=0;
      for(let i=0;i<q.data.length;i+=4){
        if(q.data[i+3]<=200)continue;
        for(const c of r.rgb)if(trifft(q.data,i,c)){n++;break;}
      }
      if(n>bestN){bestN=n;best=r;}
    }
    // Niedrigere Schwelle als bei Haut (60 %): Leder-Blaetter mischen Gurte/Schnallen in
    // einer zweiten, absichtlich UNGEFAERBTEN Materialfarbe — 50 % reicht, um "das ist
    // eindeutig eine der beiden bekannten Ruestungspaletten" zu erkennen, wie bei Haar.
    return (bestN*100/Math.max(1,gesamt))>=50?best.rgb:null;
  }
  const RUEST_TON={
    gold:  ["#2A1B08","#6B4A12","#A87524","#D19B2E","#F0C858","#FFF0B8"],
    bronze:["#241408","#5A3418","#8A5424","#AD6E31","#D2954F","#F0D2A0"],
    dunkel:["#0A0A0E","#1E1E28","#33333F","#454552","#6E6E7C","#A8A8B4"],
    // Nachgetragen (13.10., Sprite-Fit-Nachlieferung, Brobot: Portrait zeigt eine blau-
    // violette Tech-Ruestung, s. public/portraits/brobot.jpg) — bislang gab es nur
    // gold/bronze/dunkel(grau), kein kuehler Blau-Violett-Ton fuer Ruestung/Hose. Rein
    // additiv (neuer Schluessel, keine bestehende Ramp angetastet), gleiche 6-Stufen-Struktur
    // dunkel->hell wie die anderen drei Rampen.
    violett:["#140B28","#2B1850","#432878","#5F3EA0","#8560C8","#B494E8"],
    // Nachgetragen (16.10., Sprite-Fit 4-Sterne-Batch A, Mavra: Portrait zeigt ein ROTES
    // Lederoberteil mit dunklen Riemen, s. public/portraits/mavra.jpg — der Sprite trug
    // bislang die unveraenderte "leder_frau"-Grundrampe, also natuerliches Braun, nie Rot).
    // Rein additiv wie "violett" oben (neuer Schluessel, keine bestehende Rampe angetastet),
    // gleiche 6-Stufen-Struktur dunkel->hell.
    rot:   ["#2A0A08","#5A1410","#8A1F18","#B32A20","#D94A38","#F08068"],
    // Nachgetragen (16.10., Sprite-2-Stern-Batch B): Orichalcos (dunkelblaue Robe mit roter
    // Schaerpe, s. public/portraits/orichalcos.jpg) und Pinkypie (dunkelblaues Hexen-Ornat,
    // s. public/portraits/pinkypie.jpg) brauchen beide einen kuehlen Navy-Ton, den es bisher
    // nicht gab (gold/bronze/dunkel(grau)/violett, aber kein reines Blau) — dieselbe additive
    // Erweiterung wie "violett" fuer Brobot (13.10.), kein neuer Layer, nur eine sechste
    // Rampe in derselben Tabelle, sofort fuer beliebig viele weitere Charaktere wiederverwendbar
    // (Grundsatz "keine Asset-Exklusivitaet", s. sprite-fit-bewertungssystem.md).
    blau:  ["#0A1228","#152450","#203878","#2C4FA2","#4A74C8","#86AEEA"],
    // Nachgetragen (16.10., Sprite-Fit 3-Sterne-Batch A): Cassandra und Elara (beide
    // "gruene Lederruestung" laut eigenem fehlendesDetail, s. public/portraits/cassandra.jpg
    // und public/portraits/elara.jpg) brauchten beide einen Waldgruen-Ton, den es bisher
    // nicht gab (gold/bronze/dunkel/violett/rot/blau, aber kein Gruen) — dieselbe additive
    // Erweiterung wie "violett"/"rot"/"blau" oben, sofort fuer beliebig viele weitere
    // Charaktere wiederverwendbar (keine Asset-Exklusivitaet).
    gruen: ["#0F2210","#1D3D1A","#2F5C26","#4A7A37","#79A855","#B9D98C"],
    // Nachgetragen (16.10., Sprite-Fit 3-Sterne-Batch A, Clara: Portrait zeigt eine
    // Eiskoenigin in HELLEM Eisblau-Weiss mit Gold-Filigran, nicht in durchgehendem Gold,
    // s. public/portraits/clara.jpg) — "blau" oben ist ein saettigtes Marineblau (dunkelster
    // Ton fast schwarz), kein passender heller Eis-Ton. Rein additiv, eigene 6-Stufen-Rampe
    // von dunklem Stahlblau bis fast weissem Eis.
    eis:   ["#1A2A38","#2E4A5C","#4A7490","#6FA0B8","#A8D4E0","#EAFBFF"],
    // Nachgetragen (16.10., Sprite-Fit 3-Sterne-Batch B): Lady Yueqin (smaragd-/jadegruene
    // Seidenrobe, s. public/portraits/lady-yueqin.jpg) braucht einen dunklen Jade-/Tuerkiston,
    // den es bisher nicht gab (gold/bronze/dunkel/violett/rot/blau, aber kein Gruen). Dieselbe
    // additive Erweiterung wie "violett"/"rot"/"blau" oben (neuer Schluessel, keine bestehende
    // Rampe angetastet), gleiche 6-Stufen-Struktur dunkel->hell, aus dem Portrait abgetastet
    // (dunkles Jadegruen bis helles Seegruen).
    tuerkis:["#071A16","#123B30","#1D5C4A","#2C7F68","#4AAB8F","#7FD4BB"]
  };
  const ruestGefaerbt={};
  function spriteRuest(key,ton){
    if(!ton||!RUEST_TON[ton])return sprBild[key];
    const id=key+"|r"+ton;
    if(!ruestGefaerbt[id]){
      const im=sprBild[key];
      if(!im||!im.complete||!im.width)return im;
      const c=document.createElement("canvas");c.width=im.width;c.height=im.height;
      const x=c.getContext("2d",{willReadFrequently:true});x.drawImage(im,0,0);
      const d=x.getImageData(0,0,c.width,c.height),q=d.data;
      const quelle=im.__ruestRampe!==undefined?im.__ruestRampe:(im.__ruestRampe=quellRampeRuest(d));
      if(!quelle)return im;
      const ziel=RUEST_TON[ton].map(h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)]);
      for(let i=0;i<q.length;i+=4){
        if(q[i+3]===0)continue;
        for(let k=0;k<quelle.length;k++){
          if(trifft(q,i,quelle[k])){q[i]=ziel[k][0];q[i+1]=ziel[k][1];q[i+2]=ziel[k][2];break;}
        }
      }
      x.putImageData(d,0,0);ruestGefaerbt[id]=c;
    }
    return ruestGefaerbt[id];
  }

  // ===================================================================================
  // FOOTBALL-TRIKOT IN TEAMFARBE (05.09., Recherche Abschnitt 3.4 Stufe 2, Chris' Auftrag
  // "die 24 verfuegbaren Stofffarben sollten nach Team eingefaerbt werden koennen"). Anders
  // als RUEST_TON (drei FESTE Tabellen: gold/bronze/dunkel) ist die Zielfarbe hier NICHT
  // vorher bekannt — --home/--away sind pro Match/Theme verschiedene Akzentfarben (s.
  // css()-Kommentar oben, "Spielernamen auf dem Feld in Teamfarbe"). Statt 24 vorgerechnete
  // Rampen (eine je moegliche Stoff-Ausgangsfarbe des LPC-Sets) wird deshalb EINE Rampe aus
  // der jeweiligen Akzentfarbe SELBST erzeugt — sechs Stufen dunkel->hell, wie jede
  // RUEST_TON-Tabelle, nur algorithmisch statt von Hand ausgesucht. Die Lightness-Stufen
  // sind an den drei bestehenden RUEST_TON-Rampen abgelesen (HSL nachgerechnet: L laeuft
  // dort von ~0,09 auf ~0,8, S faellt zum hellen Ende hin leicht ab, damit der hellste Ton
  // nicht in reinweiss "auswaescht") — keine neu erfundene Formel, sondern derselbe Verlauf,
  // den der Baukasten fuer Metall/Leder schon benutzt.
  function hexZuHsl(hex){
    const h=hex.replace("#","");
    const r=parseInt(h.slice(0,2),16)/255,g=parseInt(h.slice(2,4),16)/255,b=parseInt(h.slice(4,6),16)/255;
    const mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2;
    let hue=0,s=0;
    if(mx!==mn){
      const d=mx-mn;
      s=l>0.5?d/(2-mx-mn):d/(mx+mn);
      if(mx===r)hue=(g-b)/d+(g<b?6:0);
      else if(mx===g)hue=(b-r)/d+2;
      else hue=(r-g)/d+4;
      hue*=60;
    }
    return [hue,s,l];
  }
  function hslZuRgb(h,s,l){
    h=((h%360)+360)%360;
    const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs((h/60)%2-1)),m=l-c/2;
    let r=0,g=0,b=0;
    if(h<60){r=c;g=x;b=0;}else if(h<120){r=x;g=c;b=0;}else if(h<180){r=0;g=c;b=x;}
    else if(h<240){r=0;g=x;b=c;}else if(h<300){r=x;g=0;b=c;}else{r=c;g=0;b=x;}
    return [Math.round((r+m)*255),Math.round((g+m)*255),Math.round((b+m)*255)];
  }
  // Stufen [Lightness, Saettigungsfaktor] dunkel->hell, sechs Eintraege wie
  // "football_stoff" (RUEST_QUELLEN) — Index i der Rampe ersetzt Index i der Quellrampe,
  // dieselbe Zuordnung wie ziel[k] in spriteRuest oben.
  const FOOTBALL_STOFF_STUFEN=[[0.10,1.00],[0.24,1.00],[0.38,0.96],[0.52,0.90],[0.68,0.78],[0.86,0.55]];
  const teamRampenCache={};
  function footballTeamRampe(hex){
    if(!hex)return null;
    if(teamRampenCache[hex])return teamRampenCache[hex];
    const [hue,s]=hexZuHsl(hex);
    const rampe=FOOTBALL_STOFF_STUFEN.map(([l,sFak])=>hslZuRgb(hue,Math.min(1,s*sFak),l));
    return teamRampenCache[hex]=rampe;
  }
  const stoffGefaerbt={};
  function spriteTeamStoff(key,teamHex){
    if(!teamHex)return sprBild[key];
    const id=key+"|t"+teamHex;
    if(!stoffGefaerbt[id]){
      const im=sprBild[key];
      if(!im||!im.complete||!im.width)return im;
      const c=document.createElement("canvas");c.width=im.width;c.height=im.height;
      const x=c.getContext("2d",{willReadFrequently:true});x.drawImage(im,0,0);
      const d=x.getImageData(0,0,c.width,c.height),q=d.data;
      const quelle=RUEST_QUELLEN.find(r=>r.name==="football_stoff").rgb;
      const ziel=footballTeamRampe(teamHex);
      for(let i=0;i<q.length;i+=4){
        if(q[i+3]===0)continue;
        for(let k=0;k<quelle.length;k++){
          if(trifft(q,i,quelle[k])){q[i]=ziel[k][0];q[i+1]=ziel[k][1];q[i+2]=ziel[k][2];break;}
        }
      }
      x.putImageData(d,0,0);stoffGefaerbt[id]=c;
    }
    return stoffGefaerbt[id];
  }

  // ===================================================================================
  // BEINE/HOSE UEBER DIE RUESTUNGSFARBE — Chris' Meldung "viele Spieler haben gar keine
  // Hose oder Beinkleidung, oder da stimmt was nicht".
  //
  // Nachgemessen, nicht vermutet: keins der 266 Blaetter im ANIMIERTEN Baukasten (walk/
  // slash/shoot/hurt) traegt eine eigene Bein-/Hosenebene — nur die STEHENDE Vorschau
  // (B_FIGUR, "beine"/"stiefel") kennt so etwas, fuer die animierte Kampfansicht (zeichne-
  // Sprite/BAU) gibt es sie nicht. "plate_walk" und "leder_walk" sind reine BRUSTSTUECKE
  // (Bildbefund): keins der beiden Blaetter deckt mehr als die obere Haelfte der Zelle ab.
  // Was darunter zu sehen ist, ist ausnahmslos body_walk/bodyw_walk selbst — ein nackter,
  // hautfarbener Koerper. JEDE Ruestung endete an der Taille, gleich ob Platte oder Leder,
  // gleich welcher der 144 Charaktere: keine Einzelfaelle in BAU, sondern eine Luecke im
  // Baukasten selbst, seit es die Ebene gibt.
  //
  // Der Fix haengt sich an das, was es schon gibt: dieselbe Materialrampe, die den
  // Brustharnisch faerbt (RUEST_QUELLEN/RUEST_TON), faerbt jetzt auch die BEIN-Pixel der
  // Koerperebene ein — automatisch, fuer jeden mit gesetztem `ruest`, ohne dass eine
  // einzelne BAU-Zeile angefasst werden muss. Ein Ritter in goldener Platte bekommt damit
  // goldene Beine, ein Haeuptling in dunklem Leder dunkle Lederbeine, im selben Ton wie
  // sein Oberkoerper — genau Chris' zweite Vorgabe ("wenn oben schwere Ruestung, soll das
  // unten mitgehen").
  //
  // Wo "Bein" beginnt, ist am Blatt selbst nachgemessen: bei y<=48 (innerhalb der 64px-
  // Zelle) bildet body_walk in JEDER der vier Blickrichtungen und JEDEM Laufbild einen
  // einzigen zusammenhaengenden Klumpen (Torso+Arme, nach der Armspreizung um y~41 wieder
  // vereint) — ab y=51 teilt er sich zuverlaessig in zwei getrennte Beine. 48 nimmt die
  // Huefte noch mit ins Bein, sonst bliebe ein heller hautfarbener Guertelrand stehen.
  const BEIN_Y=48;
  const beineGefaerbt={};
  function spriteBeine(key,hautTon,ruestKey,ruestTon){
    const hautZiel=HAUT[hautTon];
    const quelleDef=RUEST_QUELLEN.find(r=>r.name===ruestKey);
    if(!hautZiel||!quelleDef)return sprite(key,hautTon);
    const id=key+"|"+hautTon+"|"+ruestKey+"|"+(ruestTon||"-");
    if(beineGefaerbt[id])return beineGefaerbt[id];
    const roh=sprBild[key];
    if(!roh||!roh.complete||!roh.width)return roh;
    const c=document.createElement("canvas");c.width=roh.width;c.height=roh.height;
    const x=c.getContext("2d",{willReadFrequently:true});x.drawImage(roh,0,0);
    const d=x.getImageData(0,0,c.width,c.height),q=d.data;
    const quelle=roh.__rampe!==undefined?roh.__rampe:(roh.__rampe=quellRampe(d));
    if(!quelle)return sprite(key,hautTon);
    const hz=hautZiel.map(h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)]);
    const beinTon=(ruestTon&&RUEST_TON[ruestTon])
      ? RUEST_TON[ruestTon].map(h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)])
      : quelleDef.rgb;
    const w=c.width;
    for(let i=0;i<q.length;i+=4){
      if(q[i+3]===0)continue;
      const py=Math.floor((i/4)/w)%64; // Zeile INNERHALB der 64px-Zelle, unabhaengig von Blattzeile/Spalte.
      const ziel=py>=BEIN_Y?beinTon:hz;
      for(let k=0;k<quelle.length;k++){
        if(trifft(q,i,quelle[k])){q[i]=ziel[k][0];q[i+1]=ziel[k][1];q[i+2]=ziel[k][2];break;}
      }
    }
    x.putImageData(d,0,0);
    beineGefaerbt[id]=c;
    return c;
  }

  function sprite(key,ton){
    if(!ton)return sprBild[key];
    const id=key+"|"+ton;
    if(!sprGefaerbt[id]){
      const im=sprBild[key];
      if(!im||!im.complete||!im.width)return im;
      sprGefaerbt[id]=faerbe(im,ton);
    }
    return sprGefaerbt[id];
  }

  // WAFFEN-EINFAERBUNG per Flat-Color (16.10., Chris' Fund: Aeon Flux traegt laut Portrait ein
  // ROSA leuchtendes Energieschwert, s. public/portraits/aeon-flux.jpg — der bisherige
  // "arkan"-Partikel-Effekt faerbt nur die Luft NEBEN der Klinge, nicht die Klinge selbst).
  // sprite()/faerbe() oben sind RAMPEN-Tausch (suchen eine bekannte Quellfarbfolge im Bild und
  // ersetzen sie 1:1) — fuer ein ungefaerbtes Stahlschwert, das komplett in einer Zielfarbe
  // LEUCHTEN soll, ist das die falsche Technik (keine passende Quellrampe zu suchen). Stattdessen
  // dieselbe Flat-Color-Technik wie bHolEingefaerbt() (s. dort, Zeile ~193: "color"/"multiply"-
  // Blend ueber das ganze Blatt plus destination-in als Silhouetten-Maske) — hier nur auf
  // sprBild (den ueber sprite()/zeichne() geladenen Baukasten-Bestand) statt bBild angewendet,
  // weil Schwert/Bogen aus SPRITES/sprBild kommen, nicht aus B_SPRITES/bBild (s. zeichneB-
  // Kommentar weiter unten: Axt/Stab/Zweihaender liegen dagegen in bBild und nutzen
  // bHolEingefaerbt() direkt, unveraendert).
  const sprGefaerbtFlaeche={};
  function sprEingefaerbt(key,farbe,modus){
    if(!farbe)return sprite(key,null);
    const id="farbe|"+key+"|"+farbe+"|"+(modus||"farbe");
    if(!sprGefaerbtFlaeche[id]){
      const im=sprBild[key];
      if(!im||!im.complete||!im.width)return im;
      const c=document.createElement("canvas");c.width=im.width;c.height=im.height;
      const cx=c.getContext("2d");
      cx.drawImage(im,0,0);
      cx.globalCompositeOperation=modus==="multiply"?"multiply":"color";
      cx.fillStyle=farbe;
      cx.fillRect(0,0,c.width,c.height);
      cx.globalCompositeOperation="destination-in";
      cx.drawImage(im,0,0);
      cx.globalCompositeOperation="source-over";
      sprGefaerbtFlaeche[id]=c;
    }
    return sprGefaerbtFlaeche[id];
  }

  // HAAR-/BART-EINFAERBUNG fuer die animierte Ansicht — dieselbe Idee wie spriteRuest,
  // nur gegen B_HAAR (bereits fuer die Kader-Vorschau vorhanden) statt HAUT/RUEST_TON.
  // Erkennt die Quellrampe im Blatt automatisch (wie quellRampe() fuer Haut), statt sie
  // zu erfinden — dieselbe Vorsicht wie beim Hautrampen-Fund oben.
  const HAAR_RAMPEN=Object.keys(B_HAAR).map(k=>({name:k,
    rgb:B_HAAR[k].map(h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)])}));
  function quellRampeHaar(q){
    let best=null,bestN=0,gesamt=0;
    for(let i=0;i<q.data.length;i+=4)if(q.data[i+3]>200)gesamt++;
    for(const r of HAAR_RAMPEN){
      let n=0;
      for(let i=0;i<q.data.length;i+=4){
        if(q.data[i+3]<=200)continue;
        for(const c of r.rgb)if(trifft(q.data,i,c)){n++;break;}
      }
      if(n>bestN){bestN=n;best=r;}
    }
    return (bestN*100/Math.max(1,gesamt))>=50?best.rgb:null;
  }
  const haarGefaerbt={};
  function spriteHaar(key,ton){
    if(!ton||!B_HAAR[ton])return sprBild[key];
    const id=key+"|h"+ton;
    if(!haarGefaerbt[id]){
      const im=sprBild[key];
      if(!im||!im.complete||!im.width)return im;
      const c=document.createElement("canvas");c.width=im.width;c.height=im.height;
      const x=c.getContext("2d",{willReadFrequently:true});x.drawImage(im,0,0);
      const d=x.getImageData(0,0,c.width,c.height),q=d.data;
      const quelle=im.__haarRampe!==undefined?im.__haarRampe:(im.__haarRampe=quellRampeHaar(d));
      if(!quelle)return im;
      const ziel=B_HAAR[ton].map(h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)]);
      for(let i=0;i<q.length;i+=4){
        if(q[i+3]===0)continue;
        for(let k=0;k<quelle.length;k++){
          if(trifft(q,i,quelle[k])){q[i]=ziel[k][0];q[i+1]=ziel[k][1];q[i+2]=ziel[k][2];break;}
        }
      }
      x.putImageData(d,0,0);haarGefaerbt[id]=c;
    }
    return haarGefaerbt[id];
  }

  // ZUSCHAUERBAENKE (30.12., Sichtung: "keine zwei Nachbarbaenke gleich"): je Arena liegt ein Streifen mit acht verschiedenen
  // Gruppen (bank_sitz/bank_jubel, je 64 breit). `saat` waehlt Gruppe und Spiegelung; der Aufrufer gibt Nachbarn verschiedene
  // Zahlen (z. B. i*3+reihe*5). Reine Anzeige, je Gruppe einmal ausgeschnitten.
  function publikumBank(streifen,saat){
    if(!streifen)return streifen||null;
    const breit=streifen.naturalWidth||streifen.width; if(breit<512)return streifen;
    const s=((Math.floor(saat)%16)+16)%16, merk=publikumBank.merk||(publikumBank.merk=new WeakMap());
    let l=merk.get(streifen); if(!l){ l=[]; merk.set(streifen,l); }
    let c=l[s];
    if(!c){
      const h=streifen.naturalHeight||streifen.height;
      c=document.createElement("canvas"); c.width=64; c.height=h; c.naturalWidth=64; c.naturalHeight=h; c.complete=true;
      const g=c.getContext("2d"); if(s>=8){ g.translate(64,0); g.scale(-1,1); }
      g.drawImage(streifen,(s%8)*64,0,64,h,0,0,64,h); l[s]=c;
    }
    return c;
  }
