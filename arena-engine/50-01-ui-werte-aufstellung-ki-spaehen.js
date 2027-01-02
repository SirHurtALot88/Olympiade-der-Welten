  function stats(p,dId){const rec=rezeptVon(dId),o={};
    for(const k of KEYS)o[k]=mische(p,rec[k]);
    o.MANA=mische(p,MANAREZEPT);
    return o;}
  // ECHTE KAMPFWERTE FUER DIE VORSCHAU (Opus-Review/Fable-Audit, 03.11.): renderBoard()
  // zeigte bisher stats(p,disc) direkt -- den ROHENTWURF vor Slot-/Form-/Mutator-Aufschlag
  // und vor aufEignung(). Nur bei Eignung genau 50 stimmte das zufaellig; bei Eignung 80
  // zeigte das Board z.B. "Leben 300" statt der tatsaechlichen 365, die baueEinheit() fuer
  // den echten Kampf ausrechnet -- Stars wurden dadurch systematisch zu schwach angezeigt.
  // Dieselben sechs Schritte wie baueEinheit() (engPunkte/breitPunkte/eigWert/attr/sMod),
  // nur ohne die rein positionalen Felder (side/row/x/y/id/...), die eine Vorschau nicht
  // braucht -- ABSICHTLICH eine eigene, kleine Funktion statt baueEinheit() selbst
  // umzubauen: die Vorschau darf nie das Risiko tragen, am echten, gezaehlten Kampf (dessen
  // Fingerabdruck in mehreren Tests bit-identisch geprueft wird) auch nur ein Bit zu aendern.
  function kampfwerteVorschau(p,d,slId){
    const engPunkte=slId?slotAufschlag(p,slId,d):0;
    const breitPunkte=breitPunkteVon(p,d);
    const eigOhneMutator=(p.d[d]!=null?p.d[d]:gewichtet(p.a,BASIS_JE_DISC[d]||{}))+engPunkte+breitPunkte+eigHebung(p,d);
    const eigWert=eigOhneMutator+eigMutator(p,d);
    let attr=mitAufschlag(gehoben(p),engPunkte,betroffeneAttribute(slId,d,true),d);
    attr=mitAufschlag(attr,breitPunkte,betroffeneAttribute(slId,d,false),d);
    return aufEignung(stats({...p,a:attr},d),eigWert);
  }
  // NUR GANZE ZAHLEN ANZEIGEN (Chris, 08.11.: "bitte nur gerade Zahlen zeigen").
  // aufEignung() skaliert LP/ANG/VER mit einem krummen Faktor; die aufgeklappte Karte
  // in der Aufstellung zeigte deshalb "LP 89.48130901737728 · ANG 82.36347761826772".
  // Gerundet wird NUR fuer die Anzeige -- kampfwerteVorschau() und der Kampf rechnen
  // weiter mit den ungerundeten Werten.
  const kampfzahl=(x)=>String(Math.round(Number(x)||0));
  function kampfwerteZeile(s){
    return "LP "+kampfzahl(s.LP)+" · ANG "+kampfzahl(s.ANG)+" · VER "+kampfzahl(s.VER)+" · TMP "+kampfzahl(s.TMP);
  }
  // Anzeige-Hilfe: was ein Grundschlag dieses Spielers gegen eine bestimmte Verteidigung
  // wirklich abzieht. Dieselbe Rechnung, die die Arena fuehrt.
  const dmgOf=(atk,vr)=>Math.max(1,Math.round(12*(atk/50)*(100/(100+vr))));

  let disc="tdm",sel=null;
  const place={},order={},zielOf={};
  // DIE PERSOENLICHKEIT WIRD NICHT GEWAEHLT — SIE ENTSTEHT.
  // Aus Klasse, Rasse, Unterklassen und Traits. Alles Daten, die es im Spiel schon gibt.
  // Jede Quelle vergibt Punkte; wer die meisten hat, gewinnt. Damit ist die Herleitung
  // nachvollziehbar und laesst sich im Tooltip auch begruenden.
  const PW={
    klasse:{Tank:{bollwerk:3},Templar:{bollwerk:3},Berserker:{draufgaenger:3},Charger:{draufgaenger:2},
      Rogue:{schleicher:3},Sprinter:{schleicher:2},Bard:{opportunist:2},Overseer:{opportunist:2},
      Mage:{opportunist:2},Tactician:{opportunist:2},Warlord:{duellant:2},Hero:{duellant:2},Badass:{duellant:2},Kosten:{duellant:1}},
    rasse:{Construct:{bollwerk:1},Animal:{draufgaenger:1},Divine:{beschuetzer:1},Demon:{draufgaenger:1},
      Elf:{schleicher:1},Orc:{draufgaenger:1},Human:{duellant:1},Alien:{opportunist:1}},
    sub:{Guardian:{beschuetzer:3},Knight:{bollwerk:2},Behemoth:{bollwerk:2},Assassin:{draufgaenger:2},
      Ninja:{schleicher:3},Agent:{schleicher:2},Trickster:{opportunist:2},Servant:{beschuetzer:1},
      Warrior:{duellant:2},Destroyer:{draufgaenger:2},Monk:{bollwerk:1},Beast:{draufgaenger:1},
      Angel:{beschuetzer:2},Alchemist:{opportunist:1},Warlock:{opportunist:1},Bot:{bollwerk:1},
      Apparition:{schleicher:1},Augmented:{duellant:1},Jungle:{bollwerk:1},Druid:{beschuetzer:1},
      "Pet Master":{opportunist:1}},
    plus:{Loyal:{beschuetzer:2},Diligent:{bollwerk:1},FiredUp:{draufgaenger:2},Ambitious:{duellant:1},
      Caring:{beschuetzer:2},Altruistic:{beschuetzer:2},Cool:{schleicher:1},Motivated:{duellant:1},
      Relaxed:{opportunist:1},Flexible:{opportunist:2},Healthy:{bollwerk:1},Eloquent:{beschuetzer:1}},
    minus:{FaintHearted:{schleicher:2},Renegade:{draufgaenger:2},Feisty:{draufgaenger:1},Paranoid:{opportunist:2},
      Devious:{opportunist:1},ColdBlooded:{duellant:1},Lazy:{opportunist:1},Timid:{schleicher:2},
      Obsessive:{duellant:1},Manipulative:{opportunist:1},Mercenary:{opportunist:1}}
  };
  function leitePers(p){
    const sc={},warum=[];
    const add=(tab,key,label)=>{const w=tab[key];if(!w)return;
      for(const[k,v]of Object.entries(w))sc[k]=(sc[k]||0)+v;warum.push(label);};
    add(PW.klasse,p.c,p.c);
    add(PW.rasse,p.r,p.r);
    (p.sub||[]).forEach(x=>add(PW.sub,x,x));
    (p.tp||[]).forEach(x=>add(PW.plus,x,x));
    (p.tn||[]).forEach(x=>add(PW.minus,x,x));
    let best="duellant",bv=-1;
    for(const[k,v]of Object.entries(sc))if(v>bv){bv=v;best=k;}
    return{key:best,warum};
  }
  const persOf={},persWarum={};
  // `neuPersBerechnen()`: fuellt persOf/persWarum aus dem AKTUELLEN SQUAD/OPP neu. `const`
  // bleibt bewusst `const` — geleert und neu befuellt statt neu deklariert, damit jede
  // Closure, die auf dieselbe Referenz zeigt (behav/baueEinheit/renderKader/bauSpurt/...),
  // den aktuellen Stand sieht. Muss nach JEDEM Austausch von SQUAD/OPP nach dem Start laufen
  // (s. kaderSetzen() und disziplinProbe()s Kaderfamilie weiter unten) — sonst bleibt
  // persOf auf der Belegung vom Modul-Start eingefroren und jeder neue Spieler faellt auf
  // den generischen "duellant"-Fallback zurueck (s. PR-Beschreibung fuer den Befund).
  function neuPersBerechnen(){
    for(const k in persOf)delete persOf[k];
    for(const k in persWarum)delete persWarum[k];
    [...SQUAD,...OPP].forEach(p=>{const r=leitePers(p);persOf[p.n]=r.key;persWarum[p.n]=r.warum;});
  }
  // Beide Seiten. Vorher lief das nur ueber SQUAD, und die Gegner bekamen ihre
  // Persoenlichkeit stattdessen aus einer Rotation ["bollwerk","draufgaenger",...][i%6].
  // Damit hing das Verhalten eines Gegners an seiner Zeilennummer statt an seiner Klasse.
  neuPersBerechnen();
  // NUR MOCKUP OHNE ECHTEN KADER (Chris' Handtest 29.12.: TDM mit 6 statt 5 Kaempfern, 1:31). `place` ist nach NAMEN
  // geschluesselt, und die Beispielnamen sind echte Spieler der Welt. Mit echtem Kader liefen diese Listen mit: wer so hiess und
  // nicht anders aufgestellt war, trat in TDM/Spurt zusaetzlich an oder verdraengte einen Aufgestellten -- auf beiden Seiten.
  // Ein Umschlag NUR mit Regel-Feldern (ohne heim/gast) laesst die Mockup-Kader stehen und behaelt deshalb auch ihre Aufstellung.
  if(!(echterKader&&((echterKader.heim&&echterKader.heim.length)||(echterKader.gast&&echterKader.gast.length)))){
    // Startbelegung: die beste aller Zuteilungen von elf Spielern auf sechs Slots
    // (332.640 Moeglichkeiten, durchgerechnet mit den echten Slot-Profilen), Summe 361,4.
    // Draco hat mit 66,1 den hoechsten TDM-Wert des Kaders und steht trotzdem als
    // Shotcaller — seine Charisma 89 bringt dort nur +0,4, aber jeder andere Slot kostet
    // das Team mehr, als er Draco einbringt. Genau solche Abwaegungen sollen sichtbar
    // werden. Krolach ist der grosse Gewinner: +8,5 als Vanguard, die Obergrenze.
    [["Krolach","vanguard"],["Johanna","holdline"],["Lava Golem","breaker"],
     ["Rhyx'Tal","skirmisher"],["Draco","shotcaller"],["King Arlen Morgolor","rallypoint"]]
      .forEach(([n,sl])=>{place[n]={d:"tdm",slot:sl};order[n]=slotOrd(sl);});
    // Spurt hat im Entwurf noch keine Slot-Rollen — die liegen im Spiel unter derselben
    // Funktion bereit, sind hier aber nicht abgeschrieben. Bis dahin behelfsweise ohne Slot.
    [["Jorund","blockstart"],["Lulu","acceleration"],
     ["Xelara","topspeed"],["Gram","lanecontrol"]]
      .forEach(([n,sl])=>{place[n]={d:"spurt",slot:sl};order[n]=slotOrd(sl);});
  }

  // DIE ECHTE AUFSTELLUNG AUS DEM SPIEL — und sie kommt bewusst ERST HIER, nach der
  // Beispiel-Tafel darueber.
  //
  // `place` ist die Tabelle „welcher Spieler steht in welchem Slot welcher Disziplin",
  // Spielername -> {d, slot}. Gefuellt hat sie bisher AUSSCHLIESSLICH die
  // Aufstellungstafel dieses Mockups (die beiden Listen darueber). Der Produktivpfad
  // reichte nur Kader durch, nie eine Aufstellung — deshalb lief `slotFuer` in
  // bauFeldspiel immer in den Reihum-Rueckfall, und Chris' Zuweisung („der Center gehoert
  // unter den Korb") hatte auf das Spiel keinerlei Wirkung. Es fehlte das Rohr, nicht die
  // Buchse.
  //
  // WARUM DIE REIHENFOLGE ZAEHLT — nachgemessen, nicht vermutet: eingespielt VOR den
  // beiden Listen kam von sechs gesetzten Basketball-Spielern genau EINER an. `place[n]`
  // ist eine Zuweisung, kein Zusammenfuegen; die Beispiel-Tafel ueberschrieb jeden
  // Spieler, den sie selbst kennt. Uebrig blieb der einzige, der in keiner der beiden
  // Beispiel-Listen steht.
  //
  // Die echte Aufstellung gewinnt also gegen die Beispiel-Aufstellung: sie kommt aus dem
  // Spielstand, jene ist Anschauungsmaterial fuer den Standalone-Betrieb. Ein Spieler,
  // den der Manager auf einen Feldspiel-Slot gesetzt hat, wird damit aus der
  // Beispiel-Aufstellung herausgeloest — richtig so, er kann nicht in zwei Disziplinen
  // gleichzeitig antreten.
  //
  // Fehlt die Aufstellung ganz — Standalone, Artefakt, alte Aufrufer, kein Entwurf
  // gesetzt —, bleibt alles wie bisher. Das ist die Bedingung, unter der jede bestehende
  // Messung gueltig bleibt.
  //
  // ZWEI WIRKUNGEN, und die zweite ist die groessere: `slotFuer` gibt dem Spieler seinen
  // Slot-Aufschlag (+-8,5 ueber slotAufschlag), UND `inDisc()` waehlt aus, WER ueberhaupt
  // antritt — mit gesetzter Aufstellung spielt, wen der Manager gesetzt hat, statt der
  // besten n nach Disziplinwert.
  if(echterKader&&echterKader.aufstellung&&typeof echterKader.aufstellung==="object"){
    for(const n of Object.keys(echterKader.aufstellung)){
      const e=echterKader.aufstellung[n];
      if(e&&typeof e.d==="string"&&typeof e.slot==="string"){
        // DRITTES FELD `haltung` (04.10., Uebergabe {d,slot,haltung} aus dem Grundgeruest der
        // Konsultation 02.10., Zeile 0): optional, nur uebernommen, wenn es ein String ist.
        // Gelesen ausschliesslich von buehneHaltungVon() — und dort nur, solange das Flag der
        // jeweiligen Disziplin an ist (BUEHNE_FLAGS). Fehlt es (jeder heutige Aufrufer), ist
        // `place[n]` exakt das alte {d,slot}.
        place[n]=typeof e.haltung==="string"?{d:e.d,slot:e.slot,haltung:e.haltung}:{d:e.d,slot:e.slot};
        // BESTER GEGEN BESTEN (29.12., lib/lineups/duell-paarung.ts): Duell-Rang im eigenen Team, nur unter der Regel gesetzt.
        if(Number.isInteger(e.paar)&&e.paar>=0)place[n].paar=e.paar;
        // STAFFEL O7 "EINGESPIELTE PAARE" (11.10., lib/season/staffel-wechsel-paar-bonus-service.ts):
        // drei weitere optionale Felder, nur am NEHMER eines Paares mit Geschichte gesetzt —
        // Bonus auf Q, Name des erwarteten Gebers, "eingespielt". Uebernommen nur vollstaendig
        // und typrichtig; sonst bleibt `place[n]` exakt wie oben. Gelesen ausschliesslich von
        // bauSpurt()/setz() fuer die Staffel und im WECHSEL-Block (staffelPaarVon()). Die
        // Obergrenze (STAFFEL_PAAR_BONUS_MAX) greift erst dort — die Konstante steht weiter
        // unten und ist hier, beim Modul-Aufbau, noch nicht initialisiert.
        if(typeof e.wechselPaarBonus==="number"&&Number.isFinite(e.wechselPaarBonus)&&e.wechselPaarBonus>0
           &&typeof e.wechselPaarGeber==="string"&&e.wechselPaarGeber){
          place[n].wechselPaarBonus=e.wechselPaarBonus;
          place[n].wechselPaarGeber=e.wechselPaarGeber;
          place[n].wechselPaarEingespielt=e.wechselPaarEingespielt===true;
        }
        // P4 ECHTE FORMKARTE/INTENSITAET (s. breitPunkteVon()): nur uebernommen, wenn `form` eine
        // endliche Zahl ist — die App setzt das Feld ausschliesslich fuer Disziplinen in
        // FORMKARTEN_ECHT_DISCIPLINE_IDS. Fehlt es, bleibt `place[n]` exakt wie oben.
        if(typeof e.form==="number"&&Number.isFinite(e.form)){
          place[n].form=e.form;
          if(e.intensitaet==="schonen"||e.intensitaet==="normal"||e.intensitaet==="push")place[n].intensitaet=e.intensitaet;
        }
        // BREAKING-WAFFENFOLGE (22.11., lib/lineups/breaking-waffen.ts): optionale Waffe je eigenem Gang; nur uebernommen, wenn es
        // ein Feld ist, und nur fuer Breaking. Gelesen ausschliesslich von ttWaffeWaehlen() (ungueltige Eintraege faellt dort die KI).
        if(e.d==="breaking"&&Array.isArray(e.waffen))place[n].waffen=e.waffen.slice(0,6);
        // ANWEISUNG (23.12., 20-06): vom Manager in der Einsatzliste gewaehlt; nur eine der vier bekannten, nur TDM und Zeitfahren. Fehlt sie, entscheidet der Standard (chaStandard).
        if((e.d==="tdm"||e.d==="time-trial")&&chaGueltig(e.anweisung))place[n].anweisung=e.anweisung;
        // ROLLEN IM TIME TRIAL (02.01., Stempel rennRollen, 61-12c): Rolle, Schuetzling und "geht mit" aus dem Rollen-Bildschirm bzw. dessen Vorschlag.
        if(e.d==="time-trial"&&typeof e.rolle==="string"){ place[n].rolle=e.rolle; if(typeof e.rolleFuer==="string")place[n].rolleFuer=e.rolleFuer; if(typeof e.rolleGehtMit==="string")place[n].rolleGehtMit=e.rolleGehtMit; }
        order[n]=slotOrd(e.slot);
      }
    }
  }

  // Ein Tooltip wie im Vorbild: Titel plus genaue Wirkung. Was hier steht, TUT die
  // Simulation — sonst darf es hier nicht stehen.
  //
  // GEMELDET (Chris, 25.08.): „die tooltips im end screen von Schaden Erlitten und IMP
  // funktionieren nicht man soll sehen wie es sich zusammen setzt". Im Browser nachgestellt
  // (Playwright, TDM bis zum Endscreen durchgespielt, echter Maus-Hover): die Zelle bekommt
  // beim Hover korrekt Titel UND Aufschluesselung (tipOn/impZerlegung liefern nicht-leeren
  // Text) — der Bug liegt nicht in den Daten, sondern in der Platzierung der Box selbst.
  // `tipBox` haengte bisher an `document.body`, alle Regeln in battle-mode.css stehen aber
  // unter `.oly-battle-arena .tipbox` (dieselbe Kapselung wie ueberall in dieser Datei, s.
  // FARBWURZEL-Befund weiter unten). Ein body-Kind ist dort NIE ein Nachfahre — weder
  // standalone (das Skript haengt hinter, nicht in, .oly-battle-arena) noch eingebettet
  // (FoundationBattleArenaHost.tsx haengt das Skript als GESCHWISTER von .oly-battle-arena
  // ein, nicht als Kind). Die Box blieb dadurch vollstaendig unstyled: position:static statt
  // absolute, kein Hintergrund, keine Farbe — sie landete unsichtbar ganz unten im
  // Seitenfluss, weit ausserhalb des Bildschirms, waehrend die gesetzten inline-Koordinaten
  // (style.top/left) ohne position:absolute wirkungslos blieben. Nachgemessen: exakt dieselbe
  // Ursache traf schon den Canvas-Farb-Bug (s. FARBWURZEL unten) — derselbe Fix hier: den
  // naechsten `.oly-battle-arena`-Vorfahren suchen, `document.body` bleibt der Rueckfall,
  // falls die Klasse einmal fehlt (dann verhaelt es sich wie bisher, nichts wird schlechter).
  const TIPWURZEL=document.querySelector(".oly-battle-arena")||document.body;
  const tipBox=document.createElement("div");tipBox.className="tipbox";tipBox.hidden=true;
  TIPWURZEL.appendChild(tipBox);
  function tipOn(node,titel,text){
    const show=(ev)=>{
      tipBox.textContent="";
      const h=document.createElement("b");h.textContent=titel;tipBox.appendChild(h);
      const pgf=document.createElement("p");pgf.textContent=text;tipBox.appendChild(pgf);
      tipBox.hidden=false;
      const r=node.getBoundingClientRect();
      const top=r.top+window.scrollY-8;
      tipBox.style.left=Math.min(window.innerWidth-330,r.left+window.scrollX)+"px";
      tipBox.style.top=Math.max(8,top-tipBox.offsetHeight)+"px";
    };
    node.addEventListener("mouseenter",show);
    node.addEventListener("focus",show);
    node.addEventListener("mouseleave",()=>{tipBox.hidden=true;});
    node.addEventListener("blur",()=>{tipBox.hidden=true;});
  }

  const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e;};
  const inDisc=(d)=>SQUAD.filter(p=>place[p.n]&&place[p.n].d===d);

  // ===================================================================================
  // GESICHT UND FIGUR in der Aufstellung.
  //
  // Das Porträt kommt aus /portraits/<kennung>.jpg — genau der Ordner, den das Spiel
  // schon benutzt (public/portraits, Index über `npm run portraits:index`). ACHTUNG:
  // dort liegt derzeit KEIN einziges Bild, der Index hat null Einträge. Bis Chris welche
  // ablegt, greift der Rückfall, und zwar sichtbar: das Kürzel auf farbigem Grund. Ein
  // leerer grauer Kasten würde aussehen, als sei etwas kaputt.
  const kennungVon=(n)=>n.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
  function portraet(p){
    const box=el("div","portraet");
    box.appendChild(el("span","pkuerzel",p.n.slice(0,2).toUpperCase()));
    const im=new Image();
    im.onload=()=>{box.textContent="";box.style.backgroundImage="url("+im.src+")";box.classList.add("hat");};
    im.src="/portraits/"+kennungVon(p.n)+".jpg";
    return box;
  }

  // Die Figur daneben: ein stehendes Bild aus demselben Baukasten, mit dem die Arena
  // zeichnet. Keine zweite Darstellung, dieselben Ebenen — und seit dem 01.09. (Chris'
  // "EIN Modell"-Vorgabe, s. Kommentar vor BAU oben) auch keine zweite TABELLE mehr, aus
  // der hier gelesen werden koennte: nur noch BAU/BAU_STD, derselbe Bauplan, den
  // zeichneSprite() fuer die animierte Arena liest.
  function figur(p){
    // AUSSCHNITT STATT VOLLBILD. Eine LPC-Zelle ist 64 x 64, die Figur steht aber nur in
    // ihrer Mitte: rundherum liegt leerer Rand, und bei 44 x 52 wurde ausgerechnet der
    // Kopf abgeschnitten — samt Krone. Der Ausschnitt beginnt deshalb bei 12/13 und ist
    // 40 x 50 gross; das umfasst die Figur von der Krone bis zu den Stiefeln.
    const AUSX=12, AUSY=13;
    const c=document.createElement("canvas");
    c.width=40;c.height=50;c.className="figur";
    // Groessen-Skalierung wie in zeichneSprite (s. groesseFaktor oben) — die interne
    // Aufloesung (40x50, der LPC-Ausschnitt) bleibt unangetastet, nur die CSS-Anzeigegroesse
    // waechst/schrumpft. figurKlein() ueberschreibt das gleich wieder mit ihrer eigenen,
    // ebenfalls faktor-skalierten Groesse (s. dort) — hier gesetzt, damit auch die direkten
    // figur()-Aufrufer (Detailkarte, kaderFigur()) mitskalieren. bauSkala(b) (04.09., s.
    // Kommentar bei zeichneSprite/bauSkala oben) multipliziert genauso mit rein wie dort —
    // die Kader-Karte soll denselben Bauplan zeigen wie die Arena, Groesse eingeschlossen.
    const figurFaktor=groesseFaktor(p.groesse)*bauSkala(BAU[p.n]||BAU_STD);
    c.style.width=Math.round(40*figurFaktor)+"px";
    c.style.height=Math.round(50*figurFaktor)+"px";
    const x=c.getContext("2d");x.imageSmoothingEnabled=false;
    // LEERE KADERKARTEN (Sichtpruefung Zeitfahren 28.11., docs/design/zeitfahren-laenger-28-11.md Abschnitt 6): die Karte
    // zeichnete die Figur nur beim Bau und nach 300/1200 ms. Kam die Frontpose spaeter an (viele Figuren laden zugleich, die
    // Kachel wird schon vor dem Anpfiff gebaut und dann zwischengespeichert, s. kaderFigur), blieb die Karte fuer das ganze
    // Spiel beim Baukasten -- bei Vollbild-Kreaturen (Lava Golem) ohne geladenes LPC-Blatt sogar leer, waehrend die Arena die
    // Figur laengst zeigte. Jetzt wartet EINE Nachhol-Kette (alle 500 ms, hoechstens 30 s), bis die Frontpose bereit ist.
    // Reine Anzeige: liest nur den Bildspeicher, kein rr(), nichts am Spielzustand.
    let nachholAktiv=false, nachholVersuche=0;
    const nachholen=()=>{
      if(nachholAktiv||nachholVersuche>=60)return;
      nachholAktiv=true;
      setTimeout(()=>{ nachholAktiv=false; nachholVersuche++; mal(); },500);
    };
    const mal=()=>{
      x.clearRect(0,0,40,50);
      // PixelLab-Figur (02.11., s. PIXEL_FIGUREN): dieselbe Frontpose, die die Arena im
      // Stehen zeigt, statt des Baukastens — sobald sie geladen ist (die Nachzeichnungen bei
      // 300/1200 ms unten holen sie nach). Ohne Figur: unveraendert der Baukasten.
      const pz=pixelFigurBereit(p.n);
      if(pz){ zeichnePixelIkone(x,pz,40,50); return; }
      // Figur vorhanden, Frontpose noch unterwegs: spaeter noch einmal (Grundpose endgueltig fehlgeschlagen -> Baukasten bleibt).
      { const z=pixelFigurLaden(p.n), g=z?pixelGrundBild(z):null; if(z&&!(g&&g.fehler))nachholen(); }
      const b=BAU[p.n]||BAU_STD, r=3;
      // VOLLBILD-Kreaturen (Golem/Kraken/Werwolf/Spinne/Roboter) haben keinen kopf/body-
      // Bauplan — vorher fiel so ein Spieler hier durch und stand als nackter Koerper OHNE
      // Kopf in der Kaderliste (betraf Lava Golem, Terradon, Abysskraken, Brightpaw).
      // Jetzt: erstes Bild der Frontansicht aus demselben Blatt, das die Arena zeichnet,
      // auf Fusshoehe skaliert wie in zeichneSprite (dh=64 -> hier Kastenhoehe 50).
      // Seraph-11 (b.reiherMech statt b.vollbild, s. zeichneSprite/zeichneReiherMech fuer
      // die Herleitung): statische Front-Ansicht derselben prozeduralen Formen, kleiner
      // Massstab fuer die 40x50-Ikone, ohne Lauf-/Puls-Animation (dieselbe Vereinfachung
      // wie bei jeder anderen statischen Kader-Kachel hier — nur EIN Bild pro Charakter,
      // keine zweite Zeichenroutine, nur andere Groesse/kein Zeitfaktor).
      if(b.reiherMech){
        const s=0.85, cx=20, cy=30, kopfX=cx, kopfY=cy-17*s;
        x.strokeStyle="#202327"; x.lineWidth=1.4*s; x.lineCap="round";
        for(const bseite of [-1,1]){
          const bx=cx+bseite*3*s;
          x.beginPath();x.moveTo(bx,cy+5*s);x.lineTo(bx,cy+19*s);x.stroke();
          x.fillStyle="#202327";
          x.beginPath();x.ellipse(bx+bseite*1.6*s,cy+19*s,2*s,1*s,0,0,Math.PI*2);x.fill();
        }
        x.fillStyle="#3f4550";
        x.beginPath();x.ellipse(cx,cy+1*s,9*s,6*s,0,0,Math.PI*2);x.fill();
        x.fillStyle="#5b6470";
        x.beginPath();x.ellipse(cx-1.5*s,cy-1.5*s,6*s,3.2*s,0,0,Math.PI*2);x.fill();
        x.strokeStyle="#3f4550"; x.lineWidth=3*s;
        x.beginPath();x.moveTo(cx,cy-3*s);x.quadraticCurveTo(cx,cy-11*s,kopfX,kopfY);x.stroke();
        x.fillStyle="#3f4550";
        x.beginPath();x.ellipse(kopfX,kopfY,2.6*s,2.2*s,0,0,Math.PI*2);x.fill();
        x.fillStyle="#202327";
        x.beginPath();
        x.moveTo(kopfX-1*s,kopfY+1.8*s);x.lineTo(kopfX,kopfY+5.5*s);x.lineTo(kopfX+1*s,kopfY+1.8*s);
        x.closePath();x.fill();
        // Schlaeger quer im Schnabel (02.09.), dieselbe Kopfposition wie oben in der
        // Formel (kein zweiter Punkt zu pflegen) — nur im Eishockey, s. Kommentar beim
        // b.vollbild-Zweig direkt darunter fuer die Begruendung des disc-Checks.
        if(istFeldspiel(disc)&&istHockey())zeichneHockeyschlaeger(x,kopfX,kopfY,s,2,"quer");
        if(b.gluehenderKern){
          x.fillStyle="#ffb238";
          x.beginPath();x.arc(kopfX,kopfY,1.6*s,0,Math.PI*2);x.fill();
        }
        return;
      }
      if(b.vollbild){
        const spec=VOLLBILD[b.vollbild];
        const im=bHolEingefaerbt(spec.key,b.vollbildFarbe,b.vollbildFarbeModus,spec.ch);
        if(im&&im.width){
          const row=vollbildRow(spec,2);
          const dh=50, dw=spec.cw*(dh/spec.ch);
          try{x.drawImage(im,0,row*spec.ch,spec.cw,spec.ch,(40-dw)/2,0,dw,dh);}catch(e){}
        }
        // HOCKEYSCHLAEGER (02.09., zweite Fundstelle neben zeichneSprite): dieselben
        // gemessenen Griffpunkte wie dort (VOLLBILD_SCHLAEGER), nur auf die kleinere
        // 40x50-Ikone umgerechnet. Icon- und Arena-Rahmen unterscheiden sich NUR in dh
        // (50 hier, 64 dort) — dw folgt in beiden Faellen aus cw*(dh/ch), das Verhaeltnis
        // dw_icon/dw_arena ist deshalb IMMER 50/64, unabhaengig von der nativen
        // Blattgroesse (cw/ch) des einzelnen Vollbild-Eintrags. Ein am 64x64-Arena-Rahmen
        // gemessener Punkt (Mitte bei x=32, y=0..64) liegt auf der Ikone (Mitte bei x=20,
        // y=0..50) deshalb bei (20+(gpX-32)*50/64, gpY*50/64) — ohne dass cw/ch hier
        // einzeln bekannt sein muessten.
        //
        // NUR IM EISHOCKEY: istFeldspiel(disc)&&istHockey() ist derselbe Zustands-Check
        // wie feldspiel&&istHockey() im normalen Zeichenpfad/zeichneSprite, nur dass
        // figur() kein feldspiel-Flag als Parameter bekommt (anders als zeichneSprite) —
        // hier steht stattdessen das globale `disc` zur Verfuegung (dieselbe Variable, mit
        // der renderKader() weiter unten "istFeldspiel(disc)" schon prueft). Kaderliste
        // und Aufstellungs-Board fuer jede andere Disziplin (Basketball etc.) bleiben
        // dadurch unveraendert, wie vom Auftrag verlangt.
        const griff=VOLLBILD_SCHLAEGER[b.vollbild];
        if(griff&&istFeldspiel(disc)&&istHockey()){
          const gp=griff.punkte[2]; // Ikone zeigt immer die "vorn"-Zeile, s. row=2 oben.
          const F=50/64;
          zeichneHockeyschlaeger(x,20+(gp.x-32)*F,gp.y*F,F,2,griff.modus==="quer"?"quer":"halten");
        }
        // Krolach: Energiekern + Augen auch in der Kader-/Board-Ikone (04.09., EIN Modell
        // ueberall, s. Kommentar bei zeichneKern/zeichneAugen in zeichneSprite fuer die volle
        // Herleitung/Position). Kein Puls hier — figur() hat kein laufendes `t` wie die Arena,
        // derselbe Kompromiss wie beim b.reiherMech-Zweig oben (dort ist b.gluehenderKern
        // ebenfalls ein fester Punkt statt einer Animation). Dieselben Referenzkoordinaten wie
        // dort (Rumpfmitte bei nativ y=22, Augen bei y=10, Abstand 3), auf die 40x50-Ikone
        // umgerechnet mit demselben F=50/64 wie beim Hockeyschlaeger-Griffpunkt oben.
        if(b.energiekern){
          const F=50/64;
          x.fillStyle="#ffcf40";
          x.beginPath();x.arc(20,22*F,4*F,0,Math.PI*2);x.fill();
          x.fillStyle="#ff2a1a";
          for(const seite of [-1,1]){
            x.beginPath();x.arc(20+seite*3*F,10*F,1.1*F,0,Math.PI*2);x.fill();
          }
        }
        // Kamera-Requisite (Vigil) auch hier, sonst zeigt nur die Arena die Kamera und die
        // Kader-/Board-Karte einen "nackten" Vogel — dieselbe Anforderung wie bei jeder
        // anderen Requisite (Krone/Helm), EIN Charakter in allen Ansichten. Position/Skala
        // an die kleinere 40x50-Ikone angepasst, mit derselben Korrektur wie in zeichneSprite
        // (Kamera deckt den ganzen Kopf, nicht nur seine obere Haelfte): Kopf-Mitte bei
        // dh=50 (Skalierung 50/32=1,5625 statt 64/32=2 in der Arena) liegt bei nativ y=13,5
        // -> Bildschirm-y=21, s auf 0,8 angehoben (~50/64, derselbe Groessen-Sprung wie die
        // Ikone selbst gegenueber der Arena), damit Gehaeuse/Objektiv proportional mitwachsen.
        if(b.kamera)zeichneKameraKopf(x,20,21,0.8);
        // Becher-Requisite (Orakelpfropf, vollbild:"katze") auch in der Kader-/Board-Ikone —
        // dieselbe Anforderung wie bei der Kamera direkt oberhalb. figur() zeigt IMMER die
        // "vorn"-Zeile (row=vollbildRow(spec,2) oben), bei der katze-rowMap also die Kopf-
        // rechts-Liegepose (s. VOLLBILD.katze-Kommentar). Kopfmitte nativ (22,11) der 32x32-
        // Zelle (s. public/sprites/katze/quellen.json "kopfvermessung"), Frame-Ursprung bei
        // ((40-dw)/2,0) mit dw=50 (dh=50,ch=32 -> Faktor 50/32=1,5625) macht absolute Kopf-
        // mitte (-5+22*1,5625, 11*1,5625) = (29,4, 17,2). s=0,8 wie bei der Kamera oben
        // (~50/64, derselbe Groessen-Sprung Icon gegenueber Arena).
        if(b.eimerkopf)zeichneEimerKopf(x,29.4,17.2,0.8);
        return;
      }
      // Eine 64px-Ebene, Spalte 0 / Zeile r — die Grundmechanik, auf der alle folgenden
      // Ebenen-Helfer aufsetzen (Gegenstueck zu male(im,64,0,0) in zeichneSprite).
      const setzIm=(im)=>{if(!im||!im.width)return;
        try{x.drawImage(im,0,r*64,64,64,-AUSX,-AUSY,64,64);}catch(e){}};
      // Dasselbe mit frei waehlbarer Spalte — bislang brauchte das niemand, weil jede Ebene
      // ihre Ruhepose in Spalte 0 hat. Der Bogen ist die eine Ausnahme (s. dort).
      const setzIm2=(im,sp)=>{if(!im||!im.width)return;
        try{x.drawImage(im,sp*64,r*64,64,64,-AUSX,-AUSY,64,64);}catch(e){}};
      const setz=(key,ton)=>setzIm(sprite(key,ton));
      // Dieselbe 64px-Mechanik wie setz(), nur ueber die RUESTUNGS-Rampe (spriteRuest) statt
      // der Hautrampe — Gegenstueck zu zeichneR() in zeichneSprite. Stand bislang zweimal
      // ausgeschrieben (b.ruest, b.helm) und wird jetzt zusaetzlich von b.hose gebraucht.
      const setzR=(key,ton)=>setzIm(spriteRuest(key,ton));
      // Dasselbe ueber die HAAR-Rampe (spriteHaar) — Gegenstueck zu zeichneHaar() in
      // zeichneSprite, fuer Haar/Bart/Krone. Chris' Fund am Kaderleisten-Screenshot ("Lulu,
      // Inefinna, King Arlen Morgolor, Jorund stehen kahl da, und die Waffen fehlen noch!"):
      // haar/bart/krone/hose standen in BAU laengst drin und wurden von der ANIMIERTEN
      // Ansicht laengst gezeichnet — nur dieser Zeichenblock hier fragte sie nie ab. Genau
      // umgekehrte Richtung desselben Fehlers wie bei b.fluegel weiter unten.
      const setzHaar=(key,ton)=>setzIm(spriteHaar(key,ton));
      // NAHKAMPFWAFFEN — Blaetter mit groesseren Zellen (128 bzw. 192 statt 64) und eigenem
      // Versatz, exakt dieselben Zahlen wie male(im,zell,ox,oy) in zeichneSprite; nur die
      // Spalte ist hier fest 0 statt des laufenden Animationsbilds f.
      //
      // WARUM SPALTE 0. Schwert/Axt/Stab/Zweihaender haben im Baukasten NUR ein Angriffs-
      // blatt (s. quellen.json: sword/arming/attack_slash, blunt/waraxe/attack_slash,
      // magic/gnarled/thrust, sword/longsword/attack_slash) — kein Steh-/Laufblatt, anders
      // als der Bogen, der mit bogen_shoot eine fertige Pose mitbringt. Alle sechs Spalten
      // der Zeile r=3 nebeneinandergestellt (Frame-Explorer, 01.09.): Spalte 0 zeigt bei
      // allen vier Blaettern die Waffe ruhig in der Hand VOR dem Ausholen, ab Spalte 1
      // laeuft der Schwung mit Bewegungsunschaerfe, ab Spalte 4 ist die Waffe teils ganz
      // aus der Zelle heraus. Spalte 0 ist damit die einzige brauchbare Steh-Pose — und
      // genau die, die die bis zum 01.09. bestehende B_FIGUR-Tabelle fuer dieselben
      // Blaetter benutzt hat (sw_bg/sw_fg fuer Krolach/Johanna, axt_bg/fg fuer Draco,
      // t_stab_bg/fg fuer Jorund/Ralazar, jeweils Spalte 0). Bewusster Kompromiss, keine
      // perfekte Loesung: ein echtes Idle-Blatt fuer diese vier Waffen gibt es nicht.
      const setzWaffe=(im,zell,ox,oy)=>{if(!im||!im.width)return;
        try{x.drawImage(im,0,r*zell,zell,zell,ox-AUSX,oy-AUSY,zell,zell);}catch(e){}};
      // Fluegel (Chris' Fund: "im Mockup/in der Aufstellung sind Fluegel noch drin, aber im
      // Spiel fehlt es" — nachgemessen war es umgekehrt: zeichneSprite [die Live-Simulation]
      // zeichnet b.fluegel laengst ueber zeichneFluegel/z_fluegel_bg+fg, dieser Rueckfall
      // [Kader-Vorschau UND Aufstellungs-Board, beide rufen figur()/figurKlein() fuer jeden
      // Spieler auf] fragte b.fluegel damals nie ab — betraf jeden gefluegelten Charakter
      // OHNE B_FIGUR-Eintrag (Othrama, Enforcer, Elyon, Whispra, Harbinger, Hellvoice, Sunny,
      // Xylaris, Cadrael, Raven, Nimri, Yuko, Mushu, Lumen Serene, Brobot, Sanctrix, Dyrth,
      // Leviathan, Butterfly — Rhyx'Tal/Seraph-11 hatten damals noch eine eigene B_FIGUR-
      // Ebenenliste mit fest eingebauten z_fluegel-Ebenen und waren deshalb nie betroffen;
      // B_FIGUR selbst ist seit 01.09. ganz gestrichen, s. Kommentar vor BAU oben — dieser
      // Rueckfall hier ist seither der EINZIGE Weg, wie figur() Fluegel zeichnet). bHol/
      // ton=null wie in zeichneFluegel oben, aus demselben Sprite-Bestand — kein zweites
      // Bild, dieselbe Datei wie in der Animation.
      const setzFluegel=(key)=>setzIm(bHol(key,null));
      // b.fluegel==="federn"/"fledermaus": ECHTE Fluegelblaetter statt des einen starren
      // Fremdbilds z_fluegel — dieselbe Fallunterscheidung, die zeichneSprite laengst trifft
      // (Elyon: weisse Federn; Dyrth: schwarze Fledermausfluegel). Ohne sie zeigte die Ikone
      // beiden die blassen z_fluegel, die Arena die richtigen.
      if(b.fluegel==="federn")setz("fluegel_federn_bg_walk",null);
      else if(b.fluegel==="fledermaus")setz("fluegel_fledermaus_bg_walk",null);
      else if(b.fluegel)setzFluegel("z_fluegel_bg");
      if(b.schwanz==="katze")setz("katzenschwanzbg_walk",null);
      else if(b.schwanz)setz("schwanzbg_walk",b.haut);
      // Hintere Waffenhaelfte (hinter dem Koerper), Reihenfolge wie in zeichneSprite: bg vor
      // dem Koerper, fg nach allen Koerperebenen. Schwert aus dem animierbaren SPRITES-Satz
      // (sprite/schwertbg_slash), die drei anderen aus dem Baukasten-Bestand (bHol) — dieselbe
      // Quellenaufteilung wie in zeichneSprite/zeichneB, kein zweites Bild.
      if(b.waffe==="schwert")setzWaffe(sprite("schwertbg_slash",null),128,-32,-32);
      else if(b.waffe==="axt")setzWaffe(bHol("axt_bg",null),192,-64,-64);
      else if(b.waffe==="stab")setzWaffe(bHol("t_stab_bg",null),192,-64,-64);
      else if(b.waffe==="zweihaender")setzWaffe(bHol("zweihaender_bg",null),192,-64,-64);
      // Schild (04.09., s. Kommentar bei zeichneSchild in zeichneSprite fuer die volle
      // Begruendung/den Fund): schild_bg/fg sind ein normales 64px-Blatt (feste Spalte 0,
      // Zeile r) wie jede andere Zubehoerebene hier — setzIm() leistet bereits GENAU das
      // (drawImage(im,0,r*64,...)), keine eigene setzSchild()-Funktion noetig.
      if(b.schild)setzIm(bHol("schild_bg",null));
      // Umhang (13.10., s. Kommentar bei zeichneSprite oben fuer die volle Begruendung) —
      // dieselbe Technik wie beim Schild, setzIm() leistet wieder genau das Noetige.
      if(b.umhang)setzIm(bHol("umhang_bg",null));
      // KOERPER wie in zeichneSprite: b.koerper (Skelett/Zombie, eigene Farbgebung im Blatt)
      // vor dem weiblichen Koerper vor dem Standardkoerper — und mit Ruestung ueber
      // spriteBeine(), damit sich die BEINE in der Ruestungsfarbe mitfaerben. Ohne diese drei
      // Faelle stand jede Frau mit maennlichem Rumpf und jeder Geruestete mit nackten,
      // hautfarbenen Beinen in der Kaderleiste, waehrend die Arena beides laengst richtig
      // zeigt (Chris' "nackter Koerper"-Befund am selben Screenshot).
      const weiblich=b.geschlecht==="w";
      const koerperKey=b.koerper?("koerper_"+b.koerper+"_walk"):((weiblich?"bodyw_":"body_")+"walk");
      if(b.koerper)setz(koerperKey,null);
      else if(b.ruest)setzIm(spriteBeine(koerperKey,b.haut,b.ruest,b.ruestTon));
      else setz(koerperKey,b.haut);
      // b.hose: echte Bein-/Hosenebene ueber dem Koerper, wie in zeichneSprite. Betrifft
      // Inefinna, Xerathis und Catherine, die ohne sie mit nackten Beinen in der Kaderleiste
      // standen, waehrend die Arena sie laengst bekleidet zeigt.
      if(b.hose)setzR(b.hose+"_walk",b.ruestTon);
      if(b.ohren==="katze")setz("katzenohrenbg_walk",null);
      // Weiblicher Menschenkopf wie in zeichneSprite — nur "human" hat ueberhaupt ein
      // eigenes weibliches Kopfblatt, die anderen Rassen fuehren ihre Frauenkoepfe als
      // eigenen b.kopf-Wert (kwolf_frau/korc_frau/klizard_frau) und brauchen hier nichts.
      setz((weiblich&&b.kopf==="human"?"khumanw_":"k"+b.kopf+"_")+"walk",b.haut);
      if(b.ohren&&b.ohren!=="katze")setz("ohren_walk",b.haut);
      if(b.ohren==="katze")setz("katzenohrenfg_walk",null);
      if(b.ruest)setzR(b.ruest+"_walk",b.ruestTon);
      if(b.haar)setzHaar(b.haar+"_walk",b.haarTon||"brown");
      if(b.bart)setzHaar("bart_walk",b.haarTon||"brown");
      // Helm VOR den Hoernern, Hoerner VOR der Krone — dieselbe Reihenfolge wie in
      // zeichneSprite. Hier standen die Hoerner bislang unter dem Helm und waren bei einem
      // vollen Topfhelm faktisch unsichtbar (derselbe Opus-Review-Fund vom 24.08., der in
      // der animierten Ansicht laengst behoben ist — Draco, Bombblitzer, Steel Sinister).
      if(b.helm)setzR("helm_walk",b.ruestTon);
      if(b.hoerner==="gebogen")setz("hoerner_gebogen_walk",b.haut);
      else if(b.hoerner)setz("hoerner_walk",b.haut);
      if(b.krone)setz("krone_walk",null);
      // 16.10., Sprite-Fit 3-Sterne-Batch C: dieselbe Umfaerbung wie in zeichneSprite
      // (s. Kommentar dort) auch fuer die Kader-/Board-Ikone, damit Arena und Kaderleiste
      // nicht auseinanderlaufen.
      if(b.kapuze)setzR("kapuze_walk",b.ruestTon);
      // Zwiebelkopf auch in der Kader-/Board-Ikone (Byrd, s. zeichneZwiebelKopf-Kommentar in
      // zeichneSprite). Umrechnung Arena->Ikone nach derselben Formel wie beim
      // Hockeyschlaeger-Griffpunkt oben (F=50/64): Kopf-Mitte im 64x64-Arena-Rahmen bei
      // gpX=32 (Boxmitte),gpY=16 (grobe LPC-Kopfmitte) -> Ikone (20+(32-32)*F, 16*F) = (20, 12.5).
      if(b.zwiebelkopf)zeichneZwiebelKopf(x,20,12.5,0.78);
      if(b.eimerkopf)zeichneEimerKopf(x,20,12.5,0.78);
      if(b.kuchenkopf)zeichneKuchenKopf(x,20,12.5,0.78);
      // Ring-/Void-Gesicht und Puppenkopf auch in der Kader-/Board-Ikone (s. Kommentare in
      // zeichneSprite), gleiche Umrechnung wie Zwiebel/Eimer/Kuchen.
      if(b.ringgesicht)zeichneRinggesicht(x,20,12.5,0.78);
      if(b.puppenkopf)zeichnePuppenKopf(x,20,12.5,0.78);
      if(b.schwanz==="katze")setz("katzenschwanzfg_walk",null);
      else if(b.schwanz)setz("schwanzfg_walk",b.haut);
      // BOGEN — anders als alle anderen Waffen NICHT Spalte 0. bogen_shoot hat 13 Spalten,
      // und der Schuss laeuft darin RUECKWAERTS zur Erwartung: Spalte 0 zeigt nur einen
      // Splitter des Bogens (die Wurfarme sind fast ganz aus der Zelle heraus), Spalte 1 die
      // gespannte Sehne als langen waagerechten Strich quer ueber die Brust — genau das, was
      // Chris am Kader-Screenshot bei Cassandra und Elara sah. Erst ab Spalte 9 steht der
      // Bogen vollstaendig und ruhig in der Zelle. Alle 13 Spalten der Zeile r=3 nebeneinander
      // gestellt (Frame-Explorer, 01.09.): 0 Splitter, 1 waagerechter Strich, 2-4 halb
      // gespannt mit schraeger Sehne, 5-8 Sehne noch schraeg angesetzt, 9-12 der ganze Bogen
      // mit senkrechter Sehne. Spalte 10 gewaehlt (mittig im ruhigen Bereich, nicht am Rand
      // eines Uebergangs). Das ist der Gegenpol zu den vier Nahkampfwaffen darunter, die
      // gerade DESHALB Spalte 0 nehmen — dort liegt bei ihnen die Ruhepose.
      if(b.waffe==="bogen")setzIm2(sprite("bogen_shoot",null),10);
      // Vordere Waffenhaelfte (vor dem Koerper), Gegenstueck zum bg-Block oben.
      else if(b.waffe==="schwert")setzWaffe(sprite("schwertfg_slash",null),128,-32,-32);
      else if(b.waffe==="axt")setzWaffe(bHol("axt_fg",null),192,-64,-64);
      else if(b.waffe==="stab")setzWaffe(bHol("t_stab_fg",null),192,-64,-64);
      else if(b.waffe==="zweihaender")setzWaffe(bHol("zweihaender_fg",null),192,-64,-64);
      if(b.schild)setzIm(bHol("schild_fg",null));
      if(b.umhang)setzIm(bHol("umhang_fg",null));
      // Feuerwaffe: in der Arena bleibt sie IMMER in der Hand, solange der Kaempfer steht
      // (s. zeichneSprite, Chris' Vorbild "ein Soldat legt seine Waffe nicht ab") — in der
      // Ikone fehlte sie ganz, Harbinger stand dort unbewaffnet. Erstes Bild des 9er-Zyklus
      // statt des laufenden Frames, wie bei jeder anderen Ebene hier.
      else if(FEUERWAFFEN.includes(b.waffe))setz(b.waffe+"_walk",null);
      if(b.fluegel==="federn")setz("fluegel_federn_fg_walk",null);
      else if(b.fluegel==="fledermaus")setz("fluegel_fledermaus_fg_walk",null);
      else if(b.fluegel)setzFluegel("z_fluegel_fg");
      // b.leuchtenderBauch auch auf der Kader-Karte (04.09.), nicht nur in der Arena — diese
      // Funktion zeichnet sonst weder b.effekt noch b.gluehenderRiss (beide gab es bislang
      // nur in zeichneSprite), aber Chris wollte den Bauch ausdruecklich "in der Kader-
      // Karte/Vorschau" sehen, nicht nur live. zeichneLeuchtenderBauch ist deshalb auf
      // Modulebene definiert (s. Kommentar dort) statt in zeichneSprite verschachtelt — sonst
      // waere sie von hier aus gar nicht aufrufbar gewesen. Koordinaten UMGERECHNET auf den
      // 40x50-Ausschnitt (AUSX/AUSY=12/13, s. oben): derselbe Punkt, den zeichneSprite bei
      // (x,y-9*Z) mit Radius 11*Z trifft, liegt hier bei cx=32-12=20, cy=37-13=24 mit Radius
      // 11 — figur() zeichnet intern immer bei Z=1 (die BAU-/Groessen-Skalierung laeuft erst
      // hinterher ueber c.style.width/height, s. figurFaktor oben), deshalb ohne weiteren
      // Faktor auf den Radius.
      if(b.leuchtenderBauch)zeichneLeuchtenderBauch(x,20,24,11);
    };
    mal(); setTimeout(mal,300); setTimeout(mal,1200);
    return c;
  }

  // Dieselbe Figur, nur klein — fuer Kaderliste und Aufstellung.
  // `gr` ist die CSS-Pixelgroesse des Icons (bestehender Parameter, unabhaengig von
  // Chris' Groessen-Sheet) — die BAU-Groesse kommt aus p.groesse, NICHT aus gr, s.
  // groesseFaktor oben. Beide zusammen: gr ist der Rahmen (wie gross das Icon im Layout
  // sein darf), p.groesse skaliert INNERHALB dieses Rahmens, damit z.B. Lava Golem auch
  // in der Kaderliste sichtbar groesser wirkt als ein normalgrosser Spieler.
  function figurKlein(p,gr){
    const c=figur(p);
    c.className="figurklein";
    const basis=gr||40, faktor=groesseFaktor(p.groesse)*bauSkala(BAU[p.n]||BAU_STD);
    c.style.width=Math.round(basis*faktor)+"px";
    c.style.height=Math.round(basis*faktor*50/40)+"px";
    return c;
  }

  function renderList(){
    const box=document.getElementById("plist");box.textContent="";
    // Ist ein Slot angeklickt, steht die Liste in der Reihenfolge, in der die Spieler
    // fuer DIESEN Slot taugen — der beste oben, mit seinem Plus/Minus daneben.
    const liste=slotFokus
      ? [...SQUAD].sort((a,b)=>slotAufschlag(b,slotFokus,disc)-slotAufschlag(a,slotFokus,disc))
      : SQUAD;
    if(slotFokus){
      const kopf=el("div","fokuskopf");
      kopf.appendChild(el("b",null,"Sortiert für "+SLOTVON[slotFokus].label));
      const wg=el("button","fokuszu","zurück");
      wg.addEventListener("click",()=>{slotFokus=null;renderAll();});
      kopf.appendChild(wg);
      box.appendChild(kopf);
    }
    liste.forEach(p=>{
      const pl=place[p.n], anderswo=pl&&pl.d!==disc, gesetzt=pl&&pl.d===disc;
      const r=el("div","prow"+(sel===p.n?" sel":"")+(anderswo?" used":"")+(gesetzt?" gesetzt":""));
      r.tabIndex=0;r.setAttribute("role","button");
      // ECHTE PERSOENLICHKEIT STATT HARTKODIERTEM PLATZHALTER (Fable-Audit, 03.11.): stand
      // vorher fuer JEDEN Spieler "Bollwerk · Standhaft, Deckt", unabhaengig davon, wer
      // tatsaechlich dastand. Dieselbe Herleitung wie die persline() weiter unten.
      r.title=p.c+" · "+p.r+" · "+PERS[persOf[p.n]||"duellant"].l
        +((p.tp&&p.tp.length)||(p.tn&&p.tn.length)?" · "+[...(p.tp||[]),...(p.tn||[])].map(traitDe).join(", "):"");
      // Das Kuerzel bleibt als Grund, die Figur legt sich darueber — so sieht man auf
      // einen Blick, WER da steht, und nicht nur zwei Buchstaben.
      const ico=el("div","pico"+(gesetzt||anderswo?" belegt":""),p.n.slice(0,2).toUpperCase());
      ico.appendChild(figurKlein(p,40));
      // P4: die GESPIELTE Karte, wo es sie gibt (formEchtVon), sonst wie bisher die Ersatzkarte.
      const fe=formEchtVon(p.n,disc), fk=fe?fe.form:formVon(p.n);
      if(fe?fk!==0:fk>0){const fm=el("i","formkarte "+(KLASSENFARBE[p.c]||"grau"));fm.textContent=(fk>0?"+":"")+fk;
        fm.title=(fe?"Gespielte Formkarte: ":"Formkarte des Spieltags: ")+(fk>0?"+":"")+fk+" auf den Disziplinwert";ico.appendChild(fm);}
      if(gesetzt||anderswo)ico.title=anderswo?("steht in "+DISCS[pl.d].label):("steht auf "+(SLOTVON[pl.slot]?SLOTVON[pl.slot].label:pl.slot));
      r.appendChild(ico);
      const nm=el("div","pnm");nm.appendChild(el("b",null,p.n));
      nm.appendChild(el("span",null,pl?(pl.d===disc?(SLOTVON[pl.slot]?SLOTVON[pl.slot].label:pl.slot):"in "+DISCS[pl.d].label):"—"));
      r.appendChild(nm);
      if(slotFokus){
        const m=slotAufschlag(p,slotFokus,disc), pa=passung(m);
        const b=el("div","fmark "+pa.k); b.textContent=(m>0?"+":"")+m.toFixed(1);
        b.title=p.n+" "+pa.t+" als "+SLOTVON[slotFokus].label;
        r.appendChild(b);
      }
      const t=p.d.tdm,s=p.d.spurt;
      // 3 STAERKSTE POSITIONEN UNTER JEDEM WERT, FUER BEIDE DISZIPLINEN (Chris, 03.11.:
      // "nicht nur in der rolle auch bei der player card im kader links ... bei eignung und
      // dann unterteilung in seine top 3 eignungen fuer beide diszis" -- die Zuordnung galt
      // zuerst nur fuer die GERADE AKTIVE Disziplin, Chris wollte aber beide Spalten immer
      // zugleich, unabhaengig vom gewaehlten Tab). In derselben schmalen eg-Zelle statt einer
      // eigenen Spalte, deshalb nur unter TDM/SPURT moeglich -- die beiden einzigen
      // Disziplinen, die diese Liste ueberhaupt als Spalte zeigt (s. CLAUDE.md "p.d haelt nur
      // tdm und spurt vorberechnet"). Fuer die anderen 18 Disziplinen gibt es hier keinen
      // passenden Wert, an den sich die Positionen haengen liessen.
      const posZelle=(cls,d)=>{
        const c=el("div",cls,(d==="tdm"?t:s).toFixed(0));
        if(slotsVon(d).length){
          const top=topSlotsFuer(p,d,3);
          const sub=el("span","egposis",top.map(x=>slotKuerzel(x.rw.label)).join(" · "));
          sub.title="Staerkste Positionen in "+DISCS[d].label+": "+top.map(x=>x.rw.label).join(", ");
          c.appendChild(sub);
        }
        return c;
      };
      r.appendChild(posZelle("eg"+(t>=s?" best":""),"tdm"));
      r.appendChild(posZelle("eg"+(s>t?" best":""),"spurt"));
      const go=()=>{sel=sel===p.n?null:p.n;renderAll();};
      r.addEventListener("click",go);
      r.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();go();}});
      box.appendChild(r);
    });
  }

  function renderBoard(){
    const pit=document.getElementById("pitch");pit.textContent="";
    // Schonen / Normal / Push — dieselben drei Stufen wie im Spieltag.
    const st=el("div","stufenzeile");
    st.appendChild(el("b",null,"Intensität"));
    for(const [id,cfg] of Object.entries(INTENSITAET)){
      const b=el("button","stufe"+(STUFE===id?" an":""));
      b.appendChild(el("span",null,cfg.label));
      b.appendChild(el("s",null,(cfg.wert>0?"+":"")+cfg.wert));
      b.title=cfg.label+": "+(cfg.wert>0?"+":"")+cfg.wert+" auf den Wert, Grundermüdung "+cfg.mued+", Ermüdungsdeckel "+cfg.kappe;
      b.addEventListener("click",()=>{STUFE=id;renderAll();});
      st.appendChild(b);
    }
    pit.appendChild(st);
    const here=inDisc(disc);
    const frei=SQUAD.filter(p=>!place[p.n]);
    const gewaehlt=sel?SQUAD.find(p=>p.n===sel):null;
    slotsVon(disc).forEach((rw)=>{
      const drin=here.filter(p=>place[p.n].slot===rw.id);
      // Farbe nur, wenn ein Spieler gewaehlt oder gezogen wird: blau perfekt, gruen sehr
      // gut, gelb okay, rot passt nicht. Ohne Auswahl bleibt die Tafel ruhig.
      const mod=gewaehlt?slotAufschlag(gewaehlt,rw.id,disc):null;
      const pa=mod===null?null:passung(mod);
      const z=el("div","zone slotzone"+(sel?" hot":"")+(pa?" pass-"+pa.k:"")+(slotFokus===rw.id?" fokus":""));
      z.dataset.slot=rw.id;
      const h=el("div","zname");
      const links=el("span");links.appendChild(el("b",null,rw.label));
      links.appendChild(el("i","slotfokus","+"+rw.gross+" +"+rw.klein+" · Last "+rw.last));
      h.appendChild(links);
      h.style.cursor="pointer"; h.tabIndex=0; h.setAttribute("role","button");
      h.title="Spieler nach Passung für "+rw.label+" sortieren";
      const umschalten=()=>{slotFokus=slotFokus===rw.id?null:rw.id;renderAll();};
      h.addEventListener("click",umschalten);
      h.addEventListener("keydown",ev=>{if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();umschalten();}});
      if(pa){const b=el("span","passmarke "+pa.k);b.textContent=(mod>0?"+":"")+mod.toFixed(1)+" · "+pa.t;h.appendChild(b);}
      else h.appendChild(el("span",null,String(drin.length)+"/1"));
      z.appendChild(h);
      z.appendChild(el("p","slottext",rw.text));
      // Wie in der Arena: wenn der Slot leer ist, steht da, wer am besten hineinpasst.
      // Der beste Kandidat steht IMMER da, nicht nur wenn der Slot leer ist — sonst
      // sieht man nie, ob jemand anders besser hineinpasste. Mit Plus/Minus UND dem
      // absoluten Wert, den er in diesem Slot haette.
      {
        const kandidaten=drin.length?SQUAD.filter(p=>!place[p.n]||place[p.n].d!==disc):frei;
        // TOP 3 statt nur dem einen Besten (Chris, 03.11.: "hier kannst du immer die top 3
        // zeigen nicht nur den besten sonst hat man ja keine auswahl") -- echte Auswahl statt
        // eines einzigen Vorschlags, den man nur annehmen oder ignorieren kann.
        const besten=bestenFuer(rw.id,kandidaten,disc,3);
        besten.forEach((b,i)=>{
          const v=el("div","slotvorschlag");
          // "1./2./3." statt "Bester Freier"/"Besser waere" (Chris, 03.11.: "schreib nicht
          // BESTER FREIER das ist viel zu lang mach doch einfach 1. 2. 3. und halte die
          // slots kompakt") -- durchgehend numerisch, kein Sonderfall fuer Platz 1.
          v.appendChild(el("span","vlabel",String(i+1)+"."));
          // SPRITE STATT NUR TEXT (Chris, 03.11.: "kannst du ggf auch die sprites der
          // spieler zeigen? dann bekommt man auch optisch nen eindruck das ist bei
          // kampfdiszis wichtig wenn wir zwischen nahkampf fernkampf und heiler
          // unterscheiden") -- figur() statt figurKlein(): figurKlein ist absolut
          // positioniert (fuer die .pico-Box der Kader-Liste gebaut), hier steht die
          // Figur in einer normalen Flex-Zeile. Feste kleine Groesse (statt der
          // figurFaktor-Skalierung von figur()), damit die Zeile kompakt bleibt, egal
          // wie gross die Figur im Kampf selbst gezeichnet wird.
          const ic=figur(b.p); ic.style.width="20px"; ic.style.height="25px";
          v.appendChild(ic);
          v.appendChild(el("b",null,b.p.n));
          v.appendChild(el("s",null,b.abs.toFixed(1)+" ("+(b.m>0?"+":"")+b.m.toFixed(1)+")"));
          v.addEventListener("click",()=>{
            const raus=here.find(x=>place[x.n].slot===rw.id);
            if(raus)delete place[raus.n];
            place[b.p.n]={d:disc,slot:rw.id};if(!order[b.p.n])order[b.p.n]=slotOrd(rw.id);sel=null;renderAll();});
          z.appendChild(v);
        });
      }
      // Ablegen per Ziehen.
      z.addEventListener("dragover",ev=>{ev.preventDefault();z.classList.add("ueber");});
      z.addEventListener("dragleave",()=>z.classList.remove("ueber"));
      z.addEventListener("drop",ev=>{ev.preventDefault();z.classList.remove("ueber");
        const n=ev.dataTransfer.getData("text/plain"); if(!n)return;
        // Slot ist besetzt? Dann tauschen die beiden die Plaetze.
        const alt=here.find(x=>place[x.n].slot===rw.id&&x.n!==n);
        const vorher=place[n]?place[n].slot:null;
        if(alt&&vorher)place[alt.n]={d:disc,slot:vorher}; else if(alt)delete place[alt.n];
        place[n]={d:disc,slot:rw.id}; if(!order[n])order[n]=slotOrd(rw.id);
        sel=null;renderAll();});
      drin.forEach(p=>{
        // ECHTE KAMPFWERTE STATT ROHENTWURF (Task #46, s. kampfwerteVorschau oben):
        // place[p.n].slot ist hier immer gesetzt (p steht in `drin`, also in diesem Slot).
        const s=kampfwerteVorschau(p,disc,place[p.n]&&place[p.n].slot);
        const u=el("div","unit");
        const kopfz=el("div","ukopf");
        kopfz.appendChild(portraet(p));
        kopfz.appendChild(figur(p));
        u.appendChild(kopfz);
        u.draggable=true;
        u.addEventListener("dragstart",ev=>{ev.dataTransfer.setData("text/plain",p.n);
          ev.dataTransfer.effectAllowed="move";sel=p.n;renderBoard();});
        u.addEventListener("dragend",()=>{sel=null;renderBoard();});
        const rm=el("button","rm","×");rm.setAttribute("aria-label","Entfernen");
        rm.addEventListener("click",ev=>{ev.stopPropagation();delete place[p.n];renderAll();});
        u.appendChild(rm);
        u.appendChild(el("b",null,p.n));
        u.appendChild(el("span",null,kampfwerteZeile(s)));
        // DIESELBE LESART WIE IM VORBILD: die Kampfwerte als Prozente, damit man sofort
        // sieht, was sie bewirken, statt eine nackte Zahl zwischen 1 und 99 zu deuten.
        const pz=(x)=>(x>=0?"+":"")+x+" %";
        const wz=el("span","prozente");
        const teile=[
          ["Leben",Math.round(s.LP*LEBEN_JE_LP)+"",  "Er hält "+Math.round(s.LP*LEBEN_JE_LP)+" Schaden aus, bevor er ausscheidet ("+kampfzahl(s.LP)+" × "+LEBEN_JE_LP+")."],
          ["Angriff",pz(Math.round((s.ANG/50-1)*100)),
            "Jeder Skill trägt seinen Basisschaden mal diesem Wert. Bei Angriff 50 wäre es genau der Basisschaden; er steht bei "+kampfzahl(s.ANG)+"."],
          ["Minderung",Math.round(s.VER/(s.VER+100)*100)+" %",
            "So viel Schaden nimmt seine Verteidigung von jedem Treffer weg: VER/(VER+100) mit VER "+kampfzahl(s.VER)+". Genau die Kurve, die auch im Vorbild steht."],
          // KARTEN_SPD statt der alten 40+TMP*1.4-Formel (Fable-Audit, 03.11.: zeigte bei
          // TMP 99 +62 % statt korrekt +21 %) -- dieselbe Formel wie renderProfile()
          // (s. dort) und derselbe cdKuerzung-Wert aus baueEinheit(), hier dupliziert, weil
          // cdKuerzung lokal in baueEinheit() lebt. "Verkuerzt KEINE Abklingzeit" stimmte
          // bis zum 04.09. (Chris' Umkehr); seitdem kuerzt Tempo sie wieder.
          ["Tempo",pz(Math.round((KARTEN_SPD.fuss+s.TMP*KARTEN_SPD.je)/(KARTEN_SPD.fuss+50*KARTEN_SPD.je)*100-100)),
            "Laufgeschwindigkeit gegenüber einem Spieler mit Tempo 50 ("+Math.round(KARTEN_SPD.fuss+s.TMP*KARTEN_SPD.je)+" px/s Marschtempo). "
            +"Tempo kürzt außerdem Abklingzeiten um "+Math.round(30*s.TMP/(s.TMP+120))+" %."],
          ["Ausdauer",(s.AUS*2)+"",  "Vorrat für Ausdauer-Skills ("+s.AUS+" × 2). Die Nachfüllrate kommt aus dem Kit seiner Klasse."],
          ["Mana",(s.MANA*2)+"",  "Vorrat für Mana-Skills ("+s.MANA+" × 2), abgeleitet aus Geist 45, Verstand 35, Wille 20."],
        ];
        for(const [lab,val,tip] of teile){
          const c=el("i","pz"); c.appendChild(el("b",null,lab)); c.appendChild(el("s",null,val));
          c.tabIndex=0; tipOn(c,lab,tip); wz.appendChild(c);
        }
        u.appendChild(wz);
        {
          const a=aufschluesselung(p,disc,false);
          const az=el("div","aufschluss");
          a.teile.forEach(([k,v],i)=>{
            const c=el("i","apart"+(i>0?(v>0?" plus":" minus"):" basis"));
            c.appendChild(el("b",null,k));
            c.appendChild(el("s",null,(i>0&&v>0?"+":"")+v.toFixed(1)));
            az.appendChild(c);
          });
          const g=el("i","apart summe");g.appendChild(el("b",null,"Wert"));
          g.appendChild(el("s",null,a.summe.toFixed(1)));
          az.appendChild(g);
          u.appendChild(az);
        }
        // Welche Eigenschaften diesen Spieltag greifen — und wohin ihr Gewicht geht.
        {
          const sl=place[p.n]&&place[p.n].slot;
          const ta=traitAufschlag(p,sl,disc);
          const tz=el("div","traitzeile");
          if(!ta.tr.pos.length&&!ta.tr.neg.length){
            tz.appendChild(el("span","tleer","Keine der gezogenen Eigenschaften greift"));
          } else {
            // "+"-Praefix fuer BEIDE Listen: die Klasse (auf/ab) faerbt nur ein, ob der
            // Trait thematisch als positiv oder negativ gilt — die Wirkung ist immer dieselbe,
            // siehe mutatorTreffer(). Ein "−" hier waere derselbe Anzeigefehler nochmal.
            for(const t of ta.tr.pos)tz.appendChild(el("span","tchip auf","+"+traitDe(t)));
            for(const t of ta.tr.neg)tz.appendChild(el("span","tchip ab","+"+traitDe(t)));
            // MUTATOR ORGANISCH (29.09.): gezeigt wird, was der Tagesbonus wirklich tut — alle
            // zwoelf Attribute um den Bonus hoeher (mitMutator), die Kampfwerte daraus neu.
            const attrNeu=mitMutator(p.a,ta.tr.treffer);
            const vorher=stats(p,disc), nachher=stats({...p,a:attrNeu},disc);
            const wohin=KEYS.map(k=>[k,nachher[k]-vorher[k]]).filter(([,v])=>Math.abs(v)>=0.05)
              .sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]))
              .map(([k,v])=>k+" "+(v>0?"+":"")+v.toFixed(1)).join(" · ");
            // "heben sich auf" gab es nur, solange netto = pos-neg sein konnte. Seit
            // Treffer sich addieren statt aufzurechnen, ist ta.netto in diesem Zweig immer
            // positiv (mindestens ein Treffer liegt vor, sonst waeren wir im ersten Zweig
            // oben) — der Fall bleibt hier nur als Kommentar, damit niemand ihn vermisst.
            const text = wohin || "kein passender Kampfwert";
            const z2=el("span","twohin",text);
            z2.tabIndex=0;
            tipOn(z2,"Was der Mutator tut",
              "Jeder Treffer hebt an diesem Spieltag ALLE zwoelf Attribute um +"+MUTATOR_REGEL.jeTreffer+
              " (hier "+ta.tr.treffer+" Treffer). Wie viel davon in welchem Kampfwert ankommt, ergibt sich "+
              "aus denselben Rezepten wie immer — was der Spieler daraus macht, entscheidet das Spiel.");
            tz.appendChild(z2);
          }
          u.appendChild(tz);
        }
        // SKILLS als Karten — mit genau den Werten, mit denen die Arena dann rechnet.
        if(p.skills){
          const sw=el("div","skillwrap");
          p.skills.forEach(id=>{
            const sk=SKILLS[id];
            const b=el("div","skillchip");
            b.appendChild(el("i",null,sk.name));
            const kosten=sk.mp?sk.mp+" MP":sk.sp?sk.sp+" SP":"—";
            b.appendChild(el("s",null,kosten));
            b.tabIndex=0;
            // Der Tooltip zeigt, was DIESER Spieler mit dem Skill tut — nicht die Kit-Zahl.
            const einzel=sk.basis?Math.max(1,Math.round(sk.basis*(s.ANG/50)*(sk.mult||1))):0;
            const schaden=einzel
              ? (sk.schuss?sk.schuss+" × "+einzel+" Rohschaden":einzel+" Rohschaden (Basis "+sk.basis+" "+(s.ANG>=50?"+":"")+Math.round((s.ANG/50-1)*100)+" % Angriff)")
              : "kein Schaden";
            // VERALTET SEIT CHRIS' UMKEHR AM 04.09. (Fable-Audit, 03.11.): hier stand
            // "Tempo verkuerzt sie nicht", nachdem eine fruehere, falsche Tempo-Rechnung
            // entfernt worden war (1,09 s statt 0,3 s, s. alte Fassung dieses Kommentars).
            // Seit dem 04.09. kuerzt Tempo Abklingzeiten wieder, ueber cdKuerzung()/abkling()
            // (s. dort) -- u.cds[sk.id]=(t.cd||0)*(1-cdKuerzung(u))/fat wirkt direkt auf
            // genau diese Kit-Abklingzeit. Die Erklaerung muss die aktuelle Regel zeigen,
            // nicht die vorige Korrektur ihrer vorherigen Fassung.
            const cdKuerzungAnzeige=Math.round(30*s.TMP/(s.TMP+120));
            const rhythmus=sk.cd
              ? "Abklingzeit "+sk.cd.toFixed(2)+" s aus dem Kit, Tempo kürzt sie um "+cdKuerzungAnzeige+" %"
              : "keine Abklingzeit";
            tipOn(b,sk.name+" · "+sk.stufe,
              sk.text+" "+schaden+" · "+rhythmus+
              (sk.reichweite?" · Reichweite "+sk.reichweite:"")+
              (sk.knock?" · Rückstoß "+sk.knock:"")+
              (kosten!=="—"?" · Kosten "+kosten:"")+
              " — „"+sk.flavour+"\u201c");
            sw.appendChild(b);
          });
          u.appendChild(sw);
        }
        if(istHeiler(p)){
          // HEILUNG.basis*angFaktor(ANG) statt der alten 12*(ANG/50)*0.9 (Fable-Audit,
          // 03.11.): dieselbe Formel wie die echte Heilung in der Simulation (s. die
          // heal=Math.round(HEILUNG.basis*angFaktor(u.ANG))-Zeile im Kampf-Tick).
          const hb=el("span","heilbadge","HEILER · "+Math.round(HEILUNG.basis*angFaktor(s.ANG))+" Heilung statt Schaden");
          hb.tabIndex=0;
          tipOn(hb,"Heiler",
            "Diese Unterklasse heilt statt Schaden zu machen: "+(p.sub||[]).filter(x=>HEILER.has(x)).join(", ")+
            ". Der Angriffswert wird zur Heilkraft und geht an den am stärksten verwundeten Kameraden in Reichweite. Kein neuer Wert — dieselbe Zahl, andere Wirkung.");
          u.appendChild(hb);
        }
        u.appendChild(el("span",null,"Schaden je Treffer "+dmgOf(s.ANG,60)));

        // Persoenlichkeit: ABGELEITET, nicht gewaehlt. Der Tooltip zeigt, woraus.
        const pk=persOf[p.n]||"duellant";
        const pl=el("div","persline");
        pl.appendChild(el("b",null,PERS[pk].l));
        pl.appendChild(el("em",null,"abgeleitet"));
        pl.tabIndex=0;
        tipOn(pl,PERS[pk].l+" — Persönlichkeit",
          "Entsteht aus "+p.c+" · "+p.r+(p.sub&&p.sub.length?" · "+p.sub.join(", "):"")+
          ((p.tp&&p.tp.length)||(p.tn&&p.tn.length)?" · "+[...(p.tp||[]),...(p.tn||[])].map(traitDe).join(", "):"")+
          ". Sie setzt die Grundstellung der drei Skalen darunter — überall dort, wo natürlich eingestellt ist. "+
          // Opus-Review #1531: nur die GRUNDtendenz der Persoenlichkeit (ohne Traits) -- das ist heute die einzige Groesse,
          // die im Spiel wirkt; mit Traits stuende z. B. "nimmt Zweikaempfe mit", obwohl der Spieler real meidet.
          kontaktTendenzText(kontaktProfil({...p,tp:[],tn:[]},pk)));
        u.appendChild(pl);

        const se=el("select");se.setAttribute("aria-label","Befehl für "+p.n);
        const oStd=PERSORD[persOf[p.n]||"duellant"];
        ORDERS.forEach(([v,l])=>{const o=el("option",null,l+(v===oStd?" ★":""));o.value=v;
          if((order[p.n]||oStd)===v)o.selected=true;se.appendChild(o);});
        se.addEventListener("click",e=>e.stopPropagation());
        se.addEventListener("change",()=>{order[p.n]=se.value;renderBoard();});
        const cur=ORDTIP[order[p.n]||"mitlinie"];
        tipOn(se,cur.l,cur.t+" ★ markiert, was diese Persönlichkeit von sich aus täte.");
        u.appendChild(se);

        const ze=el("select");ze.setAttribute("aria-label","Zielpriorität für "+p.n);
        const zStd=PERSZIEL[persOf[p.n]||"duellant"];
        ZIELE.forEach(([v,l])=>{const o=el("option",null,"Ziel: "+l+(v===zStd?" ★":""));o.value=v;
          if((zielOf[p.n]||zStd)===v)o.selected=true;ze.appendChild(o);});
        ze.addEventListener("click",e=>e.stopPropagation());
        ze.addEventListener("change",()=>{zielOf[p.n]=ze.value;renderBoard();});
        const zc=ZIELTIP[zielOf[p.n]||zStd];
        tipOn(ze,"Zielpriorität: "+zc.l,zc.t||SKTIP.ziel);
        u.appendChild(ze);

        // Drei Skalen, jeweils mit „natürlich" als Vorgabe: dann entscheidet die
        // Persoenlichkeit. Man stellt nur ein, was einen wirklich stoert.
        // P1 (07.10.): Anzeige und Stern ueber dieselbe persDefVon()-Quelle wie der Kampf —
        // sonst zeigte das Panel in TDM/Battlefield/Mini-DM einen Standard, den der Kampf
        // nicht mehr faehrt (Opus-Empfehlung 02.10., Abschnitt 4.1, erster Bauhinweis).
        const b=behav(p.n,disc);
        const pDef=persDefVon(persOf[p.n]||"duellant",disc);
        const tw=el("div","bwrap");
        [["h","Haltung",HALTUNG,b.h],["z","Zusammenhalt",ZUSAMMEN,b.z],["b","Bindung",BINDUNG,b.b]]
          .forEach(([key,lbl,arr,cur])=>{
            const row=el("div","srow");row.title=lbl;
            row.appendChild(el("b",null,lbl));
            const se=el("select");se.setAttribute("aria-label",lbl+" von "+p.n);
            const std=pDef[key];
            arr.forEach(([v,l])=>{
              // Der Standard dieser Persoenlichkeit traegt einen Stern. Kein leeres Wort mehr,
              // sondern immer ein konkreter Wert — man sieht, was der Spieler TUT.
              const o=el("option",null,l+(v===std?" ★":""));o.value=v;
              if(cur===v)o.selected=true;
              se.appendChild(o);
            });
            se.addEventListener("click",e=>e.stopPropagation());
            se.addEventListener("change",()=>{takt[p.n]=takt[p.n]||{};takt[p.n][key]=se.value;renderBoard();});
            tipOn(se,lbl,SKTIP[key]+" ★ markiert, was diese Persönlichkeit von sich aus tut.");
            row.appendChild(se);
            tw.appendChild(row);
          });
        u.appendChild(tw);
        u.appendChild(el("span","neig",neigungen(b)));
        z.appendChild(u);
      });
      z.addEventListener("click",()=>{
        if(!sel)return;
        if(inDisc(disc).length>=DISCS[disc].size&&(!place[sel]||place[sel].d!==disc))return;
        place[sel]={d:disc,slot:rw.id};if(!order[sel])order[sel]=slotOrd(rw.id);
        sel=null;renderAll();
      });
      pit.appendChild(z);
    });
    document.getElementById("boardTitle").textContent="Aufstellung "+DISCS[disc].label;
    const h=document.getElementById("hint");h.textContent="";
    const n=inDisc(disc).length;
    h.appendChild(el("b",null,n+" von "+DISCS[disc].size));
    h.appendChild(el("span",null,sel?" — jetzt eine Reihe anklicken, um "+sel+" zu setzen."
      :" aufgestellt. Insgesamt "+(DISCS.tdm.size+DISCS.spurt.size)+" Einsätze bei "+SQUAD.length+" Spielern."));
  }

  function renderDbar(){
    const b=document.getElementById("dbar");b.textContent="";
    for(const[id,d]of Object.entries(DISCS)){
      const c=el("button","dchip",d.label);
      c.appendChild(el("em",null,d.size+"v"+d.size));
      c.setAttribute("aria-pressed",id===disc?"true":"false");
      c.dataset.disc=id; // Q3 (20.12.): der Host zeigt Pod-Hinweiszeilen nur zur gewaehlten Disziplin (nur Anzeige)
      c.addEventListener("click",()=>{if(id!==disc)kulisseQaId=null;disc=id;sel=null;slotFokus=null;running=false;reset();renderAll();renderOpp();});
      b.appendChild(c);
    }
    renderFormatLeiste(b);
  }

  // FORMAT-AUSWAHL JE DISZIPLIN (Chris 16.11.: "ich klicke an Sport und dann den normalen Modus, den
  // HYROX-Modus ... als kleine Unterpunkte, damit ich die gezielt sehen und testen kann und nicht auf
  // einen Seed hoffen muss"). Eine zweite Chip-Zeile unter der Disziplinwahl, nur wenn die gewaehlte
  // Disziplin mehr als ein Format kennt. "Automatisch" = die Wahl des echten Spiels (Saat-Hash,
  // spurtFormatWaehlen()); jedes andere Chip setzt das Format AUSDRUECKLICH (BAHN_FLAGS.spurtFormat
  // + spurtFormatExplizit) und baut das Spiel neu. Wirkt nur in dieser Aufstellungs-/Testansicht --
  // die Spieltags-Arena zeigt weiter das GEBUCHTE Format (dort gibt es diese Leiste nicht, s.
  // "Zuschau-Modus"). Reine Auswahl der Darstellung/Variante, kein Eingriff in die Wertungsformel.
  const FORMATE_JE_DISC={
    spurt:[
      {id:"auto",label:"Automatisch",hinweis:"wie im Spiel (nach Saat; ohne echten Kader: Normal)"},
      {id:"klassisch",label:"Normal",hinweis:"Huerdenlauf"},
      {id:"hyrox",label:"HYROX",hinweis:"Stationen in der Halle"},
      {id:"hatz",label:"Die Hatz",hinweis:"Wellen-Ausscheidung"},
    ],
    // BASKETBALL (Chris 20.12., Testansicht): zweiter Chip fuer das Feldspiel neben dem Dreier-Shootout. Gleiche Schnittstelle wie der
    // Messhebel `basketballFormat` (32-02): BD_EXPLIZIT null = wie im Spiel, "standard" = Feldspiel, "dreier" = Dreier-Shootout.
    basketball:[
      {id:"auto",label:"Automatisch",hinweis:"wie im Spiel (nach Saat)"},
      {id:"feld",label:"Feldspiel",hinweis:"5 gegen 5, Viertel"},
      {id:"dreier",label:"Dreier-Shootout",hinweis:"Eins gegen eins"},
    ],
  };
  function formatAuswahlJetzt(){
    if(disc==="basketball")return BD_EXPLIZIT==="dreier"?"dreier":BD_EXPLIZIT==="standard"?"feld":"auto";
    return BAHN_FLAGS.spurtFormatExplizit?BAHN_FLAGS.spurtFormat:"auto";
  }
  function formatSetzen(id){
    if(disc==="basketball"){ BD_WM_EXPLIZIT=null; BD_REGEL=bdKopie(BD_KONSTANTE); BD_EXPLIZIT=id==="dreier"?"dreier":id==="feld"?"standard":null; return; }
    if(id==="auto"){ BAHN_FLAGS.spurtFormatExplizit=false; BAHN_FLAGS.spurtFormat="klassisch"; }
    else { BAHN_FLAGS.spurtFormat=id; BAHN_FLAGS.spurtFormatExplizit=true; }
  }
  // VARIANTEN-AUSWAHL JE DISZIPLIN (Chris 16.11.: "nicht nur fuer die eine, dass man sich die alle
  // angucken kann"): zweite Zeile "Variante" fuer JEDE Disziplin mit mehr als einer Kulisse
  // (battle-mode.kulissen.js, 17 Disziplinen mit mehreren Kulissen: Time-Trial 11, I-Spy 4, TDM/Tennis/Climbing/... 2-3).
  // "Automatisch" = Hash-Wahl des Spiels; jedes andere Chip pinnt die Kulisse (kulisseQaId, dieselbe
  // Schnittstelle wie window.__arena.kulisseQa) und baut das Spiel neu auf, damit auch die
  // Oberflaechen-Effekte der Variante greifen. Nur Test-/Aufstellungsansicht, keine Wertung.
  // Tooltip der Variantenchips (Folgerunde 16.11.). Geprueft am Code: KULISSEN_PROFILE hat NUR einen Eintrag (tennis), nur dort
  // greift kulisseSpielId() in die Eignung (Oberflaechen-Effekt); bei allen anderen Disziplinen steuert die Variante allein
  // Bild, Palette und Ton (Mini-DM-Publikum, Kletter-Palette, Zeitfahren-Seitenansicht), nie rr() oder Wertung.
  const VARIANTEN_TIPP="Bild, Palette und Ton der Variante (ohne Pin: der Austragungsort laut Spielplan); Spielwirkung hat sie nur bei Tennis";
  function kulissenVarianten(){
    const kl=KULISSEN[disc];
    return (Array.isArray(kl)&&kl.length>1)?kl:null;
  }
  // `tipp` (optional): natives Tooltip fuer Zeilentitel und jedes Chip, Muster "<Label> -- <tipp>". Die Variantenzeile
  // nutzt es (s. VARIANTEN_TIPP), die Formatzeile nicht.
  function chipZeile(titel,testid,eintraege,aktuellId,beiWahl,tipp){
    const zeile=el("div","dbar dformat");
    zeile.setAttribute("data-testid",testid);
    const tt=el("span","dformat-titel",titel);
    if(tipp)tt.title=tipp;
    zeile.appendChild(tt);
    for(const f of eintraege){
      const c=el("button","dchip",f.label);
      if(f.hinweis)c.appendChild(el("em",null,f.hinweis));
      if(tipp)c.title=f.label+" \u2014 "+tipp;
      c.setAttribute("data-format",f.id);
      c.setAttribute("aria-pressed",f.id===aktuellId?"true":"false");
      c.addEventListener("click",()=>{
        beiWahl(f.id);sel=null;slotFokus=null;running=false;reset();renderAll();renderOpp();
        // Der Neuaufbau ersetzt die Chips -- Tastaturfokus auf die gewaehlte Variante zurueckgeben (Opus-Review #1506).
        const neu=document.querySelector('[data-testid="'+testid+'"] [data-format="'+f.id+'"]');
        if(neu&&typeof neu.focus==="function")neu.focus();
      });
      zeile.appendChild(c);
    }
    return zeile;
  }
  function renderFormatLeiste(dbar){
    if(!dbar||!dbar.parentNode)return;
    for(const alt of Array.from(dbar.parentNode.querySelectorAll(".dformat")))alt.remove();
    let anker=dbar;
    const formate=FORMATE_JE_DISC[disc];
    if(formate){
      const z=chipZeile("Format","format-leiste",formate,formatAuswahlJetzt(),formatSetzen);
      dbar.parentNode.insertBefore(z,anker.nextSibling); anker=z;
    }
    const kl=kulissenVarianten();
    if(kl){
      const pin=(kulisseQaId&&kl.find(k=>k.id===kulisseQaId))?kulisseQaId:"auto";
      const eintraege=[{id:"auto",label:"Automatisch",hinweis:"wie im Spiel (nach Saat)"}]
        .concat(kl.map(k=>({id:k.id,label:k.label||k.id})));
      const z=chipZeile("Variante","variante-leiste",eintraege,pin,(id)=>{
        kulisseQaId=id==="auto"?null:id;
      },VARIANTEN_TIPP);
      dbar.parentNode.insertBefore(z,anker.nextSibling);
    }
  }

  // ===================================================================================
  // DIE KI ENTSCHEIDET SICH.
  //
  // Bis hierher hatte jeder Gegner eine feste Einstellung. Skarn ist deshalb allein in
  // Buttercup hineingelaufen und gestorben — das hat niemand ENTSCHIEDEN, das stand einfach
  // so da. Eine KI, die einen Kampf managed, muss sich vorher ueberlegen, ob sie zu sechst
  // durch die Mitte schiebt, ob sie den Schadensausteiler fokussiert und wie viele Leute
  // sie dafuer aussen herum schickt.
  //
  // Die Grundlage ist DIESELBE VORSCHAU, die auch der Spieler bekommt: Name, Rolle und die
  // sechs Kampfwerte. Keine Innenansicht, kein Blick in Wuerfel. Was die KI hier rechnet,
  // kann der Spieler mit derselben Tabelle nachrechnen.
  function gegnerVorschau(){
    return inDisc("tdm").slice(0,6).map(p=>{
      const s=stats(p,"tdm");
      const fern=p.fern===true,heiler=istHeiler(p);
      // Schlagfolge: Basisschaden des Grundangriffs mal Angriffswert, geteilt durch die
      // Abklingzeit des Kits. Tempo steht hier NICHT mehr drin — es beschleunigt den
      // Angriff nicht mehr, und die Vorschau darf nichts anderes behaupten als der Kampf.
      const sk=fern?SKILLS.shoot:((p.skills||[]).find(id=>SKILLS[id]&&SKILLS[id].basis&&SKILLS[id].cd)?SKILLS[(p.skills||[]).find(id=>SKILLS[id]&&SKILLS[id].basis&&SKILLS[id].cd)]:GRUNDSCHLAG);
      const cd=sk.cd;
      const roh=sk.basis*(s.ANG/50);
      return {n:p.n,c:p.c,fern,heiler,eig:p.d.tdm,TMP:s.TMP,
        dps:heiler?0:Math.round(roh/cd),
        // Heilung nach der Karte: HEILUNG.basis mal Angriffswert, je HEILTAKT (Abklingzeit
        // PLUS Ansagezeit). Vorher standen hier 12 und 0,9 — Zahlen aus einer Fassung, die
        // es nicht mehr gibt.
        hps:heiler?Math.round(HEILUNG.basis*(s.ANG/50)/HEILTAKT):0,
        // LEBEN_JE_LP steht seit den Klassenkarten auf 4, nicht auf 12. Diese Anzeige hat
        // die Zaehigkeit also dreifach ueberschaetzt.
        zaeh:Math.round(s.LP*LEBEN_JE_LP*(1+s.VER/100))};
    });
  }

  // Aus der Vorschau wird ein Plan. Drei Antworten auf drei Lagen — und zu jeder steht
  // die Begruendung mit den Zahlen da, aus denen sie gezogen wurde.
  // Zum Nachmessen erzwingbar: nur so laesst sich beantworten, ob ein Plan dem, der ihn
  // fasst, ueberhaupt nuetzt. Ein Plan, den niemand gegen die Alternative geprueft hat,
  // ist eine Behauptung.
  let planZwang=null;
  function schlachtplan(){
    const v=gegnerVorschau();
    if(!v.length)return null;
    const gesamt=v.reduce((a,x)=>a+x.dps,0)||1;
    const sortiert=[...v].sort((a,b)=>b.dps-a.dps);
    const top=sortiert[0];
    const anteil=top.dps/gesamt;
    const zaehSort=[...v].map(x=>x.zaeh).sort((a,b)=>a-b);
    const medianZaeh=zaehSort[Math.floor(v.length/2)];
    const heiler=v.filter(x=>x.hps>0).sort((a,b)=>b.hps-a.hps)[0];
    const pz=(x)=>Math.round(x*100)+" %";

    // WERT JE AUFWAND. Auf einen dicken Tank einfach draufzurennen ist keine Taktik: man
    // verbringt die halbe Kampfzeit damit, den zu entfernen, der am wenigsten anrichtet,
    // waehrend sein Team in Ruhe arbeitet.
    //
    // Der richtige Massstab ist nicht "wer ist zaeh", sondern wie viel Wirkung man je
    // Arbeit bekommt: Schaden je Sekunde geteilt durch die wirksamen Lebenspunkte, die man
    // dafuer wegraeumen muss. Nachgerechnet an dieser Aufstellung kostet Baumkopf rund 30
    // Sekunden Arbeit fuer 28 Schaden je Sekunde, Serris 13 Sekunden fuer 27. Serris zuerst
    // ist damit mehr als doppelt so viel wert — und der Tank bleibt von selbst zuletzt
    // uebrig, ohne dass man ihn zum Sonderfall erklaeren muesste.
    // Wirkung ist Schaden ODER Heilung — ein Heiler mit 0 Schaden ist nicht wertlos, sonst
    // steht im Nenner eine Null und die Kennzahl explodiert (gemessen: das 77338-fache).
    const wirkung=(x)=>Math.max(x.dps,x.hps*0.9,1);
    const wertJeAufwand=(x)=>wirkung(x)/Math.max(1,x.zaeh);
    const nachWert=[...v].sort((a,b)=>wertJeAufwand(b)-wertJeAufwand(a));
    const spreizung=wertJeAufwand(nachWert[0])/Math.max(1e-6,wertJeAufwand(nachWert[nachWert.length-1]));
    const zaehste=nachWert[nachWert.length-1];

    let name,grund,flanker,ziel,felsName=null;
    const wand=planZwang?planZwang==="fels":spreizung>=2;
    const kopf=planZwang?planZwang==="kopf":(!wand&&anteil>=0.30&&top.zaeh<medianZaeh);
    const heil=planZwang?planZwang==="heiler":(!wand&&heiler&&heiler.hps*4>gesamt);
    if(wand){
      // Zwei binden den Zaehesten, vier raeumen nach Wert ab. Erst wenn sonst niemand mehr
      // steht, ist er dran — dann aber zu sechst statt einzeln.
      flanker=0; ziel="lohnend"; felsName=zaehste.n;
      const zeit=(x)=>Math.round(x.zaeh/wirkung(x));
      name="Lohnendste zuerst";
      grund=zaehste.n+" kostet rund "+zeit(zaehste)+" s Arbeit für "+Math.round(wirkung(zaehste))+
        " Wirkung je Sekunde, "+nachWert[0].n+" nur "+zeit(nachWert[0])+" s für "+Math.round(wirkung(nachWert[0]))+
        " — das "+spreizung.toFixed(1)+"-fache je Aufwand. Zwei binden "+zaehste.n+
        ", die anderen vier räumen von oben nach unten nach diesem Verhältnis ab. Er kommt "+
        "zuletzt, dafür gemeinsam.";
    }else if(kopf){
      // Ein weicher Spitzenschaden ist die lohnendste Investition, die es gibt.
      flanker=anteil>=0.42?5:4;
      ziel="bedrohung";
      name="Kopf abschlagen";
      const halter=6-flanker;
      grund=top.n+" stellt allein "+pz(anteil)+" des gegnerischen Schadens ("+top.dps+" von "+gesamt+
        " je Sekunde) und ist mit "+top.zaeh+" effektiven Lebenspunkten weicher als der Durchschnitt ("+
        medianZaeh+"). "+flanker+" von 6 gehen außen herum auf sie, "+halter+
        (halter===1?" hält vorn die Linie und bindet":" halten vorn die Linie und binden")+" den Rest.";
    }else if(heil&&heiler){
      flanker=2; ziel="heiler";
      name="Heiler zuerst";
      grund=heiler.n+" heilt "+heiler.hps+" je Sekunde und macht damit "+
        "den Schaden von vier Sekunden Kampf wieder wett. Zwei Schnelle gehen außen herum auf "+
        heiler.n+", die anderen "+(jeSeiteVon(disc)-2)+" schieben frontal, damit der Druck nicht nachlässt.";
    }else{
      flanker=0; ziel="naechster";
      name="Mauer schieben";
      grund="Kein Ausreißer: der Stärkste stellt nur "+pz(anteil)+" des Schadens. Sich aufzuteilen "+
        "würde nur die eigene Übermacht verschenken — alle "+
        ["","eins","zwei","drei","vier","fünf","sechs"][jeSeiteVon(disc)]+
        " gehen geschlossen durch die Mitte und schlagen, was am nächsten steht.";
    }

    // ZUTEILUNG. Die Zaehesten halten vorn — sie sollen binden, nicht toeten. Aussen
    // herum gehen die Schnellsten, weil der Umweg Zeit kostet und die Zeit ihr Preis ist.
    const nachZaeh=[...OPP].map((o,i)=>({o,i,zaeh:(o.a.health||0)+(o.a.stamina||0)+(o.a.will||0)})).sort((a,b)=>b.zaeh-a.zaeh);
    const zuteilung={};
    if(felsName){
      // Die zwei Zaehesten binden den Fels, der Rest sucht die weichen Ziele.
      const binder=new Set(nachZaeh.slice(0,2).map(x=>x.o.n));
      for(const o of OPP){
        zuteilung[o.n]=binder.has(o.n)
          ?{ord:"mitlinie",zielP:"fels",rolle:"bindet "+felsName}
          :{ord:"mitlinie",zielP:"lohnend",rolle:"räumt nach Wert je Aufwand"};
      }
      return {name,grund,zuteilung,vorschau:v,flanker,felsName};
    }
    const haltend=new Set(nachZaeh.slice(0,OPP.length-flanker).map(x=>x.o.n));
    for(const o of OPP){
      zuteilung[o.n]=haltend.has(o.n)
        ?{ord:"mitlinie",zielP:"naechster",rolle:"hält die Linie"}
        :{ord:"flanke",zielP:ziel,rolle:"geht außen herum"};
    }
    return {name,grund,zuteilung,vorschau:v,flanker,felsName};
  }

  let PLAN=null;

  // ===================================================================================
  // SPAEHEN. Was man vom Gegner WIRKLICH weiss.
  //
  // Bisher stand der Gegner offen da: genauer Wert, genaue Rolle, genauer Befehl. Das
  // ist zwei Mal falsch. Erstens kennt man fremde Werte nicht auf die Nachkommastelle.
  // Zweitens — und das ist der wichtigere Punkt — sagt ein Slot nur, WOFUER er gedacht
  // ist. Ein Vanguard marschiert ueblicherweise vorn, aber die KI darf abweichen und mit
  // vier Leuten flankieren. Wer die Slot-Rolle fuer die Taktik haelt, plant gegen eine
  // Annahme und nicht gegen den Gegner.
  //
  // Die Gewissheit laeuft 0 bis 100 mit Stufen bei 25, 50 und 75 — dieselbe Skala und
  // dieselben Schwellen wie im Spaeh-System des Spiels (getScoutingIntelMilestone).
  let SPAEHGRAD=35;
  const spaehStufe=(c)=>c<25?0:c<50?1:c<75?2:3;
  // Die Breite des Bandes schrumpft mit der Gewissheit. Die vier Breiten sind gesetzt,
  // nicht gemessen — sie sollen "grober Bereich" bis "auf zwei Punkte genau" abbilden.
  const BANDBREITE=[16,10,5,2];
  function band(wert,c){
    const b=BANDBREITE[spaehStufe(c)];
    if(b<=2)return wert.toFixed(1);
    // Auf das Raster runden, damit das Band nicht doch wieder den genauen Wert verraet.
    const lo=Math.max(0,Math.round((wert-b/2)/b)*b), hi=lo+b;
    return lo+"–"+hi;
  }
  // Was man ueber die Absicht weiss. Auch bei voller Gewissheit bleibt es eine
  // Erwartung: gespaeht wird der Kader, nicht der Plan, den die KI erst im Kampf fasst.
  function absicht(o,z,c){
    const st=spaehStufe(c);
    // "Vorn / Mitte / hinten" sagt bei sechs Slots nichts mehr. Was das Spaehen liefert,
    // ist eine Vermutung, WELCHE ROLLE einer spielt — geschaetzt daraus, zu welchem
    // Slot-Profil seine Werte am besten passen. Das ist genau die Rechnung, die man auch
    // fuer den eigenen Kader anstellt, nur auf fremde Zahlen angewandt.
    const passt=slotsVon("tdm").map(sl=>({sl,m:slotAufschlag(o,sl.id,"tdm")})).sort((a,b)=>b.m-a.m);
    if(st===0)return {t:"unbekannt", d:"Zu wenig gespäht. Nicht einmal die Rolle ist zu erraten."};
    if(st===1)return {t:"oder "+passt[1].sl.label, slot:passt[0].sl.label,
      d:"Aus seinen Werten geschlossen: zu diesen beiden Rollen passt er am besten ("+
        passt[0].m.toFixed(1)+" und "+passt[1].m.toFixed(1)+"). Beobachtet ist das nicht. "+
        "Welche Grundtaktik er fährt, ist auf dieser Stufe noch offen."};
    const ord=z?z.ord:o.ord;
    const name=(ORDERS.find(x=>x[0]===ord)||[,ord])[1];
    if(st===2)return {t:"", slot:passt[0].sl.label+" (wahrsch.)", taktik:"vermutlich "+name,
      d:"Beste Passung "+passt[0].m.toFixed(1)+", nächstbeste "+passt[1].sl.label+" mit "+passt[1].m.toFixed(1)+
        ". Die Grundtaktik ist aus früheren Spielen geschätzt — umstellen kann er trotzdem."};
    return {t:"", slot:passt[0].sl.label, taktik:name+(z?" — "+z.rolle:""),
      d:"Gut gespäht: Rolle UND Grundtaktik. Trotzdem eine Erwartung — die KI fasst ihren Plan erst, wenn sie deine Aufstellung sieht."};
  }

  function renderOpp(){
    const box=document.getElementById("opp");box.textContent="";
    PLAN=schlachtplan();
    // Regler: wie gut ist gespäht? Im Spiel kommt die Zahl aus scoutIntelByTeamId.
    const reg=el("div","spaehzeile");
    reg.appendChild(el("b",null,"Späh-Gewissheit"));
    const sl=el("input");sl.type="range";sl.min="0";sl.max="100";sl.value=String(SPAEHGRAD);
    sl.addEventListener("input",()=>{SPAEHGRAD=+sl.value;renderOpp();});
    reg.appendChild(sl);
    reg.appendChild(el("s",null,SPAEHGRAD+" %"));
    reg.appendChild(el("em",null,["kaum etwas","grobe Bereiche","brauchbar","genau"][spaehStufe(SPAEHGRAD)]));
    box.appendChild(reg);
    if(istFeldspiel(disc)){
      // Kein Schlachtplan: hier zaehlt, wer am Ball ist. Statt einer Taktik zeigt sich
      // das Prinzip der Schleife — Ballbesitz wechselt bei Steal oder Treffer.
      //
      // OHNE "BALLWECHSEL"/"ZÜGE" (Broadcast-Audit Runde 2, Punkt 12, 30.09.): beide
      // Woerter kommen aus den Duell-Chassis (Tennis zaehlt Ballwechsel, Schach/Fechten
      // Züge) und behaupten fuers Feldspiel ein Format, das es dort nicht gibt — hier
      // laeuft ein durchgehendes Spiel, keine abgezaehlte Zug-Folge. `zuegeJeSeite*2` ist
      // weiterhin die interne Aktionszahl der Simulation, taucht aber nicht mehr als
      // Sendungstext auf.
      const k=el("div","plan");
      k.appendChild(el("b",null,"Spielaufbau"));
      k.appendChild(el("p",null,"Fortlaufendes Spiel, Ballbesitz wechselt zwischen "+
        "den Seiten. Aufbau gegen Abwehr entscheidet, ob es zum Abschluss kommt; Technik "+
        "und Teamgeist entscheiden den Abschluss; Zweitchance gegen Abwehr entscheidet, wer "+
        "einen verpassten Abschluss aufsammelt."));
      box.appendChild(k);
      const apb2=document.getElementById("arenaplan");
      // Volltext als Tooltip (Punkt 15, s. .planzeile #arenaplan in battle-mode.css): die
      // Zeile selbst ist per CSS einzeilig mit Abschneiden, hier gibt es ohnehin nichts
      // zu kuerzen.
      if(apb2){apb2.textContent=jeSeiteVon(disc)+" gegen "+jeSeiteVon(disc)+"."; apb2.title=apb2.textContent;}
      const pl2=document.querySelector(".planzeile b");
      if(pl2)pl2.textContent="Spielaufbau";
    } else if(istBuehne(disc)){
      // Auf der Buehne gibt es keinen Schlachtplan und keinen Rennplan — jeder tritt fuer
      // sich an und wird bewertet. Was hier zaehlt, ist die Reihenfolge der Durchgaenge.
      const k=el("div","plan");
      // GAUNTLET (Breaking, 22.09.): kein fester Durchgangs-Takt mehr, s. BUEHNE_ART.
      // breaking.gauntlet-Kommentar — eine Kette aus Einzelduellen statt gleichzeitiger
      // Einzelauftritte. Der Rest der Funktion (Gegner-Aufstellungsliste unten) gilt
      // unveraendert fuer jede Buehnen-Disziplin, deshalb hier KEIN `return`, nur ein
      // anderer Text fuer denselben Plan-Kasten.
      if(BB().gauntlet&&ttAn()){
        k.appendChild(el("b",null,"Tag-Team"));
        k.appendChild(el("p",null,"Je Team steht einer im Ring. Ein Gang: A peinigt, B hält aus — dann B peinigt, A hält aus. "+
          "Danach wechseln beide Teams gleichzeitig und verdeckt; niemand kommt ein zweites Mal rein, bevor alle lebenden "+
          "Teamkameraden dran waren. Jeder Spieler nutzt in jedem Gang genau eine Waffe (Wucht, Hieb oder Zermürbung). "+
          "Mit jedem Umlauf liegt die nächste Stufe der Geräte auf dem Tisch, bis ein Team aufgibt."));
        box.appendChild(k);
        const apb0=document.getElementById("arenaplan");
        if(apb0){apb0.textContent="Tag-Team, "+jeSeiteVon(disc)+" gegen "+jeSeiteVon(disc)+"."; apb0.title=apb0.textContent;}
        const pl0=document.querySelector(".planzeile b");
        if(pl0)pl0.textContent="Tag-Team";
      } else if(BB().gauntlet){
        k.appendChild(el("b",null,"Gauntlet"));
        k.appendChild(el("p",null,"Slot 1 gegen Slot 1, dann bleibt der Sieger MIT seinem "+
          "aktuellen HP-Stand im Ring und trifft auf den nächsten Kämpfer des Verliererteams — "+
          "so weiter, bis ein Team komplett aufgebraucht ist. Jeder Zug: "+BB().erfolgWort+
          " oder "+BB().failWort+" — entschieden durch Technik und Nerven, wie viel HP das "+
          "kostet, durch denselben Ausgang."));
        box.appendChild(k);
        const apb0=document.getElementById("arenaplan");
        if(apb0){apb0.textContent="Gauntlet, "+jeSeiteVon(disc)+" gegen "+jeSeiteVon(disc)+"."; apb0.title=apb0.textContent;}
        const pl0=document.querySelector(".planzeile b");
        if(pl0)pl0.textContent="Gauntlet";
      } else if(BB().heben&&ghSandsackFlag()===10){
        // WEG C PARALLEL (Stufe 3): die Sandsack-Schicht statt sechs Hantel-Duellen — eigener
        // Plantext, nur mit Flag 10.
        k.appendChild(el("b",null,"Sandsack-Schicht"));
        k.appendChild(el("p",null,"Alle gleichzeitig, 150 Sekunden: Station 1 trägt 35-kg-Säcke über 24 m, "+
          "Station 2 80 kg über 16 m, Station 3 115 kg über 8 m und die Rampe. Startaufstellung nach Kraft, "+
          "danach wählt jeder selbst (Gespür): ablegen und rasten, durchpowern, direkt übergeben oder die "+
          "Station wechseln. "+(ghSchichtModus()==="solo"?"Gewertet werden Solo-Duelle: Slot gegen Slot nach dem Beitrag zum Silo-kg, Gleichstand ist Remis."
            :"Gewertet wird der Team-Score: Silo-kg, die tatsächlich transportierten Kilogramm.")));
        box.appendChild(k);
        const apw=document.getElementById("arenaplan");
        if(apw){apw.textContent="Sandsack-Schicht, "+jeSeiteVon(disc)+" gegen "+jeSeiteVon(disc)+", drei Stationen."; apw.title=apw.textContent;}
        const plw=document.querySelector(".planzeile b");
        if(plw)plw.textContent="Format";
      } else {
        k.appendChild(el("b",null,"Bewertung"));
        k.appendChild(el("p",null,(bnBloecke(BB())>1?bnBloecke(BB())+" "+bnBlockWortPl(BB())+" zu je "+bnBlockN(BB())+" Durchgängen":BB().rundenN+" Durchgänge")+" je Teilnehmer, abwechselnd zwischen "+
          "den Seiten. Jeder Durchgang: "+BB().erfolgWort+" oder "+BB().failWort+" — "+
          "entschieden durch Technik und Nerven, die Höhe durch Spitzenmoment und Wagnis."));
        box.appendChild(k);
        const apb=document.getElementById("arenaplan");
        if(apb){apb.textContent=(bnBloecke(BB())>1?bnBloecke(BB())+" "+bnBlockWortPl(BB())+" à "+bnBlockN(BB()):BB().rundenN+" Durchgänge")+", "+jeSeiteVon(disc)+" gegen "+jeSeiteVon(disc)+"."; apb.title=apb.textContent;}
        const pl=document.querySelector(".planzeile b");
        if(pl)pl.textContent="Bewertung";
      }
    } else if(istBahn(disc)){
      // Auf der Bahn gibt es keinen Schlachtplan: jeder Laeufer bringt seinen eigenen
      // Rennplan mit, und der kommt aus dem Slot, auf dem er steht. Den Kampfplan hier
      // stehen zu lassen hiesse, eine Absicht anzuzeigen, die niemand hat.
      const k=el("div","plan");
      if(disc==="takeshis-castle"&&typeof tkPoolAn==="function"&&tkPoolAn()){
        // Takeshi-Pool (63-12): keine Rennpläne, die Stationen entscheiden
        const text="Vier Stationen: Fegearm, Gabelung, Kanone, Mauer. Niemand scheidet aus, wer fällt, versucht es noch einmal.";
        k.appendChild(el("b",null,"Der Kurs")); k.appendChild(el("p",null,text)); box.appendChild(k);
        const ap=document.getElementById("arenaplan"); if(ap){ ap.textContent=text; ap.title=text; }
        const kopf=document.querySelector(".planzeile b"); if(kopf)kopf.textContent="Der Kurs";
      } else {
      k.appendChild(el("b",null,"Rennpläne des Gegners"));
      const art=BA();
      const zaehl={};
      for(const sl of slotsVon(disc)){const pid=art.planJeSlot[sl.id]; if(pid)zaehl[pid]=(zaehl[pid]||0)+1;}
      k.appendChild(el("p",null,Object.entries(zaehl)
        .map(([pid,n])=>n+"× "+art.plaene[pid].label).join(" · ")
        +" — jeder Läufer bringt den Plan seines Slots mit."));
      box.appendChild(k);
      const apb=document.getElementById("arenaplan");
      if(apb){apb.textContent=Object.entries(zaehl)
        .map(([pid,n])=>n+"× "+art.plaene[pid].label+" — "+art.plaene[pid].text).join("  ·  ");
        apb.title=apb.textContent;}
      const pl=document.querySelector(".planzeile b");
      if(pl)pl.textContent="Rennpläne";
      }
    } else if(PLAN){
      const k=el("div","plan"+(spaehStufe(SPAEHGRAD)<2?" verdeckt":""));
      k.appendChild(el("b",null,spaehStufe(SPAEHGRAD)<2
        ? "Plan der KI: noch nicht durchschaut"
        : "Vermuteter Plan: "+PLAN.name));
      k.appendChild(el("p",null,spaehStufe(SPAEHGRAD)<2
        ? "Dafür reicht das Späh-Ergebnis nicht. Man sieht den Kader, nicht die Absicht."
        : PLAN.grund));
      k.tabIndex=0;
      tipOn(k,"Woher der Plan kommt",
        "Die KI sieht genau die Vorschau, die du auch siehst — Name, Rolle und die sechs "+
        "Kampfwerte deiner Aufstellung, sonst nichts. Daraus rechnet sie Schaden je Sekunde "+
        "und effektive Lebenspunkte, sucht den lohnendsten Angriffspunkt und verteilt danach "+
        "ihre Befehle. Änderst du deine Aufstellung, ändert sich der Plan.");
      box.appendChild(k);
    }
    OPP.forEach(o=>{
      const z=PLAN?PLAN.zuteilung[o.n]:null;
      const ord=z?z.ord:o.ord;
      const r=el("div","oppline");
      const l=el("div");l.appendChild(el("b",null,o.n));
      const ab=absicht(o,z,SPAEHGRAD);
      const kl=el("small");
      kl.appendChild(document.createTextNode(o.c+" · "));
      if(ab.slot){const sm=el("i","oslot",ab.slot);kl.appendChild(sm);}
      kl.appendChild(document.createTextNode(" "+ab.t));
      if(ab.taktik){const tm=el("i","otaktik",ab.taktik);kl.appendChild(tm);}
      kl.tabIndex=0; tipOn(kl,"Was wir wirklich wissen",ab.d);
      l.appendChild(kl);
      r.appendChild(l);
      const w=el("span","rng"+(spaehStufe(SPAEHGRAD)<3?" band":""),band(o.d.tdm,SPAEHGRAD));
      w.tabIndex=0;
      tipOn(w,"Geschätzte Stärke", spaehStufe(SPAEHGRAD)<3
        ? "Ein Bereich, kein Wert. Je besser gespäht, desto enger — bei voller Gewissheit steht die Zahl."
        : "Voll gespäht: der Disziplinwert, wie er im Kader steht.");
      r.appendChild(w);
      box.appendChild(r);
    });
    if(!istBahn(disc)&&!istBuehne(disc)&&!istFeldspiel(disc)){
      const ap=document.getElementById("arenaplan");
      if(ap){ap.textContent=PLAN?PLAN.name+" — "+PLAN.grund:""; ap.title=ap.textContent;}
      const pl=document.querySelector(".planzeile b");
      if(pl)pl.textContent="Plan der KI";
    }
  }

  // STUFENAUFSTIEG: der Zuwachs geht in ein ATTRIBUT, nicht in einen Kampfwert.
  // Und er schrumpft mit der Hoehe — wer bei 40 steht waechst schnell, wer bei 90 steht kaum.
  // Damit bleibt die Spitze der Skala selten (heute liegen nur 2,7 % ueber 90).
  const zuwachs=(wert)=>Math.max(1,Math.round(7*Math.pow(1-wert/100,1.5)));

  function renderLevelUp(p){
    const box=document.getElementById("lvlup");if(!box)return;box.textContent="";
    // VIER AUS ZWOELF, nicht vier feste. Chris: "wir haben ja 12 attribute, davon sollten
    // 4 evtl random gepickt werden beim lvl up die man dann leveln kann."
    //
    // Zufaellig, aber nicht beliebig: die Ziehung haengt an Spieler UND Stufe, ist also
    // fuer denselben Spieler auf derselben Stufe immer dieselbe. Sonst koennte man durch
    // Neuladen wuerfeln, bis die Wunschauswahl kommt — und die Entscheidung waere keine.
    const ATTRNAME={power:"Wucht",health:"Zähigkeit",stamina:"Atem",intelligence:"Verstand",
      awareness:"Gespür",determination:"Biss",speed:"Flinkheit",dexterity:"Geschick",
      charisma:"Ausstrahlung",will:"Härte",spirit:"Geist",torment:"Grimm"};
    // Welcher Kampfwert am staerksten von diesem Attribut lebt — nur zur Anzeige.
    const stuetzt=(attr)=>{const rec=REC[DISCS.tdm.cat];
      let best=null,w=0; for(const k of KEYS){const x=(rec[k]&&rec[k][attr])||0;if(x>w){w=x;best=k;}}
      return best;};
    const ziehe=(p,stufe)=>{
      let z=(p.n.split("").reduce((a,c)=>a*31+c.charCodeAt(0),7)^(stufe*2654435761))>>>0;
      const r=(n)=>{z=(Math.imul(z,1103515245)+12345)>>>0;return z%n;};
      const topf=Object.keys(ATTRNAME), aus=[];
      while(aus.length<4&&topf.length)aus.push(topf.splice(r(topf.length),1)[0]);
      return aus;
    };
    const wahl=ziehe(p,1).map(a=>[a,ATTRNAME[a],stuetzt(a)]);
    const vorher=stats(p,"tdm");
    wahl.forEach(([attr,label,kampf])=>{
      const alt=p.a[attr],plus=zuwachs(alt);
      const kopie={...p,a:{...p.a,[attr]:Math.min(99,alt+plus)}};
      const nachher=stats(kopie,"tdm");
      // Charisma und Geist speisen keinen Kampfwert — dann steht das auch da, statt eine
      // Wirkung vorzutaeuschen, die es nicht gibt.
      const ohneWirkung=!kampf;
      const c=el("div","lc");
      c.appendChild(el("b",null,label));
      c.appendChild(el("u",null,"+"+plus));
      c.appendChild(el("span",null,attr+" "+alt+" → "+Math.min(99,alt+plus)));
      c.appendChild(ohneWirkung
        ? el("span","ohne","kein Kampfwert hängt daran")
        : el("span",null,kampf+" "+vorher[kampf]+" → "+nachher[kampf]));
      c.tabIndex=0;
      tipOn(c,label+" — Stufenaufstieg",
        "Erhöht das Attribut "+attr+" um "+plus+". Der Zuwachs schrumpft mit der Höhe: bei "+alt+
        " sind es "+plus+", bei 90 wären es nur noch "+zuwachs(90)+". Weil der Marktwert an den Attributen hängt, "+
        "wird der Spieler dadurch teurer — du bezahlst für die Kraft, die du aufbaust."+
        (ohneWirkung?" ACHTUNG: "+attr+" speist keinen der sechs Kampfwerte. Der Disziplinwert steigt, "+
          "in der Arena merkt man davon nichts — dieselbe Lücke, die Baumkopfs Charisma betrifft.":""));
      box.appendChild(c);
    });
    const h=document.getElementById("lvlhint");if(!h)return;h.textContent="";
    h.appendChild(el("span",null,
      "Der Zuwachs geht ins Attribut, nicht in den Kampfwert — deshalb zieht der Marktwert automatisch nach. "+
      "Bei 40 gäbe es +"+zuwachs(40)+", bei 70 noch +"+zuwachs(70)+", bei 90 nur +"+zuwachs(90)+"."));
  }

  function renderProfile(){
    const p=SQUAD[0],s=stats(p,"tdm");
    document.getElementById("profSub").textContent=p.c+" · "+p.r+" · Eignung TDM "+p.d.tdm.toFixed(1);
    // Veranlagung-Panel (#p3): stand bisher fuer JEDEN Spieler fest "Bollwerk · Standhaft,
    // Deckt, Spaet stark" im HTML, unabhaengig davon, wer gerade profiliert wird (Fable-
    // Audit, 03.11.). Dieselbe Herleitung wie renderList()'s r.title. "Wachstum" hatte nie
    // eine Datenquelle (Relikt aus dem entfernten Stufenaufstieg, s. Kommentar unten) und
    // wurde deshalb ganz entfernt statt mit einem weiteren erfundenen Wert gefuellt.
    const profPers=document.getElementById("profPers"),profNeigungen=document.getElementById("profNeigungen");
    if(profPers)profPers.textContent=PERS[persOf[p.n]||"duellant"].l;
    if(profNeigungen)profNeigungen.textContent=((p.tp&&p.tp.length)||(p.tn&&p.tn.length))?[...(p.tp||[]),...(p.tn||[])].map(traitDe).join(", "):"—";
    const box=document.getElementById("profStats");box.textContent="";
    // NACHGEPRUEFT gegen die Simulation — zum zweiten Mal, und zum zweiten Mal stimmte es
    // nicht. Diese Zeilen sind der Ort, an dem die Erklaerung der Mechanik hinterherhinkt:
    // sie standen noch auf Leben mal 12 (heute 4, siehe LEBEN_JE_LP). Ein Spieler las hier
    // 1,09 s Abklingzeit fuer Slash, waehrend die Arena mit 0,3 s rechnete. Wer eine Zahl
    // anzeigt, die der Kampf nicht fuehrt, erklaert nichts — er luegt praezise.
    //
    // Seit 04.09. (Chris' Umkehr, siehe cdKuerzung in baueEinheit()) kuerzt Tempo die
    // Abklingzeit wieder — dieselbe gedeckelte Kurve hier dupliziert, weil cdKuerzung
    // lokal in baueEinheit() lebt und aus diesem Anzeige-Code heraus nicht sichtbar ist.
    const cdKuerzungAnzeige=Math.round(30*s.TMP/(s.TMP+120));
    const ex={LP:"hält "+Math.round(s.LP*LEBEN_JE_LP)+" Schaden aus",
      ANG:dmgOf(s.ANG,60)+" Schaden je Grundschlag (gegen VER 60)",
      VER:Math.round(100*s.VER/(100+s.VER))+" % Schadensminderung",
      TMP:Math.round(KARTEN_SPD.fuss+s.TMP*KARTEN_SPD.je)+" px/s Marschtempo · kürzt Abklingzeiten um "+cdKuerzungAnzeige+" %",
      AUS:"verliert ab Sekunde 35 "+((100-s.AUS)*0.11).toFixed(2)+" % je Sekunde"};
    // STUFENAUFSTIEG RAUSGENOMMEN (Chris, 15.09.): In-Match-Level-Ups wie in Eslabong
    // funktionieren dort nur, weil es EINE Disziplin ist -- bei uns waeren das 20 separate
    // Kurven. renderLevelUp() bleibt als Legacy-Code stehen (nicht geloescht), nur der
    // Aufruf hier ist deaktiviert; das HTML-Markup (#lvlup/#lvlhint) ist in
    // battle-mode.html analog auskommentiert.
    // renderLevelUp(p);
    for(const k of KEYS){
      const r=el("div","bigstat");
      r.appendChild(el("b",null,k));r.appendChild(el("u",null,String(s[k])));
      r.appendChild(el("span",null,ex[k]));r.title=LONG[k];
      box.appendChild(r);
    }
  }

  /* ================= ARENA ================= */
