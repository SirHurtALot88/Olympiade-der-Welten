  // Bauplan je Kaempfer. Die RASSE bestimmt Kopf, Aufsaetze und Hautton, der ARCHETYP
  // Ruestung und Waffe — genau die Aufteilung, die spaeter aus der Datenbank kommen soll.

  // ===================================================================================
  // EIN MODELL PRO SPIELER — B_FIGUR ERSATZLOS GESTRICHEN (Chris, 01.09.: "Sorge dafuer,
  // dass die Vorschau der Charaktere ueberall gleich ist [...] jeder Spieler darf nur EIN
  // aktuelles Modell haben").
  //
  // Hier stand bis zum 01.09. eine ZWEITE Ebenenliste je Charakter (B_FIGUR), nur fuer die
  // STEHENDE Vorschau (Kader-Karte/Aufstellung/Diszi-Vorschau, alle ueber figur()/
  // figurKlein()) — komplett unabhaengig von BAU/zeichneSprite, die die animierte Arena
  // zeichnen. figur() las B_FIGUR IMMER zuerst und vollstaendig, mit einem BAU-Rueckfall nur
  // fuer Spieler OHNE eigenen Eintrag. Vier Faelle waren so schon uebereinander gebaut
  // gefunden und ersatzlos entfernt worden (Krag'Zul/Rhyx'Tal/Lava Golem/Tidesprinter, PR
  // #706/#709) — Bildbefund und BAU waren fuer diese vier laengst weitergezogen, B_FIGUR
  // zeigte noch den alten Stand.
  //
  // Vollstaendiger Abgleich aller verbliebenen neun Eintraege gegen die jeweilige BAU-Zeile
  // (per figurProbe/renderProbe nebeneinandergestellt) zeigte: dasselbe Muster, nur nicht
  // immer so grob. Klar widerspruechlich/veraltet:
  //   - Seraph-11: B_FIGUR zeigte eine schlanke SILBERNE Metallgestalt mit Fluegeln (alter
  //     Platzhalter-Kommentar: "mechanischer Vogel, den haben wir nicht"). BAU zeigt laengst
  //     eine ALIEN-Kopf-Kreatur mit grauem Fell, Lederruestung und Kapuze — ein komplett
  //     anderes Wesen.
  //   - Krolach: B_FIGUR zeigte einen vollstaendig helmierten Ritter in Stahl/Eisen-Platte.
  //     BAU zeigte zu diesem Zeitpunkt einen dunkelgruenen TROLL in LEDER mit Hoernern und
  //     Frost-Effekt — seitdem (#713) auf vollbild:"golem" umgestellt (Bildbefund: Eis-/
  //     Kristallkoloss), damit war auch DIESER BAU-Stand schon kein Troll-Humanoid mehr.
  //     So oder so: keine der beiden Ebenenlisten deckte sich mit der jeweils anderen.
  //   - Ralazar the Balanced: B_FIGUR zeigte einen HELLHAEUTIGen Mystiker mit Stab und
  //     kastanienbraunem Haar. BAU zeigt OLIVHAEUTIGE Plattenruestung mit dunkelbraunem Haar
  //     — anderer Hautton, andere Ruestungsklasse, andere Haarfarbe.
  //   - Greenkraut: B_FIGUR zeigte sichtbares gruenes Dreadlock-Haar ohne Kopfbedeckung.
  //     BAU setzt kapuze:true — die Live-Arena zeigt ihn behaubt, die Karte unbehaubt.
  //   - Johanna: B_FIGUR faerbte die Ruestung ueber die B_METALL-Palette "steel" (hell,
  //     silbrig). BAU traegt ruestTon:"dunkel" (naeher an Schwarz) — zwei sichtbar
  //     unterschiedliche Ruestungstoene fuer dieselbe Figur.
  //
  // Nicht wirklich neue Information, nur anders erzeugt (also keine "Ausnahme", die B_FIGUR
  // gerechtfertigt haette): King Arlen Morgolor, Draco, Cassandra und Jorund stimmten in
  // Rasse/Hautton/Ruestungsfarbe/Waffe/Haar bereits mit ihrer BAU-Zeile ueberein — B_FIGUR
  // fuegte dort nur Zierrat hinzu, den die animierte Ansicht ohnehin nie zeigt (Umhang,
  // Schild): schild_bg/fg und umhang_bg/fg werden ausserhalb von B_FIGUR an KEINER Stelle
  // von zeichneSprite gezeichnet (nachgemessen per Grep) — die Arena kannte diese Zierebenen
  // also so oder so nie, mit oder ohne B_FIGUR blieb die Karte in genau diesem Detail reicher
  // als der Kampf. Auch fuer diese vier war B_FIGUR also keine zweite, eigenstaendige
  // Wahrheit ueber das Aussehen, nur eine hoehere Detailstufe desselben Bauplans.
  //
  // NACHTRAG (04.09.): "schild_bg/fg ... an KEINER Stelle gezeichnet" oben beschreibt den
  // Stand VOR diesem Datum. Chris wollte den Schild trotzdem sichtbar ("das gehört für mich
  // zu den waffen dazu") — seitdem gibt es b.schild (Draco/Johanna, s. dort) und eine echte
  // Zeichenstelle in zeichneSprite/figur() (s. zeichneSchild/setzIm-Aufrufe weiter unten).
  // Kein Widerspruch zur ENTSCHEIDUNG unten: die Ebene wurde in BAU nachgezogen statt eine
  // zweite Tabelle zurueckzuholen — dieselbe Bauart wie jede andere Ergaenzung hier.
  //
  // ENTSCHEIDUNG: die GESAMTE Tabelle ist gestrichen, nicht nur die widerspruechlichen
  // Eintraege — fuer alle 13 je in B_FIGUR gefuehrten Charaktere (die neun oben plus die vier
  // schon vorher entfernten) existiert eine vollstaendige BAU-Zeile mit echtem kopf/haut-
  // Bauplan (kein einziger war ausschliesslich ueber B_FIGUR sichtbar). Es gibt also keinen
  // Fall, in dem B_FIGUR die einzige Quelle fuer ein Standbild waere. Damit gibt es
  // strukturell keine zweite Tabelle mehr, aus der figur() lesen koennte — jeder Spieler hat
  // jetzt GENAU EINEN Bauplan (BAU), den Kader-Karte, Aufstellung, Diszi-Vorschau UND die
  // animierte Arena gleichermassen lesen. Diese Garantie haelt tests/battle-arena-ein-modell-
  // ueberall.test.ts fest.
  const BAU={
    "Floodspirit":{vollbild:"dp_floodspirit"},
    "Lyselith":{vollbild:"dp_lyselith"},
    "Pestilence":{vollbild:"dp_pestilence"},
    "Katniss":{vollbild:"dp_katniss"},
    "Belinda":{vollbild:"dp_belinda"},
    "Yurei":{vollbild:"dp_yurei"},

    // M-M-TEAM (28.10., PixelLab-Sprite-Integration, s. VOLLBILD/B_SPRITES-Kommentar
    // dort fuer die Herkunft der Blaetter): eigene Vollbild-Kreaturen statt des LPC-
    // Standardkoerpers, analog zu Lava Golem/Krolach/etc. oben.
    "Razorleaf":{vollbild:"mm_razorleaf"},
    "Ronin":{vollbild:"mm_ronin"},
    "Darkblade":{vollbild:"mm_darkblade"},
    "Steel Sentinel":{vollbild:"mm_steelsentinel"},
    "Waechterbot":{vollbild:"mm_waechterbot"},
    "A'Kalya":{vollbild:"mm_akalya"},
    "Seraphel Luxori":{vollbild:"mm_seraphelluxori"},

    // Vigilante Wranglers. Rasse gibt Kopf, Hautton und Aufsaetze, die Klasse gibt
    // Ruestung und Waffe: Warlord, Templar, Hero und Tank tragen Platte, Berserker,
    // Rogue und Sprinter Leder, Bard, Mage und Overseer die Kapuze.
    // Bild: schwere Schuppenpanzerung, GEHOERNTER Helm, Streitaxt und Schild, Drache im
    // Hintergrund. Hoerner dazu; eine Axt haben wir als Ebene nicht, das Schwert vertritt sie.
    // 25.08.: Axt jetzt eine echte Ebene (axt_bg/fg, s. zeichneB) statt Schwert-Behelf —
    // B_FIGUR zeigte die Axt fuer Draco laengst, nur die animierte Ansicht vertrat sie
    // bislang mit dem Schwert.
    // 04.09.: Schild ergaenzt (Chris: "in der preview fehlt draco und johanna der schild
    // das gehört für mich zu den waffen dazu"). schild_bg/fg lagen laengst fertig als Base64
    // in B_SPRITES (nachgemessen: byte-identisch zu public/sprites/baukasten/schild_bg.png/
    // schild_fg.png, s. Kommentar bei zeichneSchild), waren aber nirgends verdrahtet — der
    // Kommentar bei zeichneSprite (weiter unten, "schild_bg/fg werden ausserhalb von B_FIGUR
    // an KEINER Stelle gezeichnet") beschrieb genau diese Luecke. Rein kosmetisches
    // Zusatzflag wie hoerner/helm, unabhaengig davon, ob eine zweihaendig gefuehrte Axt einen
    // Schild eigentlich ausschliessen wuerde — Chris will ihn trotzdem an beiden Figuren.
    // Nachlieferung (13.10., Sprite-Fit): ruestTon:"bronze" PROBIERT und wieder verworfen
    // (per renderProbe gegengeprueft) — bronze auf "light"-Haut (helle Hautrampe) hat zu
    // wenig Kontrast, Helm/Ruestung verschwimmen optisch mit der Haut zu einem kahlen
    // Klumpen (derselbe Effekt wie bei Caldors anfaenglichem Gold-auf-Hell-Versuch, s.
    // dort) — "dunkel" (kuehles Grau/Schwarz) bleibt deshalb unveraendert, da es den
    // noetigen Kontrast zur hellen Haut hat. effekt:"feuer" am Kopf (s. EFFEKT_ARTEN,
    // bereits bei Gram verwendet) NEU ergaenzt als Naeherung an den feuerspeienden
    // Geisterdrachen im Hintergrund des Portraits.
    // Nachlieferung (16.10., Sprite-Fit-Zweistern-Runde A): Sprite-Fit-Bewertung bemaengelte
    // trotz Helm+Hoerner+Axt+Schild+Kopf-Feuereffekt weiterhin einen "wie ein Roboter-Visier"
    // wirkenden Kopf und eine nicht erkennbar "stachelige schwarze Ruestung" (s.
    // public/portraits/draco.jpg: geborstene schwarze Platten mit sichtbaren Gluehrissen vor
    // Feuerhintergrund). gluehenderRiss:true (bereits bei Lava Golem/Gram/Burster verwendet,
    // s. EFFEKT_ARTEN/Kommentar dort) NEU ergaenzt: zieht die rot gluehende Rissader quer
    // ueber den Torso, die dieselbe "aus brennendem Gestein geborstene" Textur andeutet wie
    // beim Drachen im Hintergrund — unterscheidet die Ruestung jetzt sichtbar von einem
    // glatten Metall-/Roboter-Visier, ohne eine neue Ebene anzulegen.
    "Draco":              {kopf:"human",haut:"light",ruest:"plate",helm:true,hoerner:true,waffe:"axt",ruestTon:"dunkel",schild:true,effekt:{typ:"feuer",pos:"kopf",streuung:2,hoehe:[38,28]},gluehenderRiss:true},
    // Bild: gehoernter, unbewaffneter Feuer-/Lavakoloss mit geborstener Magmahaut, kaempft
    // mit blossen Faeusten. Frueher "orc" als Kopf-Naeherung (der animierbare Baukasten kennt
    // keinen Lavakoloss-Kopf) — 24.08. ECHTES Vollbild nachgezogen: public/sprites/monster/
    // golem_walk.png (LPC-Golem, 448x256 = 7 Spalten x 4 Reihen zu 64x64, nachgemessen) trifft
    // die "massiger Steinkoloss"-Silhouette weit naeher als ein Ork-Torso mit Hoernern. Kein
    // Lava-Rotton im Blatt (das Original ist grau/blau), aber Form und Groesse passen; b.haut
    // greift bei vollbild nicht, ruest/hoerner ebenso nicht (komplett ersetzt, s. zeichneSprite).
    // effekt:{typ:"feuer",pos:"koerper"} (25.08., Chris: "Lava Golem ist ja komplett aus
    // Lava"; Flag hiess urspruenglich feuereffekt:"koerper", 25.08. auf mehrere Elemente
    // verallgemeinert, s. EFFEKT_ARTEN unten): kompensiert nebenbei den fehlenden
    // Lava-Rotton im grau/blauen Blatt mit ein wenig Glut ueber den ganzen Koerper,
    // s. zeichneSprite/zeichnePartikelEffekt.
    // gluehenderRiss (25.08., Chris: "Bei Lava Golem wuerde ich als Bild eher einen
    // gigantischen Armor erwarten mit Feuereffekten, der so einen leuchtenden Riss oder so
    // auf sich hat" — trifft den Bildbefund "geborstene Magmahaut und gluehende Risse"
    // direkt): s. zeichneSprite/zeichneRiss. Kombiniert mit dem bestehenden Feuer-Effekt,
    // nicht als Ersatz dafuer.
    // vollbildFarbe:"#7a1f1f" (25.08., Chris: "Bekommst du es hin, dass Lava Golem ne
    // rot/schwarze Ruestung traegt, weil er ist ja ein Lava Golem, kein silberner
    // Construct-Dings — einfaerben waere gut"): golem_walk.png selbst ist silbrig-blaugrau,
    // keine der Ruestungs-Rampen trifft. Generisches Flag, s. bHolEingefaerbt.
    // NACHTRAG (16.10., Sprite-Fit 4-Sterne-Batch A): Bildbefund zeigt zusaetzlich deutliche
    // Daemonenhoerner am Kopf UND viele Lavaadern ueber den GANZEN Koerper verteilt, nicht
    // nur den einen Riss auf Herzhoehe (s. public/portraits/lava-golem.jpg). hoerner:true
    // (neu im vollbild-Zweig gelesen, s. zeichneGolemHoerner-Kommentar in zeichneSprite) +
    // risse (vier weitere, an Armen/Beinen verteilte Risse zusaetzlich zum bestehenden
    // gluehenderRiss auf Herzhoehe) — Koordinaten an denselben Anatomie-Ankern wie der
    // bestehende Riss orientiert (Schultern y-33*Z, Huefte/Bauch y-9*Z, s. dortiger
    // Kommentar), dx grob auf Arm-/Beinbreite eines 64px-Golem-Rahmens geschaetzt (kein
    // eigener Pixel-Scan je Gliedmasse, anders als der Brustkern/die Augen oben — vier
    // kleine Zusatzrisse vertragen eine Naeherung eher als ein einzelner zentraler Punkt).
    "Lava Golem":         {vollbild:"golem",vollbildFarbe:"#7a1f1f",effekt:{typ:"feuer",pos:"koerper"},gluehenderRiss:true,hoerner:true,
                           risse:[{dx:-14,top:-28,bot:-14,breite:3},{dx:14,top:-28,bot:-14,breite:3},
                                  {dx:-7,top:-2,bot:12,breite:3},{dx:7,top:-2,bot:12,breite:3}]},
    // 01.09., Chris' Fund: Bildbefund (s. subclass-archetypes.ts) ist "Steinerner
    // Elementarkoloss aus Fels, Wasserfaellen und EIS, orange und blaue Kristalle im Rumpf
    // eingelassen" — der bisherige kopf:"troll"-Humanoid (grosse gruene Haut, Hoerner) traf
    // das nie, obwohl der Kommentar hier die richtige Bildbeschreibung schon hatte. Chris:
    // "dann muesstest du Krolach auf Construct Behemoth Warrior setzen" — analog zu
    // Vorrak/Krag'Zul (beide vollbild:"golem" mit eigener Faerbung statt Metall/Lava) auf
    // dasselbe Vollbild umgestellt, mit einer eisig-blaugrauen Faerbung statt Vorraks Eisen-
    // grau oder Krag'Zuls Violett. effekt "frost"/"koerper" blieb (war schon korrekt fuer
    // das Eis im Rumpf) — nur der Koerper darunter wechselt von Humanoid auf Golem.
    // energiekern:true (04.09., Chris: "krolach waere geil wenn wir da so in der mitte einen
    // energiekern haetten (so wie iron man) und leuchtende augen in rot"). ERST GEPRUEFT, ob
    // b.effekt das schon trifft (per renderProbe an Vorrak, der laut eigenem BAU-Kommentar
    // weiter unten "gluehend roten Energiekern und rote Augen" schon ueber effekt:"voidRot"
    // abdecken sollte): tut es nicht — zeichnePartikelEffekt() streut Wisps ueber die GANZE
    // Silhouette (modus "wabernd" kreist sogar sichtbar WEIT ausserhalb des Koerperumrisses,
    // s. Screenshot im PR), nie ein fester Kreis in der Mitte, nie zwei Punkte an den Augen —
    // eine grobe Annaeherung, keine woertliche Umsetzung von Chris' sehr konkretem Bild.
    // Deshalb ein EIGENER, zweiter Flag statt effekt zu missbrauchen oder zu ersetzen —
    // dieselbe Bauart wie b.gluehenderRiss beim Lava Golem (zweite, eigenstaendige Ergaenzung
    // ZUSAETZLICH zum bestehenden effekt-Slot, s. Kommentar dort): Krolachs "frost"-Identitaet
    // (sein etablierter Eis-/Kristall-Look, von Chris nicht in Frage gestellt) bleibt
    // unangetastet, energiekern kommt nur oben drauf. Zeichnet einen pulsierenden Kern
    // (zeichneKern, dieselbe Funktion/Palette wie bei Seraph-11 — kein zweites Rezept) MITTIG
    // auf dem Rumpf plus zwei KONSTANT leuchtende rote Punkte am Kopf (zeichneAugen, neu,
    // s. dort fuer die Begruendung "konstant statt gepulst"), s. zeichneSprite/figur().
    // NACHTRAG (16.10., Sprite-Fit 4-Sterne-Batch A): "mehrere leuchtende, im Kristallkoerper
    // eingebettete Edelstein-Lichter" aus dem Portrait (s. public/portraits/krolach.jpg)
    // fehlten komplett — der eine mittige Energiekern oben ist etwas anderes (EIN Punkt, EIN
    // Ton). edelsteine: vier zusaetzliche kleine Lichtpunkte an verschiedenen Koerperstellen,
    // abwechselnd orange (EFFEKT_ARTEN.feuer-Palette, Default von zeichneKern) und blau
    // (eigene Palette, trifft den alten Bildbefund "orange und blaue Kristalle im Rumpf
    // eingelassen" direkt) — s. zeichneKern-/b.edelsteine-Kommentar in zeichneSprite.
    "Krolach":            {vollbild:"golem",vollbildFarbe:"#5f8fa3",effekt:{typ:"frost",pos:"koerper"},energiekern:true,
                           edelsteine:[{dx:-9,dy:-6,r:2.4},{dx:8,dy:-3,r:2.2,farben:["#1e6fd9","#5db3ff","#eaf6ff"]},
                                       {dx:-6,dy:9,r:2.2,farben:["#1e6fd9","#5db3ff","#eaf6ff"]},{dx:7,dy:12,r:2.4}]},
    // schild:true (04.09., s. Kommentar bei Draco oben fuer die volle Begruendung/den
    // Fund) — dieselbe Ergaenzung, Chris wollte beide.
    // waffe:"axt" (16.10., Sprite-Fit 3-Sterne-Batch B, Chris' Prioritaet "signature
    // Requisiten vor Ton-Korrekturen"): Bildbefund zeigt einen schweren Kriegshammer
    // (Steinkopf auf langem Stiel), keine Schwertklinge. Kein Hammer-Typ im waffe-Slot
    // (nur schwert/axt/stab/zweihaender/bogen) — axt ist die naechstliegende Naeherung, weil
    // sie wie der Hammer einen abgesetzten Kopf an einem Haft zeigt statt einer geraden
    // Klinge. schild:true (Wappenschild) war schon vorher korrekt gesetzt.
    "Johanna":            {kopf:"human",haut:"light",ruest:"plate_frau",hose:"beine_frau",waffe:"axt",geschlecht:"w",haar:"haar_lang",haarTon:"sandy",ruestTon:"dunkel",schild:true},
    // Koenig mit Charisma 95, Unterklasse Royalty — als grauer Fussknecht war er falsch
    // dargestellt. Goldene Platte und Vollhelm. Eine KRONE gibt es unter den 59
    // Sprite-Blaettern nicht; die fehlt und gehoert auf die Liste.
    // Chris' Fund: Krone und graues Haar (aus der Kader-Vorschau, B_FIGUR oben, laengst
    // vorhanden) fehlten hier — die animierte Ansicht kannte bislang weder Haar noch Krone
    // als eingebettete Bilddaten (Dateien lagen im Baukasten, waren aber nie eingebettet,
    // s. spriteHaar oben). Jetzt eingebettet: Krone statt Helm (ein Koenig traegt beides
    // nicht gleichzeitig), graues Haar und ein grauer Bart wie im Portrait.
    // 25.08.: waffe gestrichen — Bildbefund "Haende leer an der Seite" schliesst eine
    // gefuehrte Waffe ausdruecklich aus, waffe:"schwert" war falsch (auch in B_FIGUR korrigiert).
    "King Arlen Morgolor":{kopf:"human",haut:"light",ruest:"plate",ruestTon:"gold",krone:true,haar:"haar_lang",bart:true,haarTon:"gray"},
    // effekt:{typ:"feuer",pos:"kopf"} (25.08., Chris: "Gram hat sowas Feuriges am Kopf" —
    // Bildbefund oben in subclass-archetypes.ts: "gehoernter, BRENNENDER Kopf"; Flag hiess
    // urspruenglich feuereffekt:"kopf", 25.08. auf mehrere Elemente verallgemeinert, s.
    // EFFEKT_ARTEN unten): leichte Glut ueber dem Kopf, s. zeichneSprite/zeichnePartikelEffekt.
    // gluehenderRiss (25.08.): sein eigener Bildbefund traegt "geschuppte Magmahaut" —
    // dieselbe geborstene/gluehende Lavahaut wie beim Lava Golem, nur am Koerper statt am
    // Vollbild, s. zeichneSprite/zeichneRiss.
    // effekt.streuung/hoehe (25.08., zweite Runde, Chris: "Gram bräuchte eher eine kleine
    // Flamme auf dem Kopf, wirklich dezent, als wären es seine Haare") — Standardwerte
    // (streuung 6, Hoehenband y-56..y-34) verteilten die Gluttupfen ueber den ganzen Kopf
    // bis zum Hals mit breitem seitlichem Ausschlag: ein schwebender Nimbus, keine Frisur.
    // Engere, individuelle Werte NUR fuer Gram (per renderProbe nachgemessen: [38,28] sitzt
    // sichtbar AUF dem Kopf statt darueber zu schweben): hoehe [38,28] statt [56,34],
    // streuung 2 statt 6.
    // waffe:"axt" (16.10., Sprite-Fit 3-Sterne-Batch B, Chris' Prioritaet "signature
    // Requisiten vor Ton-Korrekturen"): Bildbefund zeigt eine schwere, gebogene Doppelklinge
    // am langen Stiel — eindeutig eine Axt-Silhouette, keine gerade Schwertklinge. Haut
    // (schwarz), Feuer-Kamm-Effekt und gluehenderRiss trafen die Lava-Faerbung bereits vorher.
    "Gram":               {deaktiviert:true,kopf:"lizard",haut:"black",ruest:"plate",schwanz:true,waffe:"axt",ruestTon:"bronze",effekt:{typ:"feuer",pos:"kopf",streuung:2,hoehe:[38,28]},gluehenderRiss:true},
    // GARGOYLE, WIEDERHERGESTELLT (04.09., nach einer fehlgeleiteten Korrektur). Chris,
    // urspruenglich: "gibts fuer rhyx thal nicht ein gargoyle sprite oder sowas?" — "ja bau
    // den gargoyle". Das Portrait (public/portraits/rhyx-tal.jpg) zeigt zwar einen kauernden,
    // graubraunen Hoehlen-Koloss ohne sichtbare Fluegel — aber Chris wollte AUSDRUECKLICH den
    // Gargoyle-Look, nicht die woertliche Portraet-Lesart, und das steht so schon im aeltesten
    // Kommentar zu diesem Eintrag ("EHRLICH BLEIBEN: Fluegel stehen NICHT im Portrait ...
    // Chris' ausdrueckliche Ansage, nicht meine Lesart des Bildes").
    //
    // Die Sprite-Cluster-Runde 1 (04.09.) fand diesen Eintrag byte-identisch mit Mushu (beide
    // gefluegelt/geschwaenzt/gehoernt) und hat ihn — OHNE diese Historie zu kennen, nur aus
    // dem Portrait heraus — auf vollbild:"golem" umgebaut. Chris hat den Tausch sofort und zu
    // Recht bemaengelt: "der hatte doch diesen gargoyle look der genau gepasst hat". Zurueck
    // auf den Gargoyle-Bauplan, unveraendert gegenueber dem letzten Stand vor der Korrektur.
    //
    // LEHRE FUER KUENFTIGE SPRITE-RUNDEN: bevor ein "Bild schlaegt Tags"-Fund einen
    // BESTEHENDEN Eintrag umbaut, in der Git-Historie pruefen, ob ein aelterer Kommentar eine
    // bewusste, von Chris angeordnete Abweichung vom Portrait dokumentiert (grep nach dem
    // Charakternamen im vollen `git log -p`) — eine "byte-identische Dopplung" ist nicht
    // automatisch ein Fehler, wenn beide Charaktere denselben angeforderten Look tragen sollen.
    "Rhyx'Tal":           {deaktiviert:true,kopf:"lizard",haut:"fur_grey",fluegel:true,schwanz:true,hoerner:true},
    // Bild: grauhaeutige Alien-Diplomatin, kahler laenglicher Schaedel, unbewaffnet, keine
    // Kapuze — steht offen redend da. Grauton statt Blau, keine Kapuze mehr (Chris' Fund).
    // Sprite-Fit-Nachlieferung Batch B (16.10.), geprueft und UNVERAENDERT gelassen: Portrait
    // zeigt einen hohen, kantigen Uniformkragen (s. public/portraits/xelara.jpg), das
    // Sprite nur den runden Standard-Ausschnitt von leder_frau. Ein Jacken-/Kragen-Blatt
    // liegt zwar als Datei vor (public/sprites/baukasten/anzug_jacke*.png), ist aber NIE
    // ins Spiel eingebunden: kein Eintrag in B_SPRITES (bBild["b_anzug_jacke"] waere
    // undefined, ruest:"anzug_jacke" liesse die Ruestung komplett verschwinden statt einen
    // Kragen zu zeigen) und es fehlt ohnehin das slash-Blatt (nur walk/shoot/hurt
    // vorhanden). Einbinden waere neue Engine-Verdrahtung, kein punktueller
    // Rezept-Tausch — bewusst nicht angefasst, hier dokumentiert statt stillschweigend
    // ausgelassen.
    "Xelara":             {deaktiviert:true,kopf:"alien",haut:"lavender",ruest:"leder_frau",geschlecht:"w",ruestTon:"dunkel"},
    // Bild: alter Mann, graues Haar und Vollbart, Fellumhang, Holzstab — keine Kapuze
    // (die stand hier nur als Behelf, solange Haar nicht animiert werden konnte).
    // 25.08.: waffe:"stab" ergaenzt (t_stab_bg/fg, s. zeichneB) — der Holzstab aus dem
    // Bildbefund stand bislang nur in der Kader-Vorschau (B_FIGUR), nie in der animierten Ansicht.
    // umhang:true (16.10., Sprite-Fit 4-Sterne-Batch A): Bildbefund zeigt einen dicken
    // Pelzumhang um die Schultern (s. public/portraits/jorund.jpg) — waffe:"stab" (Holzstab)
    // war schon da, nur der Umhang fehlte. umhang_bg/fg (s. Velkin) ist ein ungefaerbtes
    // graubraunes Blatt (zeichneSchild() faerbt nicht um, s. dortiger Kommentar) — keine
    // reine Pelztextur, aber eine neutrale Fell-/Stoff-Naeherung, die naeher an "dick und
    // pelzig" liegt als KEIN Umhang.
    "Jorund":             {kopf:"human",haut:"light",ruest:"leder",haar:"haar_lang",bart:true,haarTon:"gray",waffe:"stab",umhang:true},
    // Bild: Priesterin mit Strahlenkranz, betend, KEINE Kapuze — der Heiligenschein braucht
    // den freien Kopf. "leder" bleibt als naechstliegender Ersatz fuer die golddurchwirkte
    // Robe stehen (eine echte Robe gibt es im Baukasten nicht). Das Schwert im Bild ist eine
    // Reliquie, keine gefuehrte Waffe (Chris' Fund korrigiert die Kapuze; unbewaffnet blieb
    // schon vorher richtig).
    // effekt "heilig"/"kopf" (26.08., Ausbau ueber die vier Grundtypen hinaus — neuer Typ,
    // s. EFFEKT_ARTEN: Bildbefund zweimal "goldenem Strahlenkranz-Diadem" bzw. "goldenem
    // Strahlenkranz" ueber dem Kopf): ruhig strahlender Goldring statt Feuer/Frost/Arkan/Void.
    // 26.08., NEU: dieselbe Korrektur wie bei Catherine — ruest:"plate" war die maennliche
    // Platten-Ebene, jetzt ruest:"plate_frau" (r_frau.png) + hose:"beine_frau" fuer eine
    // Kriegerin, die laut Bildbefund oben "aufwendige silber-goldene Plattenruestung mit
    // Schulterpanzern" traegt statt eines Manner-Torsos mit weiblichem Kopf drauf.
    // umhang:true (16.10., Sprite-Fit 4-Sterne-Batch A): Bildbefund "wallender weisser
    // Umhang" (s. public/portraits/inefinna.jpg) — waffe:"schwert" war schon da. Dieselbe
    // umhang_bg/fg-Ebene wie bei Jorund/Velkin, ungefaerbt (graubraunes Blatt statt des
    // gewuenschten Weiss, s. Kommentar bei Jorund) — die beste verfuegbare Naeherung, da
    // zeichneSchild() keine Einfaerbung kennt.
    "Inefinna":           {deaktiviert:true,kopf:"human",haut:"light",ruest:"plate_frau",hose:"beine_frau",geschlecht:"w",ruestTon:"gold",krone:true,haar:"haar_lang",haarTon:"white",waffe:"schwert",effekt:{typ:"heilig",pos:"kopf",streuung:9},umhang:true},
    // Bild: unbewaffnete Waldnymphe, leichte Wickelkleidung, keine Kapuze — sitzt barfuss im
    // Wald. Kapuze war falsch (Chris' Fund); "leder" bleibt als naechstliegender Ersatz fuer
    // die leichte Kleidung stehen.
    // 04.09., NEU: ruest:"leder"->"leder_frau" (Chris' Fund "haben wir wirklich keine
    // weiblichen Koerper fuer zb Lulu?") — per renderProbe("Lulu") nachgemessen war "leder"
    // dieselbe maennlich geschnittene Bruststueck-Silhouette wie bei Jorund/Greybeard, die
    // den Torso komplett ueberdeckt; der laengst vorhandene weibliche Koerper darunter kam
    // dadurch nie zur Geltung. "leder_frau" (s. quellen.json, RUEST_QUELLEN) ist derselbe
    // Fix wie plate_frau bei Inefinna, nur fuer die Leder- statt die Platten-Ebene.
    "Lulu":               {deaktiviert:true,kopf:"human",haut:"light",ohren:true,ruest:"leder_frau",geschlecht:"w",haar:"haar_lang",haarTon:"blonde"},
    // Armageddon Aftermath.
    // Nachlieferung (13.10., Sprite-Fit): Portrait zeigt ein sanftes, PALES graubraunes
    // Rinden-/Baumwesen (kein grelles Laubgruen wie Cyrn) mit auffaelliger oranger
    // Trichterbluete auf der Schulter, kauert ueber einem Vogelnest (s.
    // public/portraits/greenkraut.jpg) — selbes "Wald-Riese"-Musterproblem wie Cyrn (s.
    // dort). vollbild:"treant" (dieselbe Quelle wie Treantos/Cyrn, keine Asset-
    // Exklusivitaet), aber vollbildFarbeModus:"farbe" auf graubraunen Rinden-Ton statt des
    // natuerlichen Laubgruens — unterscheidet Greenkraut optisch von Cyrn/Treantos UND trifft
    // die helle Rinden-Palette des Bildes naeher als sattes Gruen. UNVOLLSTAENDIGE
    // NAEHERUNG: orange Trichterbluete und die kauernde Pose fehlen (kein Blueten-Requisit,
    // keine alternative Pose im Blatt).
    "Greenkraut":         {vollbild:"treant",vollbildFarbe:"#8a7d68",vollbildFarbeModus:"farbe"},
    // Bild: Koloss aus Kristallschollen mit violetter Energie, UNBEWAFFNET. Kein Ork, kein
    // Schwert: die Zacken werden zu Hoernern, die Platte bleibt als Kristallpanzer.
    // effekt "void"/"koerper" (25.08., Ausbau ueber Feuer hinaus, Bildbefund: "violette
    // ENERGIE in Brust und Rissen") — dieselbe wabernde Rauch-/Energie-Optik wie bei
    // Nocture, aber in Lila statt Rot, weil das Bild hier ausdruecklich violett zeigt.
    // Sprite-Galerie-Audit: Bildbefund "Riesiger Koloss aus Kristallschollen" beschreibt
    // denselben blockigen Steinkoloss-Umriss wie golem_walk.png (das Blatt hat sogar einen
    // spitzen Kammansatz am Kopf, der sich als Kristallzacke liest) — naeher dran als ein
    // Alien-Kopf auf einem Platten-Torso. effekt "void" (das violette Lila aus dem eigenen
    // Bildbefund, s. EFFEKT_ARTEN) bleibt unveraendert, nur der Koerper wechselt; per
    // renderProbe vorher/nachher verglichen.
    // effekt.streuung:18 (16.10., Sprite-Fit 3-Sterne-Batch B): Bildbefund zeigt violettes
    // Glühen, das GROSSFLAECHIG ueber den ganzen Koerper verteilt ist, nicht nur punktuell im
    // Rumpf — streuung (Standard 9 bei pos:"koerper") auf 18 erhoeht, damit die Partikelwolke
    // sichtbar weiter seitlich/ueber mehr Koerperflaeche streut. Die durchgehenden
    // Kristallzacken am ganzen Koerper bleiben strukturell unbaubar (kein Zacken-Textur-Layer
    // im Baukasten) — jetzt die einzige verbleibende, einzeln benennbare Luecke.
    "Krag'Zul":           {vollbild:"golem",vollbildFarbe:"#6a5a8a",effekt:{typ:"void",pos:"koerper",streuung:18}},
    // Bild (subclass-archetypes.ts): "Blauhaeutiger Wassermann/Meeresdaemon mit Dreizack,
    // schreiend, Schuppenschwanz, tost aus einem Strudel." froschmensch.png traf nur die
    // Aqua-RASSE, nicht die KOERPERHALTUNG (kleine geduckte Amphibie statt aufrechtem
    // Krieger, s. Score-Historie). 13.10., Sprite-Fit-Nachlieferung Batch 2: auf
    // vollbild:"meerjungfrau" umgestellt (s. VOLLBILD/quellen.json fuer die volle
    // Begruendung) — aufrechte Haltung, Schuppenschwanz, wallendes Haar und eine nach vorn
    // ausgestreckte leuchtende Waffe treffen das Bild naeher, auch wenn Hautton (braun statt
    // tuerkis) und Requisite (Aal statt Dreizack) nicht exakt sind.
    // 16.10., Sprite-Fit 3-Sterne-Batch C: vollbildFarbe ergaenzt (meerjungfrau_aal.png
    // nativ braun-haeutig, s. VOLLBILD/meerjungfrau-Kommentar oben) — Portrait zeigt klar
    // TUERKISE/blaugruene Haut, nicht Braun. #2fb3a8 aus dem Portrait abgetastet (gleiche
    // Vorgehensweise wie Tropfinas #3fcbc2). Der Dreizack bleibt die dokumentierte,
    // unbaubare Luecke (Blatt haelt stattdessen einen Aal in der Hand, s. fehlendesDetail).
    "Tidesprinter":       {vollbild:"meerjungfrau",vollbildFarbe:"#2fb3a8",vollbildFarbeModus:"farbe"},
    // Bild: dunkle, MECHANISCHE Reiher-/Storch-Kreatur — langer duenner Hals, sehr langer
    // spitzer Schnabel, lange duenne Beine, metallisch-dunkles Gefieder, leuchtender oranger
    // Energiekern mittig im Brustkorb, unter Vollmond. Chris' Korrektur (01.09.): "Seraph ist
    // ja auch kein Weisskopfseeadler, schau dir sein Bild mal genauer an" — ein vorheriger
    // Agent hatte vogel_adler.png (Weisskopfseeadler aus [LPC] Birds) vorgemerkt, das trifft
    // die KOERPERFORM nicht (kurzer Hals, Hakenschnabel, Sitzhaltung statt schlank/langhalsig).
    // Ein zweiter Anlauf setzte vollbild:"singvogel" (LPC-Birds "bird_1", die schlankste der
    // 15 verfuegbaren) — Chris' Fund danach: "das ist jetzt nur noch ein Licht (der Gluehkern/
    // das Auge), braucht aber noch den Body". Recherche (WebSearch/WebFetch, opengameart.org
    // + itch.io, 01.09.) nach einem echten Reiher-/Kranich-Sprite ergab: KEIN frei
    // lizenziertes 2D-Sprite trifft Silhouette (Langhals/Langbein) UND Mehrrichtungs-
    // Gehzyklus zugleich. "Prehistoric Bird" (OGA, CC0) trifft die Form, hat aber nur 3
    // Frames einer Ansicht; "Cranepack" (itch.io) trifft Form UND Animation perfekt, ist
    // aber kostenpflichtig mit eigener Nicht-Standard-Lizenz (kein CC0/CC-BY-Aequivalent) —
    // faellt damit nach unserer eigenen Lizenzvorgabe raus. Deshalb JETZT: kein Sprite,
    // sondern ein rein PROZEDURAL aus Formen gebauter Koerper (zeichneReiherMech, b.reiherMech:
    // true statt b.vollbild — dasselbe Prinzip wie Vigils Kamera-Kopf zeichneKameraKopf).
    // Bei einer SCI-FI-Kreatur ist eine klare geometrische Silhouette ohnehin naeher an
    // "mechanisch" als ein nachgezeichnetes Federkleid. b.gluehenderKern:true bleibt (der
    // Energiekern/das Auge), sitzt jetzt aber AM KOPF des gezeichneten Koerpers statt an
    // einem geschaetzten Fixpunkt (zeichneReiherMech gibt die Kopfposition zurueck).
    "Seraph-11":          {reiherMech:true,gluehenderKern:true},
    // Kastanienbraunes Haar wie im Portrait, keine Kapuze (derselbe Behelf wie bei
    // Jorund, jetzt behoben). 13.10., Sprite-Fit-Nachlieferung Batch 2, Bild-schlaegt-Tags-
    // Fund: bart:true widerspricht dem Portrait direkt (glattrasiertes Gesicht, kein
    // Bartansatz) — der alte Kommentar hier behauptete faelschlich "Bart wie im Portrait".
    // Entfernt.
    "Ralazar the Balanced":{kopf:"human",haut:"olive",ruest:"plate",haar:"haar_mop",haarTon:"dark_brown",ruestTon:"dunkel"},
    // Bild: rothaarige ELFE mit LANGBOGEN und Koecher, gruener Umhang, leichte Ruestung.
    // Genau Chris' Frage von vorhin, am Bild beantwortet: Bogen, keine Armbrust. Sie ist
    // damit die erste echte Fernkaempferin im Feld — deshalb traegt ihr Eintrag im Kader
    // jetzt auch fern:true, sonst rennt eine Bogenschuetzin in den Nahkampf.
    // Rotes Haar (aus dem Portrait, B_FIGUR oben) jetzt auch animiert sichtbar.
    // 04.09., NEU: ruest:"leder"->"leder_frau", derselbe Fund/Fix wie bei Lulu (s. dort) —
    // Chris' Frage galt Cassandra ausdruecklich mit.
    // 16.10., Sprite-Fit 3-Sterne-Batch A: ruestTon:"gruen" NEU (s. neue RUEST_TON-Rampe
    // oben) ergaenzt — bislang kein Ton gesetzt (natuerliches Leder-Braun statt der
    // gruenen Waldlaeufer-Ruestung aus dem Bild). waffe:"bogen" war schon gesetzt (nur in
    // der Schuss-Pose sichtbar, Engine-weite Einschraenkung, kein Rezeptfehler). Verbleibende
    // Luecke: der Koecher auf dem Ruecken — kein Koecher-Requisiten-Slot im Baukasten.
    "Cassandra":          {kopf:"human",haut:"light",ruest:"leder_frau",ruestTon:"gruen",ohren:true,haar:"haar_lang",haarTon:"redhead",waffe:"bogen",geschlecht:"w"},

    // ===================================================================================
    // BATCH 3 (27 neue Eintraege) — nach lib/battle/subclass-archetypes.ts BILDBEFUNDE.
    // Greenkraut, Tidesprinter und Ralazar the Balanced aus derselben Welle standen oben
    // schon. WICHTIG: der animierbare Baukasten (SPRITES weiter oben, das ist, was
    // zeichneSprite() im Live-Kampf tatsaechlich zeichnet) kennt nur FUENF Koepfe
    // (alien/human/lizard/orc/wolf) und ZWEI Ruestungen (leder/plate) mit Schwert/Bogen
    // als einzigen Waffen — Krone, Axt, Fluegel, Haartrachten, Bart und Stab und die
    // uebrigen 15 Koepfe gibt es nur im vollen Baukasten fuer die STEHENDE Figur (B_FIGUR),
    // NICHT hier. Jede Naeherung, die deshalb vom Bild abweicht, steht im Kommentar; wo das
    // Bild gar keinen Charakter zeigt (Schiff, Pflanze), steht PLATZHALTER.
    // ===================================================================================
    // Bild: blasses Maedchen, schwarzes Kleid, kein Kampfmotiv — kein Kopftyp und keine
    // Kleidung im Baukasten trifft die surreale Tortenboden-Szene; "leder" bleibt als
    // naechstliegender Ersatz fuer das Kleid stehen (wie bei Inefinnas Robe).
    // Nachlieferung (13.10., Sprite-Fit): Portrait zeigt ein blasses Maedchen in schwarzem
    // Kleid mit weissem Kragen, auf dessen Kopf ein angeschnittener Tortenboden mit rosa
    // Zuckerguss sitzt (ein Messer schneidet gerade ein Stueck heraus), s.
    // public/portraits/byrnja.jpg). kuchenkopf:true (zeichneKuchenKopf, s. Kommentar dort)
    // ERSETZT den Kopf prozedural — das namensgebende bizarre Element fehlte bislang
    // komplett. haarTon bleibt "white" (blonder Bob passt zum hellen Haaransatz unter dem
    // Kuchen). ruestTon NEU "dunkel" (statt natuerlichem Lederbraun) fuer das schwarze
    // Kleid.
    // NACHTRAG (16.10., Sprite-Fit 4-Sterne-Batch A): das fehlende Messer ist jetzt Teil von
    // zeichneKuchenKopf() selbst nachgeruestet (s. Funktionskommentar dort) — kein neues
    // Flag noetig, kuchenkopf:true zeichnet die Klinge automatisch mit. Duestere Augenringe/
    // Lippen bleiben dokumentiert UNGELOEST (derselbe Kommentar dort): der Kuchen ersetzt
    // den Kopf komplett, darunter liegt kein Gesicht zum Bemalen.
    "Byrnja":             {deaktiviert:true,kopf:"human",haut:"light",ruest:"leder_frau",ruestTon:"dunkel",geschlecht:"w",haar:"haar_mop",haarTon:"white",kuchenkopf:true},
    // Bild: Elfe mit Langbogen, Koecher, gruenem Umhang, leichter Ruestung — deckungsgleich
    // mit Cassandras Bauplan (Bogen, keine Armbrust).
    // 16.10., Sprite-Fit 3-Sterne-Batch A: ruestTon:"gruen" NEU (s. neue RUEST_TON-Rampe
    // oben, dasselbe Muster wie bei Cassandra) ergaenzt — bislang kein Ton gesetzt
    // (natuerliches Leder-Braun statt der gruenen Waldlaeufer-Ruestung, s.
    // public/portraits/elara.jpg). waffe:"bogen" war schon gesetzt (nur in der Schuss-Pose
    // sichtbar, kein Rezeptfehler). Verbleibende Luecke: der Koecher — kein
    // Koecher-Requisiten-Slot im Baukasten.
    "Elara":              {deaktiviert:true,kopf:"human",haut:"light",ohren:true,ruest:"leder_frau",ruestTon:"gruen",waffe:"bogen",geschlecht:"w",haar:"haar_lang",haarTon:"white"},
    // Bild: weiblicher Cyborg, schwarze Techruestung, spitze Antennenohren, pinke
    // Energieklinge. Keine Techruestung im Baukasten: "plate" in "dunkel" vertritt sie,
    // die Energieklinge vertritt das Schwert.
    // NACHGEBESSERT (16.10., zweite Runde — Chris' Korrektur: "aeon flux ist weiblich und hat
    // n rosa Laserschwert! du musst mehr bei den Gegenstaenden und Farben sensibilisiert
    // sein!!!"). Die erste Fassung hatte effekt:{typ:"arkan"} als Annaeherung gesetzt — das
    // faerbt nur eine lose Partikelwolke NEBEN der Klinge violett/pink/gold, nicht die Klinge
    // selbst, und blieb damit klar hinter dem Bildbefund zurueck (ein glatter, durchgehend
    // ROSA leuchtender Balken, s. public/portraits/aeon-flux.jpg). Gruendlich nachgesucht, ob
    // es eine echte Loesung gibt, statt die Naeherung nur zu dokumentieren: es gibt keinen
    // eigenen Laserschwert-/Lichtschwert-Sprite im Baukasten, ABER es gibt bereits eine
    // generische Flat-Color-Einfaerbetechnik fuer Vollbild-Blaetter (bHolEingefaerbt(), 02.09./
    // 13.10.) — "color"-Blend + destination-in-Maske, behaelt die Original-Schattierung als
    // Hell-Dunkel-Verlauf, faerbt aber das GANZE Blatt in eine Zielfarbe um. Dieselbe Technik
    // jetzt NEU auch fuer Waffenblaetter nachgebaut (sprEingefaerbt(), s. dort) und als
    // generisches BAU-Feld waffeTon:"#rrggbb" verdrahtet (zeichneWaffe/zeichneWaffeB/
    // waffenBild, s. zeichneSprite) — kein Aeon-Flux-Spezialfall, jeder kuenftige Charakter mit
    // einer farbigen Energiewaffe kann dasselbe Feld nutzen. waffeTon:"#ff33cc" ist direkt aus
    // dem Portrait abgetastet (Python/PIL-Pixelscan auf die Klinge: helle Glanzlichter liegen
    // bei ~RGB(250,190,245), der mittlere Klingenrand bei ~RGB(196,147,212) — #ff33cc liegt
    // zwischen beiden, ein klares, kraeftiges Pink statt eines blassen Mittelwerts). haarTon
    // von "dark_brown" auf "black" (Portrait zeigt fast schwarzes Haar). waffe:"schwert" war
    // schon gesetzt (jetzt auch in der Ruhepose sichtbar, s. PR #1259). Verbleibende Luecke:
    // die Ruestungs-SILHOUETTE ist weiterhin mittelalterliche Platte statt schlanker
    // Sci-Fi-Ruestung — kein Sci-Fi-Blatt im Baukasten (unveraendert, keine Loesung gefunden).
    "Aeon Flux":          {deaktiviert:true,kopf:"human",haut:"light",ohren:true,ruest:"plate_frau",hose:"beine_frau",ruestTon:"dunkel",waffe:"schwert",waffeTon:"#ff33cc",geschlecht:"w",haar:"haar_lang",haarTon:"black"},
    // Bild: Frau mit glaesernem Helm ueber leuchtendem Gehirn, unbewaffnet, kontrolliert
    // schwebende Faeden mit erhobenen Haenden.
    // Nachlieferung (16.10., Sprite-Fit-Zweistern-Runde A): Portrait zeigt eine Telepathin
    // mit einem DURCHSICHTIGEN Glaskolben ueber dem Kopf, darin ein leuchtendes Gehirn, dazu
    // Blitz-/Energie-Faeden, die aus ihrer erhobenen Hand laufen (s.
    // public/portraits/mindtamer.jpg). helm:true zeichnete bislang einen UNDURCHSICHTIGEN
    // grauen Ritterhelm — das genaue Gegenteil eines glaesernen Kolbens, s. Sprite-Fit-
    // Bewertung. helm entfernt (kein Glasgefaess-Primitiv im Baukasten, aber ein blickdichtes
    // Metallvisier war die FALSCHE Richtung, nicht nur eine ungenaue Naeherung). Stattdessen
    // effekt:{typ:"arkan",pos:"kopf"} (funkelndes Violett/Pink/Gold, s. EFFEKT_ARTEN) als
    // Naeherung an das leuchtende Gehirn/die Energie-Faeden direkt am Kopf, wo im Bild der
    // Glaskolben sitzt. haut "lavender" (blass lila) bleibt fuer den psionischen Hautton.
    "Mindtamer":          {deaktiviert:true,kopf:"human",haut:"lavender",ruest:"leder_frau",geschlecht:"w",effekt:{typ:"arkan",pos:"kopf"}},
    // Bild: kleines freundliches Wesen aus Rinde und Moos, keine Waffe, keine Ruestung —
    // bloss der Hautton uebernimmt das Gruen.
    // 16.10., Sprite-2-Stern-Batch B: Portrait (public/portraits/tsubaki-cleaning.jpg) zeigt
    // eine BRAUNE Zweig-/Rinden-Kreatur mit Moos-Akzenten, kein durchgaengiges Gruen — haut
    // von "green" auf "brown" (Bild schlaegt Tags/alte Naeherung, s. sprite-fit-bewertungssystem.
    // md). hoerner:true bleibt als grobe Zweig-Antennen-Andeutung stehen. NEU waffe:"pistole"
    // als Naeherung fuer die charakterpraegende Spruehflasche: kein Requisiten-Slot fuer eine
    // Spruehflasche im Baukasten, aber die Pistolenhaltung (Griff + kurzer vorstehender Lauf)
    // trifft die Silhouette einer Pump-Spruehflasche naeher als jede andere Waffen-Ebene.
    // UNVOLLSTAENDIGE NAEHERUNG, nicht liegengelassen (Grundsatz "eine unvollstaendige
    // Naeherung schlaegt immer keinen Fix"): grosse runde Kulleraugen und die genaue
    // Zweigform der Antennen bleiben unbaubar (kein Augengroessen-/Astform-Slot).
    "Tsubaki Cleaning":   {deaktiviert:true,kopf:"orc",haut:"brown",hoerner:true,waffe:"pistole"},
    // Bild: insektoides schwarzes Wesen mit Klauen und Fluegeln, unbewaffnet. Kein
    // Insektenkopf im Baukasten; "wolf" steht fuer das tierisch-monstroese Auftreten.
    // 16.10., Sprite-2-Stern-Batch B: Portrait (public/portraits/othrama.jpg) zeigt einen
    // schwarzen Chitin-Daemon mit duennen, geaderten Fluegeln, gruen leuchtenden Augen und
    // einem gruenen Leuchtpunkt am Brustkorb — fluegel von generischem true auf "fledermaus"
    // (duenne Membranfluegel treffen die insektoiden Fluegel naeher als die Standardform) und
    // effekt {typ:"gift",pos:"kopf"} ergaenzt (gruen wabernd, s. EFFEKT_ARTEN.gift) als
    // Naeherung fuer die gruen leuchtenden Augen/den Brust-Leuchtpunkt — keine der Effektfarben
    // trifft ein isoliertes Augenpaar, "gift" ist die einzige echt gruene Palette. Fuehler und
    // die langen, duennen Insekten-Gliedmassen bleiben strukturell unbaubar: der Humanoid-
    // Koerper kennt keine Fuehler-Ebene und keine abweichende Gliedmassen-Proportion.
    "Othrama":            {deaktiviert:true,kopf:"alien",haut:"black",fluegel:"fledermaus",effekt:{typ:"gift",pos:"kopf"}},
    // Bild: kosmischer Drache mit sternenuebersaeten Fluegeln — kein Drachenkopf, keine
    // Fluegel im animierbaren Satz. "lizard" fuer die Schuppenform, "lavender" fuer den
    // Sternenschimmer. PLATZHALTER: das Bild ist in BILDBEFUNDE bereits als Widerspruch
    // vorgelegt, hier gilt dieselbe Einschraenkung.
    // Bild (subclass-archetypes.ts): "Ein gewaltiger Drache mit kosmisch schillernden,
    // sternenuebersaeten Fluegeln fliegt..." — Befund schliesst selbst einen humanoiden
    // Kaempfer aus. public/sprites/monster/drache_gold.png (Flying Dragon Rework, Stendhal,
    // 432x512 = 3x4 zu 144x128) ist laut quellen.json ausdruecklich fuer Butterfly beschafft.
    // effekt "arkan"/"koerper" (26.08., Ausbau ueber Feuer hinaus, Bildbefund oben in
    // subclass-archetypes.ts: "kosmisch schillernde, sternenuebersaete Fluegel" — dieselbe
    // Sternenmotivik wie Starflame/Xandrix, hier ueber das ganze Vollbild statt nur den
    // Kopf, weil die Sterne laut Bild auf den FLUEGELN sitzen, nicht am Kopf): pos "koerper"
    // ist im Vollbild-Zweig ohnehin die einzige unterstuetzte Position, s. zeichneSprite.
    // vollbildFarbe/-Modus:"regenbogen" (16.10., Sprite-Fit 4-Sterne-Batch A): Bildbefund
    // zeigt einen Regenbogen-Farbverlauf auf den Fluegeln statt des bisherigen golden-
    // schwarzen Originaltons des Blattes (s. public/portraits/butterfly.jpg, s. auch
    // bHolEingefaerbt-Kommentar fuer die Technik). vollbildFarbe selbst ist bei diesem Modus
    // UNBENUTZT (der Gradient ist fest verdrahtet) — bleibt trotzdem gesetzt, weil
    // bHolEingefaerbt() bei leerem/falsy farbe fruehzeitig auf "kein Einfaerben" zurueckfaellt.
    "Butterfly":          {vollbild:"drache_gold",vollbildFarbe:"#c837ab",vollbildFarbeModus:"regenbogen",effekt:{typ:"arkan",pos:"koerper"}},
    // Bild: Mann mit Fliegerhaube, Tentakel-Parasit im Gesicht, stuetzt sich auf einen
    // Gehstock (keine Waffe) — die Haube wird zur Kapuze.
    // 16.10., Sprite-2-Stern-Batch B: Portrait (public/portraits/myrkos.jpg) zeigt klarer eine
    // GROSSE tentakelartige Kreatur, die ueber Schulter/Ruecken gelegt ist (nicht nur ein
    // "Parasit im Gesicht" — kein Gasmasken-Befund im Bild, das Gesicht ist frei, nur Fellhaube
    // und hochgeschobene Flieger-Brille; Bewertungstext und Bild widersprechen sich an dieser
    // Stelle leicht, s. Grundsatz "Bild schlaegt Tags" — das Bild gilt). NEU waffe:"stab" als
    // Gehstock-Naeherung (im Bild deutlich sichtbar) und schwanz:true als grobe Silhouetten-
    // Naeherung fuer die vom Ruecken haengenden Tentakel-Arme. UNVOLLSTAENDIGE NAEHERUNG: kein
    // Ruecken-Kreatur-Layer im Baukasten, schwanzbg/-fg wird in b.haut (hier "light") statt in
    // der braun-roetlichen Tentakel-Farbe eingefaerbt — die Form (ein haengendes Anhaengsel am
    // Ruecken) stimmt, die Farbe nicht. Keine Brille/Goggles-Ebene vorhanden, ebenfalls Gap.
    "Myrkos":             {deaktiviert:true,kopf:"human",haut:"light",kapuze:true,ruest:"leder",schwanz:true,waffe:"stab"},
    // Bild: Orkin mit Streitaxt. Keine Axt im Baukasten; das Schwert vertritt sie, wie
    // schon bei Draco.
    // 26.08., NEU: dieselbe Rassen-Luecke wie bei Bearington, nur fuer Orc statt Wolf
    // (kopf_orc_frau, s. quellen.json) — weiblicher Orkkopf statt des bisherigen maennlichen.
    // NACHTRAG (16.10., Sprite-Fit 4-Sterne-Batch A): Bildbefund zeigt ein ROTES Lederoberteil
    // (nicht das unveraenderte Natur-Braun der "leder_frau"-Grundrampe) UND eine Kriegsaxt
    // statt des bisherigen "Keine Axt im Baukasten"-Notbehelfs von 26.08. — axt existiert
    // seit Draco/Johanna laengst als echter waffe-Wert, der alte Kommentar war seitdem
    // stehengeblieben. ruestTon:"rot" neu in RUEST_TON (s. dort, rein additiv).
    "Mavra":              {deaktiviert:true,kopf:"orc_frau",haut:"green",ruest:"leder_frau",ruestTon:"rot",waffe:"axt",geschlecht:"w",haar:"haar_lang",haarTon:"black"},
    // Bild: Sumpfmonster aus Moos und Faeulnis, unbewaffnet.
    "Murky":              {deaktiviert:true,kopf:"orc",haut:"dark_green"},
    // Bild: gewaltiger oestlicher Drache mit goldener Maehne, an Ketten gelegt. Kein
    // Drachenkopf; "lizard" fuer die Schuppenform, "amber" fuer den Goldschimmer, "plate"
    // in "gold" fuer die schiere Masse (Bullbreaker).
    // Bild (subclass-archetypes.ts): "Gewaltiger oestlicher Drache mit goldener Maehne, an
    // Ketten gelegt..." public/sprites/monster/drache_zweikopf_rot.png (Flying Dragon
    // Rework, Stendhal, 432x512 = 3x4 zu 144x128) wird laut quellen.json ausdruecklich als
    // Kandidat fuer Leviathan/Hydra genannt.
    // vollbildFarbe/-Modus:"farbe" (16.10., Sprite-Fit 4-Sterne-Batch A): Bildbefund zeigt
    // ein tuerkis-blaugruenes Wasserdrachen-Schuppenkleid, der Sprite bisher feuriges Rot
    // (natives drache_hydra-Blatt, s. public/portraits/leviathan.jpg). "farbe" (CSS-"color"-
    // Blend, s. bHolEingefaerbt-Kommentar) statt "multiply": ein reinrotes Blatt hat keinen
    // Gruen-/Blauanteil zum Abschwaechen, "multiply" bliebe deshalb rot-schwarz (derselbe
    // Abysskraken-/Galactus-Fund, s. dort) — "farbe" uebernimmt Farbton+Saettigung komplett.
    "Leviathan":          {vollbild:"drache_hydra",vollbildFarbe:"#1f6b65",vollbildFarbeModus:"farbe"},
    // Bild: schlanker Cyborg mit Bildschirmkopf, cyanfarbene Energieschlieren, unbewaffnet.
    // Kein Roboterkopf im Baukasten; "fur_grey" fuer den metallischen Ton, wie bei
    // Seraph-11.
    // effekt:"frost" (16.10., Sprite-Fit 3-Sterne-Batch B): kein echter Cyan-Effekttyp in
    // EFFEKT_ARTEN (nur frost=hellblau/weiss, arkan=lila/pink/gold, void=lila, feuer=orange) —
    // frost liegt mit seiner hellblau-weissen Farbpalette am naechsten an den cyanfarbenen
    // Energieschlieren im Bild. UNVOLLSTAENDIGE NAEHERUNG: der Bildschirm-Kopf mit
    // Stoerbild-Anzeige bleibt strukturell unbaubar (kein Monitor-/Bildschirm-Kopf-Layer im
    // Baukasten, helm:true zeigt stattdessen das generische Visier) — jetzt die einzige
    // verbleibende, einzeln benennbare Luecke.
    "Node":               {deaktiviert:true,kopf:"human",haut:"fur_grey",ruest:"plate",ruestTon:"dunkel",helm:true,effekt:{typ:"frost",pos:"koerper"}},
    // Bild: "Riesiges rostiges Frachtschiff mit Schornsteinen und Kranarmen, schwebt auf
    // Antriebsduesen ueber einer Stadt" — kein Charakter (BILDBEFUNDE), s. Kommentar bei
    // "Kreischende Kogge" fuer denselben Fall. Chris (26.08., zur Schiffsfrage generell):
    // "wenn wir keine Schiffe... haben muss man halt nehmen was am naechsten ran kommt" —
    // "schiff_pirat" (s. VOLLBILD unten) ist der einzige real lizenzierte Schiffs-Kandidat
    // im Repo, s. public/sprites/schiff/quellen.json. Kein Wrack-Wackelpudding-Ersatz mehr
    // (Orc in dunkler Plattenruestung bildete einen Menschen ab, wo keiner ist). Eigene
    // vollbildFarbe (statt Kreischende Kogges unveraendertem Holzton) rostbraun statt
    // Piratenschiffs natuerlichem Holz, damit die beiden Schiffscharaktere trotz
    // gemeinsamer Bildquelle nicht identisch aussehen — kein perfekter Ersatz fuer
    // "Kranarme"/"Antriebsduesen", aber naeher dran als der vorherige Orc.
    // Nachlieferung (16.10., Sprite-Fit-Zweistern-Runde A): Sprite-Fit-Bewertung bemaengelte
    // den warmen Holzbraunton und die fehlende Rost-/Industrie-Anmutung des Portraits
    // (riesiges rostiges Frachtschiff mit Schornsteinen/Kranarmen, schwebt auf gluehenden
    // Antriebsduesen, s. public/portraits/aegirion.jpg und quellen.json-Recherche oben: KEIN
    // besseres Schiffs-Asset existiert trotz ausfuehrlicher Suche — "pirat_schiff.png" bleibt
    // der einzige real lizenzierte Kandidat, Regel "unvollstaendige Naeherung schlaegt
    // keinen Fix"). vollbildFarbe von warmem Holzbraun (#6b4a2f) auf kuehles, verwittertes
    // Rost-/Stahlgrau (#4a4139) umgestellt — naeher am "rostigen Industrieschiff" als am
    // "hoelzernen Piratenschiff". effekt:{typ:"feuer",pos:"koerper"} NEU ergaenzt fuer Rauch/
    // Gluehen aus Schornsteinen und Antriebsduesen (dieselbe Palette, die sonst fuer Feuer/
    // Glut steht, hier als Annaeherung an Rauch+gluehende Duesen), gluehenderRiss:true fuer
    // einen zusaetzlichen gluehenden Riss ueber den Rumpf (Naeherung an die im Bild sichtbaren
    // gluehenden Rohr-/Kabelverbindungen). Totenkopf-Segel/Kapitaensfigur aus dem Rohblatt
    // bleiben unveraendert sichtbar (keine Moeglichkeit, Teile eines Standbilds auszublenden)
    // — dokumentierte Luecke, s. Sprite-Fit-Bewertung.
    "Aegirion":           {vollbild:"schiff_pirat",vollbildFarbe:"#4a4139",effekt:{typ:"feuer",pos:"koerper"},gluehenderRiss:true},
    // Bild: elfische Zauberin, schwarz-goldene Robe, Kristallstab, goldene
    // Sternzeichen-Ringe. Kein Stab im animierbaren Satz (nur B_FIGUR kennt t_stab);
    // "leder" vertritt die Robe.
    // effekt "arkan"/"kopf" (25.08., Ausbau ueber Feuer hinaus, Bildbefund oben: "goldene
    // Sternzeichen-Ringe" — funkelnd statt aufsteigend, s. EFFEKT_ARTEN/zeichnePartikelEffekt
    // in zeichneSprite).
    // 25.08.: waffe:"stab" ergaenzt (t_stab_bg/fg, s. zeichneB) — der Kristallstab aus dem
    // Bild war bislang nirgends verdrahtet, weder in B_FIGUR noch in der animierten Ansicht.
    // 16.10., Sprite-Fit 3-Sterne-Batch C: ruestTon "dunkel" ergaenzt — Portrait zeigt eine
    // DUNKLE Robe mit goldenen Sternzeichen-Symbolen, "leder_frau" trug bisher naturbraun.
    // "dunkel" (Schwarz/Grau-Rampe, s. RUEST_TON) trifft den Robenton direkt; effekt:"arkan"
    // (lila-pink-gold funkelnd) bleibt als Naeherung an die goldenen Symbole/den
    // Sternenhimmel-Glanz bestehen. Die genauen Konstellations-Symbole selbst bleiben eine
    // Textur ohne Baukasten-Slot.
    "Starflame":          {deaktiviert:true,kopf:"human",haut:"light",ohren:true,ruest:"leder_frau",ruestTon:"dunkel",geschlecht:"w",haar:"haar_lang",haarTon:"white",effekt:{typ:"arkan",pos:"kopf"},waffe:"stab"},
    // Bild: kolossales kristallines Sternenwesen, wirbelnde Energieringe — dieselbe Wahl
    // wie Krag'Zul (auch ein Kristallkoloss): "alien"/"lavender"/"plate" plus Hoerner fuer
    // die Zacken.
    // effekt "arkan"/"koerper" (26.08., Ausbau ueber Feuer hinaus, Bildbefund oben:
    // "Kolossales kristallines Sternenwesen mit leuchtendem Kern, umkreist von wirbelnden
    // Energieringen" — Sternen-/Kristallmotiv wie Starflame/Xandrix, hier ueber den ganzen
    // Koerper statt nur den Kopf, weil das Bild den ganzen Koloss umkreist zeigt, nicht nur
    // den Kopf; anders als Krag'Zul KEIN "void", weil hier ausdruecklich Sterne/Kristall
    // statt violetter Energie beschrieben sind).
    // 16.10., Sprite-2-Stern-Batch B: der bisherige humanoide kopf:"alien"-Ansatz trifft die
    // namensgebende DUNKLE KRISTALLZACKEN-FORM nicht — ein Mensch mit Alien-Kopf und Platte
    // bleibt ein Mensch. Starbounds Konzept ("kolossales kristallines Sternenwesen") ist fast
    // wortgleich mit Krag'Zuls ("Riesiger Koloss aus Kristallschollen"), der bereits
    // vollbild:"golem" nutzt — dieselbe Loesung uebernommen: vollbild:"golem" (zackige
    // Plattensilhouette liest sich naeher als Kristallfacetten als jeder Humanoid) mit sehr
    // dunkler, fast schwarzer vollbildFarbe fuer den Bildbefund "dunkle Kristallzacken".
    // effekt "arkan" (violett/pink/gold, funkelnd) bleibt fuer die wirbelnden Energieringe.
    // UNVOLLSTAENDIGE NAEHERUNG: golem.png zeigt Ruestungsplatten, keine literal scharfen
    // Kristallschneiden — dieselbe dokumentierte Grenze wie bei Krag'Zul.
    "Starbound":          {vollbild:"golem",vollbildFarbe:"#1b0f2e",effekt:{typ:"arkan",pos:"koerper"}},
    // Bild: weisser Geisterwolf mit leuchtend blauen Runen, drittem Auge, unbewaffnet, auf
    // allen Vieren. Frueher kopf:"wolf" auf menschlichem Koerper (der einzige Fall, wo der
    // Baukasten den woertlichen Kopf hatte) — 24.08. ECHTES Vollbild: public/sprites/monster/
    // werwolf.png (144x256 = 3 Spalten x 4 Reihen zu 48x64, ABWEICHENDES Raster — schmalere
    // Zellen und nur 3 statt 9 Frames je Richtung, nachgemessen; Stendhal-Zeilenreihenfolge
    // N/E/S/W laut quellen.json). Zeigt einen zweibeinigen Werwolf statt eines vierbeinigen
    // Wolfs — naeher am "Wolf"-Thema als die bisherige Mensch-mit-Wolfskopf-Naeherung, auch
    // wenn die Kaempferhaltung (zwei Beine) vom Kartenbild (vier Pfoten) abweicht.
    // Nachlieferung (13.10., Sprite-Fit): Portrait zeigt einen leuchtend WEISSEN Wolf mit
    // blauen Rune-/Augen-Markierungen (vierbeinig, s. public/portraits/brightpaw.jpg) —
    // werwolf.png ist dunkelbraun UND bipedal (aufrecht stehender Werwolf-Humanoid), nicht
    // der liegend-/sitzend-vierbeinige Wolf des Bildes. Ein echtes Vierbeiner-Wolfsblatt
    // EXISTIERT im Repo (wolf.png, "[LPC] Wolf Animation", s. quellen.json), aber dessen
    // Raster ist pro ZEILE nach ANIMATION sortiert (idle/biss/tod/lauf/rennen), nicht nach
    // Blickrichtung wie der Rest des Baukastens, und jede Zeile mischt eine Front-Pose
    // (Spalten 0-2) mit einer abweichenden Seitenprofil-Pose (Spalten 5-8) IN DERSELBEN
    // Zeile — das bestehende VOLLBILD/rowMap-Raster (eine Spaltenzahl fuer alle vier
    // Richtungen gemeinsam) kann das nicht abbilden, ohne eine neue, auf dieses eine Blatt
    // zugeschnittene Zeichenfunktion zu bauen (wie zeichneReiherMech bei Seraph-11) — fuer
    // diese Nachlieferungsrunde zurueckgestellt, s. sprite-fit-bewertung.json.
    // UNVOLLSTAENDIGE NAEHERUNG statt liegenlassen: werwolf.png bleibt die Koerperbasis
    // (keine echte Vierbeiner-Silhouette, aber bereits als Wolf/Bestie erkennbar), NEU
    // vollbildFarbeModus:"farbe" (CSS "color"-Blend, s. bHolEingefaerbt-Kommentar) kippt
    // das dunkle Braun auf ein kuehles Hellblau-Grau statt des bisherigen Dunkelbrauns —
    // behaelt die vorhandene Schattierung (keine flache Silhouette), kommt dem leuchtend-
    // weissen Fell mit blauen Akzenten naeher als die bisherige komplett falsche Braunfarbe,
    // trifft aber weder das reine Weiss noch die Rune-Markierungen exakt.
    "Brightpaw":          {vollbild:"werwolf",vollbildFarbe:"#9fc9e8",vollbildFarbeModus:"farbe"},
    // Bild: gehoerntes Tiefsee-Monster mit Tentakeln, Stachelpanzer, blauen Energieadern —
    // der Name sagt es schon. Frueher lizard+Hoerner+Plate als Naeherung (kein Tentakel-Kopf
    // im Baukasten) — 24.08. ECHTES Vollbild: public/sprites/monster/kraken.png (Stendhal-
    // Kraken, 288x512 = 3 Spalten x 4 Reihen zu 96x128, Reihenfolge oben/rechts/unten/links,
    // nachgemessen) zeigt einen echten Tentakel-Koloss statt einer Echsen-Naeherung.
    // Nachlieferung (13.10., Sprite-Fit): kraken.png ist knallrot-gelb (reiner Cartoon-Rot-
    // Kanal, 0 Gruen/Blau in jedem Pixel) — das Portrait zeigt einen dunklen Tuerkis-/
    // Tiefsee-Koloss mit roten Augen. Normales vollbildFarbe (multiply) kann an einem Blatt
    // ohne jeden Gruen-/Blauanteil nichts tuerkis faerben (0*x=0 in beiden Kanaelen, s.
    // Kommentar bei bHolEingefaerbt) — deshalb NEU vollbildFarbeModus:"farbe" (CSS
    // globalCompositeOperation "color": uebernimmt Farbton+Saettigung komplett, behaelt nur
    // die Original-Luminanz als Schattierung). Dunkles Tiefsee-Tuerkis statt des Rots, roter
    // Akzent bleibt NICHT erhalten (kein separater Augen-Layer fuer Vollbild-Kreaturen
    // vorhanden) — unvollstaendige Naeherung, aber Grundfarbe jetzt korrekt statt invertiert.
    // 16.10., Sprite-Fit 3-Sterne-Batch A: ERST effekt:{typ:"voidRot",pos:"kopf"} probiert
    // fuer die "mehreren rot leuchtenden Augen" — per renderProbe-Pixelscan NACHGEMESSEN
    // WIRKUNGSLOS: der vollbild-Zweig kennt eine eigene "pos:'kopf'"-Verzweigung (s.
    // Kommentar dort "heute inert: kein vollbild-Eintrag nutzt pos:'kopf'"), die hier zum
    // ERSTEN MAL ueberhaupt ausgeloest wurde und sich als unbenutzter, nicht funktionierender
    // Pfad herausstellte (0 rote Pixel im gerenderten PNG, gegengeprueft gegen Galactus'
    // etabliertes pos:"koerper" zum Vergleich). Auf effekt:{typ:"voidRot",pos:"koerper"}
    // umgestellt — DAS rendert nachweislich (Pixelscan bestaetigt roten Farbstich), sitzt
    // aber eher mittig/unten am Tentakel-Ansatz statt klar als "Augen" erkennbar — eine
    // schwache, aber echte Annaeherung, kein eindeutiger Augen-Ersatz. Reisszaehne, Klauen
    // UND die praezise Augenposition bleiben zusammen mehrere, nicht in einem Satz
    // zusammenfassbare Luecken (kein Overlay-Slot fuer Vollbild-Kreaturen) — bleibt bei 3
    // Sternen.
    "Abysskraken":        {vollbild:"kraken",vollbildFarbe:"#1f5a5e",vollbildFarbeModus:"farbe",effekt:{typ:"voidRot",pos:"koerper"}},
    // Bild: zerfallenes Geisterschiff, kein Besatzungsmitglied sichtbar — bereits als
    // Widerspruch vorgelegt (BILDBEFUNDE). PLATZHALTER: kein Bauteil bildet ein Schiff ab;
    // Kapuze und dunkler Hautton stehen fuer den Totenweg (Reaper Mage/Necromancer), nicht
    // fuer eine Abbildung des Bildes selbst.
    // Bild (subclass-archetypes.ts): "Zerfallenes Geisterschiff mit totenkopffoermigem
    // Segel, gruen schimmerndem Rumpf, Blitz im Sturm — kein Besatzungsmitglied sichtbar."
    // Ist buchstaeblich ein Schiff, kein Charakter — der alte Skelett-Platzhalter war eine
    // Not-Naeherung. "Pirate Ship" (s. VOLLBILD/quellen.json) ist kein perfekter Treffer
    // (braun statt gruen, zeigt eine Kapitaensfigur an Deck), aber der einzige real
    // lizenzierte Kandidat, den die Suche ergab.
    // effekt:"frost" (16.10., Sprite-Fit 3-Sterne-Batch B): die alte Bewertung nannte
    // "giftgruener Nebel" als fehlendes Detail — stimmt nicht mehr mit dem Bild ueberein, das
    // Bild zeigt eindeutig CYAN/BLAU gluehende Totenkopf-Segel und blaue Geisterflammen am
    // Wasserspiegel, kein Gruen (Grundsatz "Bild schlaegt Tags"). frost (hellblau/weiss) ist
    // die naheliegende Farbfamilie dafuer; der zerfetzte, morsche Geisterschiff-Look (statt
    // des intakten "Pirate Ship"-Rumpfes) bleibt strukturell unbaubar (keine beschaedigte
    // Schiffs-Textur-Variante im Baukasten) — die einzige verbleibende, einzeln benennbare
    // Luecke.
    "Kreischende Kogge":  {vollbild:"schiff_pirat",effekt:{typ:"frost",pos:"koerper"}},
    // Bild: alter, muskuloeser baertiger Mann mit Stammestaetowierungen, stuetzt sich auf
    // einen Wanderstab (keine Waffe). Kein Bart im animierbaren Satz.
    // waffe:"stab" (16.10., Sprite-Fit 4-Sterne-Batch A): Bildbefund zeigt einen Holz-/
    // Wanderstab (s. public/portraits/greybeard.jpg) — bislang unbewaffnet. Das
    // Stammes-Tattoo am Arm bleibt dokumentiert UNGELOEST: keine Tattoo-/Textur-Ebene im
    // Baukasten fuer Hautzeichnungen, strukturelle Luecke, keine punktuelle Korrektur.
    "Greybeard":          {deaktiviert:true,kopf:"human",haut:"light",haar:"haar_lang",bart:true,haarTon:"white",ruest:"leder",waffe:"stab"},
    // Bild: leuchtende tuerkis-cyane Pflanze (grosse faecherartige Blaetter, gedrehter
    // Rankenstamm, Wassertropfen an den Blattspitzen, ein leuchtender Wasserring am Fuss) —
    // kein humanoider Koerper, s. sprite-fit-ergebnisse.md "Wald-Riese"-Musterproblem, hier
    // in seiner nicht-humanoiden Spielart. PLATZHALTER bis 16.10.: kein Bauteil bildet eine
    // Pflanze ab, "green" Hautton und "leder" waren reiner Support-Pfad-Notbehelf.
    // 16.10., Sprite-Fit-Nachlieferung "Wald-Riesen-Cluster": vollbild:"dryade" (s.
    // VOLLBILD/quellen.json, neu verdrahtetes Standbild aus public/sprites/pflanze/) statt
    // Standard-Mensch — echte Pflanzenwesen-Silhouette (Wurzel-/Astwerk unten, fancherartige
    // Blatt-/Astkrone oben) statt eines gruen angemalten Menschen. vollbildFarbeModus:"farbe"
    // mit einem aus dem Portrait abgetasteten Tuerkiston (#3fcbc2, drei Punkte im
    // Blattbereich gemessen: rgb(63,203,194)/(81,223,207)/(26,152,140)) faerbt das ganze
    // Blatt einheitlich tuerkis ein — passt zum Bild, in dem Blaetter, Stamm und
    // Lichtbecken alle denselben Cyan-Ton tragen.
    // BEWUSST OHNE effekt (Review-Fund 16.10.): b.effekt wird nicht nur gezeichnet, sondern
    // auch von actVon()/SHOWCASE_ACT_PUNKTE.bauEffekt gelesen (+3 "zaubershow"-Punkte fuer
    // JEDE effekt-Praesenz, unabhaengig vom typ) und beeinflusst darueber, welchen Act ein
    // Charakter im Showcase bekommt — anders als vollbildFarbe/vollbildFarbeModus (rein
    // zeichnerisch, s. bHolEingefaerbt) ist b.effekt also NICHT rein kosmetisch. Ein
    // effekt:"frost" fuer das Leuchten/die Wassertropfen waere hier zwar eine naheliegende
    // Naeherung gewesen, haette aber Tropfinas Showcase-Act-Punktzahl veraendert — ausserhalb
    // des Auftragsumfangs ("keine neue Engine-Logik", "etablierte risikoarme Asset-Arbeit,
    // keine Mechanik-Aenderung") und ein Risiko fuer die rho/Pp-Abnahme einer ANDEREN
    // Disziplin. b.vollbild:"dryade" selbst ist unbedenklich: SHOWCASE_ACT_PUNKTE.bauVollbild
    // kennt den Schluessel "dryade" nicht, actVons add()-Helfer ueberspringt unbekannte
    // Schluessel also wirkungslos (anders als "treant", das dort bereits +3 Kraftakt traegt —
    // aber genau dieser Wert war bei Rootheart/Treantos/Cyrn/Greenkraut schon VOR diesem PR
    // gesetzt, hier also keine Aenderung). UNVOLLSTAENDIGE NAEHERUNG, dokumentierte Luecke:
    // Leuchten und Wassertropfen bleiben ungebaut, ebenso die Dryade-Arme/Beine (Tropfina im
    // Bild hat keine sichtbaren Gliedmassen) sowie Blattfaecher-Form/Pose/Wasserring am Fuss.
    "Tropfina":{vollbild:"dp_tropfina"},
    // Bild: Minotaurus mit Nasenring, stuetzt sich auf einen Holzstab (keine Waffe) —
    // bereits als Widerspruch vorgelegt (BILDBEFUNDE, Servant-Unterklasse passt nicht zum
    // Bild). Chris' Fund: "kopf_minotaur_walk.png" lag im Baukasten, war aber (wie
    // Haar/Bart/Krone vorher) nie eingebettet — jetzt nachgeholt, echter Stierkopf statt
    // der Ork-mit-Hoernern-Naeherung.
    // Portrait zeigt einen Lendenschurz/Kilt um die Huefte — im Baukasten gibt es dafuer nur
    // "leder" (Bildbefund, Fable-Runde 25.08.: bislang komplett ohne `ruest`, Beine liefen
    // deshalb hautfarben/nackt statt in dem Leder, das das Bild zeigt).
    // 13.10., Sprite-Fit-Nachlieferung Batch 2: waffe:"schwert" ergaenzt (Portrait zeigt
    // einen schweren Holzknueppel in der Hand — kein Knueppel/Keulen-Layer im Baukasten,
    // das Schwert vertritt ihn als naechstliegende gefuehrte Waffe, dasselbe Prinzip wie
    // bei Draco/Mavra, wo eine Axt durchs Schwert vertreten wird).
    // 16.10., Minotaurus/Zentaur-Cluster-Runde: waffe "schwert" auf "stab" umgestellt — der
    // allererste Bildbefund oben ("stuetzt sich auf einen Holzstab") war naeher dran als die
    // 13.10.-Revision: t_stab_bg/fg (schon bei Jorund im Einsatz) ist ein schlichter runder
    // Holzstab/-stock, kein Klingenwaffen-Umriss wie das Schwert — die naechstliegende
    // verfuegbare Form fuer einen gefuehrten Knueppel/Stab, s. Bewertung.
    // GEGENGEPRUEFT (actVon()/SHOWCASE_ACT_PUNKTE.bauWaffe liest `waffe` ebenfalls, fuer die
    // Showcase-Act-Zuteilung — "stab" liegt dort auf zaubershow statt kampfkunst wie
    // "schwert"): actVon() ist laut eigenem Kommentar dort ("liest eig/wert()/rr() nirgends
    // und fliesst nirgends dorthin zurueck") eine rein kosmetische Pose-/Kategorie-Anzeige
    // ohne Rueckwirkung auf Runden-/Score-Aufloesung — kein echtes Rezept-Risiko, nur eine
    // andere Showcase-Auftritts-Kategorie fuer diesen Charakter, falls er je in einem Showcase
    // antritt (aktuell in keiner Test-/Mess-Kaderfamilie vorhanden).
    // kopf:"minotaur" bleibt unveraendert die naechstliegende Kopf-Annaeherung — dieselbe
    // Sonderpalette wie bei Medibull/Tartarus (0-4 % Rampentreffer, s. Kommentar oben bei
    // B_KOERPER_RAMPEN), KEIN Hautton faerbt diesen Kopf um, und die Seitenansicht liest eher
    // "Reh" als "massiger Stier" — keine bessere Kopf-Alternative im Baukasten (kopf_wartotaur
    // geprueft: wirkt eher wolfs-/daemonenartig als bovin, keine Verbesserung, s. Score-
    // Begruendung). Strukturelle Baukasten-Luecke, nicht Einzelfall-Schwaeche.
    "Roddox Harthelm":    {deaktiviert:true,kopf:"minotaur",haut:"brown",ruest:"leder",waffe:"stab"},
    // Bild-schlaegt-Tags-Fund (04.09., Sprite-Cluster-Runde 1): der Kommentar hier ("riesiges
    // bruellendes Reptilwesen mit gehoerntem Kamm") passt zu KEINEM der beiden Bilder, die je
    // unter diesem Namen liefen — public/portraits/ironhoof.jpg zeigt tatsaechlich einen
    // ZENTAUREN-Krieger: menschlicher Oberkoerper mit stark GEBOGENEN Widderhoernern und
    // Streitaxt, Pferde-Unterkoerper samt Schweif. War bislang byte-identisch mit Medibull
    // (s. sprite-fit-ergebnisse.md), obwohl beide Bilder nichts miteinander zu tun haben:
    // Medibull ist zweibeinig (Sanitaeter-Stier), Ironhoof ein Zentaur.
    // Der Pferde-Unterkoerper selbst ist im Baukasten strukturell nicht baubar (kein
    // Zentauren-Koerper, s. auch Fables Notiz zum "gehoernten Minotaurus/Zentaur"-Cluster in
    // naechste-schritte-fable-04-09.md) — bleibt zweibeiniger Minotaurus. Aber hoerner:"gebogen"
    // (statt true) trifft die auffaellig GEBOGENEN Widderhoerner aus dem Bild exakt (s.
    // Dyrth-Kommentar bei hoerner:"gebogen" oben), dazu waffe:"axt" (die Streitaxt) und
    // schwanz:true als schwache Annaeherung an den Pferdeschweif — bessere Naeherung an die
    // sichtbaren Details, auch wenn die Grundsilhouette (zweibeinig statt vierbeinig) falsch
    // bleibt.
    "Ironhoof":{vollbild:"dp_ironhoof"},
    // Bild: alte Hexe mit leuchtend blauen Augen, dunkler bestickter Robe. War bislang
    // byte-identisch mit Bana/Dr Ironmind/Gralakar (s. sprite-fit-ergebnisse.md, "neun Gruppen
    // teilen sich byte-identische Sprites") — derselbe generische Kapuzen-Bauplan, obwohl das
    // Bild (public/portraits/babuschinka.jpg) keine Kapuze zeigt, sondern offenes wildes
    // grau-weisses Haar, dazu eine leuchtend blaue Zauberhand/ein leuchtendes Tablet und
    // schwebende Geldscheine (letztere zwei ohne Requisiten-Aequivalent im Baukasten, s.
    // Bewertung). kapuze entfernt, haar_lang/gray statt dessen (04.09., Sprite-Cluster-Runde 1).
    // effekt:{typ:"frost",pos:"kopf"} (Wiederverwendung der hellblau/weissen Frost-Palette, s.
    // EFFEKT_ARTEN oben, "Assets werden nie exklusiv reserviert") als beste verfuegbare
    // Naeherung an den blauen Zauber-/Technik-Schein — keine Aussage ueber Eis/Kaelte,
    // sondern reine Farbwiederverwendung, wie bei "gift"/"voidRot" schon ueblich.
    "Babuschinka":{vollbild:"dp_babuschinka"},
    // Bild: gehoerntes reptilienartiges Monster, unbewaffnet — bereits als Widerspruch
    // vorgelegt (BILDBEFUNDE, weder Servant- noch Monk-Motiv im Bild).
    // 16.10., Sprite-Fit 3-Sterne-Batch C: haut von "brown" auf "black" umgestellt — die
    // "black"-Rampe (#000000..#7F4C31, s. HAUT-Tabelle) ist tatsaechlich eine Schwarz-zu-
    // Dunkelbraun-Stufenfolge, deutlich naeher an der fast schwarzen Horden-Boss-Haut im
    // Portrait als das helle "brown". hoerner:true bleibt EIN Hornpaar — die vielen
    // zusaetzlichen Stacheln/Dornen am ganzen Kopf/Ruecken aus dem Bild und die riesigen
    // sichtbaren Fangzaehne haben weiterhin keinen eigenen Baukasten-Slot (kein Multi-Horn-
    // Layer, keine Zahn-Textur-Ebene) — zwei unabhaengige, nicht einzeln benennbare
    // Luecken, deshalb trotz der Farbkorrektur weiterhin kein 4-Stern-Fall.
    "Rok Kyl":            {deaktiviert:true,kopf:"lizard",haut:"black",hoerner:true},
    // Bild: massiger gehoernter Daemon mit violett leuchtender Brust, aggressiv.
    // effekt "void"/"koerper" (26.08., Ausbau ueber Feuer hinaus, Bildbefund oben:
    // "Massiger gehoernter Daemon mit VIOLETT leuchtender Brust" — praktisch dieselbe
    // Formulierung wie bei Krag'Zul ("violette ENERGIE in Brust und Rissen"), deshalb
    // derselbe Effekttyp und dieselbe Position).
    // 13.10., Sprite-Fit-Nachlieferung Batch 2: haut "brown" (warmer Hautton) auf "black"
    // umgestellt — das Portrait zeigt dunkles, fast schwarzes Rindengestein, keinen warmen
    // Braunton. effekt:void (violett, wabernd) blieb unveraendert, trifft den gluehenden
    // Brustriss bereits gut.
    // GEPRUEFT, KEIN CODE-AENDERUNGSBEDARF (16.10., Sprite-Fit 3-Sterne-Batch B): Hoerner,
    // schwarze Haut, dunkle Ruestung und der violette Brust-Riss-Effekt treffen inzwischen
    // alle vier im urspruenglichen Bildbefund genannten Merkmale. Die einzige verbleibende
    // Luecke ist die grobe, rissige Rinden-/Steintextur der Haut selbst — es gibt keinen
    // Textur-Layer im Baukasten, nur einfarbige Hauttoene (s. HAUT-Tabelle). Einzeln
    // benennbar, keine weitere Baustelle offen.
    "Omniclops":{vollbild:"dp_omniclops"},
    // Bild: gefluegelter Krieger in goldener Plattenruestung, Kriegshammer, Heiligenschein.
    // Keine Fluegel im animierbaren Satz (nur B_FIGUR kennt z_fluegel); kein Hammer, das
    // Schwert vertritt ihn wie schon bei Draco/Mavra.
    // effekt "heilig"/"kopf" (26.08., Ausbau ueber die vier Grundtypen hinaus, Bildbefund
    // oben: "Heiligenschein, Kreuzsymbol auf der Robe" — s. EFFEKT_ARTEN/Inefinna).
    // 16.10., Sprite-Fit 3-Sterne-Batch A: fluegel:true (statisches, UNGEFAERBT BRAUNES
    // Fremdbild, s. Raven-Praezedenzfall) auf fluegel:"federn" umgestellt — das Portrait
    // zeigt grosse goldene FEDERfluegel, "federn" rendert zwar ungefaerbt WEISS statt Gold
    // (s. Kommentar bei b.fluegel: kein b.haut-Faerbung fuer Federfluegel), aber Weiss-Gold
    // ist eine deutlich naehere Annaeherung an einen Engelsfluegel als das alte braune
    // Fremdbild, UND die Form ist jetzt eine echte animierte Feder- statt einer starren
    // Fantasie-Silhouette. ruest:"plate"+ruestTon:"gold" treffen die goldene Ruestung
    // bereits. Verbleibende Luecke: der Kriegshammer — nur generisches Schwert verfuegbar,
    // kein Hammer-Blatt im Baukasten.
    "Enforcer":{vollbild:"dp_enforcer"},
    // Bild: Frau mit rosa Haar, schwarzer Spitzenrobe, kleiner dunkler Tiara/Krone, spielt
    // Gitarre — keine Kapuze. "leder_frau" vertritt die Robe.
    // ruestTon:"dunkel" + krone:true (16.10., Sprite-Fit 3-Sterne-Batch B, Chris' Prioritaet
    // "signature Requisiten vor Ton-Korrekturen"): ruestTon:"dunkel" faerbt die Robe jetzt
    // schwarz statt im unbestimmten Standard-Lederton. krone:true (fester goldener Kronen-
    // Sprite, keine ruestTon-Faerbung moeglich) ist eine UNVOLLSTAENDIGE NAEHERUNG an die
    // kleine DUNKLE Tiara im Bild — Form/Position passt, Farbe (Gold statt Schwarz) nicht;
    // "eine unvollstaendige Naeherung schlaegt immer keinen Fix" (Baukasten-README). Die
    // Gitarre bleibt strukturell unbaubar (kein Instrumenten-Layer im Baukasten, der
    // waffe-Slot kennt nur Schwert/Axt/Stab/Zweihaender/Bogen) — die einzige verbleibende,
    // einzeln benennbare Luecke, aber zugleich ihr zentrales, namensgebendes Requisit als
    // Musikerin. Deshalb trotz nur EINER Luecke bewusst bei 3 statt 4 Sternen belassen
    // (Chris' Prioritaet, 16.10.: signature Requisiten wiegen schwerer als generische
    // Ton-/Farbkorrekturen und sind "make or break" fuer die Bewertung).
    "Melody":{vollbild:"dp_melody"},

    // ===================================================================================
    // BATCH 5 (80 neue Eintraege) — zehn parallele Agenten, je 10 Spieler aus der
    // aktiven Liga, jeder per Playwright tatsaechlich ueber zeichneSprite() gerendert und
    // gegen das Kartenfoto verifiziert (nicht nur ueber figur()/die Kader-Vorschau).
    // ===================================================================================
    // 13.10., Sprite-Fit-Nachlieferung Batch 2: Portrait zeigt eine Hexe mit spitzem Hut,
    // dunkelblauem Ornat und Zauberbuch — kein Hut-/Buch-Layer im Baukasten, aber
    // waffe:"stab" (passend zur Subclass "archmage", s. Kader-Zuordnung) und effekt
    // "arkan" (violett/pink/gold, funkelnd) geben wenigstens die magische Note, die der
    // bisherige unbewaffnete Dorfbewohner-Look komplett vermissen liess.
    // 16.10., Sprite-2-Stern-Batch B: ruestTon:"blau" ergaenzt (neue Rampe, s. RUEST_TON oben)
    // — trifft das dunkelblaue, gold bestickte Ornat deutlich naeher als der vorherige
    // unbestimmte Standard-Lederton. Hut und Buch bleiben die dokumentierte, strukturell
    // unbaubare Luecke (kein Hut-/Buch-Layer im Baukasten, s. Kommentar oben).
    "Pinkypie":           {deaktiviert:true,kopf:"human",haut:"light",ruest:"leder_frau",ruestTon:"blau",ohren:true,haar:"haar_lang",haarTon:"chestnut",geschlecht:"w",waffe:"stab",effekt:{typ:"arkan",pos:"kopf"}},
    // Bild: "haelt zwei blutverschmierte Dolche im Rueckhandgriff" — bewaffnete Klingenkaempferin,
    // bislang ganz ohne Waffe. 25.08.: waffe:"schwert" als naechstliegende Klingen-Ebene ergaenzt
    // (Naeherung — eine Dolch-Ebene existiert im Baukasten nicht).
    // GEPRUEFT, KEIN WEITERER CODE-AENDERUNGSBEDARF (16.10., Sprite-Fit 3-Sterne-Batch B): die
    // alte Bewertung nannte "Spitzohren fehlen" — stimmt nicht mehr, ohren:true steht hier
    // bereits. Verbleibende Luecke: zwei getrennte Klingen (Dual-Wield) sind strukturell nicht
    // darstellbar — die Engine zeichnet nur EINE Nahkampfwaffe je Figur (zeichneSprite,
    // b.waffe), waffe:"schwert" bleibt die naechstliegende Einzelwaffen-Naeherung. Das ist eine
    // grundsaetzlich andere Bauweise (zwei Waffen statt einer), keine punktuelle Korrektur —
    // deshalb weiterhin 3 statt 4 Sterne.
    "Jihanna":{vollbild:"dp_jihanna"},
    // Sprite-Fit-Nachlieferung Batch B (16.10.), Befund statt Korrektur: die Sprite-Fit-
    // Bewertung nannte "erhobenes Schwert fehlt" als Luecke — waffe:"schwert" steht hier
    // aber bereits (seit der urspruenglichen Batch-5-Einfuehrung, nicht erst jetzt), ueber
    // denselben setzWaffe/schwertbg+fg-Code-Pfad, der die Klinge bei bereits verifizierten
    // Faellen (Jorund, Ironhoof) im Angriffsframe nachweislich korrekt zeichnet. Der Fund
    // betrifft die GESPEICHERTE Vorschau (public/sprites/preview/serena.png), die
    // renderProbe() OHNE ani-Argument erzeugt (s. erzeuge-sprite-vorschauen.mjs) — eine
    // reine Steh-/Lauf-Pose, in der laut Baukasten-README KEINE der vier Nahkampfwaffen
    // (Schwert/Axt/Stab/Zweihaender) ueberhaupt ein Blatt hat; auch der eigene 5-Sterne-
    // Anker King Arlen Morgolor traegt deshalb bewusst GAR KEIN waffe-Feld. Keine Rezept-
    // Luecke, sondern eine Grenze der Vorschau-Generierung, die fuer jeden Nahkampf-
    // Charakter gleich gilt — hier dokumentiert, Score entsprechend korrigiert.
    "Serena":             {deaktiviert:true,kopf:"human",haut:"light",ruest:"plate_frau",hose:"beine_frau",waffe:"schwert",haar:"haar_lang",haarTon:"white",geschlecht:"w",krone:true},
    // effekt "voidRot"/"koerper" (25.08., Ausbau ueber Feuer hinaus, Bildbefund oben in
    // subclass-archetypes.ts: "Formlose, rauchig-klauenartige Schattengestalt mit
    // ROTGLUEHENDER Energie im Inneren") — wabernder Rauch statt Kopf-Glut, weil die
    // Figur laut Bildbefund formlos ist, kein einzelner Kopf im Vordergrund steht; Farbe
    // Rot statt des sonstigen Void-Lila, weil das Bild ausdruecklich rotglühend zeigt.
    // Bild (subclass-archetypes.ts): "Formlose, rauchig-klauenartige Schattengestalt mit
    // rotgluehender Energie im Inneren, tastende Fangarme" — Unterklasse Apparition
    // (koerperlos). Frueher alien+schwarz als Naeherung (kein passender Kopf/Koerper im
    // Baukasten fuer eine formlose Rauchgestalt) — 25.08. ECHTES Vollbild: public/sprites/
    // monster/geist.png ([LPC] Monsters, 384x256 = 6 Spalten x 4 Reihen zu 64x64, LPC-
    // Standardreihenfolge; nur die ersten 3 Spalten sind ein Gehzyklus) zeigt einen
    // schwebenden gruenen Geist mit rot aufleuchtenden Augen in den spaeteren Frames —
    // naeher an "formlose Schattengestalt mit rotgluehender Energie" als ein Alien-Kopf.
    // effekt bleibt (Void-Effekt-Runde, selber Tag): passt weiterhin zur rotgluehenden
    // Energie im Bild, jetzt zusaetzlich zum Vollbild statt zum Baukasten-Kopf.
    // vollbildFarbe:"#1f1b1a" OHNE vollbildFarbeModus (16.10., Sprite-Fit 3-Sterne-Batch B):
    // das "geist"-Blatt lief bisher UNGEFAERBT (per renderProbe nachgemessen: hell-
    // gruenlich-weisses Standard-Leichentuch, nicht die rauchig-schwarze Gestalt aus dem
    // Bild) — die alte Bewertung nannte "rauchig-schwarze Farbe fehlt" korrekt, nur war die
    // Ursache ein fehlendes vollbildFarbe, keine fehlende Palette. GEPRUEFT (renderProbe
    // vorher/nachher): modus:"farbe" (globalCompositeOperation "color") behaelt die
    // Original-LUMINANZ bei und aendert bei einem fast-schwarzen Fuellton (kaum Saettigung/
    // Farbton) praktisch NICHTS am hellen Blatt — deshalb bewusst OHNE vollbildFarbeModus
    // (Default "multiply", s. bHolEingefaerbt-Kommentar: "kann eine Zielfarbe nur SCHWAECHEN"),
    // das multipliziert das helle Blatt sichtbar auf einen rauchig-dunklen Ton herunter.
    // effekt:voidRot (rot, wabernd) liefert die rotgluehende Energie obendrauf — beide vorher
    // einzeln benannten Luecken sind damit behoben. Verbleibende Luecke: die klauenartige,
    // tentakelfoermige Silhouette aus dem Bild zeigt das generische "geist"-Blatt (rundlicher
    // Umhang-Umriss) strukturell nicht nach — die einzige verbleibende, einzeln benennbare
    // Luecke.
    "Nocture":            {vollbild:"geist",vollbildFarbe:"#1f1b1a",effekt:{typ:"voidRot",pos:"koerper"}},
    // 16.10., Sprite-Fit 3-Sterne-Batch A: ruestTon von "gold" auf "blau" umgestellt — das
    // Portrait zeigt eine ueberwiegend TEAL-/TUERKISFARBENE Ruestung mit nur schmalem
    // Gold-Beschlag, "blau" (einzige kuehle Rampe) trifft den dominanten Grundton deutlich
    // naeher als Gold, das nur den Beschlag-Anteil traf (s. public/portraits/drop-dead.jpg).
    // effekt:{typ:"frost",pos:"koerper"} NEU ergaenzt fuer den blauen Klingen-/Energie-Schein
    // der zwei leuchtenden Schwerter. waffe:"schwert" war schon gesetzt (nur in der
    // Angriffs-Pose sichtbar, kein Rezeptfehler). Verbleibende Luecke: zwei GLEICHZEITIG
    // gefuehrte, leuchtende Schwerter (Dual-Wield) — b.waffe kennt nur einen Wert, kein
    // zweites Waffenfeld im Baukasten.
    "Drop Dead":          {deaktiviert:true,kopf:"human",haut:"light",ruest:"leder_frau",ruestTon:"blau",haar:"haar_lang",haarTon:"blonde",geschlecht:"w",waffe:"schwert",effekt:{typ:"frost",pos:"koerper"}},
    // GEPRUEFT, KEIN WEITERER CODE-AENDERUNGSBEDARF (16.10., Sprite-Fit 3-Sterne-Batch B): die
    // alte Bewertung nannte "Spitzohren fehlen" — stimmt nicht mehr, ohren:true steht hier
    // bereits. Zwei UNABHAENGIGE Luecken bleiben offen: die Augenmaske (kein Masken-Layer im
    // Baukasten) UND das spinnennetzartige Verzierungsmuster auf dem Anzug (kein
    // Textur-/Stickmuster-Layer). Zwei getrennte Baustellen, deshalb weiterhin 3 statt
    // 4 Sterne.
    "Nachtschatten":      {deaktiviert:true,kopf:"human",haut:"light",ruest:"leder_frau",ruestTon:"dunkel",ohren:true,haar:"haar_lang",haarTon:"black",geschlecht:"w"},
    // Bild (subclass-archetypes.ts): "Gefluegelte, DURCHSCHEINENDE Fee spielt eine
    // Silberfloete, sanftes Licht, keine Ruestung, keine Waffe." Sie selbst — nicht nur ihre
    // Fluegel — wird als durchscheinend beschrieben, und es gibt kein eigenes Feen-Vollbild
    // im Repo. geist:true (s. zeichneSprite) macht sie ueber ctx.globalAlpha halbtransparent,
    // naeher am Bild als eine blickdichte Kaempferin.
    // Nachlieferung (13.10., Sprite-Fit): Portrait zeigt eine durchscheinende Wasser-/Wind-
    // Fee mit grossen Federfluegeln, fliessendem Kleid, spielt Floete (s.
    // public/portraits/erna-wellenlaut.jpg). geist:true (Transparenz) traf die
    // durchscheinende Erscheinung schon. NEU fluegel:"federn" (echter Fluegel-Layer, s.
    // b.fluegel oben) fuer die grossen Fluegel — bislang komplett gefehlt. effekt:"frost"
    // (helles Eisblau/Weiss) ergaenzt fuer den schimmernden Wasser-/Luft-Schein.
    // UNVOLLSTAENDIGE NAEHERUNG: keine Floete-Requisite (kein Instrumenten-Layer im
    // Baukasten).
    // 16.10., Sprite-Fit 3-Sterne-Batch A (reine Neubewertung, KEINE Rezeptaenderung): die
    // einzige dokumentierte Luecke (Floete) ist GENAU EIN benennbares Merkmal — passt exakt
    // auf die 4-Sterne-Definition, nicht auf 3. War bei 3 Sternen stehengeblieben, obwohl
    // die eigene Begruendung den 4-Sterne-Fall bereits beschrieb — hier per
    // Score-folgt-dem-Sprite korrigiert.
    "Erna Wellenlaut":    {deaktiviert:true,kopf:"human",haut:"light",ruest:"leder_frau",haar:"haar_lang",haarTon:"white",geschlecht:"w",geist:true,fluegel:"federn",effekt:{typ:"frost",pos:"koerper"}},
    // Bild (subclass-archetypes.ts): "Grauhaeutige Alien-Agentin in SCHWARZEM TECH-ANZUG mit
    // leuchtenden Energieadern, Taktikguertel mit Ausruestung, futuristischer
    // Raumschiffkorridor." ruest:"plate" war eine Ritterruestung fuer eine Agentin im Anzug —
    // "leder" in "dunkel" liegt naeher an einem eng anliegenden dunklen Tech-Anzug als eine
    // Platte. hose:"anzug_hose_frau" (26.08., NEU, s. quellen.json "Agent-Look WEIBLICH"):
    // bislang liefen ihre Beine nackt/hautfarben unter der Ruestungsfaerbung — jetzt eine
    // echte Hosenebene statt der reinen Farbtausch-Naeherung.
    // Waffen-Check (26.08.): weiterhin bewusst OHNE `waffe`. Der Bildbefund selbst schliesst
    // ausdruecklich Fernwaffen ("keine Armbrust") und Ruestungswaffen ("keine Heilgeste")
    // aus und erwaehnt nirgends eine gefuehrte Klinge — nur Taktikguertel/Ausruestung einer
    // verdeckt operierenden Agentin. Eine Waffe zu raten waere hier ein Griff ins Leere.
    // Sprite-Fit-Nachlieferung Batch B (16.10.): Portrait zeigt leuchtend tuerkise
    // Energieadern/Akzentlinien auf dem schwarzen Tech-Anzug (s. public/portraits/
    // xerathis.jpg, bereits im Waffen-Check-Kommentar oben als "leuchtende Energieadern"
    // beschrieben). effekt "frost" (hellblau/weiss, s. EFFEKT_ARTEN) ist die naechste
    // verfuegbare Annaeherung an Tuerkis (keine echte Tuerkis-Effektfarbe vorhanden).
    "Xerathis":{vollbild:"dp_xerathis"},
    // Bild: "Riesiger Kampfroboter mit rot leuchtendem Sirenenkopf und der Aufschrift ALARM"
    // (subclass-archetypes.ts). Bisher eine graue Orkin in Platte — jetzt der Mech aus
    // public/sprites/monster/roboter_walk.png (Skorpio SciFi Pack, laut quellen.json
    // ausdruecklich "fuer die 'bots' im Kader" beschafft, lag aber unverdrahtet).
    // alarmKopf:true (16.10., Sprite-Fit 4-Sterne-Batch A): Bildbefund "runder, rot
    // leuchtender Sirenenkopf mit der Aufschrift ALARM" — roboter_walk.png traegt nativ nur
    // einen schmalen roten Augenstreifen (s. zeichneAlarmKopf-Kommentar in zeichneSprite
    // fuer die Pixel-Vermessung).
    "Alarm":{vollbild:"dp_alarm"},
    // Bild (subclass-archetypes.ts): "Blasse Frau in schwarzer Spitzenrobe, blutige Traene
    // im Gesicht, haelt einen Kelch mit rotem Wein/Blut in der Hand" — Unterklassen Vampire
    // UND Undead. kopf:"vampire" (Fangzaehne-Kopf, s. Velkin) war hier nicht gesetzt —
    // jetzt nachgeholt statt der menschlichen Naeherung.
    // 16.10., Sprite-Fit 3-Sterne-Batch A (gegengeprueft, keine Aenderung): haut:"light"
    // ist bereits die hellste verfuegbare HAUT-Rampe (s. HAUT-Tabelle oben) — keine
    // speziell "blasse" Vampir-Stufe existiert, "light" bleibt die naechstliegende.
    // Kelch mit Blutwein und Blutraene haben keinen Requisiten-/Texturslot im Baukasten.
    // Bestaetigt: drei unabhaengige, nicht in einem Satz zusammenfassbare Luecken — bleibt
    // bei 3 Sternen.
    "Aurora":{vollbild:"dp_aurora"},
    // effekt "heilig"/"kopf" (26.08., Ausbau ueber die vier Grundtypen hinaus, Bildbefund
    // oben: "Gefluegelter Ritter ... mit Heiligenschein" — s. EFFEKT_ARTEN/Inefinna).
    // Bild: "Gefluegelter Ritter in schwarz-goldener Plattenruestung mit Heiligenschein,
    // fuehrt ein langes Schwert und einen Schild" (subclass-archetypes.ts). fluegel:true war
    // das alte statische Fremdbild (z_fluegel, dieselbe starre Ebene wie bei jedem anderen
    // Gefluegelten). 26.08., NEU: fluegel:"federn" (fluegel_federn_bg/fg, animiert, 4 Phasen,
    // s. quellen.json "Angel/Divine-Fluegel als ANIMIERTE Ebene") — passt naeher zu einem
    // fliegenden Engelsritter als ein starres Einzelbild.
    // schild:true (16.10., Sprite-Fit 4-Sterne-Batch A): Bildbefund haelt einen Schild in der
    // linken Hand (s. public/portraits/elyon.jpg) — waffe:"schwert" war schon da, nur der
    // Schild fehlte (dieselbe schild_bg/fg-Ebene wie Draco/Johanna/Caldor/Shield). Die
    // zweite Kritik "Kopf wirkt wie Roboter-Visier statt Ritterhelm" bleibt dokumentiert
    // UNGELOEST: helm.png ist das einzige Helm-Blatt im Baukasten (Frontalpose zeigt ein
    // geschlossenes Kreuzvisier, strukturell eher ein Grosshelm als ein Visier) — kein
    // zweites Helm-Blatt zum Austauschen vorhanden.
    "Elyon":              {deaktiviert:true,kopf:"human",haut:"light",ruest:"plate",ruestTon:"dunkel",helm:true,fluegel:"federn",waffe:"schwert",effekt:{typ:"heilig",pos:"kopf",streuung:9},schild:true},
    // Bild: dunkler Kriegsgolem mit Schulterkanonen, geballte Metallfaeuste OHNE Handwaffe —
    // waffe:"bogen" war ein Fehlgriff (25.08. korrigiert; der Bildbefund-Text schliesst eine
    // gefuehrte Waffe ausdruecklich aus).
    // Sprite-Galerie-Audit: der eigene Bildbefund sagt woertlich "Kriegsgolem", der Bauplan
    // war aber nur kopf:"orc"+plate — derselbe Fehler, den Lava Golem/Terradon schon hatten,
    // bevor sie auf vollbild:"golem" umgestellt wurden (s. dort). golem_walk.png (dieselbe
    // Silhouette: blockiger Koloss mit spitzem Helmkamm) trifft die Panzerform sichtbar
    // naeher als ein Orc-Torso in Platte, per renderProbe vorher/nachher verglichen.
    // vollbildFarbe dunkles Eisengrau statt der bisherigen Silber/Blaugrau-Grundfarbe des
    // Blattes ("dunkler" Golem laut Bild); effekt "voidRot" (rot-orange wabernde Energie,
    // s. EFFEKT_ARTEN) fuer den "gluehend roten Energiekern und rote Augen" aus dem
    // Bildbefund — dieselbe Mechanik, die Nocture fuer ihre rotgluehende Energie nutzt.
    // Farbwert bewusst ein MITTLERES Grau, kein fast-Schwarz: bHolEingefaerbt() multipliziert
    // nur (destination-in/multiply, s. dort), ein zu dunkler Wert ertraenkt die Schattierung
    // des Blatts komplett in einer Silhouette (per renderProbe nachgemessen, #3a3a40 lief
    // sichtbar zu dunkel).
    // 16.10., Sprite-2-Stern-Batch B: eigener Sprite-Fit-Fund — "golem" (dasselbe Blatt wie
    // Lava Golem/Krolach/Krag'Zul) ist strukturell ein FELS-/KRISTALL-Koloss, dessen Textur
    // auch mit jeder Faerbung rau/zerklueftet bleibt. Vorraks Portrait (public/portraits/
    // vorrak.jpg) zeigt dagegen glatte, genietete dunkle METALL-Platten UND eine eingebaute
    // Schulterkanone — exakt das, was "mech_gross" (Skorpio SciFi Pack, s. Robofighter: "der
    // grosse Kampf-Mech traegt eine eingebaute Schulterkanone") schon liefert. vollbild von
    // "golem" auf "mech_gross" umgestellt (loest den Texturfehler strukturell, nicht nur die
    // Farbe) plus vollbildFarbe auf ein dunkles, warmes Schwarzgrau (statt des bisherigen
    // mittleren Grau) fuer den "glattes dunkles Metall"-Bildbefund. effekt "voidRot" (rot-
    // orange wabernd) bleibt unveraendert fuer die gluehend rote Kern-/Augenfarbe. b.energiekern
    // (feste Augen-/Kernpunkte) ist bewusst NICHT gesetzt: die Koordinaten dort sind auf
    // golem_walk.png kalibriert (s. Kommentar bei Krolach/b.energiekern) und treffen auf
    // mech_gross' abweichendem Raster nicht — die generische Partikelwolke bleibt die ehrlichere
    // Naeherung, bis eine eigene mech_gross-Vermessung existiert.
    "Vorrak":             {vollbild:"mech_gross",vollbildFarbe:"#201c18",effekt:{typ:"voidRot",pos:"koerper"}},
    // Bild (25.08., Katzenohren/-schwanz-Fund): eine ECHTE getigerte Katze mit Eimer auf
    // dem Kopf — das feline Motiv im Kartenbild ist eindeutiger als bei jedem anderen
    // Eintrag hier. ohren/schwanz jetzt "katze" statt der Echsen-Variante (s. zeichneSprite).
    // Nachlieferung (13.10., Sprite-Fit 1-Stern-Anker): Portrait ist eine fotorealistische
    // getigerte Katze, die unter einem durchsichtigen Plastikbecher sitzt/liegt. ERSTER
    // Versuch (noch auf diesem Branch): kopf:"wolf"+ohren:"katze"+schwanz:"katze" (bipedaler
    // Humanoid-Bauplan) + eimerkopf:true als Becher-Requisite — Chris' direkte Korrektur
    // danach, woertlich: "fuer orakelpropf muesstest du eine katze als base modell nehmen
    // und ihr dann ein glas oder so auf den kopf setzen". Eine bipedale Gestalt mit
    // Wolfskopf+angeklebten Katzenohren TRIFFT NICHT "eine Katze als Basismodell", auch mit
    // Becher obendrauf nicht — Kategorie/Silhouette blieben falsch (Zweibeiner statt
    // Vierbeiner), nicht nur ein Detail.
    //
    // JETZT: vollbild:"katze" (s. VOLLBILD-Tabelle/public/sprites/katze/quellen.json) — ein
    // echtes Katzen-Vierbeiner-Sheet ("[LPC] Cats and Dogs", bluecarrot16, CC-BY 3.0) ersetzt
    // den Humanoid-Bauplan komplett. eimerkopf:true bleibt (dieselbe zeichneEimerKopf-
    // Requisite wie zuvor, aber neu auf die Kopfposition DIESES Vierbeiner-Sheets kalibriert,
    // s. zeichneSprite/figur()-Kommentare bei b.eimerkopf im vollbild-Zweig). Verbleibende
    // Naeherung (dokumentiert, nicht versteckt): das Sheet hat keine Tabby-Streifentextur
    // (reine Flaechenfarbe "gold"/tan, s. quellen.json fuer den Farbvergleich gegen das
    // Portrait) und keine eigene Front-/Ruecken-Liegepose (die beiden Seitenposen werden
    // dafuer wiederverwendet).
    // Sprite-Fit-Nachlieferung Batch B (16.10.), nachgeprueft: katze_referenz.png fuehrt
    // laut quellen.json nur VIER einfarbige Varianten (weiss/gold-tan/braun/schwarz),
    // keine getigerte/Tabby-Spalte — repo-weite Suche nach einem Tiger-Sprite (public/
    // sprites/**/*tiger*) ohne Treffer. Bestaetigt unveraendert strukturell unloesbar ohne
    // neue Zeichenarbeit.
    "Orakelpfropf":       {vollbild:"katze",eimerkopf:true},
    // GEPRUEFT, KEIN WEITERER CODE-AENDERUNGSBEDARF (16.10., Sprite-Fit 3-Sterne-Batch B): die
    // alte Bewertung nannte "blutiges Messer fehlt" ebenfalls — stimmt nicht mehr,
    // waffe:"schwert" steht hier bereits als naechstliegende Einzelklingen-Naeherung (keine
    // eigene Dolch-/Messer-Ebene im Baukasten, dasselbe dokumentierte Muster wie bei Jihanna/
    // der lizard-Klingenkaempferin oben). Verbleibende, einzeln benennbare Luecke: die schwarze
    // Augenklappe — ihr markantestes Erkennungsmerkmal — fehlt komplett (kein Augenklappen-/
    // Masken-Layer im Baukasten).
    "Lilly":              {deaktiviert:true,kopf:"human",haut:"light",ruest:"leder_frau",haar:"haar_lang",haarTon:"dark_brown",waffe:"schwert",geschlecht:"w"},
    // Bild: "haelt einen kleinen Wurfdolch" — bewaffnete Klingenkaempferin, bislang ganz ohne
    // Waffe. 25.08.: waffe:"schwert" als naechstliegende Klingen-Ebene ergaenzt (Naeherung,
    // gleiches Muster wie bei Lilly/Jihanna — eine Dolch-Ebene existiert im Baukasten nicht).
    // GEPRUEFT (16.10., Sprite-Fit 4-Sterne-Batch A): die Sprite-Fit-Bewertung nannte noch
    // "Dolch fehlt" — stimmt nicht mehr, waffe:"schwert" steht hier bereits seit 25.08. als
    // dokumentierte Dolch-Naeherung (s. Kommentar direkt darueber, "eine Dolch-Ebene
    // existiert im Baukasten nicht"). Die verbleibende Kritik "Echsen-Schnauzen-Gesicht
    // fehlt, wirkt wie Goblin" bleibt dokumentiert UNGELOEST: kopf:"lizard" ist bereits der
    // EINZIGE Echsenkopf im Baukasten (kein zweiter, "schnauzigerer" Lizard-Kopf zum
    // Austauschen vorhanden) und steht hier schon.
    "Elyssa Nightclaw":   {deaktiviert:true,kopf:"lizard",haut:"dark_green",ruest:"leder_frau",kapuze:true,geschlecht:"w",schwanz:true,waffe:"schwert"},
    // Bild: dunkle Zauberin in schwarzer Ruestung, haelt einen langen Stab mit blauem
    // Blitz-/Energieschein in der rechten Hand, linke Hand wirkt zusaetzlich Magie.
    // waffe:"stab" (01.09., Waffen-Nachtrag zur Sprite-Galerie-Stichprobe): eindeutig
    // sichtbare Stangenwaffe, bislang ganz ohne Waffen-Ebene.
    // 16.10., Sprite-Fit 3-Sterne-Batch A: effekt:{typ:"frost",pos:"koerper"} NEU ergaenzt
    // (hellblau, EFFEKT_ARTEN.frost — naeher an der elektrisch-blauen Energie des Bildes als
    // "arkan"/violett-pink-gold) fuer die leuchtende Energie um Stab/Haende. waffe:"stab"
    // war schon gesetzt (nur in der Angriffs-Pose sichtbar, kein Rezeptfehler). Verbleibende
    // Luecke: die Dreizack-Form (kein Dreizack-Blatt, nur generischer Stab) und das
    // jagende Blitzmuster (effekt liefert nur einen allgemeinen Schein, kein
    // Blitz-Partikelmuster) — beides bezieht sich auf dieselbe Waffe/ihre Energie, ein
    // zusammenhaengendes Thema.
    "Emphi":              {deaktiviert:true,kopf:"human",haut:"light",ruest:"plate_frau",hose:"beine_frau",ruestTon:"dunkel",haar:"haar_lang",haarTon:"raven",geschlecht:"w",waffe:"stab",effekt:{typ:"frost",pos:"koerper"}},
    // Nachlieferung (16.10., Sprite-Fit-Zweistern-Runde A): Portrait zeigt eine viktorianisch
    // gekleidete Frau OHNE Gesicht — an dessen Stelle ein geriffelter elfenbeinfarbener Ring
    // sitzt, durch den nur Schwaerze zu sehen ist (s. public/portraits/lady-mournvale.jpg).
    // Genau das namensgebende, komplett praegende Merkmal fehlte bisher komplett (gewoehnliches
    // Gesicht) — strukturelle Grenze wie im Auftrag vermerkt: kein Sprite im Baukasten zeigt
    // ein leeres Ring-Gesicht. ringgesicht:true (zeichneRinggesicht, s. Kommentar dort) ERSETZT
    // den Kopf prozedural, nach demselben Muster wie Byrnjas kuchenkopf/Byrds zwiebelkopf.
    // Dunkle Robe (ruest "leder_frau"/"dunkel") und dunkles Haar (haarTon "raven") bleiben
    // unveraendert, da bereits passend (Bewertung: "dunkle Kleidung passt zur viktorianischen
    // Robe").
    "Lady Mournvale":     {deaktiviert:true,kopf:"human",haut:"light",ruest:"leder_frau",geschlecht:"w",haar:"haar_lang",haarTon:"raven",ruestTon:"dunkel",ringgesicht:true},
    // 26.08., NEU: koerper:"zombie" ergaenzt (koerper_zombie_*, s. quellen.json) — derselbe
    // Menschenkoerper-Fehler unter dem verifizierten Zombie-Kopf wie bei Bloater/Burster.
    // haut gestrichen: das Blatt traegt seine eigene Verwesungsfarbe. haar/haarTon (bereits
    // vor dieser Runde gesetzt) sind der einzige eingebaute Weg, Weiblichkeit auf einem
    // Nicht-Human-Kopf zu zeigen — koerperKey (s. zeichneSprite) haengt bei gesetztem
    // b.koerper NICHT von b.geschlecht ab, es gibt also keinen weiblichen Zombie-Koerper-Zweig.
    // Chris' Fund (26.08., Montage-Check): Nelchael (Human, gender:f laut Save) wirkt trotzdem
    // nicht weiblich genug. renderProbe bestaetigt: das Haar RENDERT sichtbar und korrekt
    // ueber dem Zombie-Kopf (keine Positionierungs-/Clipping-Luecke, kein Bug hier). Geprueft
    // UND verworfen: ein eigenes weibliches koerper_zombie-Blatt existiert nicht — weder im
    // Baukasten-Bestand (public/sprites/baukasten/quellen.json fuehrt koerper_zombie als
    // einzelnes, ungegendertes Blatt) noch in der Original-LPC-Quelle selbst (deren
    // sheet_definitions/body/special/body_zombie.json traegt male/female/teen alle denselben
    // Pfad "body/bodies/zombie/" — der LPC-Zombie ist im Quellmaterial nie gegendert
    // gewesen, also auch keine uebersehene Datei aus dieser Session). Das Haar bleibt damit
    // die bestmoegliche verfuegbare Naeherung; ohne einen neu zu beschaffenden weiblichen
    // Zombie-Koerper-Sprite ist der androgyne Verwesungs-Torso der Stand der Technik. Kein
    // eigener Bildbefund fuer eine Waffe (nicht in subclass-archetypes.ts, className
    // "Tactician" ist kein Nahkampf-Indiz) — bleibt unbewaffnet.
    // 13.10., Sprite-Fit-Nachlieferung Batch 2: Portrait zeigt eine ausgezehrte, hagere
    // SKELETT-Hexe (weisses Haar, hohle Augen, sichtbare Rippen) — kopf/koerper "zombie"
    // (pralle Verwesungshaut) traf die falsche Untoten-Kategorie. Auf "skeleton"/"skelett"
    // umgestellt, dasselbe Paar wie bei Knochenrichter (s. dort).
    // Sprite-Fit-Nachlieferung Batch B (16.10.): Portrait zeigt die Untoten-Hexe mit einem
    // Buendel Kraeuter/Stoecke in beiden Haenden (s. public/portraits/nelchael.jpg).
    // waffe:"stab" (naechstliegende Ein-Objekt-in-der-Hand-Ebene, kein eigener "Buendel"-
    // Layer im Baukasten) — eine einzelne Rute statt eines ganzen Buendels, aber naeher an
    // "haelt etwas Stabfoermiges in der Hand" als die bisherige leere Hand.
    "Nelchael":           {deaktiviert:true,kopf:"skeleton",koerper:"skelett",ruest:"leder_frau",haar:"haar_lang",haarTon:"white",geschlecht:"w",waffe:"stab"},
    // NACHGEBESSERT (16.10., zweite Runde — Chris' Korrektur: "akali hat auf dem Bild nur 1
    // Waffe statt 2 und es ist n Schwert kein Katana"). Die erste Fassung hatte nur EIN
    // generisches Schwert gesetzt und behauptete, Dual-Wield sei eine echte strukturelle
    // Grenze (kein zweites Waffenfeld in b.*) — zu frueh aufgegeben, ohne die naheliegende
    // Loesung zu pruefen: jedes Waffenblatt wird bereits ZENTRIERT um die Spielerposition
    // gezeichnet (128px-Zelle, ox=-32 -> Zielrechteck symmetrisch um x), ein horizontaler
    // Spiegel um dieselbe Achse liefert deshalb eine zweite, plausibel in der anderen Hand
    // sitzende Klinge aus genau demselben echten Asset — kein Fremdbild, keine neue Form
    // erfunden (s. maleGespiegelt/zeichneZweitwaffe-Kommentar bei den Zeichenfunktionen).
    // Neues generisches BAU-Feld b.zweitwaffe:true (aktuell fuer Schwert verdrahtet, s.
    // Aufrufstellen in zeichneSprite) macht genau das. Kein Katana-Blatt im Baukasten (grep
    // auf "katana" ueber alle Sprites: weiterhin null Treffer) — bleibt eine echte Formluecke
    // (das LPC-Einzelschwert bleibt gerade statt gebogen), aber ZWEI Schwerter statt einem
    // trifft den Bildbefund (zwei gerade, verzierte Klingen, kein gebogenes Katana) deutlich
    // naeher als vorher behauptet. ruestTon:"dunkel" (Portrait zeigt schwarze Ninja-Ruestung
    // statt braunem Leder, s. public/portraits/akali.jpg) unveraendert von der ersten Runde.
    // Gesichtsmaske bleibt ohne Requisiten-Slot — die einzige verbleibende, einzeln benennbare
    // Luecke (Klingenform gerade statt gebogen zaehlt nicht separat, s.o.).
    "Akali":              {deaktiviert:true,kopf:"human",haut:"light",ruest:"leder_frau",ruestTon:"dunkel",haar:"haar_lang",haarTon:"black",waffe:"schwert",zweitwaffe:true,geschlecht:"w"},
    // Sprite-Fit-Nachlieferung Batch B (16.10.): Portrait zeigt eine nackte, schlanke
    // Grey-Alien-Laeuferin (s. public/portraits/nahli-ke.jpg) — kein Stoff/keine Ruestung
    // am Koerper, nur die Alien-Silhouette selbst. ruest:"leder_frau" malte bislang einen
    // braunen, kastenfoermigen Brustharnisch darueber ("erdig/ruestungsartig" laut
    // Sprite-Fit-Bewertung) und verdeckte genau die schlanke Silhouette, die den Kopf schon
    // ausgezeichnet trifft. ruest ENTFERNT: der nackte Koerper in "lavender" (passende
    // graublaue Alien-Hautrampe) bleibt sichtbar, dasselbe Muster wie bei Nhyra-Vel
    // (ebenfalls ein unbekleideter Alien-Koerper, kein ruest-Feld).
    "Nahli-Ke":{vollbild:"dp_nahli-ke"},
    // Bild (public/portraits/gralakar.jpg): ein schwebender Sensenmann/Wraith aus zerfetzten
    // schwarzen Stoffbahnen, ROT GLUEHENDE Augen, sichtbarer rot glimmender Rippenkaefig,
    // skelettartige Klauenhaende, Friedhof im Hintergrund — kein Bezug zur froehlichen
    // Abenteurerin, mit der er bislang byte-identisch war (Babuschinka/Bana/Dr Ironmind, s.
    // sprite-fit-ergebnisse.md), war entsprechend der ★-Anker fuer 1 Stern. Jetzt derselbe
    // Skelett-Baustein wie Burster/Threnox (kopf:"skeleton",koerper:"skelett") statt des
    // Menschen-mit-Kapuze-Bauplans, dazu geist:true (Alpha-Absenkung, s. Kommentar bei Erna
    // Wellenlaut oben) fuer die schwebend-durchscheinende Erscheinung UND effekt:{typ:"voidRot",
    // pos:"koerper"} (rote wabernde Energie, bislang nur bei Nocture/Vorrak) fuer die
    // rot-gluehenden Augen/den Rippenkaefig-Schein — dieselbe Farbfamilie wie im Bild, ohne
    // eine weitere neue Palette anzulegen (04.09., Sprite-Cluster-Runde 1).
    // 16.10., Sprite-Fit 3-Sterne-Batch A: umhang:true NEU ergaenzt (ungefaerbtes
    // Mantel-Blatt, s. Velkin/Jorund/Inefinna) fuer die wallende, zerfetzte Robe aus dem
    // Bildbefund — liefert einen Umhang-Layer statt der bisher ganz fehlenden Robe (geist:
    // true faerbt ihn mit dem Rest der Figur durchscheinend, s. globalAlpha-Kommentar oben).
    // Skelett-Koerper, Transparenz und der rote Energie-Schein (voidRot) trafen die
    // Wraith-Idee bereits. Verbleibende Luecke: die Stofftextur ist ein glatter Mantel
    // statt zerrissener Fetzen/Tendrils — kein Zerreiss-Textur-Layer im Baukasten.
    "Gralakar":           {deaktiviert:true,kopf:"skeleton",koerper:"skelett",geist:true,umhang:true,effekt:{typ:"voidRot",pos:"koerper"}},
    // Bild: aeltere Elfe in smaragd-/jadegruener Seidenrobe, haelt einen Wanderstab,
    // schwimmende Fische um sie herum, florales Haarornament.
    // waffe:"stab" + ruestTon:"tuerkis" (16.10., Sprite-Fit 3-Sterne-Batch B, Chris'
    // Prioritaet "signature Requisiten vor Ton-Korrekturen"): der Wanderstab war die
    // auffaelligste fehlende Requisite, bislang ganz ohne Waffen-Ebene. ruestTon:"tuerkis"
    // (neue Rampe, s. RUEST_TON) faerbt die Robe jetzt jadegruen statt im unbestimmten
    // Standard-Lederton. Die schwimmenden Fische bleiben strukturell unbaubar (kein
    // Tier-Begleiter-/Requisiten-Layer im Baukasten) — die einzige verbleibende, einzeln
    // benennbare Luecke.
    "Lady Yueqin":{vollbild:"dp_lady-yueqin"},
    // Nachlieferung (13.10., Sprite-Fit): Portrait zeigt einen WEISSKOEPFIGEN Adler-Kopf
    // auf humanoidem Koerper im dunklen Anzug mit Schulterpanzer (s.
    // public/portraits/falcon.jpg). Kein Vogel-/Schnabel-Kopf im Baukasten (nur Saeugetier-
    // Koepfe), Wolf bleibt die naechstliegende Raubtier-Silhouette. haut von "fur_grey" auf
    // "fur_white" (existiert als Rampe, s. HAUT) — trifft den WEISSEN Kopf des Adlers
    // deutlich naeher als Grau.
    // Nachlieferung (16.10., Sprite-Fit-Zweistern-Runde A): FUND beim erneuten Pruefen —
    // "fur_white" ist entgegen dem Kommentar oben ("existiert als Rampe, s. HAUT") GAR KEINE
    // gueltige HAUT-Rampe (die vollstaendige Liste, s. const HAUT oben, kennt nur light/green/
    // bright_green/dark_green/blue/olive/brown/fur_grey/fur_brown/lavender/black/amber/pink).
    // faerbe() faellt bei einem unbekannten Ton auf das UNGEFAERBTE Originalbild zurueck (s.
    // Kommentar bei faerbe()) — der 13.10.-Fix war dadurch ein stiller No-Op, der Wolfskopf
    // blieb in seiner dunklen Originalfarbe statt weiss zu werden, was die Sprite-Fit-
    // Bewertung weiterhin zu Recht bemaengelte. Echter Fix: "fur_grey" (existiert, hellstes
    // Rampenende #B8BBBC, ein helles Grauweiss) statt des nicht-existenten "fur_white" — trifft
    // den WEISSEN/hellen Adlerkopf jetzt tatsaechlich an, nicht nur dem Namen nach. kopf bleibt
    // "wolf" (kein Vogel-/Schnabelkopf im Baukasten vorhanden, s. Kommentar unten bei der
    // vollstaendigen Kopf-Liste) — dokumentierte Baukasten-Luecke, keine Einzelfall-Schwaeche.
    "Falcon":             {deaktiviert:true,kopf:"wolf",haut:"fur_grey",ruest:"plate",ruestTon:"dunkel"},
    // Bild: fotorealistische TAUBE mit einer kaputten/verwitterten Ueberwachungskamera ALS
    // KOPF (schwarzes Kameragehaeuse, tropft Fluessigkeit). Der bisherige Bauplan (grauer
    // Alien-Humanoid) hatte damit nichts zu tun — 1-Stern-Fall, s. sprite-fit-bewertung.json.
    // Jetzt vollbild:"taube" (echtes 4-Richtungs-Taubenblatt, s. VOLLBILD/quellen.json) statt
    // eines Humanoiden. b.kamera:true setzt zusaetzlich die Kamera-Requisite auf den Kopf
    // (zeichneKameraKopf, rein prozedural gezeichnet — es gibt kein Kamera-Sprite im
    // Baukasten). Kein Effekt/keine Ruestung: die Taube traegt nur ihre eigene Kamera.
    "Vigil":              {vollbild:"taube",kamera:true},
    // Bild: silberhaarige Mond-/Sternenmagierin in goldener Ruestung, haelt einen langen
    // Stab mit Mondsichel-Verzierung in der rechten Hand.
    // waffe:"stab" (01.09., Waffen-Nachtrag zur Sprite-Galerie-Stichprobe): eindeutig
    // sichtbare Stangenwaffe, bislang ganz ohne Waffen-Ebene.
    // ruestTon:"blau" + effekt:"frost" (16.10., Sprite-Fit 3-Sterne-Batch B): Bildbefund zeigt
    // eine dunkelblaue/navy Robe mit Gold-STICKEREI als Akzent, nicht eine durchgehend
    // goldene Ruestung — "gold" faerbte bisher die gesamte Flaeche, dominante Grundfarbe ist
    // aber Navy-Blau, deshalb auf die neue "blau"-Rampe (RUEST_TON) umgestellt. effekt:frost
    // (hellblau/weiss, schwebend) als Naeherung an das kuehle Mondlicht-Gluehen um sie herum.
    // Die namensgebende Mondsichel-Anhaenger/-Haarschmuck bleibt strukturell unbaubar (kein
    // Schmuck-/Requisiten-Layer im Baukasten) — die einzige verbleibende, einzeln benennbare
    // Luecke.
    "Moonveil":           {deaktiviert:true,kopf:"human",haut:"light",ruest:"plate_frau",hose:"beine_frau",ruestTon:"blau",haar:"haar_lang",haarTon:"platinum",geschlecht:"w",waffe:"stab",effekt:{typ:"frost",pos:"koerper"}},
    "Riley Le Rogue":     {deaktiviert:true,kopf:"human",haut:"light",ruest:"plate_frau",hose:"beine_frau",ruestTon:"bronze",haar:"haar_lang",haarTon:"blonde",waffe:"schwert",geschlecht:"w"},
    // Portrait: dunkle Lederriemen, Beutel und Trophaeen um Torso/Huefte — bislang komplett
    // ohne `ruest` (Bildbefund, Fable-Runde 25.08.), Beine liefen nackt/hautfarben.
    // 13.10., Sprite-Fit-Nachlieferung Batch 2: fluegel:true auf "fledermaus" umgestellt —
    // dasselbe Farb-Vorrecherche-Ergebnis wie bei Raven (s. dort): fluegel_federn rendert
    // IMMER WEISS (keine b.haut-Faerbung), fluegel_fledermaus rendert solide SCHWARZ —
    // fuer die namensgebende schwarze Rabenfarbe ist die Farbe wichtiger als die Flügelform,
    // "fledermaus" behebt sie, "federn" haette sie durch eine neue (weisse) ersetzt. haut:
    // "black" bleibt (korrekt). kapuze bleibt ihre eigene unfaerbbare naturfarbene Ebene
    // (zeichnet mit ton:null, s. Kommentar bei zeichne("kapuze_"+ani)) — bekannte, hier
    // nicht behobene Luecke: die Kapuze kann strukturell nicht auf Schwarz umgefaerbt
    // werden, ohne die zeichne()-Funktion fuer ALLE Kapuzen-Traeger umzubauen, was
    // ausserhalb des Umfangs dieser Nachlieferungsrunde liegt.
    "Whispra":            {deaktiviert:true,kopf:"human",haut:"black",kapuze:true,fluegel:"fledermaus",geschlecht:"w",ruest:"leder_frau",ruestTon:"dunkel"},
    // Bild (25.08.): mooshaftes Waldwesen mit ausgepraegten spitzen Ohren und einem grossen
    // buschigen Farnschwanz — die Silhouette ist eindeutig katzenartig (Ohren+Schwanz), nur
    // aus Laub statt Fell. ohren/schwanz "katze" statt der Echsen-Variante.
    "Puschelix":          {deaktiviert:true,kopf:"wolf",haut:"green",ohren:"katze",schwanz:"katze"},
    // Bild (portraits/rootheart.jpg): riesiger, komplett mit Moos und Rinde bewachsener
    // Ent-Krieger, Moosbart, gluehend gruene Augen, Holzschild und Speer — derselbe
    // "Wald-Riese"-Koerpertyp wie Treantos (s. sprite-fit-ergebnisse.md, "Wald-Riese/
    // Baumwesen"-Muster), nur grimmiger/kriegerischer statt des ruhigeren Baumwächters.
    // 13.10., Sprite-Fit-Nachlieferung Batch 2: kopf:"orc"+haut:"dark_green" (generischer
    // gruener Goblin-Look, kein Baumwesen) auf vollbild:"treant" umgestellt — Regel "keine
    // Asset-Exklusivitaet" (docs/design/sprite-fit-bewertungssystem.md): derselbe Treant-
    // Koerper wie bei Treantos, hier passend, weil beide Charaktere denselben Baumriesen-
    // Look tragen sollen. vollbildFarbe dunkler/moosiger (statt Treantos' unveraendertem
    // Naturton) als sichtbare Unterscheidung zwischen beiden. Schild/Speer bleiben eine
    // Luecke: b.waffe wird im vollbild-Zweig von zeichneSprite nicht gelesen (s. Kommentar
    // bei Treantos/VOLLBILD_SCHLAEGER), und das Blatt hat keinen Schild-Layer.
    "Rootheart":          {vollbild:"treant",vollbildFarbe:"#4f5c3a"},
    // Sprite-Fit-Nachlieferung Batch B (16.10.): Portrait zeigt den arktischen Krieger mit
    // einem langen Speer, keine Kurzklinge (s. public/portraits/vargan.jpg). waffe
    // "schwert"->"stab": die lange gerade Stangenform (t_stab) trifft die Speer-Silhouette
    // deutlich naeher als ein Schwert — kein eigener Speer-Layer im Baukasten (LPC-
    // Generator kennt die Kategorie "polearm" nicht in unserem Bestand, s. public/sprites/
    // baukasten/README.md), t_stab ist die naechstliegende lange Stangenwaffe.
    "Vargan":             {deaktiviert:true,kopf:"human",haut:"light",ruest:"leder",kapuze:true,bart:true,haarTon:"dark_brown",waffe:"stab"},
    // Bild: daemonischer Alien mit einer glimmenden BLASTERPISTOLE in der Rechten und einer
    // Energieklinge in der Linken — beides sichtbar, aber nur eine Waffen-Ebene moeglich
    // (derselbe Kompromiss wie bei Draco/Mavras Axt). 24.08.: "pistole" statt "schwert",
    // die Pistole ist die groessere/zentralere Waffe im Bild.
    // Nachlieferung (13.10., Sprite-Fit): Portrait zeigt einen schwarzen bio-mechanischen
    // Alien-Soeldner mit GRUEN leuchtenden Augen (s. public/portraits/harbinger.jpg).
    // haut:"black"+ruestTon:"dunkel" treffen die schwarze Ruestung schon, fluegel:true
    // bleibt die einzige Fluegel-Naeherung (statisches Blatt, nicht umfaerbbar, s. Kommentar
    // bei b.fluegel/Brobot oben). NEU effekt:"gift" (gruen wabernd, bereits bei Bloater
    // fuer gruenen Biolumineszenz-Schein verwendet, s. EFFEKT_ARTEN) fuer die gruen
    // leuchtenden Augen/den bedrohlichen Bio-Schein — bislang kein Effekt gesetzt.
    // Nachlieferung (16.10., Sprite-Fit-Zweistern-Runde A): Sprite-Fit-Bewertung bemaengelte
    // einen "kleinen braunen Fledermaus-Imp" statt eines bedrohlichen Alien-Soeldners (s.
    // public/portraits/harbinger.jpg: breitschultriger dunkler bio-mechanischer Panzer, gruen
    // leuchtende Augen, Pistole + leuchtend blaue Energieklinge). FUND: haut "black" (Rampe
    // #000000->#7F4C31, s. const HAUT oben) endet am hellen Ende in einem warmen BRAUNTON, nicht
    // in Schwarz/Grau — genau dieser helle Braun-Abschluss faerbt die Glanzlichter am Alien-Kopf
    // und erzeugt den "brauner Imp"-Eindruck. "fur_grey" (Rampe bis #B8BBBC, neutrales Grauweiss
    // ohne Braunstich) trifft eine dunkle bio-mechanische Panzerung naeher. effekt von pos
    // "koerper" auf "kopf" verschoben, damit der gruene "gift"-Schimmer (s. EFFEKT_ARTEN) sich
    // auf die gruen leuchtenden Augen konzentriert statt sich ueber die ganze Silhouette zu
    // verteilen. skala:1.1 fuer die im Bild breitere, bedrohlichere Statur. Die zweite Waffe
    // (Energieklinge) bleibt unrepresentiert — ein b.waffe-Feld kennt nur eine Waffe, keine
    // zweite Nahkampfwaffe gleichzeitig zur Feuerwaffe, dokumentierte Luecke.
    "Harbinger":          {deaktiviert:true,kopf:"alien",haut:"fur_grey",ruest:"plate",ruestTon:"dunkel",fluegel:true,waffe:"pistole",effekt:{typ:"gift",pos:"kopf"},skala:1.1},
    // War byte-identisch mit Babuschinka/Dr Ironmind/Gralakar (s. sprite-fit-ergebnisse.md);
    // von den vieren ist Bana die einzige, deren Bild (gelbe Kapuzen-Streetwear) zum
    // gemeinsamen Kapuzen-Bauplan ueberhaupt passt (bereits ★★★, s. sprite-fit-bewertung.json)
    // — bewusst UNVERAENDERT gelassen, die drei anderen wurden stattdessen auf eigene Rezepte
    // umgestellt (04.09., Sprite-Cluster-Runde 1).
    // 16.10., Sprite-Fit 3-Sterne-Batch A (gegengeprueft, keine Aenderung): b.kapuze ist
    // laut Kommentar bei zeichne("kapuze_"+ani) eine FESTE, UNGEFAERBTE Ebene (zeichnet mit
    // ton:null) — eine gelbe Kapuzenfarbe ist damit strukturell nicht erreichbar, nicht nur
    // unversucht (bestaetigt am Code, nicht vermutet). Moderne Streetwear/Jeans-Textur hat
    // ebenfalls keinen Slot. Zwei unabhaengige, strukturell blockierte Luecken — bleibt bei
    // 3 Sternen.
    "Bana":               {deaktiviert:true,kopf:"human",haut:"light",kapuze:true,ruest:"leder_frau",geschlecht:"w"},
    // Portrait: um die Huefte gewickeltes Tuch mit Seil (Bildbefund, Fable-Runde 25.08.) —
    // "leder" ist der naechstliegende Ersatz im Baukasten (kein Stoff/Robe-Blatt vorhanden,
    // derselbe Rueckgriff wie bei anderen Roben-Charakteren in dieser Tabelle). Bislang ganz
    // ohne `ruest`, Beine liefen nackt/hautfarben.
    // 13.10., Sprite-Fit-Nachlieferung Batch 2: haut "blue" auf "fur_grey" umgestellt —
    // kein Hai-Kopf im Baukasten (kopf:"wolf" bleibt die naechstliegende Kaniden-
    // Naeherung), aber das grau der Haihaut trifft den Bildbefund sichtbar naeher als Blau.
    "Reefstrike":         {deaktiviert:true,kopf:"wolf",haut:"fur_grey",ruest:"leder"},
    "Taryn":              {deaktiviert:true,kopf:"human",haut:"light",kapuze:true,ruest:"leder_frau",waffe:"schwert",geschlecht:"w",ruestTon:"dunkel"},
    // Nachlieferung (13.10., Sprite-Fit): Portrait zeigt einen Wald-Koloss aus Laub-
    // Ruestung/Blaettern mit glimmendem Tuerkis-Kristall im Brustkorb, grossem Blatt-Schild,
    // wurzelartigen Beinen (s. public/portraits/cyrn.jpg) — exakt das vom Dokument benannte
    // "Wald-Riese"-Muster (gruener Orc-Kopf statt Baumwesen, s. sprite-fit-ergebnisse.md
    // Abschnitt "Auffaelligstes Teilmuster"). vollbild:"treant" (dasselbe Blatt wie
    // Treantos, KEINE Asset-Exklusivitaet, s. Grundsatz oben) statt Orc-Kopf+Lederruestung
    // — echte Baumwesen-Silhouette (Laubkrone, Holzstamm-Koerper) statt eines gruenhaeutigen
    // Humanoiden. effekt:"frost" (helles Eisblau, s. EFFEKT_ARTEN) als Naeherung an den
    // gluehenden Tuerkis-Kristall im Brustkorb.
    "Cyrn":               {vollbild:"treant",effekt:{typ:"frost",pos:"koerper"}},
    // Chris' Fund: ein Tauren-Kopf ("kopf_minotaur_walk.png") lag im Baukasten, war nur
    // nie eingebettet — jetzt nachgeholt statt der Ork-mit-Hoernern-Naeherung.
    // Portrait: gruene Cargo-Hose, Gurt, Sanitaeter-Ausruestung (Bildbefund, Fable-Runde
    // 25.08.) — "leder" ist die naechstliegende Stoff-/Materialrampe im Baukasten (kein
    // Gruenton verfuegbar). Bislang ganz ohne `ruest`, Beine liefen nackt/hautfarben.
    // War byte-identisch mit Ironhoof (s. sprite-fit-ergebnisse.md, "gehoernter Kopf"-Cluster)
    // — Medibull ist der zweibeinige Stier-Sanitaeter, fuer den dieser Bauplan strukturell
    // stimmt (anders als Ironhoof, ein Zentaur, s. dortiger Kommentar). Bewusst UNVERAENDERT
    // gelassen, nur Ironhoof bekam ein eigenes Rezept (04.09., Sprite-Cluster-Runde 1).
    // 13.10., Sprite-Fit-Nachlieferung Batch 2: haut "fur_brown" (dunkel/muted mit
    // rotstichigen Glanzlichtern) auf "brown" umgestellt — kraeftiger, waermerer Braunton
    // trifft das satte Fell im Portrait naeher; kopf:"minotaur" selbst (Hoerner inklusive)
    // bleibt unveraendert die naechstliegende Annaeherung, auch wenn die Seitenansicht des
    // Blatts eher "Reh" als "massiger Stier" liest (keine bessere Kopf-Alternative im
    // Baukasten verfuegbar, s. Score-Begruendung). Sanitaeter-Ausruestung (Rotes-Kreuz-
    // Armbinde, Verbandtasche, Stethoskop) bleibt eine dokumentierte Luecke — kein
    // passendes Requisiten-Layer im Baukasten. Nachgeprueft (16.10., Minotaurus/Zentaur-
    // Cluster-Runde): kopf_wartotaur (die einzige zweite gehoernte/tierische Kopf-Alternative)
    // wirkt wolfs-/daemonenartig (Reisszaehne, Spitzohren) statt bovin — keine Verbesserung
    // gegenueber kopf_minotaur. "binde" liegt zwar als PNG im Baukasten, ist aber in keinem
    // b.<feld>-Zweig der Zeichenfunktion verdrahtet (kein Requisiten-Layer, s. Baukasten-
    // README) — ein Einbau wuerde neue Engine-Logik brauchen, die dieser Auftrag ausdruecklich
    // ausschliesst (nur Rekombination vorhandener Felder). hose:"beine" wurde geprueft und
    // verworfen: das Blatt ist eine graue METALL-Beinschiene (Ritter-Look), keine Stoffhose —
    // mit Medibulls Sanitaeter-Cargohose hat sie nichts gemein, haette den Treffer eher
    // verschlechtert. Einzige vertretbare Feinkorrektur: ruestTon:"dunkel" statt der
    // unveraenderten "leder"-Grundfarbe — ein gedecktes Grau-Schwarz statt warmes Lederbraun,
    // naeher an einer taktischen Sanitaeter-Weste als an zivilem Leder (dieselbe Ramp, die
    // z.B. bei Steel Sinister/Node fuer "Ausruestung statt Schmuck" steht). Die Stier-Sanitaeter-
    // KATEGORIE selbst stimmt unveraendert (zweibeiniger Bauplan ist fuer dieses Bild korrekt,
    // s. Kommentar oben) — nur die Requisiten (Kreuz/Stethoskop/Tasche) und die Kopf-Silhouette
    // bleiben strukturelle Luecken, kein Einzelfehler mehr auf einer Korrektur zu buendeln.
    "Medibull":           {deaktiviert:true,kopf:"minotaur",haut:"brown",ruest:"leder",ruestTon:"dunkel"},
    // Nachlieferung (16.10., Sprite-Fit-Zweistern-Runde A): Portrait zeigt ein kleines
    // Maedchen in dunkelblauem Kleid, ueber dem ein riesiger, bleicher, rissiger Puppenkopf
    // mit tropfenden dunklen Augen schwebt (s. public/portraits/lys-puppenkopf.jpg). Genau
    // das namensgebende, komplett praegende Merkmal fehlte bisher komplett (gewoehnlicher
    // menschlicher Kopf) — strukturelle Grenze wie im Auftrag vermerkt: kein Sprite im
    // Baukasten zeigt einen uebergrossen Puppenkopf. puppenkopf:true (zeichnePuppenKopf, s.
    // Kommentar dort) ERSETZT den Kopf prozedural, nach demselben Muster wie Byrnjas
    // kuchenkopf. ruestTon "violett" NEU (kuehler Blau-Violett-Ton, s. RUEST_TON) statt des
    // Standard-Lederbrauns, naeher am dunkelblauen Kleid als unveraendertes Leder.
    "Lys Puppenkopf":     {deaktiviert:true,kopf:"human",haut:"light",ruest:"leder_frau",haar:"haar_lang",haarTon:"dark_brown",geschlecht:"w",ruestTon:"violett",puppenkopf:true},
    // Sprite-Fit-Nachlieferung Batch B (16.10.), geprueft und UNVERAENDERT gelassen: Portrait
    // zeigt eine Augenbinde und zwei gefuehrte Dolche (s. public/portraits/phantomblade.jpg).
    // waffe:"schwert" ist bereits die im Projekt etablierte Naeherung fuer Dolche (kein
    // eigener Dolch-Layer im Baukasten, s. selbe Begruendung bei Jihanna/Lilly oben).
    // Augenbinde: kein Requisiten-Slot fuer eine schmale Stirn-/Augenbande — kapuze/helm
    // sind beides vollflaechige Kopfbedeckungen, die das (laut Bewertung bereits gut
    // treffende) weisse Haar komplett verdecken wuerden, also eine Verschlechterung statt
    // einer Verbesserung. Keine punktuelle Korrektur verfuegbar, hier dokumentiert.
    "Phantomblade":       {deaktiviert:true,kopf:"human",haut:"light",ruest:"plate_frau",hose:"beine_frau",ruestTon:"dunkel",waffe:"schwert",haar:"haar_mop",haarTon:"white",geschlecht:"w"},
    // 16.10., Sprite-Fit 3-Sterne-Batch C: geist:true ergaenzt (ctx.globalAlpha=0.6, s.
    // Kommentar bei b.geist in zeichneSprite) — Portrait zeigt eine halbdurchsichtige
    // GEISTER-Sekretaerin mit sichtbaren Nebel-/Wirbel-Schlieren um den Koerper; die
    // bestehende dunkle Kleidung/weisses Haar bleiben unveraendert richtig, nur die
    // Transparenz fehlte bisher komplett (die Figur stand voll deckend da). Das Dokument
    // in ihrer Hand bleibt die dokumentierte, unbaubare Luecke (kein Requisiten-Slot fuer
    // ein Blatt Papier).
    "Verla Compliance":   {deaktiviert:true,kopf:"human",haut:"light",ruest:"leder_frau",haar:"haar_lang",haarTon:"white",geschlecht:"w",ruestTon:"dunkel",geist:true},
    // Nachlieferung (13.10., Sprite-Fit): Portrait zeigt eine Wikinger-Kriegerin mit
    // KRIEGSAXT (nicht Schwert), Pelzumhang, weissem Wolfsbegleiter, Schneelandschaft (s.
    // public/portraits/brunhilde.jpg). waffe von "schwert" auf "axt" — trifft die im Bild
    // eindeutig sichtbare Axt, bislang das falsche Waffenbild. UNVOLLSTAENDIGE NAEHERUNG:
    // kein Pelzumhang-Layer und kein Begleiter-/Haustier-Slot im Baukasten (beide bleiben
    // offen, kein Requisiten-Aequivalent vorhanden).
    // Nachlieferung (16.10., Sprite-Fit-Zweistern-Runde A): Sprite-Fit-Bewertung bemaengelte
    // eine "gewoehnliche Dorfbewohnerin" statt einer winterlichen Wikinger-Kriegerin (s.
    // public/portraits/brunhilde.jpg: weisser Pelzumhang/-kapuze, Lederruestung mit bronzenen
    // Rundbeschlaegen, Kriegsaxt, weisser Wolfsbegleiter, Schneelandschaft). waffe "axt" war
    // bereits korrekt gesetzt (s. unten, Kriegsaxt). NEU: kapuze:true als Naeherung an den
    // Pelzumhang/die Pelzkapuze (keine eigene Pelz-Ebene im Baukasten — kapuze ist die
    // naechstliegende Kopfbedeckungs-Ebene), ruestTon "bronze" fuer die bronzenen Rundbeschlaege/
    // Medaillons auf der Lederruestung (statt natuerlichem Lederbraun), haarTon von "sandy" auf
    // "white" (helles Silberblond statt sandfarben, naeher am Portrait) und
    // effekt:{typ:"frost",pos:"koerper"} fuer die eisig-winterliche Umgebung (hellblaue
    // schwebende Kristalle, s. EFFEKT_ARTEN.frost). Der weisse Wolfsbegleiter bleibt
    // unrepresentiert — kein Begleittier-System im Baukasten, dokumentierte Luecke.
    "Brunhilde":          {deaktiviert:true,kopf:"human",haut:"light",ruest:"leder_frau",kapuze:true,haar:"haar_lang",haarTon:"white",geschlecht:"w",waffe:"axt",ruestTon:"bronze",effekt:{typ:"frost",pos:"koerper"}},
    // 26.08., NEU: kopf:"skeleton" sass bislang auf dem normalen Menschenkoerper, dazu
    // haut:"olive" — ein Skelett hat keinen Hautton, den olive faerbte da nichts sinnvoll um.
    // Jetzt koerper:"skelett" (koerper_skelett_*, s. quellen.json) fuer einen durchgehenden
    // Knochenkoerper statt Kopf+Menschenleib.
    // Waffen-Check (26.08.): OHNE `waffe` gelassen. Kein Bildbefund dokumentiert. className
    // "Charger" waere fuer sich ein Nahkampf-Indiz (s. Knochenrichter/Vargan/Tartarus/Cyrn),
    // aber die Subclass "Beast" zieht in die Gegenrichtung — ein Bestien-Nahkaempfer kaempft
    // typischerweise mit Klauen/Biss statt einer gefuehrten Waffe, nicht mit Schwert/Axt. Bei
    // diesem Widerspruch ohne Bild lieber unbewaffnet als raten. Bleibt bewusst unbewaffnet:
    // die "Klauen" unten sind Koerperteil, keine gefuehrte Waffe.
    // Bild-Fund (04.09., Sprite-Cluster-Runde 1): public/portraits/burster.jpg zeigt einen
    // haeutungslosen, blutig-roten Muskelkoloss mit Totenschaedel-Gesicht UND riesigen
    // klingenartigen Knochenkrallen an beiden Armen — der bisherige Skelett-Bauplan
    // (koerper:"skelett", knochenweiss) war byte-identisch mit Threnox (s.
    // sprite-fit-ergebnisse.md), passt aber nur zu Threnox' Geistergestalt, nicht zu Bursters
    // rohem Fleisch/Blut-Look. Koerper jetzt "zombie" statt "skelett" (verwesende/rohe statt
    // blankgeknocherte Optik, naeher an "blutig-rot" als reines Bein-Weiss), dazu
    // gluehenderRiss:true fuer die aufgerissene, adrig-rote Wund-/Muskeltextur und skala:1.15
    // fuer die hulkartige, geduckt-aggressive Statur aus dem Bild. Die riesigen Klingenkrallen
    // selbst bleiben unbebaut (kein Requisiten-Layer im Baukasten dafuer) — dokumentierte
    // Luecke, kein Blocker (Grundsatz "eine unvollstaendige Naeherung schlaegt keinen Fix").
    // 16.10., Sprite-Fit 3-Sterne-Batch A: ERST haut:"rot" probiert (neue HAUT-Rampe, s.
    // oben) fuer die "durchgehend blutrote" Faerbung aus dem Bildbefund — per renderProbe
    // NACHGEMESSEN WIRKUNGSLOS: sowohl kopf:"zombie" als auch koerper:"zombie" haben ihre
    // eigene feste Palette im Blatt selbst und werden deshalb mit ton:null bzw. ohne
    // Rampentreffer gezeichnet (s. Kommentar bei quellRampe()/koerperKey oben: "ein
    // Knochenschaedel hat keinen Hautton, den man tauschen koennte" — gilt fuer Zombie
    // genauso wie fuer Skelett). b.haut aendert an einer Zombie-Figur sichtbar NICHTS,
    // bestaetigt am Rendering, nicht nur vermutet — deshalb wieder entfernt, kein totes
    // Feld im Rezept. Verbleibende Luecken bleiben damit ZWEI, nicht eine: die durchgehend
    // blutrote Faerbung ist strukturell unerreichbar (keine recolorbare Zombie-Palette),
    // und klingenartige Knochenkrallen haben keinen Requisiten-Slot.
    "Burster":            {deaktiviert:true,kopf:"zombie",koerper:"zombie",skala:1.15,gluehenderRiss:true},
    // 26.08., NEU: kein eigener Bildbefund fuer diese Karte, aber ein eindeutiger
    // Rassen-Fund (s. public/sprites/baukasten/quellen.json, "kopf_wolf_frau"): der Baukasten
    // hatte fuer die Rasse Animal/Wolf bislang NUR den maennlichen Kopf — jede weibliche
    // Figur (geschlecht:"w") lief mit einem maennlichen Wolfskopf. kopf:"wolf_frau" jetzt
    // statt "wolf".
    // Waffen-Check (26.08.): OHNE `waffe` gelassen. Kein Bildbefund dokumentiert (nicht in
    // subclass-archetypes.ts), className "Hero" ist kein Praezedenzfall fuer eine bestimmte
    // Waffengattung, und die Subclasses Guardian/Trickster/Maniac zeigen in keine klare
    // Richtung (Guardian eher defensiv/unbewaffnet). Ohne Bild oder eindeutige Klasse waere
    // eine Waffenwahl reines Raten.
    // Nachlieferung (13.10., Sprite-Fit): Portrait zeigt einen rosa Plueschbaeren mit
    // blauer Fliege, haelt eine schwarze Bratpfanne (s.
    // public/portraits/bearington.jpg). haut von "lavender" (blass Blau-Violett) auf "pink"
    // (neue Rampe, s. HAUT oben) — trifft das rosa Fell direkt statt nur entfernt.
    // kopf:"wolf_frau" bleibt die naechstliegende Vierbeiner-Schnauzen-Silhouette (kein
    // Baeren-Kopf im Baukasten). UNVOLLSTAENDIGE NAEHERUNG: keine Fliegen-/Pfannen-
    // Requisite (kein Slot dafuer).
    "Bearington":         {deaktiviert:true,kopf:"wolf_frau",haut:"pink",geschlecht:"w"},
    // Sprite-Fit-Nachlieferung Batch B (16.10.): Portrait zeigt die Bluetenkoenigin mit
    // einem langen goldenen Zepter/Dreizack in der Hand, kein kurzes Schwert (s.
    // public/portraits/sweet-dreams.jpg). waffe "schwert"->"stab": die lange Stangenform
    // (t_stab) trifft die Silhouette eines Zepters/Dreizacks sichtbar naeher als eine
    // Kurzklinge — kein echter Dreizack-Layer im Baukasten, aber die naechstliegende
    // Form. Violetter Farbakzent im Gewand bleibt eine UNVOLLSTAENDIGE NAEHERUNG: ruestTon
    // faerbt die GESAMTE Ruestung einheitlich, "gold" (Metallteile im Bild korrekt) und ein
    // zweiter violetter Stoffakzent sind nicht gleichzeitig darstellbar, kein zweiter
    // Faerbe-Kanal fuer "ruest" vorhanden.
    "Sweet Dreams":       {deaktiviert:true,kopf:"human",haut:"light",ruest:"plate_frau",hose:"beine_frau",ruestTon:"gold",krone:true,haar:"haar_lang",haarTon:"black",waffe:"stab",geschlecht:"w"},
    // Bild: aeltere Elfen-Weise im Meditationssitz, haelt zwei leuchtende Magie-Orbs
    // (blau/orange) in den erhobenen Haenden, Spitzohren bereits vorhanden (ohren:true).
    // effekt:"arkan" (16.10., Sprite-Fit 3-Sterne-Batch B, Chris' Prioritaet "signature
    // Requisiten vor Ton-Korrekturen"): naechstliegende Mehrfarb-Palette (lila/pink/gold) fuer
    // die zwei schwebenden Magie-Orbs. UNVOLLSTAENDIGE NAEHERUNG: effekt kennt nur EINEN
    // Partikel-Satz je Figur, zwei getrennte Orbs in Blau UND Orange gleichzeitig sind nicht
    // darstellbar — die einzige verbleibende, einzeln benennbare Luecke.
    "Issyria":            {deaktiviert:true,kopf:"human",haut:"light",ohren:true,ruest:"plate_frau",hose:"beine_frau",haar:"haar_lang",haarTon:"white",geschlecht:"w",ruestTon:"dunkel",effekt:{typ:"arkan",pos:"koerper"}},
    // Sprite-Fit-Nachlieferung Batch B (16.10.): Portrait zeigt ein kosmisches Wesen mit
    // Sternenglühen/Nebel-Textur auf der ganzen Haut, kein einfarbiger Koerper (s.
    // public/portraits/nhyra-vel.jpg). effekt "arkan" (lila-rosa-gold, Modus "funkelnd" —
    // laut EFFEKT_ARTEN explizit fuer einen Sternenhimmel-/Sternzeichen-Look entworfen,
    // s. Starflame-Kommentar dort) ist von den fuenf Effektfarben die einzige im
    // "funkelnden" statt schwebenden/wabernden Bewegungsmuster — passt zum "funkelnden
    // Sternenmuster" besser als frost (schwebend, aber kuehles Blau/Weiss statt
    // Lila/Pink/Gold). UNVOLLSTAENDIGE NAEHERUNG, dokumentiert: keine der Effektfarben ist
    // echtes Sternenhimmel-Blau/Weiss (Portrait), arkan liegt naeher an Lila/Pink/Gold.
    "Nhyra-Vel":          {deaktiviert:true,kopf:"alien",haut:"blue",geschlecht:"w",effekt:{typ:"arkan",pos:"koerper"}},
    // Bild: gruene Schleim-/Moorkreatur, tropfend-nasse Textur ueber den ganzen Koerper,
    // leuchtend gelbgruener Kern mitten in der Brust.
    // effekt:"gift" (16.10., Sprite-Fit 3-Sterne-Batch B): einzige echte Gruen-Palette in
    // EFFEKT_ARTEN, trifft den leuchtenden Brustkern als Naeherung. Die tropfend-schleimige
    // Oberflaechentextur bleibt strukturell unbaubar (kein Textur-/Tropf-Layer im Baukasten)
    // — die einzige verbleibende, einzeln benennbare Luecke.
    "Gronkslime":         {deaktiviert:true,kopf:"orc",haut:"dark_green",hoerner:true,effekt:{typ:"gift",pos:"koerper"}},
    "Wingless":           {deaktiviert:true,kopf:"human",haut:"light",ruest:"plate_frau",hose:"beine_frau",ruestTon:"dunkel",haar:"haar_lang",haarTon:"white",geschlecht:"w"},
    // 13.10., Sprite-Fit-Nachlieferung Batch 2: fluegel:true (alter starrer z_fluegel-
    // Fremdkoerper) auf fluegel:"fledermaus" umgestellt — echte animierte Lederschwingen
    // statt des generischen Blatts, naeher am Succubus-/Daemon-Look des Portraits. "amber"
    // bleibt die naechstliegende Hautfarbe (kein echtes Teufelsrot im Baukasten, s. HAUT-
    // Palette im Datei-Header).
    // GEPRUEFT, KEIN WEITERER CODE-AENDERUNGSBEDARF (16.10., Sprite-Fit 3-Sterne-Batch B):
    // Hoerner, Spitzohren, Fledermausfluegel (13.10. umgestellt) und die amber-Hautnaeherung
    // treffen den Daemon-/Succubus-Look bereits. Die Gitarre — sein zentrales, namensgebendes
    // Requisit — fehlt komplett und bleibt strukturell unbaubar: kein Instrumenten-/
    // Requisiten-Layer im Baukasten, der waffe-Slot kennt nur Schwert/Axt/Stab/Zweihaender/
    // Bogen, keines davon liest sich als Instrument. Einzeln benennbare Einzel-Luecke, aber
    // das wichtigste charakterpraegende Merkmal — deshalb trotz nur EINER Luecke bewusst bei
    // 3 statt 4 Sternen belassen (Chris' Prioritaet: signature Requisiten wiegen schwerer als
    // generische Ton-/Farbkorrekturen).
    "Hellvoice":          {deaktiviert:true,kopf:"human",haut:"amber",hoerner:true,ohren:true,ruest:"leder",fluegel:"fledermaus",haar:"haar_lang",haarTon:"black"},
    // 13.10., Sprite-Fit-Nachlieferung Batch 2: byte-identisch mit Myrkos (s. Dopplungs-
    // Befund in sprite-fit-ergebnisse.md) — Regel "keine Asset-Exklusivitaet" erlaubt die
    // Wiederverwendung von kopf/kapuze/leder grundsaetzlich, ABER die beiden Portraits
    // zeigen unterschiedliche Konzepte, deshalb hier eine sichtbare Ergaenzung statt
    // reiner Dopplung: effekt "frost" (hellblau/weiss) als Annaeherung an den tuerkis
    // gluehenden Runenkreis in den Haenden (keine der fuenf Effektfarben ist echtes
    // Tuerkis, frost kommt dem am naechsten). waffe:"schwert" (Schwert an der Huefte im
    // Bild) blieb unveraendert korrekt.
    // 16.10., Sprite-2-Stern-Batch B: ruestTon:"blau" ergaenzt (neue Rampe, s. RUEST_TON oben)
    // — trifft die dunkelblaue Robe aus dem Portrait (public/portraits/orichalcos.jpg) deutlich
    // naeher als der vorherige unbestimmte Standard-Lederton. Goldene Vogel-Maske und rote
    // Schaerpe bleiben die dokumentierte, strukturell unbaubare Luecke: kein Masken-Layer und
    // keine zweite, separat einfaerbbare Stoff-Ebene fuer eine Schaerpe im Baukasten.
    "Orichalcos":         {deaktiviert:true,kopf:"human",haut:"light",ruest:"leder",ruestTon:"blau",kapuze:true,waffe:"schwert",effekt:{typ:"frost",pos:"koerper"}},
    // 16.10., Sprite-Fit 3-Sterne-Batch C: fluegel von true (generisch, braunes Fremdbild)
    // auf "federn" umgestellt — Portrait zeigt grosse WEISSE Engels-/Walkueren-Schwingen,
    // "federn" rendert solide WEISS (s. Kommentar bei b.fluegel==="federn"/"fledermaus"),
    // trifft das direkt, "fledermaus" (schwarz) waere falsch. waffe von "schwert" auf
    // "axt" umgestellt — Portrait zeigt eindeutig eine zweischneidige Streitaxt, kein
    // Schwert. ruestTon "dunkel" neu ergaenzt — Portrait zeigt dunkle, fast schwarze
    // Plattenruestung, "plate_frau" ohne Ton war bisher naturhell/stahlfarben. Die Axt
    // selbst ist (Stand 16.10., separater Engine-Fix in Arbeit) im Ruhe-/Idle-Frame des
    // renderProbe()-Vorschaubilds noch nicht sichtbar — Nahkampfwaffen zeichnen nur im
    // Schlag-Frame (ani==="slash"), kein Rezeptfehler, s. Chris' Hinweis/Koordinator-
    // Nachricht 16.10.
    "Sunny":              {deaktiviert:true,kopf:"human",haut:"light",ruest:"plate_frau",ruestTon:"dunkel",hose:"beine_frau",waffe:"axt",fluegel:"federn",haar:"haar_lang",haarTon:"blonde",geschlecht:"w"},
    // Bild (25.08.): ein mechanischer Panther, spitze Katzenohren und ein langer geschwungener
    // Schwanz klar im Kartenbild. ohren/schwanz "katze" statt der Echsen-Variante.
    // Nachlieferung (13.10., Sprite-Fit): Portrait zeigt einen robotischen Cyberpunk-Panther
    // mit violett-blau leuchtenden Fugen/Kabeln vor Neon-Skyline (s.
    // public/portraits/ciacia.jpg). ruestTon von "dunkel" (grau) auf "violett" (neue Rampe,
    // s. oben/Brobot) — naehert den violetten Metallton an. effekt:"arkan" (lila-rosa-gold
    // funkelnd, s. EFFEKT_ARTEN) ergaenzt fuer die leuchtenden Kabel/Fugen-Akzente.
    // 16.10., Sprite-Fit 3-Sterne-Batch A: Portrait zeigt einen BRONZE-/GOLDFARBENEN
    // Robotor-Panther mit TUERKIS-BLAUEN Glueh-Fugen, nicht violett (s.
    // public/portraits/ciacia.jpg, Nachpruefung) — ruestTon von "violett" auf "bronze"
    // (bereits vorhandene Rampe, trifft den Metallton deutlich naeher) und effekt-Typ von
    // "arkan" (violett/pink/gold) auf "frost" (hellblau, naeher am tuerkisen Glueh-Akzent)
    // umgestellt. Bleibt strukturell ein zweibeiniger Standard-Humanoid mit Katzenohren/
    // -schwanz statt eines echten vierbeinigen Roboter-Panthers — kein Vierbeiner-Rig im
    // Baukasten (dieselbe Grenze wie bei Brightpaw), bleibt bei 3 Sternen.
    "Ciacia":             {deaktiviert:true,kopf:"wolf",haut:"fur_grey",ruest:"plate_frau",hose:"beine_frau",ruestTon:"bronze",geschlecht:"w",ohren:"katze",schwanz:"katze",effekt:{typ:"frost",pos:"koerper"}},
    // Nachlieferung (16.10., Sprite-Fit-Zweistern-Runde A): Sprite-Fit-Bewertung bemaengelte
    // eine helle statt schwarze Kapuze (s. public/portraits/kento.jpg: durchgehend schwarz
    // maskierter Ninja). FUND: b.kapuze wird in zeichneSprite/der Kader-Ikone OHNE Ton-
    // Argument gezeichnet (zeichne("kapuze_"+ani,64,0,0,null) bzw. setz("kapuze_walk",null))
    // — anders als b.helm (zeichneR(...,b.ruestTon)) wird die Kapuze NIE eingefaerbt und
    // bleibt immer beim hellen Rohton des Blatts, unabhaengig von ruestTon. Das ist eine
    // strukturelle Engine-Luecke (betrifft jede Figur mit kapuze:true), keine fuer Kento
    // behebbare Ein-Zeilen-Korrektur am Rezept. Naeherung: kapuze gegen helm getauscht —
    // helm_* WIRD ueber ruestTon eingefaerbt und deckt den ganzen Kopf blickdicht ab (passender
    // Ersatz fuer "durchgehend schwarz maskiert" als eine ungefaerbte helle Kapuze). ruestTon
    // "dunkel" bleibt fuer die komplett schwarze Lederruestung+den jetzt ebenfalls schwarzen
    // Kopf.
    "Kento":              {deaktiviert:true,kopf:"human",haut:"light",helm:true,ruest:"leder",waffe:"schwert",ruestTon:"dunkel"},
    // Bild: gefluegelte Lichtgestalt, haelt einen langen goldenen Stab mit rundem
    // Sigill/Halo-Kopf in der rechten Hand.
    // waffe:"stab" (01.09., Waffen-Nachtrag zur Sprite-Galerie-Stichprobe): eindeutig
    // sichtbare Stangenwaffe, bislang ganz ohne Waffen-Ebene.
    // 13.10., Sprite-Fit-Nachlieferung Batch 2: fluegel:true (Fledermaus-Fremdbild) auf
    // "federn" umgestellt — goldweisse Federfluegel statt lederner Daemonenschwingen, exakt
    // der im eigenen Score genannte Fehlpunkt. effekt "heilig" (warmes Gold/Weiss,
    // strahlend) ergaenzt fuer den Erzengel-Heiligenschein/Stab-Symbol-Vibe.
    // Sprite-Fit-Nachlieferung Batch B (16.10.): Portrait zeigt eine gruen-goldene Robe,
    // kein braunes Leder (s. public/portraits/xylaris.jpg). ruestTon "gold" (naechste der
    // drei/vier RUEST_TON-Rampen — kein Gruen-Gold-Mischton vorhanden, s. RUEST_TON oben)
    // holt zumindest den Goldanteil der Robe statt des unveraendert braunen Leders.
    // UNVOLLSTAENDIGE NAEHERUNG, dokumentiert: der Gruenanteil der Robe bleibt offen (nur
    // EINE Ruestungsfarbe gleichzeitig moeglich), ebenso das sichtbare Heiligenschein-
    // Symbol AM STAB — effekt kennt nur pos "kopf"/"koerper", keine Position "waffe"; der
    // bereits gesetzte effekt:"heilig"/"kopf" bleibt der naechstliegende Erzengel-Bezug.
    "Xylaris":            {deaktiviert:true,kopf:"human",haut:"light",haar:"haar_lang",haarTon:"white",fluegel:"federn",ruest:"leder_frau",ruestTon:"gold",geschlecht:"w",waffe:"stab",effekt:{typ:"heilig",pos:"kopf"}},
    // Nachlieferung (13.10., Sprite-Fit): Portrait zeigt einen gruenhaeutigen Steampunk-Ork-
    // Mechaniker mit Schutzbrille auf der Stirn (Ork-Gesicht bleibt sichtbar!), blau
    // leuchtenden Zahnraedern/Anzeigen, Industrie-Werkstatt (s.
    // public/portraits/grizz.jpg). helm:true ENTFERNT — der Helm-Layer ist dasselbe
    // Roboter-Visier-Blatt wie bei Draco/Steel Sinister (s. Kommentar bei Draco) und
    // verdeckte das gruene Ork-Gesicht komplett, obwohl das Bild es klar zeigt (keine
    // Vollhelm-Maske, nur eine hochgeschobene Brille). effekt:"frost" (helles Eisblau, s.
    // EFFEKT_ARTEN) ergaenzt fuer die blau leuchtenden Zahnraeder/Anzeigen.
    // GEPRUEFT, KEIN WEITERER CODE-AENDERUNGSBEDARF (16.10., Sprite-Fit 3-Sterne-Batch B):
    // helm-Entfernung und effekt:frost (vorherige Runde) trafen das sichtbare Ork-Gesicht und
    // die blauen Zahnrad-Lichter bereits. Die zahlreichen Zahnraeder/Rohre, die die gesamte
    // Ruestung im Bild bedecken, und die hochgeschobene Schutzbrille auf der Stirn bleiben
    // strukturell unbaubar (kein Zahnrad-Textur-Layer, keine Brillen-Requisite im Baukasten)
    // — zwei unabhaengige Luecken, deshalb weiterhin 3 statt 4 Sterne.
    "Grizz":              {deaktiviert:true,kopf:"orc",haut:"green",ohren:true,ruest:"plate",ruestTon:"bronze",effekt:{typ:"frost",pos:"koerper"}},
    // Chris' Fund: ein Skelett-Kopf ("kopf_skeleton_walk.png") lag im Baukasten, war nur
    // nie eingebettet — reines Skelett-Motiv (spielt Knochenharfe), jetzt echt statt der
    // menschlichen Naeherung.
    // 26.08., NEU: koerper:"skelett" ergaenzt (koerper_skelett_*, s. quellen.json) — bislang
    // sass der verifizierte Skelett-Kopf auf einem gewoehnlichen Menschenkoerper (haut
    // "fur_grey" faerbte den Kopf ohnehin nicht um). haut gestrichen: reiner Leerlauf.
    // Waffen-Check (26.08.): OHNE `waffe` gelassen. Kein Bildbefund dokumentiert, className
    // "Tank" ist statistisch defensiv ausgelegt (hohe Health/Stamina, kaum Power/Speed) und
    // kein Nahkampf-Praezedenzfall, die Subclasses Apparition/Warlock/Isolated deuten eher
    // auf eine geisterhafte/magische Erscheinung als auf einen Klingenkaempfer.
    // Sprite-Fit-Nachlieferung Batch B (16.10.), geprueft und UNVERAENDERT gelassen: Portrait
    // zeigt die namensgebende Rippenkaefig-Harfe (s. public/portraits/threnox.jpg) — kein
    // Instrumenten-/Requisiten-Layer im Baukasten (waffe kennt nur axt/bogen/stab/schwert/
    // zweihaender/pistole, keines davon liest sich als Harfe; kein genereller "Requisite in
    // der Hand"-Slot wie bei Kamera-/Eimer-/Zwiebelkopf, die alle den KOPF ersetzen, nicht
    // die Haende). Keine punktuelle Korrektur verfuegbar, hier dokumentiert.
    "Threnox":            {deaktiviert:true,kopf:"skeleton",koerper:"skelett"},
    // Skelett-Kopf jetzt echt statt der menschlichen Naeherung (Name sagt es schon).
    // 26.08., NEU: koerper:"skelett" wie bei Threnox — derselbe Menschenkoerper-Fehler unter
    // dem Skelett-Kopf, hier zusaetzlich mit einer Lederruestung (ruest bleibt unangetastet).
    // waffe:"schwert" (26.08., Waffen-Nachtrag): Save-Daten bestaetigen className "Templar" —
    // dieselbe Klasse wie Elyon/Tartarus, beide bereits mit Schwert verdrahtet, also ein
    // etablierter Nahkampf-Praezedenzfall, kein Alleingang. Der Name "Knochenrichter" (Richter
    // ueber die Knochen/Toten) traegt zusaetzlich ein Richtschwert-Motiv, das zur Subclass
    // "Cleric" (richtender Geistlicher ueber die Undead-Subclass) passt — anders als bei
    // Threnox/Burster (Tank/Charger, kein Klassen-Praezedenzfall, deshalb dort unbewaffnet
    // gelassen, s.u.).
    // waffe:"stab"+effekt (16.10., Sprite-Fit 4-Sterne-Batch A): Bildbefund zeigt blau
    // leuchtende Augen UND einen Schaedel-Stab, nicht ein Schwert (s. public/portraits/
    // knochenrichter.jpg). Keine Schaedel-Stab-Ebene im Baukasten; waffe:"stab" (Wanderstab)
    // ist die naechstliegende Stab-Form, naeher dran als das bisherige Schwert — derselbe
    // Austausch wie bei jeder anderen "kein exaktes Requisit"-Naeherung. effekt pos:"kopf"
    // mit der hellblauen frost-Palette (EFFEKT_ARTEN.frost) naehert den blauen Augen-Schein
    // an — kein "Augen"-Primitive fuer kopf-basierte Figuren (zeichneAugen ist an den
    // vollbild-Golem-Kopfpunkt gebunden), ein enger Kopf-Schein ist die naechste verfuegbare
    // Annaeherung. hoehe/streuung EXPLIZIT eng (wie bei Gram, "wirklich dezent, als waeren es
    // seine Haare" — s. Kommentar an effU oben): der DEFAULT [56,34] sitzt deutlich UEBER dem
    // Kopf (wie eine Aura), per renderProbe gegengeprueft wirkte das als ferner Funke statt
    // als Augenschein. [38,28] mit streuung 2 zieht die Partikelwolke eng an die
    // Schaedeloberflaeche, naeher an "leuchtende Augen" als ein hoch schwebender Lichtpunkt.
    "Knochenrichter":     {deaktiviert:true,kopf:"skeleton",koerper:"skelett",ruest:"leder",ruestTon:"dunkel",waffe:"stab",effekt:{typ:"frost",pos:"kopf",streuung:2,hoehe:[38,28]}},
    // 16.10., Minotaurus/Zentaur-Cluster-Runde: waffe "schwert" auf "axt" umgestellt — das
    // Portrait (public/portraits/kora.jpg) zeigt einen schweren, dorn-/klauenbesetzten
    // Kriegshammer/Streitkeulenkopf auf langem Stiel ueber der Schulter getragen; die
    // gebogene Axtklinge (axt_bg/fg, schon bei Ironhoof im Einsatz) trifft die Silhouette
    // "schwere Waffe auf einem Stiel" sichtbar naeher als die duenne Schwertklinge. Kein
    // Hammer-/Keulen-Layer im Baukasten, dieselbe Vertretungslogik wie bei Draco/Mavra
    // (Axt vertritt den Hammer). kopf:"minotaur" bleibt unveraendert (Sonderpalette, s.
    // Kommentar bei Roddox/Medibull oben) — Gesichtsform liest "Reh" statt "Stier", keine
    // bessere Kopf-Alternative verfuegbar (kopf_wartotaur geprueft, wirkt wolfs-/daemonenartig,
    // keine Verbesserung).
    // GEPRUEFT, KEIN WEITERER CODE-AENDERUNGSBEDARF (16.10., Sprite-Fit 3-Sterne-Batch B,
    // Folgerunde nach dem Minotaurus/Zentaur-Cluster vom selben Tag): die Waffenkorrektur auf
    // "axt" traf bereits die auffaelligste Requisite. Zwei UNABHAENGIGE Luecken bleiben offen:
    // die Kopf-Seitenansicht liest eher "Reh" als "massiger Stier" (keine bessere
    // Kopf-Alternative im Baukasten, kopf_wartotaur wirkt wolfs-/daemonenartig), UND die
    // Guertel-/Beutel-Details aus dem Bild haben keine Entsprechung (kein Requisiten-Layer).
    // Zwei getrennte Baustellen, deshalb weiterhin 3 statt 4 Sterne.
    "Kora":               {deaktiviert:true,kopf:"minotaur",haut:"brown",schwanz:true,ruest:"leder_frau",waffe:"axt",geschlecht:"w"},
    // Nachlieferung (13.10., Sprite-Fit): Portrait zeigt einen kauernden Obsidian-/Stein-
    // Koloss mit schweren Ketten und gluehenden Lava-Traenen aus Augen/Mund (s.
    // public/portraits/grieving-colossus.jpg) — exakt dasselbe Motiv wie Lava Golem/Vorrak/
    // Krag'Zul (vollbild:"golem"-Familie), nur in Obsidian-Schwarz statt Lavarot/Eisblau/
    // Void-Violett. vollbildFarbe sehr dunkles Grau-Schwarz (Obsidian) statt Orc-Kopf+
    // schwarzer Haut (Standard-Humanoid hatte keinerlei Stein-/Koloss-Bezug), gluehenderRiss
    // (bereits bei Lava Golem fuer leuchtende Risse verwendet) + effekt:"feuer" am Kopf (s.
    // EFFEKT_ARTEN) fuer die Lava-Traenen aus den Augen. UNVOLLSTAENDIGE NAEHERUNG: keine
    // Ketten-Requisite (kein Ketten-Layer im Baukasten), golem_walk.png zeigt eine
    // aufrechte, nicht kauernde Haltung.
    // Sprite-Fit-Nachlieferung Batch B (16.10.), nachgeprueft: kein Ketten-/Fessel-Asset an
    // irgendeiner Stelle im Repo (find -iname "*kette*"/"*chain*" uebers ganze
    // public/sprites/ ohne Treffer), golem_walk.png bestaetigt nur eine aufrechte Pose
    // (kein kauernder/vierbeiniger Frame im Blatt). Bestaetigt unveraendert strukturell
    // unloesbar ohne neue Zeichenarbeit.
    "Grieving Colossus":  {vollbild:"golem",vollbildFarbe:"#15141a",gluehenderRiss:true,effekt:{typ:"feuer",pos:"kopf",streuung:2,hoehe:[38,28]}},
    // 16.10., Minotaurus/Zentaur-Cluster-Runde: Bild (public/portraits/tartarus.jpg) zeigt
    // einen schwarzen Daemon-Zentauren mit riesigen, nach hinten gebogenen, an den Spitzen
    // gluehenden Hoernern, einer schweren Kriegsaxt und einem im Dunkel liegenden
    // vierbeinigen Unterkoerper vor Vollmond — kein reiner Minotaurus.
    // kopf:"minotaur" auf kopf:"orc" umgestellt: der Minotaurus-Kopf traegt eine Sonderpalette
    // (s. Kommentar bei quellRampe()/faerbe() oben, "minotaur 4") — jeder haut-Wert LAEUFT INS
    // LEERE, der Kopf blieb trotz haut:"black" sichtbar BRAUN (derselbe Fund wie bei Medibull/
    // Roddox). kopf:"orc" dagegen trifft seine eigene Quellrampe zu hohem Prozentsatz (s.
    // Kommentar, "green ... orc 95") und FAERBT sich tatsaechlich um.
    // haut "black" ANGESEHEN UND VERWORFEN (per renderProbe-Sichtprobe, nicht nur angenommen):
    // HAUT.black (die hier, in der animierten Live-Ansicht, tatsaechlich gelesene Rampe — zu
    // unterscheiden von der GROESSEREN B_PAL-Tabelle der separaten Kader-/Figur-Karten-Ansicht,
    // die zusaetzlich ein "fur_black" fuehrt, das es in HAUT schlicht NICHT GIBT) ist eine
    // HAUTTON-Rampe (dunkle MENSCHLICHE Haut-Schattierung), deren hellste Stufen (#7F4C31/
    // #603429) deutlich braun bleiben — exakt der Fund, den Dyrths eigene Bewertung schon
    // nennt ("wirkt wie ein kleiner brauner Imp" trotz haut:"black"). haut "fur_grey"
    // (#0F0F11.."#B8BBBC, reines Kohle-/Anthrazit-Grau ohne jede Braun-Stufe) trifft die im
    // Portrait gezeigte schwarze Farbe per Sichtprobe sichtbar naeher als "black" — Kopf UND
    // Hoerner (die denselben b.haut-Wert bekommen, s. zeichneSprite) liegen jetzt einheitlich
    // dunkelgrau statt braun. Kein reines Schwarz (das fehlt in HAUT komplett), aber die
    // naechstliegende verfuegbare Annaeherung.
    // hoerner:"gebogen" (statt kein hoerner-Flag) ergaenzt die grossen RUECKWAERTS gebogenen
    // Hoerner direkt am Kopf — derselbe Layer wie bei Dyrth/Ironhoof. effekt:"feuer"/"kopf"
    // (s. EFFEKT_ARTEN, bereits bei Draco fuer Hoerner-in-Flammen verwendet) naehert die an
    // den Spitzen gluehenden Hoerner an. waffe "schwert" auf "axt" umgestellt (Portrait zeigt
    // eindeutig eine zweihaendig gefuehrte Kriegsaxt, keine Klinge). schwanz:true als schwache
    // Annaeherung an den vierbeinigen Unterkoerper — derselbe Kompromiss wie bei Ironhoof
    // (s. dortiger Kommentar/sprite-cluster-runde-1.md): ein echter Zentauren-Koerper
    // (vierbeinig) ist im LPC-Baukasten STRUKTURELL NICHT BAUBAR, kein passender Koerpertyp.
    // Das Sprite bleibt deshalb zweibeinig — eine Baukasten-Luecke, keine Einzelfall-Schwaeche,
    // und der Grund, warum dieser Charakter trotz jetzt stimmiger Farbe/Hoerner/Waffe NICHT
    // auf 5 Sterne steigt (dieselbe Kategorie-Grenze wie bei Ironhoof).
    // GEGENGEPRUEFT: `effekt` (neu, vorher gar kein Feld) fliesst wie `waffe` zusaetzlich in
    // actVon()/SHOWCASE_ACT_PUNKTE.bauEffekt (zaubershow:3) — dieselbe rein kosmetische
    // Showcase-Pose-/Kategorie-Anzeige wie beim waffe-Kommentar bei Roddox Harthelm oben, ohne
    // Rueckwirkung auf Runden-/Score-Aufloesung (s. actVon()-Kommentar: "fliesst nirgends dorthin
    // zurueck"). Kein Rezept-Risiko.
    "Tartarus":           {deaktiviert:true,kopf:"orc",haut:"fur_grey",ruest:"plate",ruestTon:"dunkel",hoerner:"gebogen",waffe:"axt",schwanz:true,effekt:{typ:"feuer",pos:"kopf"}},
    // Bild: riesige Baumkreatur (viel groesser als jeder Humanoid im Baukasten), am Arm ein
    // gruen gluehendes rundes Etwas, umringt von winzigen leuchtenden Waldwesen — kein Ork,
    // keine Ruestung. 01.09., Sprite-Galerie-Fund: treant.png (Reemax, CC-BY 3.0, s.
    // public/sprites/pflanze/quellen.json) lag seit 26.08. im Repo, unverdrahtet, exakter
    // Treffer fuer "riesige Baumkreatur". Kein eigener Requisiten-/Stab-Frame im Blatt (nur
    // Gehen/Sterben/Angriff, s. quellen.json) — der gruene Glanz am Arm im Bild bleibt daher
    // ohne Requisiten-Layer; die vollbild-Mechanik kennt ohnehin keinen zusaetzlichen Waffen-
    // Layer ueber einem Fremdbild (b.waffe wird im vollbild-Zweig von zeichneSprite nicht
    // gelesen, s. Kommentar dort). Zeilen-Zuordnung per Sichtcheck verifiziert, s. VOLLBILD.treant.
    "Treantos":           {vollbild:"treant"},
    // 26.08., NEU: dieselbe Korrektur wie bei Burster, nur Zombie statt Skelett —
    // koerper:"zombie" (koerper_zombie_*, s. quellen.json) statt Zombiekopf auf dem normalen
    // Menschenkoerper. haut entfaellt: das Blatt traegt seine eigene Verwesungsfarbe.
    // Waffen-Check (26.08.): OHNE `waffe` gelassen. Kein Bildbefund dokumentiert; der Name
    // "Bloater" (aufgeblaehter Zombie) und die Subclass "Behemoth" beschreiben eine
    // schwerfaellige, aufgedunsene Masse, keinen Klingenkaempfer — className "Warlord" ist
    // zwar kraftbetont, aber kein verlaesslicher Waffen-Indiz gegen dieses Bild.
    //
    // 04.09., Sprite-Fit-Nacharbeit (data/generated/sprite-fit-bewertung.json, 2/5 Sterne,
    // Begruendung woertlich: "Die duenne humanoide Mumienform mit roetlichen Wundflecken hat
    // noch einen Bezug zur verwesenden Zombie-Farbgebung, aber der riesige, leuchtend-orange
    // aufgeblaehte Bauch — das zentrale Merkmal — fehlt komplett, die Statur ist viel zu
    // klein"). Chris' ausdruecklicher Auftrag war ein einzelner Beispiel-Durchlauf, um zu
    // sehen, wie weit sich ein 2-Sterne-Eintrag verbessern laesst.
    //
    // RECHERCHE VOR DER BEHELFSLOESUNG (docs/design/bloater-modell-verbessert.md hat die
    // Details): weder public/sprites/** noch das lokal geklonte Universal-LPC-Spritesheet-
    // Character-Generator-Repo (~/liberatedpixelcup/universal-lpc-spritesheet-character-
    // generator, sheet_definitions/body/body.json) kennen einen "fett/dick/obese/ogre"-
    // Koerpertyp — nur male/muscular/female/pregnant/teen/child, und body_zombie.json
    // speziell nur male/female/teen, keine Groessenvariante. b.vollbild:"golem" (der einzige
    // "massige Koloss" im Baukasten, s. Lava Golem/Krolach oben) wurde per renderProbe-
    // Bildvergleich geprueft und verworfen: er liest sich als blockig-gepanzerter
    // Stein-/Metall-Construct, nicht als aufgedunsene verwesende Masse — er haette genau die
    // "Bezug zur Zombie-Faerbung", die der Bewertungstext dem jetzigen Modell noch zugesteht,
    // gegen eine falsche Materialitaet eingetauscht. Kein echtes Asset trifft das Bild besser
    // als der bisherige Zombie-Koerper — deshalb zwei neue, generische BAU-Flags (Muster
    // fuer spaetere 1-2-Sterne-Korrekturen, s. Bericht):
    //   skala:1.35 (NEU, s. bauSkala oben) — reiner Groessen-Multiplikator UNABHAENGIG von
    //   u.groesse/der Kader-Datei, weil renderProbe ohne echten Kader (genau der Pfad, der
    //   die bewerteten PNGs erzeugt) sonst auf Faktor 1 zurueckfaellt. Kombiniert mit der
    //   ohnehin schon greifenden hoehenKorrektur (misst 04.09. real ~1,106 fuer den duenn
    //   gezeichneten Zombie-Koerper) ergibt das eine gegenueber einem normalen Menschen
    //   deutlich, aber nicht absurd groessere Statur (~1,49x insgesamt).
    //   leuchtenderBauch:true (NEU, s. zeichneLeuchtenderBauch oben) — EIN grosser,
    //   permanent leuchtender orange-roter Kreis mit vier Rissadern ueber der unteren
    //   Koerpermitte, bewusst breiter als die duenne Zombie-Silhouette selbst, fuer genau
    //   das "zentrale, unuebersehbare Merkmal" aus dem Bildbefund.
    //   effekt:{typ:"gift",pos:"kopf"} (NEU, s. EFFEKT_ARTEN.gift oben) — Nice-to-have fuer
    //   den gruenen Giftrauch im Portrait, ausdruecklich NICHT der Hauptbefund laut Auftrag;
    //   `pos:"kopf"` reicht (wabernder gruener Rauch ueber Kopf/Schultern statt eines
    //   dritten neuen Positions-Slots).
    "Bloater":            {deaktiviert:true,kopf:"zombie",koerper:"zombie",skala:1.35,leuchtenderBauch:true,
                           effekt:{typ:"gift",pos:"kopf"}},
    // 16.10., Sprite-Fit 3-Sterne-Batch A: effekt:{typ:"heilig",pos:"kopf"} NEU ergaenzt
    // (EFFEKT_ARTEN.heilig, warmes Gold/Weiss, "strahlend" — dieselbe Palette wie bei
    // Enforcer/Elyon/Cadrael fuer einen Heiligenschein) fuer den Heiligenschein und die
    // leuchtenden Augen aus dem Bildbefund. Verbleibende Luecke: die Lichtkugeln in den
    // ausgestreckten Haenden — kein Hand-Requisiten-Slot im Baukasten.
    "Dawnwhisper":        {deaktiviert:true,kopf:"human",haut:"olive",ruest:"leder_frau",ruestTon:"gold",haar:"haar_lang",haarTon:"black",geschlecht:"w",effekt:{typ:"heilig",pos:"kopf"}},
    // Nachlieferung (13.10., Sprite-Fit): Portrait zeigt einen Krieger, der in eine
    // prunkvolle goldene Plattenruestung gekleidet wird, dazu ein korinthischer Helm mit
    // Federbusch und ein Loewen-Schild (beide als Requisiten DANEBEN, s.
    // public/portraits/caldor.jpg). Recherche-Befund (per Bildvergleich an renderProbe):
    // ruest:"plate" ist bei JEDEM Charakter nur ein schlichtes Brustteil ohne Panzerung an
    // den Armen (Bildbefund, s. Kommentar bei spriteBeine oben, "plate_walk"/"leder_walk"
    // sind reine Bruststuecke) — das ist also KEIN Caldor-spezifischer Fehler, sondern wirkt
    // bei JEDEM nur-ruest:"plate"-Charakter ohne Helm wie eine einfache goldene Weste (s.
    // King Arlen Morgolors identisches Bruststueck, dort durch Krone+Bart kaschiert). NEU
    // helm:true + schild:true (beide bereits bestehende Layer, s. Draco) — helm deckt den
    // kahlen Kopf, schild naehert den Loewen-Schild an (keine Wappen-Textur verfuegbar, aber
    // die Silhouette "Schild in der Hand" trifft den Bildbefund besser als keiner).
    // 16.10., Sprite-Fit 3-Sterne-Batch A (reine Neubewertung, KEINE Rezeptaenderung): helm
    // und schild sind bereits gesetzt — die einzige verbleibende Luecke ist reine
    // Oberflaechen-Dekoration auf bereits korrekten Basisgegenstaenden (Federbusch auf dem
    // Helm, Loewen-Wappen auf dem Schild), ein zusammenhaengendes Thema ("Wappen-/
    // Helmzier"), kein Sammelsurium unabhaengiger Baustellen. Passt auf die 4-Sterne-
    // Definition — hier per Score-folgt-dem-Sprite korrigiert.
    "Caldor":             {deaktiviert:true,kopf:"human",haut:"light",ruest:"plate",ruestTon:"gold",haar:"haar_mop",bart:true,haarTon:"chestnut",waffe:"schwert",helm:true,schild:true},
    // Sprite-Fit-Nachlieferung Batch B (16.10.): Portrait zeigt eine kraeftig tuerkis-
    // gruene Echsenhaut, kein kuehles Grau/Blau (s. public/portraits/skittermind.jpg).
    // haut "blue" (reines, blasses Graublau) -> "green" (satteres Gruen mit sichtbarem
    // Blauanteil in den hellen Stufen, z.B. #39AA4E) liegt von den zwoelf Hauttoenen am
    // naechsten an "tuerkis-gruen" (echtes Tuerkis gibt es in der Palette nicht).
    // UNVOLLSTAENDIGE NAEHERUNG, dokumentiert: die am Boden verstreuten Dietrich-/
    // Diebeswerkzeuge aus dem Portrait (der namensgebende Dieb-Aspekt) bleiben unloesbar —
    // kein Requisiten-Slot fuer am Boden liegende Objekte im Baukasten.
    "Skittermind":        {deaktiviert:true,kopf:"lizard",haut:"green",ruest:"leder",schwanz:true},
    // 13.10., Sprite-Fit-Nachlieferung Batch 2: schild:true ergaenzt — der namensgebende,
    // bildfuellende Rundschild (s. zeichneSchild-Kommentar/Fund bei Draco/Johanna) fehlte
    // komplett, obwohl er bei diesem Charakter das mit Abstand wichtigste Detail ist.
    // Sprite-Fit-Nachlieferung Batch B (16.10.), nachgeprueft: axt/zweihaender (die beiden
    // einzigen Alternativ-Nahkampfwaffen neben schwert) sind beide gekruemmte Klingen
    // (Pixelbild-Vergleich axt_fg/zweihaender_fg), keine naeher an einem Kriegshammer als
    // ein Schwert — kein Tausch vorgenommen, bliebe eine gleich unpassende Naeherung.
    // Bestaetigt unveraendert: kein Hammer-/Blunt-Layer im Baukasten.
    "Shield":             {deaktiviert:true,kopf:"human",haut:"light",ruest:"plate",ruestTon:"bronze",helm:true,waffe:"schwert",schild:true},
    // 13.10., Sprite-Fit-Nachlieferung Batch 2: waffe "bogen" war schlicht falsch (Portrait
    // zeigt eine Pistole, keinen Bogen/Pfeile). ERST auf "schwert" probiert, dann per
    // FEUERWAFFEN-Konstante (s. Kommentar dort/Harbinger-Eintrag oben) gefunden: "pistole"
    // ist ein echter b.waffe-Wert (Skorpio's SciFi Sprite Pack, public/sprites/waffen/
    // quellen.json) und wird als Feuerwaffe DAUERHAFT in der Hand gezeichnet (nicht nur
    // waehrend eines Schlag-Frames wie Schwert/Axt/Stab) — genau das trifft Umbras
    // Portrait direkt. effekt "voidRot" (rot, wabernd) am Kopf als Annaeherung an die rot
    // gluehenden Maskenaugen.
    "Umbra":              {deaktiviert:true,kopf:"human",haut:"light",kapuze:true,ruest:"leder",ruestTon:"dunkel",waffe:"pistole",effekt:{typ:"voidRot",pos:"kopf"}},
    // 13.10., Sprite-Fit-Nachlieferung Batch 2: effekt "heilig" (warmes Gold/Weiss,
    // strahlend) als Annaeherung an die leuchtenden Augen und orangene Heilenergie in den
    // Haenden der Kampf-Priesterin — kein echtes Orange unter den Effektfarben, "heilig"
    // kommt dem warmen Glühen am naechsten und passt zum klerikalen Thema.
    "Sister Ilora":       {deaktiviert:true,kopf:"human",haut:"light",ruest:"leder_frau",haar:"haar_lang",haarTon:"blonde",geschlecht:"w",effekt:{typ:"heilig",pos:"kopf"}},
    // Bild: Zauberer mit Pentagramm-Amulett, haelt einen leuchtenden Kristall in der einen
    // und einen knorrigen Holzstab mit Schaedel-Totem in der anderen Hand.
    // waffe:"stab" (01.09., Waffen-Nachtrag zur Sprite-Galerie-Stichprobe): eindeutig
    // sichtbare Stangenwaffe, bislang ganz ohne Waffen-Ebene.
    // 16.10., Sprite-Fit 3-Sterne-Batch A: effekt:{typ:"frost",pos:"koerper"} NEU ergaenzt
    // (hellblau, EFFEKT_ARTEN.frost) fuer den leuchtend blauen Wuerfel-/Kristall-Orb aus dem
    // Bildbefund — "frost" trifft die Eisblau-Farbe des Orbs deutlich naeher als "arkan"
    // (violett/pink/gold) oder "gold". waffe:"stab" war schon gesetzt (nur in der
    // Angriffs-Pose sichtbar, kein Rezeptfehler). Verbleibende Luecke: die Robe ist im Bild
    // zweifarbig blau-gold, ruestTon setzt aber nur einen Einzelton — "gold" trifft die
    // ausgepraegten Pentagramm-/Gold-Stickereien, nicht den blauen Grundstoff.
    "Eike":               {deaktiviert:true,kopf:"human",haut:"light",ruest:"leder",ruestTon:"gold",haar:"haar_mop",bart:true,haarTon:"dark_brown",waffe:"stab",effekt:{typ:"frost",pos:"koerper"}},
    // GEPRUEFT, KEIN WEITERER CODE-AENDERUNGSBEDARF (16.10., Sprite-Fit 3-Sterne-Batch B): die
    // alte Bewertung nannte "Spitzohren fehlen" — stimmt nicht mehr, ohren:true steht hier
    // bereits. Zwei UNABHAENGIGE Luecken bleiben offen: die Schriftrolle/Feder (kein
    // Requisiten-Layer im Baukasten) UND die zweifarbige Weiss-Gold-Robe (ruestTon faerbt die
    // GESAMTE Ruestung einheitlich gold, ein zweiter weisser Stoffakzent ist nicht gleichzeitig
    // darstellbar — derselbe Kanal-Engpass wie bei Sweet Dreams, s. dort). Zwei getrennte
    // Baustellen, deshalb weiterhin 3 statt 4 Sterne.
    "Lynara":             {deaktiviert:true,kopf:"human",haut:"light",ohren:true,ruest:"leder_frau",ruestTon:"gold",haar:"haar_lang",haarTon:"platinum",krone:true,geschlecht:"w"},
    // Bild: gefluegelte goldene Lichtgestalt, haelt einen langen Stab/Zepter mit
    // leuchtender Kugel in der rechten Hand.
    // waffe:"stab" (01.09., Waffen-Nachtrag zur Sprite-Galerie-Stichprobe): eindeutig
    // sichtbare Stangenwaffe, bislang ganz ohne Waffen-Ebene.
    // effekt (16.10., Sprite-Fit 4-Sterne-Batch A): Bildbefund "leuchtender Stab (Zepter)" —
    // waffe:"stab" war schon da, aber ohne Glanz. Dasselbe Muster wie Xylaris/Starflame/
    // Pinkypie (Stab + effekt pos "kopf" als Glanz-Naeherung, s. dort): "heilig" (warmes
    // Gold/Weiss) passt zu Cadraels Engels-/Kronen-Identitaet besser als das kuehlere "arkan".
    "Cadrael":            {deaktiviert:true,kopf:"human",haut:"light",fluegel:true,ruest:"plate_frau",hose:"beine_frau",ruestTon:"gold",haar:"haar_lang",haarTon:"blonde",krone:true,geschlecht:"w",waffe:"stab",effekt:{typ:"heilig",pos:"kopf"}},
    // Portrait: dunkler Lederrock/Wickel mit Guertel um die Huefte (Bildbefund, Fable-Runde
    // 25.08.) — bislang ganz ohne `ruest`, Beine liefen nackt/hautfarben.
    // 13.10., Sprite-Fit-Nachlieferung Batch 2: fluegel:true (generisches z_fluegel-
    // Fremdbild, BRAUN/rotstichig, s. eigene Score-Kritik "Farbe braun statt schwarz") auf
    // "fledermaus" umgestellt. ERST "federn" probiert (die Federform passt besser zum
    // Portrait) — per renderProbe nachgemessen rendert fluegel_federn aber IMMER WEISS
    // (zeichne(...,null) — keine b.haut-Faerbung, s. Kommentar bei b.fluegel in
    // zeichneSprite), waere fuer ein schwarzes Rabengefieder also eine neue, andere
    // Farbabweichung statt einer Korrektur. "fledermaus" rendert dagegen solide SCHWARZ
    // (ebenfalls ungefaerbt, aber das Blatt selbst ist dunkel) — behebt damit wenigstens
    // die Farbe, auch wenn die Flügelform (Leder statt Feder) eine offene Luecke bleibt.
    "Raven":              {deaktiviert:true,kopf:"wolf",haut:"black",fluegel:"fledermaus",ruest:"leder",ruestTon:"dunkel"},
    // 13.10., Sprite-Fit-Nachlieferung Batch 2: fluegel:true (starres Fledermaus-Fremdbild)
    // auf "federn" umgestellt — kein echtes Falter-/Feenfluegel-Blatt im Baukasten, aber
    // echte, animierte Federfluegel lesen sich naeher an den zarten, durchscheinenden
    // Schmetterlingsschwingen des Portraits als die lederne Fledermaus-Variante. effekt
    // "arkan" (violett/pink/gold, funkelnd) als grobe Annaeherung an die glitzernd-
    // kristalline, lichtpunktdurchsetzte Haut — kein exakter Treffer (das Bild ist eher
    // tuerkis als violett), aber naeher als gar kein Glanz.
    // geist:true (16.10., Sprite-Fit 3-Sterne-Batch B, Review-Fund): das Portrait zeigt einen
    // vollstaendig DURCHSCHEINENDEN Kristall-/Wasserkoerper (keine undurchsichtige Haut,
    // s. public/portraits/nimri.jpg) — geist:true (globalAlpha 0.6, s. zeichneSprite, bereits
    // bei Erna Wellenlaut/Gralakar etabliert) trifft diese Transluzenz direkt. Verbleibende
    // Luecke: der Zweifarb-Verlauf der Fluegel (tuerkis zu rosa) ist nicht darstellbar (eine
    // Flaeche = eine Farbe je Ebene) — die einzige verbleibende, einzeln benennbare Luecke.
    "Nimri":              {deaktiviert:true,kopf:"human",haut:"blue",ohren:true,fluegel:"federn",geschlecht:"w",geist:true,effekt:{typ:"arkan",pos:"koerper"}},
    // Nachlieferung (13.10., Sprite-Fit): Portrait zeigt eine riesige schwarze Krabben-/
    // Krustentier-Kreatur mit gluehend roten Augen und Lava-Klauen im All (s.
    // public/portraits/galactus.jpg) — ein echtes nicht-humanoides Vielbein-Wesen, fuer das
    // der Humanoid-Baukasten (Echsenkopf+Platte) strukturell nichts hergibt. kraken.png
    // (vollbild, s. Abysskraken oben, KEINE Asset-Exklusivitaet) ist zwar ein Kopffuesser
    // und kein Krebstier, aber die rundliche Klumpen-Silhouette mit seitlichen Auslegern
    // kommt der Krabbenform strukturell naeher als ein aufrechter Humanoid. vollbildFarbe
    // dunkelgrau+vollbildFarbeModus:"farbe" (s. bHolEingefaerbt) entfernt das native Rot
    // komplett zugunsten eines dunklen, fast schwarzen Panzertons, effekt:"voidRot" (rot
    // wabernd, s. EFFEKT_ARTEN) naehert die gluehend roten Augen/Lava-Klauen an.
    "Galactus":           {vollbild:"kraken",vollbildFarbe:"#26262c",vollbildFarbeModus:"farbe",effekt:{typ:"voidRot",pos:"koerper"}},
    // 16.10., Sprite-Fit 3-Sterne-Batch C: fluegel:true ENTFERNT — Bild-schlaegt-Tags-Fund:
    // das Portrait zeigt KEINE an Yukos Ruecken angewachsenen Fluegel, sondern einen
    // separaten, frei schwebenden hologram-blauen Schmetterling neben ihrer Hand. Das
    // bisherige fluegel:true (generisches braunes Fremdbild-Flugelpaar am Ruecken) war
    // schlicht falsch, kein Naeherungsfall. NEU effekt:{typ:"frost",pos:"koerper"} (hell-
    // blau/weiss, s. EFFEKT_ARTEN) als Naeherung an die blau LEUCHTENDEN Akzente/Lichter
    // im schwarzen Techno-Anzug (ruestTon:"dunkel" bleibt fuer den schwarzen Grundanzug
    // richtig, der Glow sitzt nur an einzelnen Punkten/Fugen). Der freischwebende
    // holografische Schmetterling selbst bleibt die dokumentierte, unbaubare Luecke (kein
    // Begleiter-/Haustier-Layer im Baukasten).
    "Yuko":               {deaktiviert:true,kopf:"human",haut:"light",ruest:"plate_frau",hose:"beine_frau",ruestTon:"dunkel",haar:"haar_lang",haarTon:"dark_brown",geschlecht:"w",effekt:{typ:"frost",pos:"koerper"}},
    // 13.10., Sprite-Fit-Nachlieferung Batch 2: Portrait ist ein Lich (Skelettgesicht unter
    // der Kapuze, violettes Glühen, leuchtender Stab) — kopf:"human" traf weder das
    // skelettartige Gesicht noch die violette Faerbung. Auf kopf:"skeleton" umgestellt
    // (Kapuze bleibt, verdeckt den Schaedel nicht komplett, s. Knochenrichter-Vorbild;
    // haut-Feld entfernt, wie bei Knochenrichter — die Skelett-Rampe traegt ihre eigene
    // Knochenfarbe, b.haut faerbt dort nichts Sinnvolles um), waffe:"stab" fuer den
    // leuchtenden Stab, effekt "void" (violett, wabernd) fuer das Glühen passend zur
    // "violetten Farbgebung" aus dem eigenen Bildbefund.
    // 16.10., Sprite-Fit 3-Sterne-Batch C: ruestTon "violett" ergaenzt (RUEST_TON seit
    // 13.10./Brobot vorhanden) — Portrait zeigt eine durchgehend VIOLETTE Robe mit
    // violettem Zierbesatz, "leder" trug bisher naturbraun. Seit derselben Runde faerbt
    // spriteRuest() auch die Kapuze um (s. Kommentar bei "if(b.kapuze)" oben) — Robe UND
    // Kapuze sind jetzt einheitlich violett, nicht nur die Robe. Der leuchtende Stab
    // bleibt die dokumentierte Luecke (nur im Schlag-Frame sichtbar, s. fehlendesDetail).
    "Shadowsage":         {deaktiviert:true,kopf:"skeleton",kapuze:true,ruest:"leder",ruestTon:"violett",waffe:"stab",effekt:{typ:"void",pos:"koerper"}},
    // Bild (public/portraits/dr-ironmind.jpg): alte Feldaerztin in braunem Kopftuch/Umhang in
    // einem Kriegszelt, versorgt einen blutig verbundenen Patienten, haelt ein leuchtend
    // BLAUES medizinisches Geraet mit Symbolen. War bislang byte-identisch mit
    // Babuschinka/Bana/Gralakar (s. sprite-fit-ergebnisse.md). ruestTon jetzt "bronze" statt
    // "dunkel" (braunlich-warm statt schwarz-grau, naeher an den verwitterten braunen Roben)
    // — der einzige Unterschied zu Babuschinka ausser der Kapuze selbst, damit beide trotz
    // gemeinsamem Kapuzen-Grundbauplan sichtbar auseinanderlaufen. kapuze:true bleibt (deckt
    // das Kopftuch am ehesten), effekt:{typ:"frost",pos:"kopf"} wie bei Babuschinka als
    // Naeherung an das leuchtend blaue Geraet (04.09., Sprite-Cluster-Runde 1).
    "Dr Ironmind":        {deaktiviert:true,kopf:"human",haut:"light",kapuze:true,ruest:"leder_frau",ruestTon:"bronze",geschlecht:"w",effekt:{typ:"frost",pos:"kopf"}},
    // Bild-Fund (04.09., Sprite-Cluster-Runde 1): public/portraits/mushu.jpg zeigt ein
    // cremeweisses, geschupptes, greifenartiges Wesen mit grossen BRAUNEN FEDERFLUEGELN
    // (kein Fledermaus-Haeutchen), langem Schwanz, hellblauen Augen — KEINE Hoerner. War
    // bislang byte-identisch mit Rhyx'Tal (s. sprite-fit-ergebnisse.md), einem voellig
    // andersartigen Hoehlen-Golem (jetzt eigenes vollbild:"golem"-Rezept, s. dort). hoerner
    // gestrichen (kein Hoernerbefund im Bild), fluegel:"federn" statt des generischen
    // Fluegel-Blatts (Bildbefund "Federflügel" traegt exakt diese Variante, s. Dyrth/Elyon-
    // Kommentare bei fluegel), haut "light" statt "fur_grey" (naeher an cremeweiss als an
    // Grau — s. HAUT-Tabelle oben, kein reines Weiss verfuegbar), skala:1.15 fuer die
    // "imposante Statur" aus der Bewertung. Bleibt ein zweibeiniger lizard-Kopf-Bauplan statt
    // eines echten Vierbeiners — der Baukasten kennt keinen Greifen-/Vierbeiner-Koerper mit
    // dieser Fluegelform (dokumentierte Luecke).
    "Mushu":              {deaktiviert:true,kopf:"lizard",haut:"light",fluegel:"federn",schwanz:true,skala:1.15},
    // KORREKTUR (Chris' Fund, 26.08.: "Bombblitzer ist ein Ork!"): Save-Daten bestaetigen
    // race:"Orc" — der Skelett-Kopf+Koerper (kopf:"skeleton",koerper:"skelett") war schlicht
    // falsch, nicht nur unvollstaendig, und loeschte die Orc-Identitaet komplett. Save traegt
    // zusaetzlich die Subclass "Undead" — dafuer jetzt derselbe void-Effekt wie bei anderen
    // Orcs mit einer Untoten-/Daemon-Note (Omniclops, Krag'Zul), statt eines kompletten
    // Rassentauschs: die Subclass ergaenzt die Rasse, ersetzt sie nicht.
    // Waffen-Check (26.08.): weiterhin OHNE `waffe`, obwohl className "Charger" fuer sich ein
    // Nahkampf-Indiz waere (s. Knochenrichter). Bombblitzer haengt sich hier explizit an die
    // beiden oben genannten Vorbilder Omniclops und Krag'Zul — plate+Hoerner+Void-Effekt, BEIDE
    // ebenfalls ohne `waffe` — statt an die Charger-Klasse: dasselbe Motiv soll gleich
    // aussehen, nicht durch eine Waffe wieder auseinanderlaufen, die die beiden Vorbilder nicht
    // tragen.
    // Nachlieferung (13.10., Sprite-Fit): Portrait zeigt einen Zombie-/Totenschaedel-
    // Football-Spieler mit ROT gluehenden Augen, Dornenhelm, zerfetzter Haut, Ketten (s.
    // public/portraits/bombblitzer.jpg) — das Football-Trikot zeigt die Arena/QA-Vorschau
    // nie (footballGear greift nur WAEHREND eines echten Football-Spiels, s. Kommentar bei
    // footballGear oben), deshalb hier nur die ausserhalb davon sichtbaren Merkmale:
    // kopf von "orc" auf "skeleton" (Totenschaedel statt Ork-Gesicht — naeher am Bildbefund
    // "fleischloser Schaedel", s. Skelett-Kopf schon bei Gralakar/Burster/Threnox) UND
    // effekt von "void" (violett) auf "voidRot" (rot wabernd, bereits bei Gralakar/Nocture
    // fuer "rot gluehende Augen" verwendet) — trifft die Augenfarbe aus dem Bild, violett tat
    // das nicht. hoerner:true bleibt (Dornen/Stacheln-Andeutung).
    // 16.10., Sprite-Fit 3-Sterne-Batch A (reine Neubewertung, keine Rezeptaenderung): die
    // Football-Ausruestung (Trikot/Ball/Stachelhelm) IST korrekt im Rezept hinterlegt und
    // wird nachweislich nur deshalb nicht in der Standard-Vorschau gezeigt, weil
    // footballGear ausschliesslich waehrend eines echten Football-Feldspiels greift (s.
    // istFootball()/footballGear-Kommentar oben) — dasselbe Muster wie Nahkampfwaffen, die
    // nur in der "slash"-Animation gezeichnet werden (Chris' Fund 16.10., Root-Cause-Fix
    // laeuft separat). Das ist KEIN Rezeptfehler, sondern eine reine Vorschau-Sichtbarkeits-
    // Einschraenkung und zaehlt deshalb nicht mehr als Bewertungs-Luecke. Die einzige ECHTE
    // verbleibende Luecke sind die Ketten aus dem Portrait — kein Ketten-Requisiten-Slot im
    // Baukasten. GENAU EIN benennbares Merkmal → 4 Sterne.
    "Bombblitzer":        {deaktiviert:true,kopf:"skeleton",haut:"black",ruest:"plate",ruestTon:"dunkel",hoerner:true,effekt:{typ:"voidRot",pos:"koerper"}},
    // 16.10., Sprite-2-Stern-Batch B: Portrait (public/portraits/timantha.jpg) zeigt eine
    // bronze-/beige-metallische Raumanzug-Ruestung mit blau leuchtenden Energie-Punkten an
    // Gelenken/Torso — KEIN Silberweiss und kein Dunkelgrau (Bewertungstext und Bild
    // widersprechen sich an dieser Stelle, s. Grundsatz "Bild schlaegt Tags": das Bild gilt).
    // ruestTon von "dunkel" auf "bronze" (trifft den warmen Metallton direkt) und effekt
    // {typ:"frost",pos:"koerper"} ergaenzt (helles Eisblau/Weiss als naechstliegende Palette
    // zu den blauen Leuchtpunkten) — UNVOLLSTAENDIGE NAEHERUNG: die Punkte sitzen als
    // allgemeine Partikelwolke um den Koerper, nicht als feste Punkte an den einzelnen Gelenken
    // (kein Mehrfach-Lichtpunkt-Slot im Baukasten).
    "Timantha":           {deaktiviert:true,kopf:"human",haut:"light",ruest:"plate_frau",hose:"beine_frau",ruestTon:"bronze",helm:true,geschlecht:"w",effekt:{typ:"frost",pos:"koerper"}},
    // GEPRUEFT (16.10., Sprite-Fit 4-Sterne-Batch A): "weisse Schuerze und Schnitzwerkzeug
    // fehlen" bleibt dokumentiert UNGELOEST — kein Schuerzen-/Kleidungslayer im Baukasten
    // (ruest-Ebenen sind alle Kampfruestungen, keine Alltagskleidung), kein Hand-Werkzeug
    // fuer Meissel/Hammer (waffe kennt nur Kampfwaffen: schwert/axt/stab/zweihaender/bogen/
    // Feuerwaffen). axt als Notbehelf GEPRUEFT und verworfen: eine grosse Kampfaxt ist eine
    // irrefuehrende Naeherung fuer ein kleines Schnitzmesser, naeher an "falsch" als an
    // "unvollstaendig richtig" — anders als Schwert-fuer-Dolch (gleiche Waffenkategorie,
    // nur andere Groesse) waere das keine Annaeherung, sondern ein neues, falsches Detail.
    "Holzfaust":          {deaktiviert:true,kopf:"orc",haut:"green",ohren:true,ruest:"leder",haar:"haar_mop",haarTon:"black"},
    // Bild: nackte, kauernde Engelsgestalt, nur von den eigenen Fluegeln umhuellt (Bildbefund,
    // Fable-Runde 25.08.-Sweep) — DER einzige menschliche Baukasten-Charakter unter allen 138
    // (Vollbild ausgenommen) ganz ohne `ruest`, dessen Koerper aus echter Menschenhaut statt
    // aus Stein/Schleim/Moos/Insektenchitin/Kristall besteht (anders als Rhyx'Tal, Othrama,
    // Butterfly, Murky, Nimri & Co., wo dieselbe fehlende Ruestung unauffaellig bleibt, weil
    // der ganze Koerper ohnehin nur EIN Material zeigt, egal ob umgefaerbt oder nicht). Ohne
    // `ruest` rendert der animierte Sprite dadurch einen buchstaeblich nackten Frauenkoerper —
    // deutlich sichtbarer als im Portrait, wo Haar/Fluegel/Pose das kaschieren. "leder" als
    // naechstliegender Ersatz, wie schon bei Inefinna/Lulu/Starflame/Byrnja fuer aehnlich
    // unbewaffnete, ruestungslose Bildbefunde gehandhabt.
    // 13.10., Sprite-Fit-Nachlieferung Batch 2: fluegel:true auf fluegel:"federn"
    // umgestellt — echte weisse Federfluegel (die vorgesehene Angel/Divine-Variante,
    // s. Kommentar bei fluegel_federn in zeichneSprite) statt des alten starren Fremdbilds.
    // GEPRUEFT (16.10., Sprite-Fit 4-Sterne-Batch A): "ruhige, in sich gekehrte
    // Meditationspose fehlt" bleibt dokumentiert UNGELOEST — der Baukasten kennt keine
    // eigene Ruhe-/Meditationshaltung (nur walk/run/idle/shoot/slash/hurt je Ebene, alle auf
    // eine stehende/kampfbereite Figur zugeschnitten, s. public/sprites/baukasten/
    // README.md). Eine neue Pose waere eine eigene Animation je Blickrichtung je Ebene, kein
    // punktueller Rezept-Fix (Layer/Farbe/Requisit) wie bei den anderen 16 Charakteren
    // dieser Runde — strukturelle Grenze, keine spaetere Runde loest das ohne neue Blaetter.
    "Lumen Serene":       {deaktiviert:true,kopf:"human",haut:"light",ruest:"leder_frau",fluegel:"federn",haar:"haar_mop",haarTon:"dark_brown",geschlecht:"w"},
    // Sprite-Fit-Nachlieferung Batch B (16.10.): Portrait zeigt kraeftig tuerkisblaue
    // Schuppen UND einen leuchtenden Wasser-Magie-Wirbel in der erhobenen Hand (s.
    // public/portraits/tidesinger.jpg). effekt "frost" (hellblau/weiss, Modus "schwebend" —
    // treibt seitlich statt aufzusteigen, s. EFFEKT_ARTEN) ist von den fuenf Effektfarben
    // die naechste an Tuerkis UND liefert zugleich die schwebende Wirbel-/Wasserpartikel-
    // Optik, die der Wasser-Magie am naechsten kommt. haut bleibt "blue" (keine echte
    // Tuerkis-Hautrampe im Baukasten, s. HAUT oben) — der Effekt gleicht den fehlenden
    // Gruenanteil der Haut optisch mit aus, ersetzt ihn aber nicht vollstaendig.
    "Tidesinger":         {deaktiviert:true,kopf:"human",haut:"blue",ruest:"plate_frau",hose:"beine_frau",krone:true,haar:"haar_lang",haarTon:"white",schwanz:true,geschlecht:"w",ruestTon:"dunkel",effekt:{typ:"frost",pos:"koerper"}},
    // Bild (25.08.): rosa Katzenwesen mit deutlich sichtbaren Katzenohren und dichtem Fell
    // von Kopf bis Fuss — ohren war hier schon true (Elfen-Ohr-Naeherung), jetzt "katze"
    // (das echte Blatt) plus ein Katzenschwanz fuer denselben Fell-Look.
    // 16.10., Sprite-2-Stern-Batch B: Portrait (public/portraits/pixikat.jpg) zeigt ein KNALL-
    // PINKES Fellwesen — haut von "lavender" (blaugrau) auf "pink" (existiert als eigener
    // Hautton, s. HAUT-Liste), trifft die dominante, bislang "komplett falsche" Farbe jetzt
    // direkt. Der namensgebende Retro-Bildschirm-Kopf samt Tastatur-Requisit bleibt die
    // dokumentierte, strukturell unbaubare Luecke: kein TV-/Bildschirm-Kopf-Layer und kein
    // Requisiten-Slot fuer eine Tastatur im Baukasten (kein Helm/Visier probiert — ein
    // Ritterhelm-Layer ueber dem Alien-Gesicht waere KEINE bessere Naeherung an eine kastige
    // Roehrenfernseher-Silhouette als das jetzige freie Gesicht, eher eine irrefuehrende).
    "PixiKat":            {deaktiviert:true,kopf:"alien",haut:"pink",ohren:"katze",schwanz:"katze",geschlecht:"w"},
    // Chris' Fund: ein Vampir-Kopf ("kopf_vampire_walk.png") lag im Baukasten, war nur
    // nie eingebettet — Fangzaehne/Krallen-Motiv jetzt echt statt der menschlichen
    // Naeherung.
    // 13.10., Sprite-Fit-Nachlieferung Batch 2: kopf:"vampire" + schwarzes Haar trafen den
    // Bildbefund schon, aber ohren:true (spitze Elfenohren) steht in KEINEM Portrait-Detail
    // und der schwere schwarze Mantel fehlte komplett — per renderProbe nachgemessen wirkte
    // die Seitenansicht dadurch wie ein "gewoehnlicher Dorfbewohner" (exakt Chris' eigene
    // alte Kritik im Score). ohren:true entfernt (keine Stuetze im Bild), umhang:true
    // ergaenzt (s. Kommentar bei zeichneSprite fuer die volle Begruendung/Fund).
    // 16.10., Sprite-2-Stern-Batch B: ruestTon:"dunkel" ergaenzt — "leder" traegt bisher keinen
    // Ton (natuerliches Braun), das Portrait (public/portraits/velkin.jpg) zeigt aber eine
    // SCHWARZE, zerrissene Robe. "dunkel" (Schwarz/Grau-Rampe, s. RUEST_TON oben) trifft die
    // Farbe direkt; kopf:"vampire" bringt die Fangzaehne bereits mit (s. Kommentar oben, "Fang-
    // zaehne-Kopf"). UNVOLLSTAENDIGE NAEHERUNG: zerrissene Stofftextur, Blutspritzer und die
    // wilde, bedrohliche Mimik sind Asset-/Textur-Details ohne eigenen Baukasten-Slot und
    // bleiben dokumentiert offen.
    "Velkin":             {deaktiviert:true,kopf:"vampire",haut:"light",ruest:"leder",ruestTon:"dunkel",haar:"haar_mop",haarTon:"black",umhang:true},
    // Nachlieferung (13.10., Sprite-Fit): Portrait zeigt einen blau-violett leuchtenden
    // Cyber-Insekten-Krieger mit duennen Insektenfluegeln (s. public/portraits/brobot.jpg).
    // Kein Insektenfluegel-Blatt im Baukasten (nur fluegel:"federn"/"fledermaus", s.
    // Kommentar bei b.fluegel oben) — Fledermausfluegel (true) bleibt die naechstliegende
    // Flugapparat-Silhouette. NEU ruestTon:"violett" (s. neue RUEST_TON-Rampe oben) statt
    // "dunkel" (grau) — trifft die blau-violette Ruestungsfarbe deutlich naeher.
    // effekt:{typ:"arkan"} ergaenzt fuer den sichtbaren Glanz-/Funkeleffekt (EFFEKT_ARTEN
    // "funkelnd", naechstliegende Palette zum durchscheinenden Leuchten der Ruestung).
    // 16.10., Sprite-Fit 3-Sterne-Batch A: fluegel:true (statisches, UNGEFAERBT BRAUNES
    // Fremdbild z_fluegel, s. Raven-Praezedenzfall bei b.fluegel oben: "BRAUN/rotstichig")
    // auf fluegel:"fledermaus" umgestellt. Kein Insektenfluegel-Blatt existiert weiterhin
    // (bestaetigt), aber "fledermaus" rendert SOLIDE SCHWARZ (dunkle, membranartige,
    // animierte Fluegelform) statt des falschen Brauntons — trifft Farbfamilie UND
    // grundsaetzliche Silhouette (spitzes Membranpaar) spuerbar naeher an den duennen,
    // dunklen Cyber-Insektenfluegeln aus dem Bild als das alte Fremdbild. Verbleibende
    // Luecke: die genaue Fluegelform bleibt Fledermaus- statt Insekten-/Libellenform.
    "Brobot":             {deaktiviert:true,kopf:"alien",haut:"black",ruest:"plate",ruestTon:"violett",hoerner:true,fluegel:"fledermaus",effekt:{typ:"arkan",pos:"koerper"}},
    // Nachlieferung (13.10., Sprite-Fit): Portrait zeigt einen schwebenden Keks-/Kekstig-
    // Golem mit leuchtend weissen Augen und blau-elektrischem Wirbel am Boden (s.
    // public/portraits/crumbsage.jpg). effekt:"frost" (helles Eisblau/Weiss, s.
    // EFFEKT_ARTEN) ergaenzt fuer den blau-weissen Energie-Schein — naechstliegende
    // verfuegbare Palette zum "weiss gluehenden Augen/blauer Wirbel"-Bildbefund.
    // Nachlieferung (16.10., Sprite-Fit-Zweistern-Runde A): Portrait zeigt einen humanoiden
    // Golem aus gestapelten Keksen/Keksboeden mit gluehend weissen Augenhoehlen, schwebenden
    // Keks-/Lichtkugeln und funkelnden Energieboegen (s. public/portraits/crumbsage.jpg).
    // kopf:"orc" lieferte nur einen braeunlichen Humanoid-Kopf ohne jede Keks-/Golem-Form,
    // UND effekt "frost" (hellblau/eisig) widersprach der warmen, goldbraunen Bildstimmung
    // komplett. Jetzt vollbild:"golem" (dieselbe massige, blockige Koerperform, die schon bei
    // Lava Golem/Krolach/Rhyx'Tal die "Koloss aus gestapeltem Material"-Silhouette traegt) mit
    // vollbildFarbe "#b9793f" (warmer Keksteig-Goldbraun statt des Rohblatts) statt eines
    // Humanoiden. energiekern:true (rote/orange gluehende Augen+Brustkern, s. Kommentar bei
    // Krolach) naehert die gluehend weissen Augenhoehlen an (keine weisse Variante verfuegbar,
    // naechstliegende vorhandene Glueh-Palette). effekt von "frost" auf
    // {typ:"arkan",pos:"koerper"} (funkelndes Violett/Pink/Gold, "das haerteste, 'funkelndste'
    // der Bewegungsmuster", s. EFFEKT_ARTEN.arkan) umgestellt — trifft die schwebenden
    // Lichtkugeln/Energieboegen im Bild deutlich naeher als ein Frost-Schimmer. Schokostueckchen/
    // gestapelte Keks-Textur bleiben unrepresentiert (kein Textur-Layer im Baukasten dafuer),
    // dokumentierte Luecke.
    "Crumbsage":          {vollbild:"golem",vollbildFarbe:"#b9793f",effekt:{typ:"arkan",pos:"koerper"},energiekern:true},
    // 16.10., Sprite-Fit 3-Sterne-Batch C: fluegel von true (generisch, braunes Fremdbild)
    // auf "federn" umgestellt — Portrait zeigt grosse WEISSE Engels-Federfluegel (keine
    // Fledermausfluegel), "federn" rendert solide weiss (s. Kommentar bei
    // b.fluegel==="federn"/"fledermaus"), trifft das direkt. Das blaue Haar war schon
    // korrekt. Die kybernetischen Ruestungsteile (mechanischer Arm, Technik-Adern im
    // Gesicht) und die teal-goldene Robe bleiben unbaubar — kein Cyborg-Arm-Layer, "leder_
    // frau" bleibt naturbraun statt teal/gold, zwei unabhaengige Luecken.
    "Sanctrix":           {deaktiviert:true,kopf:"human",haut:"light",ruest:"leder_frau",fluegel:"federn",haar:"haar_lang",haarTon:"blue",geschlecht:"w"},
    // 16.10., Sprite-2-Stern-Batch B: Portrait (public/portraits/steel-sinister.jpg) zeigt
    // GESCHWUNGENE Hoerner am Helm, nicht die geraden Standardhoerner — hoerner von true auf
    // "gebogen" (dieselbe Ebene, die Ironhoof schon fuer seine gebogenen Widderhoerner nutzt,
    // s. sprite-cluster-runde-1.md — Grundsatz "keine Asset-Exklusivitaet"). effekt
    // {typ:"gift",pos:"koerper"} ergaenzt (gruen wabernd, einzige echt gruene Palette, s.
    // EFFEKT_ARTEN) als Naeherung fuer die leuchtend gruene Orb-Kugel in der Klauenhand —
    // UNVOLLSTAENDIGE NAEHERUNG: es gibt keine Hand-/Requisiten-Position fuer effekt (nur
    // "kopf"/"koerper"), die Kugel wird deshalb als allgemeiner gruener Koerperschein statt
    // als isoliertes Leuchten in der Hand sichtbar.
    "Steel Sinister":     {deaktiviert:true,kopf:"human",haut:"light",ruest:"plate",ruestTon:"dunkel",helm:true,hoerner:"gebogen",effekt:{typ:"gift",pos:"koerper"}},
    // Bild: goldene Feuer-/Lichtgoettin, langes blondes Haar, haelt einen langen gluehenden
    // Speer, lodernde Feuer-Explosion um sie herum.
    // waffe:"stab" + effekt:"feuer" (16.10., Sprite-Fit 3-Sterne-Batch B, Chris' Prioritaet
    // "signature Requisiten vor Ton-Korrekturen"): kein Speer-Typ im waffe-Slot (nur
    // schwert/axt/stab/zweihaender/bogen) — "stab" (lange gerade Stange) trifft die Silhouette
    // deutlich naeher als die vorherige kurze Schwertklinge, auch ohne separate Speerspitze.
    // effekt:feuer fuer die lodernde Explosionsaura. UNVOLLSTAENDIGE NAEHERUNG: eine echte
    // Speerspitze gibt es nicht, "stab" bleibt ein Rundstab ohne Klingenkopf — die einzige
    // verbleibende, einzeln benennbare Luecke.
    "Isuzu":              {deaktiviert:true,kopf:"human",haut:"light",ruest:"plate_frau",hose:"beine_frau",ruestTon:"gold",haar:"haar_lang",haarTon:"blonde",waffe:"stab",geschlecht:"w",effekt:{typ:"feuer",pos:"koerper"}},
    // Nachlieferung (13.10., Sprite-Fit): Portrait zeigt ein weisses Rinden-/Dryaden-Wesen
    // mit Geweih-Krone, drittem Auge und glimmend-orangenen Energie-Adern/-Kugeln am Torso,
    // dazu sechs Baumstamm-Arme (s. public/portraits/eldara.jpg). hoerner:true bleibt die
    // naechstliegende Geweih-Naeherung (kein Geweih-Layer im Baukasten, nur Daemonen-
    // Hoerner). NEU effekt:{typ:"feuer",pos:"koerper"} (orange, s. EFFEKT_ARTEN) als
    // Naeherung an die gluehend-orangenen Energie-Adern/-Kugeln — kein zusaetzlicher Arm-
    // Layer verfuegbar (sechsarmig ist strukturell ausserhalb des Baukastens).
    // Nachlieferung (16.10., Sprite-Fit-Zweistern-Runde A): Portrait zeigt einen bipedalen
    // Natur-Elementar aus heller Rinden-/Birkenholz-Textur, mit einem dritten Auge auf der
    // Stirn, einer Geweih-Kronen aus Zweigen mit Kirschblueten und warm golden gluehenden
    // Gelenk-/Brust-Rissen (s. public/portraits/eldara.jpg). ruest "leder_frau" verdeckte den
    // Koerper komplett mit normaler Lederruestung statt der freiliegenden Rinden-Textur —
    // entfernt, damit der Hautton den ganzen sichtbaren Koerper traegt. haut dabei von
    // "light" auf "brown" umgestellt (Testrender bestaetigt: "light" liess auch die Hoerner
    // in nahezu derselben blassen Tonung verschwinden, b.hoerner wird ueber b.haut eingefaerbt
    // -- "brown" gibt sowohl dem Koerper einen holzig-rindenartigen Ton ALS AUCH den Hoernern
    // sichtbaren Kontrast). hoerner:true bleibt als Geweih-Krone-Naeherung. effekt von "feuer"
    // (flackerndes Orange, falsches Bewegungsmuster fuer ruhig gluehende Astadern) auf
    // {typ:"heilig",pos:"kopf",streuung:9} umgestellt — "heilig"/modus "strahlend" zeichnet laut
    // eigener Implementierung (zeichnePartikelEffekt) einen Ring NAHE DER KOPFOBERKANTE
    // (bottomY), nicht ueber die Koerperflaeche verteilt wie die anderen Muster — pos "koerper"
    // waere fuer diesen Modus unbrauchbar platziert (renderProbe-Testrender bestaetigt), pos
    // "kopf" (wie bei jedem bisherigen heilig-Nutzer: Inefinna/Enforcer/Elyon/Xylaris/Sister
    // Ilora) liefert den sichtbaren, ruhig atmenden Goldschein als Naeherung an die goldenen
    // Astadern/das dritte Auge.
    // Drittes Auge/sechs Baumstamm-Arme bleiben unrepresentiert (kein Mehrarm-/Stirnaugen-
    // Layer im Baukasten), dokumentierte Luecke.
    "Eldara":{vollbild:"dp_eldara"},
    // Bild: "mehrere Wurfmesser quer ueber der Brust gegürtet" — kein Schwertkampf, keine
    // geführte Klinge (Bildbefund). 25.08.: waffe:"schwert" gestrichen statt durch eine
    // falsche Waffe ersetzt — eine Wurfklingen-Ebene existiert im Baukasten nicht.
    // Nachlieferung (16.10., Sprite-Fit-Zweistern-Runde A): Portrait zeigt einen Gluecksspieler/
    // Dieb in SCHWARZER Lederjacke mit Wurfmesser-Bandolieren und einer Handvoll Muenzen (s.
    // public/portraits/lucky.jpg). ruest "leder" stand bisher ohne ruestTon — lieferte die
    // natuerliche braune Lederrampe statt Schwarz. NEU: ruestTon "dunkel" fuer die schwarze
    // Lederjacke. Kein waffe-Feld gesetzt (bewusst, nicht vergessen): die verfuegbaren
    // Nahkampfwaffen (schwert/axt/zweihaender/stab) sind alle grosse, sichtbar gefuehrte
    // Hiebwaffen — ein Langschwert in der Hand wuerde den Wurfmesser-/Taschendieb-Charakter
    // aktiv VERFAELSCHEN, keine Naeherung an Wurfmesser oder Muenzen darstellen. Bandoliere/
    // Muenzen bleiben unrepresentiert (kein Requisiten-Layer im Baukasten dafuer, und kein
    // passendes Wurfmesser unter den vier Nahkampfwaffen), dokumentierte Luecke.
    "Lucky":              {deaktiviert:true,kopf:"human",haut:"light",haar:"haar_mop",haarTon:"dark_brown",ruest:"leder",ruestTon:"dunkel"},
    // Bild: gehoernter Fels-/Lavakoloss mit gluehenden Rissen, muskulose Steinsilhouette,
    // unbewaffnet — praktisch dasselbe Motiv wie Lava Golem. Frueher orc+amber als Naeherung
    // (keine Ruestung, kein Kopftyp trifft die Fels-Silhouette) — 24.08. ECHTES Vollbild wie
    // bei Lava Golem: public/sprites/monster/golem_walk.png (7x4 zu 64x64, LPC-Standardreihen-
    // folge). Zweiter Konstrukt-Kandidat, dessen Kartenbild tatsaechlich wie ein Steinkoloss
    // aussieht, nicht nur "irgendein Behemoth".
    // effekt "feuer"/"koerper" (25.08., Ausbau ueber Feuer hinaus — hier eigentlich nur
    // eine Nachziehen fuer ein bereits im Kommentar oben belegtes Bild: "gehoernter
    // Fels-/Lavakoloss mit gluehenden Rissen ... praktisch dasselbe Motiv wie Lava
    // Golem"): Terradon teilt sich das Vollbild-Blatt mit Lava Golem, hatte den Glut-
    // Effekt aber nie bekommen, obwohl der Bildbefund identisch ist.
    // 16.10., Sprite-Fit 3-Sterne-Batch C: bisher ohne vollbildFarbe (golem_walk.png nativ
    // silbrig-hellgrau) und nur dem einen zentralen gluehenderRiss — Portrait zeigt aber
    // DUNKLES, fast schwarzes Vulkangestein mit durchgehenden gluehend-orangenen Rissen
    // ueber FAST DEN GANZEN KOERPER (Arme, Beine, Torso, Kopf), nicht nur einen Fleck am
    // Fuss. Dasselbe Muster wie Lava Golem (16.10., 4-Sterne-Batch A, s. dortiger
    // Kommentar) — vollbildFarbe dunkles Basalt-Anthrazit (statt Lava Golems roetlicherem
    // Stein, Terradons Portrait zeigt klar GRAU/SCHWARZ, kein Rotstich), gluehenderRiss
    // (Herzhoehe) + vier weitere risse an Armen/Beinen (dieselben Anatomie-Anker-
    // Koordinaten wie bei Lava Golem, generischer vollbild-Golem-Mechanismus).
    "Terradon":           {vollbild:"golem",vollbildFarbe:"#2b2724",effekt:{typ:"feuer",pos:"koerper"},gluehenderRiss:true,
                           risse:[{dx:-14,top:-28,bot:-14,breite:3},{dx:14,top:-28,bot:-14,breite:3},
                                  {dx:-7,top:-2,bot:12,breite:3},{dx:7,top:-2,bot:12,breite:3}]},
    // Nachlieferung (13.10., Sprite-Fit 1-Stern-Anker): Portrait zeigt ein anthropomorphes
    // Gemuese-Wesen mit roter ZWIEBEL als Kopf, Schutzbrille, gelb-senfgoldenem
    // Cardigan/Umhang und Perlenkette, faltiger Koerper, kehrt Zwiebelschalen zusammen
    // (public/portraits/byrd.jpg) — KEIN echtes Tier/Objekt wie Tavascron/Orakelpfropf,
    // sondern ein zweibeiniger, aufrechter Koerper mit Armen/Beinen wie der Standard-
    // Humanoid, nur mit untypischem Kopf: dieselbe Lage wie Vigil (Taube mit Kamera-Kopf),
    // deshalb dieselbe Loesung — Standard-Koerper BLEIBT (kein vollbild noetig), der Kopf
    // wird per b.zwiebelkopf prozedural NACHGEZEICHNET (zeichneZwiebelKopf, s. Kommentar
    // dort fuer die Herleitung/Suche: kein Sprite im Baukasten zeigt eine Zwiebel oder ein
    // Gemuese-Wesen, kuerbis.png ist ein abgeschlossenes Kuerbis-Monster ohne aufsetzbare
    // Kopf-Ebene). kapuze:true entfernt (der Zwiebelkopf ersetzt den Kopf komplett, eine
    // zusaetzliche Kapuze darueber waere falsch). ruestTon:"gold" naehert den
    // senfgelb-goldenen Cardigan an (RUEST_TON "gold"-Rampe, hellste Stufen #D19B2E/
    // #F0C858 kommen dem Mantel-Gelb am naechsten). UNVOLLSTAENDIGE NAEHERUNG: Besen/
    // Kehrblech-Requisite und die Perlenkette fehlen (kein Requisiten-Slot dafuer, s.
    // sprite-fit-bewertung.json) — fuer eine spaetere Runde offen.
    // NACHTRAG (16.10., Sprite-Fit 4-Sterne-Batch A): Besen, Kehrblech und Perlenkette sind
    // jetzt Teil von zeichneZwiebelKopf() selbst nachgeruestet (s. Funktionskommentar dort,
    // "kein eigener Requisiten-Slot im Baukasten geprueft und weiterhin keiner da") — kein
    // neues Flag noetig, zwiebelkopf:true zeichnet alle drei automatisch mit, fest
    // positioniert statt an eine echte Handgeometrie gebunden (dieselbe Vereinfachung wie
    // die Zwiebel selbst).
    "Byrd":               {deaktiviert:true,kopf:"human",haut:"brown",geschlecht:"w",zwiebelkopf:true,ruest:"leder_frau",ruestTon:"gold"},
    // effekt "frost"/"kopf" (25.08., Ausbau ueber Feuer hinaus, Bildbefund oben in
    // subclass-archetypes.ts: "Eiskoenigin ... haelt eine leuchtend blaue Eiskugel in der
    // erhobenen Hand, Frostkristalle und Eiswaende im Hintergrund"): der Baukasten kennt
    // keine gehaltene Eiskugel, deshalb "kopf" als naechstliegende Naeherung fuer eine
    // umgebende Frost-Aura statt der konkreten Handgeste.
    // 16.10., Sprite-Fit 3-Sterne-Batch A: ruestTon von "gold" auf die NEUE Rampe "eis"
    // (s. oben) umgestellt — das Portrait zeigt ein helles Eisblau-Weiss mit nur
    // Gold-FILIGRAN als Akzent, nicht durchgehend Gold (s. public/portraits/clara.jpg).
    // effekt:frost/kopf war schon gesetzt (passender Eis-Schein). Verbleibende Luecke: die
    // leuchtende Kristallkugel in der erhobenen Hand — effekt sitzt als allgemeiner Schein
    // am Kopf, es gibt keinen Hand-Requisiten-Slot fuer eine gehaltene Kugel.
    "Clara":              {deaktiviert:true,kopf:"human",haut:"light",krone:true,haar:"haar_lang",haarTon:"white",geschlecht:"w",ruest:"leder_frau",ruestTon:"eis",effekt:{typ:"frost",pos:"kopf"}},
    // Bild: "Spinnenhybride mit menschlichem Oberkoerper, acht lange gepanzerte Spinnenbeine
    // als Unterleib" (subclass-archetypes.ts) — Chris' ausdruecklicher Wunsch, dass Arachna
    // "wirklich Spinnenbeine bekommt". public/sprites/insekt/spinnenwesen_walk.png (Arachne,
    // Stendhal) zeigt genau das: menschlicher Oberkoerper mit grauem Haar, Spinnen-Hinterleib
    // mit vier Beinpaaren. Lag seit 25.08. beschafft im Repo, war nie verdrahtet.
    // Nachlieferung (13.10., Sprite-Fit): spinnenwesen.png zeigt bereits die richtige
    // Halb-Mensch-Halb-Spinne-Silhouette (menschlicher Oberkoerper mit langem Haar auf
    // Spinnenbeinen), aber in gedeckten Oliv-/Grautoenen — das Portrait zeigt eine dunkel-
    // GOLDENE Ruestung mit stacheliger Krone (s. public/portraits/arachna.jpg).
    // vollbildFarbeModus:"farbe" (CSS "color"-Blend, s. bHolEingefaerbt-Kommentar) auf
    // warmes Bronze-Gold statt der natuerlichen Olivtoene — naehert den ornamentalen
    // Gold-Look an. UNVOLLSTAENDIGE NAEHERUNG: keine Krone (kein Overlay-Slot fuer vollbild-
    // Kreaturen).
    // 16.10., Sprite-Fit 3-Sterne-Batch A (reine Neubewertung, KEINE Rezeptaenderung): die
    // Gold-Silhouette-Spinnenform trifft bereits, und die einzige dokumentierte Luecke
    // (Krone) ist GENAU EIN benennbares Merkmal — passt exakt auf die 4-Sterne-Definition
    // ("ein Satz, ein nachruestbares Element"), nicht auf 3 ("mehrere Baustellen"). Bisher
    // bei 3 Sternen stehengeblieben, obwohl die eigene Begruendung schon den 4-Sterne-Fall
    // beschrieb — hier per Score-folgt-dem-Sprite korrigiert.
    "Arachna":            {vollbild:"spinne",vollbildFarbe:"#8a6a2a",vollbildFarbeModus:"farbe"},
    // Bild: "Massiver Kampfroboter mit riesiger Kanone am Arm, keine Klinge, Grossstadt bei
    // Nacht" (subclass-archetypes.ts). Stand bislang in KEINEM BAU-Eintrag — lief also als
    // BAU_STD, ein ganz gewoehnlicher Mensch in Lederruestung, obwohl der Bildbefund
    // eindeutig einen Roboter zeigt. 26.08., NEU: vollbild:"mech_gross" (Skorpio SciFi Pack,
    // s. public/sprites/monster/quellen.json) statt eines Baukasten-Menschen — der grosse
    // Kampf-Mech traegt eine eingebaute Schulterkanone, die "riesige Kanone am Arm" naeher
    // trifft als jeder Waffen-Layer im Baukasten.
    "Robofighter":        {vollbild:"mech_gross"},
    // Bild: "Riesiger TRANSFORMER-artiger Kampfroboter mit Fahrzeugteilen im Koerper,
    // leuchtenden Bernstein-Lichtlinien, geballten Metallfaeusten ohne Fernwaffe, brennende
    // Stadt" (subclass-archetypes.ts). 24.08. war der Ork-mit-Sturmgewehr-Behelf schon ein
    // Fortschritt gegenueber Bogen (s. Kommentar-Historie unten), traf aber immer noch nicht
    // den Bildbefund: ein Ork ist kein Transformer, und "ohne Fernwaffe" widerspricht der
    // gefuehrten Waffe. 26.08., ERST vollbild:"mech_gross" (derselbe grosse Mech wie bei
    // Robofighter) — trifft "Riesiger ... Kampfroboter" zwar besser als der Ork, macht
    // Tavascron aber Pixel-fuer-Pixel IDENTISCH mit Robofighter, obwohl beide laut Bildbefund
    // verschiedene Charaktere sind (Robofighter: Kanonen-Arm, kein Nahkampf; Tavascron:
    // Transformer, Faeuste, KEINE Fernwaffe). Skorpio-Paket bei "mech_gross" oben bereits
    // vollstaendig ausgeschoepft (kein zweites Motiv darin) — deshalb NEU ausserhalb des
    // Pakets gesucht: "Mechs 64x64" (CruzR, OGA, CC-BY-SA 3.0/GPL 3.0, s. quellen.json),
    // ein komplett anderer, 3D-gerenderter Kampfmech (kein LPC-Pixelart). vollbild:
    // "mech_transformer" jetzt fuer Tavascron, "mech_gross" bleibt bei Robofighter (dessen
    // eingebaute Schulterkanone die groessere Naehe zum Bildbefund hat) — beide sehen im
    // Spiel jetzt wieder unterscheidbar aus.
    // Nachlieferung (13.10., Sprite-Fit 1-Stern-Anker, nach erneuter Pruefung bei
    // ECHTER 64x64-Vorschaugroesse — keine gezoomte Bewertung): walker3.png
    // ("mech_transformer", bisher hier verdrahtet) ist zwar ein echter Mech, aber die
    // Standard-QA-Blickrichtung "rechts" trifft per rowMap genau dessen Profilzeile, die
    // im eigenen quellen.json-/VOLLBILD_SCHLAEGER-Kommentar oben selbst als "ungewoehnliche,
    // schwer lesbare Haltung" dokumentiert ist — bei 64x64px kaum noch als Mech erkennbar,
    // deckt sich mit der bisherigen 1-Stern-Note. mech_transformer_walk.png NICHT angetastet
    // (bleibt fuer Objekte, die diese Pose nicht in der Standardansicht zeigen, verfuegbar),
    // stattdessen auf mech_gross_walk.png (Skorpio/CruzR "Mechs 64x64"-Paket, selbe Quelle
    // wie Robofighter, s. VOLLBILD_SCHLAEGER/quellen.json oben) umgehaengt: alle vier
    // Blattzeilen zeigen einen AUFRECHTEN, aus jeder Richtung lesbaren Kampfmech mit
    // eingebauter Schulterkanone, Front-Zeile hat sogar schon ein blau leuchtendes
    // Visier/Auge eingezeichnet — naeher am Portrait (massiver Mech, Kopfvisier, blaue
    // Leuchtakzente) als die alte Profilpose. KEINE Asset-Exklusivitaet (Chris' Grundsatz,
    // s. sprite-fit-bewertungssystem.md): Robofighter behaelt dieselbe Quelle unveraendert,
    // nur Tavascron bekommt zusaetzlich vollbildFarbe (kaltes Stahlblau statt des
    // natuerlichen Sandtons) — macht beide im Spiel weiterhin unterscheidbar UND schiebt
    // Tavascrons Gesamtfarbe Richtung des leuchtend blauen Portraits. UNVOLLSTAENDIGE
    // NAEHERUNG, nicht liegengelassen: kein echtes "Transformer"-Silhouette-Detail
    // (Doppelfaeuste/Transformer-Formensprache aus dem Portrait), nur ein genereller
    // schwerer Kampfmech mit blauem Lichtakzent — fuer die naechste Iteration offen.
    // 16.10., Sprite-Fit 3-Sterne-Batch C: effekt "frost"/"koerper" ergaenzt (hellblau-
    // weiss, schwebend, s. EFFEKT_ARTEN) — Portrait zeigt kraeftiges CYAN-NEON-Leuchten an
    // Visier, Gelenken und Schulterwaffen ueber den ganzen Mech verteilt; das Stahlblau-
    // Grundcolorit (vollbildFarbe) traf schon den Farbton, aber keinerlei Leuchten selbst.
    // "frost" ist die naechstliegende der bestehenden Effekt-Paletten (hellblau/weiss,
    // s. Clara/Xerathis). Die Transformer-Doppelfaust-Silhouette bleibt die eine
    // verbliebene, nicht per Recolor/Effekt behebbare Luecke (anderes Blatt noetig, s.
    // Kommentar oben) — damit genau EIN benennbarer Rest-Punkt statt mehrerer.
    "Tavascron":          {vollbild:"mech_gross",vollbildFarbe:"#5c84ab",effekt:{typ:"frost",pos:"koerper"}},
    // Bild: "Blonde Kriegerin in goldener Plattenruestung, schwingt einen grossen
    // Kriegshammer ueber dem Kopf, Vogel-Wappenschild an der Seite" (subclass-archetypes.ts).
    // ruest:"plate" war die MAENNLICHE Platten-Ebene — der Baukasten hatte bislang JEDE
    // Ruestung nur in male. 26.08., NEU: ruest:"plate_frau" (r_frau.png, weiblicher Zuschnitt)
    // + hose:"beine_frau" (echte weibliche Bein-Ruestung statt der Farbtausch-Naeherung) —
    // dieselbe goldene Faerbung traegt jetzt Torso UND Beine.
    // 16.10., Sprite-Fit 3-Sterne-Batch A: schild:true NEU ergaenzt (bislang gar kein
    // Schild im Rezept, obwohl das Portrait einen grossen Wappenschild zeigt, s.
    // public/portraits/catherine.jpg). ruest:"plate_frau"+ruestTon:"gold" treffen die
    // massive goldene Plattenruestung bereits (der alte fehlendesDetail-Text "Plattenruestung
    // fehlt" war stale — ueberprueft, stimmt nicht mehr). Verbleibende Luecken: der
    // Kriegshammer (kein Hammer-Blatt im Baukasten, naechstliegende Alternative
    // "zweihaender" ist ein Krummschwert/Saebel, keine bessere Naeherung an einen Hammer)
    // und das Vogel-/Phoenix-Wappen auf dem Schild (kein Wappen-Textur-Slot) — zwei
    // unabhaengige Luecken, bleibt bei 3 Sternen.
    "Catherine":          {deaktiviert:true,kopf:"human",haut:"light",ruest:"plate_frau",hose:"beine_frau",ruestTon:"gold",haar:"haar_lang",haarTon:"blonde",waffe:"schwert",geschlecht:"w",schild:true},
    // effekt "arkan"/"koerper" (26.08., Ausbau ueber Feuer hinaus, Bildbefund oben:
    // "goldene ARKANE Lichtschlieren wirbeln um sie" — das Bild nennt den Effekttyp fast
    // woertlich beim Namen; "koerper" statt "kopf", weil die Schlieren laut Bild um die
    // ganze Figur wirbeln, nicht nur um den Kopf).
    // Nachlieferung (13.10., Sprite-Fit): Portrait zeigt eine Gelehrte in cremefarben-
    // GOLDENER, bestickter Robe mit Brille, haelt ein aufgeschlagenes Buch, goldener
    // Lichtwirbel um sie herum (s. public/portraits/breeze.jpg). Haarfarbe (dunkelbraun)
    // war schon korrekt. ruestTon NEU "gold" statt des Default-Lederbrauns — naehert die
    // cremegoldene Robe an (RUEST_TON "gold"-Rampe, s. Byrd/Moonveil oben), effekt:"arkan"
    // (funkelnder Lichtschein, s. EFFEKT_ARTEN) bleibt fuer den Lichtwirbel. UNVOLLSTAENDIGE
    // NAEHERUNG: keine Brille (kein Requisiten-Slot im Baukasten) und kein Buch-Requisit
    // (kein "Buch"-Layer vorhanden, anders als Stab/Schwert/Axt — ein Zauberstab waere eine
    // FALSCHE Requisite, keine Naeherung an ein Buch, deshalb bewusst unbewaffnet gelassen
    // statt eine irrefuehrende Waffe zu erzwingen).
    // 16.10., Sprite-Fit 3-Sterne-Batch A (gegengeprueft, keine Aenderung): Brille und
    // aufgeschlagenes Buch sind zwei unabhaengige Requisiten ohne Slot im Baukasten (kein
    // gemeinsamer Nenner, der sie in einem Satz zusammenfasst) — bleibt bei 3 Sternen.
    "Breeze":             {deaktiviert:true,kopf:"human",haut:"light",ruest:"leder_frau",ruestTon:"gold",haar:"haar_lang",haarTon:"dark_brown",geschlecht:"w",effekt:{typ:"arkan",pos:"koerper"}},
    "Wu Tang":            {deaktiviert:true,kopf:"human",haut:"amber",haar:"haar_lang",haarTon:"black",geschlecht:"w",hoerner:true,ruest:"leder_frau"},
    // Bild (subclass-archetypes.ts): "Riesige schwarze Daemonengestalt mit Hoernern, weit
    // ausgebreiteten Fluegeln und leuchtend weissen Augen, umklammert schuetzend ein kleines
    // Kind, mehrere Pfeile stecken in Koerper und Fluegeln." 26.08., NEU: fluegel:"fledermaus"
    // statt true (fluegel_fledermaus_bg/fg, animiert, schwarz) trifft "weit ausgebreitete",
    // ausdruecklich SCHWARZE Fluegel direkt. hoerner:"gebogen" statt true (hoerner_gebogen) —
    // echte Hoerner direkt am Kopf statt der Helm-Herkunfts-Ebene, kein Helm im Bild erwaehnt.
    // Waffen-Check (26.08.): bewusst OHNE `waffe`. Der Bildbefund schliesst eine Waffe
    // ausdruecklich aus (schuetzt das Kind mit dem eigenen Koerper, "keine Fernkampf-Magie zu
    // sehen") — hier ist es kein fehlendes Indiz, sondern ein positiver Beleg fuer Unbewaffnet.
    // 16.10., Sprite-Fit 3-Sterne-Batch A: haut von "black" auf die NEUE Rampe "schwarz"
    // umgestellt — per renderProbe gegengeprueft rendert "black" NICHT schwarz, sondern die
    // LPC-Hautton-Konvention fuer dunkle Haut (warmes Braun mit schwarzen Schatten, s.
    // Kommentar bei der neuen HAUT-Rampe oben), waehrend das Portrait einen mattschwarzen
    // Daemonen-Titan zeigt — die alte Begruendung "schwarze Farbe...fehlt" hatte also RECHT,
    // obwohl haut:"black" schon gesetzt war (Namensverwechslung Hautton vs. RGB-Schwarz).
    // skala:1.3 NEU ergaenzt (s. bauSkala, bereits bei Bloater/Burster/Mushu verwendet) fuer
    // die "massive, bedrohliche Statur" — der Daemon dominiert das Portrait als Titan, nicht
    // als kleiner Imp. effekt:{typ:"frost",pos:"kopf"} NEU ergaenzt als naechstliegende
    // verfuegbare Palette (helles Eisblau-Weiss) fuer die weiss leuchtenden Augen — kein
    // reinweisser Effekt-Typ vorhanden, "frost" kommt dem am naechsten. Gebogene Hoerner und
    // Fledermausfluegel trafen bereits. Verbleibende Luecke: kein eigener Daemonen-Kopf im
    // Baukasten — kopf:"orc" bleibt die naechstliegende gehoernte, monstroese Gesichtsform.
    "Dyrth":              {deaktiviert:true,kopf:"orc",haut:"schwarz",hoerner:"gebogen",fluegel:"fledermaus",skala:1.3,effekt:{typ:"frost",pos:"kopf"}},
    // Bild (public/portraits/shroomgator.jpg): grosser, am Boden liegender/kriechender
    // Alligator-Koerper (vier Beine, langer Schwanz, breite Zahn-Schnauze), komplett
    // bewachsen mit Moos und roten, weissgepunkteten Fliegenpilzen — ein echtes
    // Reptil-Quadruped, KEIN Humanoid. Hatte VORHER GAR KEINEN eigenen Eintrag hier und
    // lief komplett ueber BAU_STD/den Rassen-Fallback (Mensch in Leder) — traf die Form
    // ueberhaupt nicht (1-Stern-Fall nach der Sprite-Fit-Rubrik, "kein sinnvoller Bezug").
    // vollbild:"krokodil" (s. VOLLBILD-Tabelle oben fuer Herkunft/Zeilen-Zuordnung/
    // Einschraenkungen) + vollbildFarbe moosig-dunkelgruen (statt des saftigen Hellgruens
    // im Rohblatt) + effekt "pilz"/"koerper" (neuer Effekt-Typ, s. EFFEKT_ARTEN: feste
    // rote weissgepunktete Kreise statt schwebender Partikel) fuer die angedeuteten
    // Fliegenpilz-Huete. Nach Chris' Grundsatz (01.09., "kein perfektes Asset gefunden"
    // ist keine Endmeldung mehr) bewusst eine UNVOLLSTAENDIGE Naeherung eingebaut statt
    // gar nichts: das Krokodil-Blatt hat weder Moos-/Pilz-Textur noch die Zahnreihe/
    // Klauen aus dem Portrait, und es ist ein Krokodil (breitere, flachere Schnauze),
    // kein Alligator im engeren zoologischen Sinn — beides klar besser als der bisherige
    // generische Menschen-Fallback, s. Agenten-Bericht fuer Vorher/Nachher.
    "Shroomgator":        {vollbild:"krokodil",vollbildFarbe:"#4a6741",effekt:{typ:"pilz",pos:"koerper"}}
  };
  // 30.10., Chris: die alten LPC-Baukasten-Charaktere (kopf/haut/ruest) sehen im Vergleich
  // zu den neuen PixelLab-Vollbild-Sprites zu "schlecht" aus. Nicht loeschen, nur aus dem
  // Spiel nehmen: deaktiviert:true auf dem jeweiligen BAU-Eintrag faellt hier durch, der
  // Name verschwindet aus BAU und jede der ueber 20 BAU[name]||BAU_STD-Stellen im Code
  // nimmt automatisch den generischen BAU_STD-Platzhalter statt der alten Optik.
  for(const k in BAU){ if(BAU[k].deaktiviert) delete BAU[k]; }
  const BAU_STD={kopf:"human",haut:"light",ruest:"leder"};

  // GROESSEN-SKALIERUNG (01.09., Chris: "die Groessen scheinen sich noch nicht
  // auszuwirken, Lava Golem muesste ja groesser sein als die anderen Spieler"). Quelle ist
  // data/generated/oly-player-groesse.json (Skala 1-10, ueber den Adapter/die SQUAD/OPP-
  // Objekte als p.groesse durchgereicht, s. arena-kader-adapter.ts::zuArenaSpieler und
  // die Uebernahme in u.groesse bei jedem Einheiten-Bau, z.B. bauFeldspiel::bauSpieler).
  // Linearer Faktor 0,8 (Groesse 1) .. 1,3 (Groesse 10) auf dh/dw UND den Boden-Anker
  // (y-46 etc.) — reine ZEICHEN-Groesse, ruehrt an keiner Position/Trefferbox der
  // Simulation (u.x/u.y bleiben unangetastet, nur x/y-Uebergaben an ctx.drawImage/die
  // Partikel-/Riss-Routinen skalieren mit). Fehlender/ungueltiger Wert (null, Rask z.B.,
  // oder gar kein groesse-Feld bei den paar Diagnose-Aufrufen wie renderProbe) faellt auf
  // 1.0 zurueck — nicht auf die formal bei Skala 5 errechenete 1,022, sondern exakt 1.0,
  // "normalgross", wie Chris es fuer den Default vorgegeben hat.
  // STAERKERE SPREIZUNG (18.12., Chris: "die Differenzen bei Groessen mehr hervorstechen,
  // Groesse 5 = Faktor 1"). Nur Anzeige. Stuetzwerte je Groesse 1..10, dazwischen linear.
  // Rueckweg: window.__olyFigurGroesse="alt" VOR dem Laden (oder zur Laufzeit) -> alte
  // gerade Kurve 0,8..1,3.
  const GROESSE_KURVE_NEU=[0.40,0.60,0.75,0.85,1.00,1.15,1.25,1.40,1.60,1.80];
  function groesseFaktor(g){
    if(typeof g!=="number"||!Number.isFinite(g))return 1;
    if(window.__olyFigurGroesse==="alt")return 0.8+(g-1)/9*0.5;
    const x=Math.min(10,Math.max(1,g))-1, i=Math.min(8,Math.floor(x)), t=x-i;
    return GROESSE_KURVE_NEU[i]+(GROESSE_KURVE_NEU[i+1]-GROESSE_KURVE_NEU[i])*t;
  }

  // ============== WARUM DER FAKTOR ALLEIN NICHT REICHT ==============
  //
  // Chris: "skalier bitte die groessen ich will schon sehen dass ein lava golem groesser
  // ist als ein tidesprinter oder so". Nachgemessen war er es nicht immer — und der Grund
  // liegt nicht im Faktor, sondern in den Blaettern.
  //
  // Die Sprite-Blaetter sind unterschiedlich hoch GEZEICHNET: eine 64er-Zelle ist bei der
  // einen Figur bis oben gefuellt (Krone, Hoerner, Haar, Fluegel), bei der naechsten bleibt
  // ein Drittel Luft. Gemessen ueber den Kader reichen die Inhaltshoehen von 46 bis 62 px,
  // also Verhaeltnis 1,34. Der Groessenfaktor spannt ueber die tatsaechlich vergebenen
  // Groessen (5 bis 8) nur 1,02 bis 1,19, also 1,16 — WENIGER als die Blattstreuung. Das
  // Blatt gewinnt, und dann steht eine Figur der Groesse 5 hoeher auf dem Eis als eine der
  // Groesse 7.
  //
  // DIE HOEHENKORREKTUR macht die Blattstreuung weg, statt den Faktor aufzublasen. Sie
  // misst einmal je Figur, wie hoch ihr Blatt WIRKLICH zeichnet, und skaliert auf eine
  // gemeinsame Bezugshoehe. Danach ist die Bildschirmhoehe proportional zum Faktor — und
  // damit zur eingestellten Groesse, so wie Chris' Groessen-Sheet es meint.
  //
  // GEMESSEN STATT TABELLIERT. Eine generierte Tabelle waere die zweite Kopie derselben
  // Wahrheit, und genau daran ist in diesem Projekt schon einmal etwas auseinandergelaufen
  // (die Slot-Profile im Motor gegen die in matchday-slot-roles.ts). Die Messung laeuft
  // deshalb einmal je Figur beim ersten Zeichnen und liegt danach im Zwischenspeicher: ein
  // 64x64-Offscreen-Bild, ein Alpha-Durchlauf, zwoelf Mal je Spiel.
  //
  // GEDECKELT auf HOEHEN_KORR_MIN..MAX: eine Figur, deren Blatt extrem flach oder extrem
  // hoch zeichnet, soll nicht bis zur Unkenntlichkeit gestaucht oder gestreckt werden. Wer
  // an den Deckel stoesst, behaelt einen Rest Blattcharakter — das ist ehrlicher, als ein
  // Kraken-Blatt auf Menschenhoehe zu quetschen.
  const HOEHEN_BEZUG=52;        // PLATZHALTER: Median der gemessenen Blatthoehen im Kader
  const HOEHEN_KORR_MIN=0.80, HOEHEN_KORR_MAX=1.25;
  const hoehenKorrSpeicher=new Map();
  // Zwischenspeicher der gemessenen Vollbild-Blattspannen (s. blattSpanne() in
  // zeichneSprite) — auf Modulebene, damit er ueber Aufrufe hinweg haelt, wie
  // hoehenKorrSpeicher direkt darueber.
  const blattSpanneSpeicher=new Map();
  //
  // DIE MESSUNG MUSS SICH SELBST AUSSPERREN (13.09., s. docs/design/hoehenkorrektur-
  // rekursion-13-09.md fuer die vollstaendige Messreihe). Der Messdurchlauf unten ruft
  // zeichneSprite() auf, und zeichneSprite() rechnet in seiner ersten Zeile
  // `Z=groesseFaktor(u.groesse)*hoehenKorrektur(u)*bauSkala(b)` — also hoehenKorrektur()
  // fuer DENSELBEN Namen zurueck. Solange der Zwischenspeicher erst NACH der Messung
  // gefuellt wurde, fand dieser Rueckruf nichts vor und mass erneut: gemessen 1057 bis 2309
  // Ebenen tief, bis der JS-Stapel ueberlief. Den RangeError schluckte das try/catch daneben
  // lautlos.
  //
  // Und beim Abwickeln kippte der Wert dann hin und her, weil jede Ebene das Bild der Ebene
  // darunter MISST: Ebene n zeichnet mit dem korr von Ebene n+1. Johanna, echte Messreihe:
  // Z=1 -> Blatt 49 px -> korr 52/49 = 1,061; damit gezeichnet -> 52 px -> korr 52/52 = 1,000;
  // damit gezeichnet -> wieder 49 px -> wieder 1,061 ... Ein sauberer Zweierzyklus, und
  // gespeichert wurde, was die AEUSSERSTE Ebene gerade in der Hand hielt — also die PARITAET
  // der zufaelligen Ueberlauftiefe. Nachgewiesen, indem dieselbe Figur aus verschieden tiefen
  // Aufrufstapeln gemessen wurde: Johanna 1,000/1,061, Krag'Zul 1,000/0,881, Alarm
  // 1,000/0,813 — je nachdem, wie viel Stapel gerade frei war. Damit war der Wert, den die
  // Arena fuer eine Figur benutzt, nicht reproduzierbar, und in ungefaehr der Haelfte der
  // Faelle fiel er auf 1,000 zurueck, d.h. die Korrektur fand gar nicht statt.
  //
  // Die Sperre ist eine Zeile: VOR der Messung eine 1 in den Zwischenspeicher legen. Der
  // Rueckruf aus zeichneSprite() findet sie, gibt 1 zurueck, und die Messfigur wird genau so
  // gezeichnet, wie der Kommentar direkt darueber es immer gemeint hat — "ohne Groesse, so
  // misst der Durchlauf das BLATT, nicht das Ergebnis". Ein Zeichendurchlauf statt zweitausend.
  function hoehenKorrektur(u){
    if(!u||!u.n)return 1;
    if(hoehenKorrSpeicher.has(u.n))return hoehenKorrSpeicher.get(u.n);
    hoehenKorrSpeicher.set(u.n,1);
    let korr=1;
    try{
      // DOPPELT SO GROSSE MESSLEINWAND wie die Zelle. Bei 64x64 klebt ein hohes Blatt
      // (Krone, Hoerner, Fluegel) oben an der Kante und wird zu KLEIN gemessen — und
      // ausgerechnet die Figuren, die die Korrektur am noetigsten haben, bekaemen dann
      // keine. Nachgemessen betraf das vier von elf Figuren im Kader.
      const MESS=128, ankerY=MESS*46/64;
      const c=document.createElement("canvas"); c.width=MESS; c.height=MESS;
      const cx=c.getContext("2d"); cx.imageSmoothingEnabled=false;
      // Messfigur ohne Groesse: so misst der Durchlauf das BLATT, nicht das Ergebnis.
      zeichneSprite(cx,{n:u.n,x:MESS/2,y:ankerY,vx:5,vy:0,id:0,lunge:0,down:false,side:0,hop:0},MESS/2,ankerY,false);
      const px=cx.getImageData(0,0,MESS,MESS).data;
      let oben=null,unten=null;
      for(let y=0;y<MESS;y++)for(let x=0;x<MESS;x++)
        if(px[(y*MESS+x)*4+3]>16){ if(oben==null)oben=y; unten=y; break; }
      const hoehe=(oben==null)?0:unten-oben+1;
      // Steht die Figur trotz der grossen Leinwand an der Kante, ist die Zahl eine
      // Untergrenze — dann lieber gar nicht korrigieren als falsch.
      if(hoehe>8&&oben>0&&unten<MESS-1)korr=Math.max(HOEHEN_KORR_MIN,Math.min(HOEHEN_KORR_MAX,HOEHEN_BEZUG/hoehe));
    }catch(e){ korr=1; }
    hoehenKorrSpeicher.set(u.n,korr);
    return korr;
  }

  // BAU-SKALA (04.09., Bloater-Sichtcheck: data/generated/sprite-fit-bewertung.json, 2/5
  // Sterne, Begruendung woertlich "die Statur ist viel zu klein"). groesseFaktor(u.groesse)
  // oben skaliert nach der SPIELER-Groesse aus data/generated/oly-player-groesse.json
  // (0,8..1,3, ueber den Adapter durchgereicht) — eine reale Kader-Eigenschaft, kein Hebel,
  // den ein einzelner BAU-Eintrag hier ueberschreiben duerfte oder in der freistehenden
  // Vorschau (renderProbe ohne window.__olyArenaKader, s. scripts/erzeuge-sprite-vorschauen.mjs)
  // ueberhaupt zu fassen bekommt: "Bloater" steht nicht im lokalen Notfall-SQUAD/OPP-Array
  // weiter unten, kaderEintrag bleibt dort also undefined und der Faktor faellt auf 1 zurueck
  // — GENAU der Pfad, ueber den sprite-fit-bewertung.json (das die 144 PNGs aus
  // public/sprites/preview/ bewertet) das Sprite rendert. Ohne einen zweiten, vom
  // Kader-Datensatz unabhaengigen Hebel bliebe Bloater dort exakt so klein wie bisher, egal
  // was am Datensatz gepflegt wird.
  // b.skala (NEU, generischer Multiplikator, Default 1 fuer jeden bestehenden BAU-Eintrag,
  // der ihn nicht setzt) ist deshalb ein zweiter, rein optischer Faktor AUF b-Ebene, genau
  // wie b.vollbildFarbe/b.effekt/b.gluehenderRiss — unabhaengig von u.groesse, multipliziert
  // aber mit demselben Z nach demselben Prinzip (reine Zeichen-Groesse, ruehrt an keiner
  // Trefferbox/Position der Simulation). Recherche VOR dieser Entscheidung (s. Bericht
  // docs/design/bloater-modell-verbessert.md): weder im Repo (public/sprites/**) noch im
  // Universal-LPC-Spritesheet-Character-Generator (sheet_definitions/body/body.json) gibt es
  // einen eigenen "fett/dick/obese/ogre"-Koerpertyp — nur male/muscular/female/pregnant/teen/
  // child, und die Zombie-Variante (body_zombie.json) kennt nur male/female/teen, keine
  // Groessenvariante. Ein genereller Skalierungshebel je BAU-Eintrag ist damit die einzige
  // Moeglichkeit, eine Figur GEZIELT groesser zu machen, ohne ihr Blatt zu tauschen.
  function bauSkala(b){ return (b&&typeof b.skala==="number"&&b.skala>0)?b.skala:1; }

  // LEUCHTENDER BAUCH (04.09., derselbe Bildbefund oben: "der riesige, leuchtend-orange
  // aufgeblaehte Bauch — das zentrale Merkmal — fehlt komplett"). Das bestehende
  // b.effekt/zeichnePartikelEffekt-System (s. EFFEKT_ARTEN unten, in zeichneSprite
  // verschachtelt) zeichnet wandernde/wabernde PARTIKEL ueber eine ganze Zone — kein fest
  // positionierter, grosser, EINZELNER Kreis an einer bestimmten Koerperstelle. Fuer einen
  // "riesigen leuchtend-orangen Bauch" (Portrait: kugelrund, rissige lavaartig gluehende
  // Oberflaeche) reicht das nicht.
  //
  // EIGENSTAENDIGE FUNKTION AUF MODULEBENE statt in zeichneSprite verschachtelt (anders als
  // zeichneRiss/zeichneKern dort): figur() — die Kader-Karte/das Aufstellungs-Board, eigene
  // 40x50-Ikone, eigene Skalierung — braucht dieselbe Optik, nur kleiner, und figur() ist
  // eine eigene Funktion neben zeichneSprite, keine Verschachtelung darin. Genau das Muster,
  // das figur() fuer jede andere Ebene ohnehin schon faehrt (z.B. b.gluehenderKern im
  // reiherMech-Zweig dort: eigene, kleinere Zeichnung statt eines gemeinsamen Grossformats).
  //
  // BEWUSST OHNE ZEIT-PULS — dieselbe Lehre wie bei b.gluehenderRiss (Kommentar dort, Chris
  // live in der Arena 01.09.: "der Riss taucht nur ab und zu auf, muesste aber permanent
  // sein"): ein Bauch, der zwischendurch verblasst, waere derselbe Fehler. Feste Alpha-Werte
  // statt eines Zeitpulses.
  //
  // KORREKTUR 04.09. (zweiter Durchlauf, s. docs/design/bloater-modell-verbessert.md
  // Abschnitt "Korrektur 04.09."): die erste Fassung wurde nur an einem gezoomten
  // Vorher/Nachher-Screenshot abgenommen, nicht an der echten Galerie-Groesse (64px,
  // renderProbe("Bloater") ohne Argumente). Bei tatsaechlicher Pixelgroesse verschwammen
  // drei halbtransparente, ueberlappende Kreise (0.30/0.68/0.92 Alpha) zu einem unscharfen
  // Fleck ohne erkennbare Kante — Chris zu Recht: "keine ahnung was das ist was du daraus
  // gemacht hast". Zwei Aenderungen dagegen, beide an renderProbe("Bloater") in allen vier
  // Blickrichtungen bei echten 64px geprueft (kein Zoom):
  //   1. FLEISCH-SOCKEL zuerst: eine breite, flache Ellipse in dunklem, fauligem Gruenton
  //      (dunkler als die Zombie-Haut, damit sie sich davon absetzt) UNTER dem Glutkreis,
  //      seitlich ueber die duenne Koerpersilhouette hinausragend — die Woelbung ist damit
  //      schon als Koerperform da, bevor ueberhaupt Farbe draufkommt (Auftrag Punkt 2,
  //      zweiter Gedankenstrich: "eine einfache ovale Unterlage ... UNTER dem Glut-Kreis").
  //   2. GLUT NAHEZU DECKEND statt alpha-verlaufend: drei konzentrische Kreise mit fixem,
  //      hohem Alpha (0.95 aussen bis 1 innen) statt 0.30/0.68/0.92 — bei 64px liest sich
  //      das als klar abgegrenzte Kugel statt als Lichtschein. Ein duenner, fast schwarzer
  //      Konturring (BAUCH_RISS, deckend) UM den ganzen Kreis setzt ihn zusaetzlich sichtbar
  //      vom Koerper ab, wie ein echtes Koerperteil und nicht wie ein aufgeklebter Sticker.
  //   Dazu ein kleiner heller Glanzfleck oben links (klassischer Kugel-Trick: ein Lichtpunkt
  //      verrät Woelbung schneller als jeder Farbverlauf) und die vier Risslinien aus der
  //      ersten Fassung unveraendert (funktionierten schon vorher, s. Vorher/Nachher-PNGs).
  // Palette identisch zu EFFEKT_ARTEN.feuer/RISS_GLUT uebernommen (Chris' Auftrag: "nicht
  // fuer jeden Effekttyp eine komplette Kopie") statt einer dritten Orange-Tabelle fuer
  // denselben Ton.
  const BAUCH_GLUT=["#ff8c1a","#ffcf40","#ff4d1a"], BAUCH_RISS="#2a0d04", BAUCH_SOCKEL="#3d4a2e";
  function zeichneLeuchtenderBauch(ctx,cx,cy,radius){
    // 1) Fleisch-Sockel: breiter/flacher als der Glutkreis und tiefer angesetzt (cy+radius*0.22),
    // damit er seitlich UND unten sichtbar uebersteht statt vom Glutkreis komplett verdeckt zu
    // werden — genau die "Woelbung der Koerpersilhouette", die der vorigen Fassung fehlte.
    ctx.globalAlpha=1;ctx.fillStyle=BAUCH_SOCKEL;
    ctx.beginPath();ctx.ellipse(cx,cy+radius*0.22,radius*1.38,radius*1.08,0,0,Math.PI*2);ctx.fill();
    // 2) Dunkler Konturring, deckend, damit sich der Glutkreis als eigenstaendige Form vom
    // Sockel/Koerper absetzt statt nahtlos ineinanderzulaufen.
    ctx.fillStyle=BAUCH_RISS;
    ctx.beginPath();ctx.arc(cx,cy,radius*1.04,0,Math.PI*2);ctx.fill();
    // 3) Glutkugel: drei konzentrische, fast deckende Kreise (kein Verlauf mehr) fuer eine
    // klare, kugelrunde Kante bei 64px statt eines verwaschenen Farbtupfers.
    ctx.globalAlpha=0.95;ctx.fillStyle=BAUCH_GLUT[2];
    ctx.beginPath();ctx.arc(cx,cy,radius*0.94,0,Math.PI*2);ctx.fill();
    ctx.globalAlpha=1;ctx.fillStyle=BAUCH_GLUT[0];
    ctx.beginPath();ctx.arc(cx,cy,radius*0.68,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=BAUCH_GLUT[1];
    ctx.beginPath();ctx.arc(cx,cy,radius*0.38,0,Math.PI*2);ctx.fill();
    // 4) Vier kurze Risslinien vom Rand Richtung Mitte (deterministisch aus festen Winkeln,
    // kein Math.random() — dieselbe Figur soll bei jedem Neuzeichnen gleich aussehen) fuer
    // die "rissige, lavaartig gluehende Oberflaeche" aus dem Bildbefund.
    ctx.globalAlpha=0.85;ctx.strokeStyle=BAUCH_RISS;ctx.lineWidth=Math.max(1,radius*0.1);
    ctx.lineCap="round";
    for(let i=0;i<4;i++){
      const winkel=i*1.571+0.4; // 4 Speichen im rechten Winkel, plus fester Offset gegen Symmetrie
      const x1=cx+Math.cos(winkel)*radius*0.9, y1=cy+Math.sin(winkel)*radius*0.9;
      const x2=cx+Math.cos(winkel+0.5)*radius*0.2, y2=cy+Math.sin(winkel+0.5)*radius*0.2;
      ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
    }
    // 5) Kleiner heller Glanzfleck oben links — der klassische Kugel-Trick, verraet die
    // Woelbung schneller als jeder Farbverlauf, gerade bei so wenigen Pixeln.
    ctx.globalAlpha=0.5;ctx.fillStyle="#fff3c4";
    ctx.beginPath();ctx.ellipse(cx-radius*0.34,cy-radius*0.4,radius*0.22,radius*0.13,-0.5,0,Math.PI*2);ctx.fill();
    ctx.globalAlpha=1;
  }

  // Welche Animation zu welchem Zustand gehoert — und wie viele Bilder sie hat.
  const ANIBILDER={walk:9,slash:6,shoot:13,hurt:6};

  // Blickrichtung aus der Bewegung: 0 hinten, 1 links, 2 vorn, 3 rechts.
  // `u.vizBlick` (0..3) setzt nur ein Zeichen-Stellvertreter (das Sprite-Argument der Bahn, nie ein
  // Spieler- oder Laeuferobjekt): der Aufrufer kennt die Richtung dann schon aus der Bewegung (mit
  // Hysterese, s. blickAusWinkel) -- auch fuer eine STEHENDE Figur, die in Laufrichtung schauen soll.
  function blickAus(u){
    if(u.vizBlick!=null&&u.vizBlick>=0&&u.vizBlick<=3)return u.vizBlick;
    if(Math.abs(u.vx||0)>Math.abs(u.vy||0)*1.2)return (u.vx||0)<0?1:3;
    if(Math.abs(u.vy||0)>2)return (u.vy||0)<0?0:2;
    return u.side%2===0?3:1; // Pod: Seite 0/2 links, 1/3 rechts (bfPodHome); im Duell wie side===0
  }
  // BLICKRICHTUNG AUS EINEM BEWEGUNGSWINKEL, MIT HYSTERESE (07.12., Chris live in der Staffel: "models
  // laufen zum teil falsch rum"). Eingang ist die Bewegungsrichtung auf dem BILDSCHIRM (tx,ty; y nach
  // unten), Ausgang die naechstliegende Blickrichtung im blickAus()-Schluessel. Damit eine Figur in der
  // Kurve nicht an der Sektorgrenze hin- und herflackert, bleibt die zuletzt gezeigte Richtung stehen,
  // bis der Winkel BLICK_HYSTERESE ueber die Grenze hinaus ist. Die Erinnerung liegt in einer WeakMap
  // NEBEN dem Laeufer (kein Feld am Objekt, Wertungs-Fingerabdruck unberuehrt), kein rr(), kein Zufall.
  //
  // VORBEREITET FUER ACHT RICHTUNGEN: gerechnet wird in BLICK_STUFEN Sektoren (Index k, 0 = Osten,
  // im Uhrzeigersinn auf dem Bildschirm: 1 SO, 2 S, 3 SW, 4 W, 5 NW, 6 N, 7 NO bei acht). Heute gibt
  // es je Figur nur vier Richtungen, BLICK_STUFEN ist darum 4. Kommen die Diagonalen (SO/NO, West =
  // gespiegelt), wird BLICK_STUFEN 8 und der Zeichner fragt `blickSektor()` nach k; fuer jede Figur
  // OHNE Diagonal-Streifen faellt BLICK_8_AUF_4 auf die naechste der vier Richtungen zurueck (die
  // Diagonale nach der Waagerechten, weil Laeufer auf der Bahn ueberwiegend seitlich laufen).
  const BLICK_STUFEN=4;
  const BLICK_HYSTERESE=0.24;                       // rad (~14 Grad) ueber die Sektorgrenze hinaus
  const BLICK_4_AUS_SEKTOR=[3,2,1,0];               // k bei vier Sektoren: O, S, W, N -> blickAus-Schluessel
  const BLICK_8_AUF_4=[3,3,2,1,1,1,0,3];            // k bei acht Sektoren -> blickAus-Schluessel (Rueckfall)
  const blickMerk=new WeakMap();                    // Laeufer -> {k, n} (nur Anzeige)
  function blickSektor(w,kVorher,n,hys){
    const breite=2*Math.PI/n;
    const norm=(a)=>{ a%=2*Math.PI; if(a>Math.PI)a-=2*Math.PI; if(a<-Math.PI)a+=2*Math.PI; return a; };
    if(kVorher!=null&&Math.abs(norm(w-kVorher*breite))<=breite/2+(hys==null?BLICK_HYSTERESE:hys))return kVorher;
    return ((Math.round(w/breite)%n)+n)%n;
  }
  // traeger: das Objekt, an dem die Hysterese haengt (der Laeufer); tx/ty: Bewegungsrichtung auf dem
  // Bildschirm. Ohne verwertbare Richtung (Betrag ~0) bleibt die zuletzt gezeigte stehen.
  function blickAusWinkel(traeger,tx,ty){
    const n=BLICK_STUFEN;
    let m=traeger?blickMerk.get(traeger):null;
    if(m&&m.n!==n)m=null;
    if(!(Math.abs(tx)+Math.abs(ty)>1e-9)||!isFinite(tx)||!isFinite(ty))
      return m?(n===8?BLICK_8_AUF_4[m.k]:BLICK_4_AUS_SEKTOR[m.k]):3;
    const k=blickSektor(Math.atan2(ty,tx),m?m.k:null,n);
    if(traeger&&(!m||m.k!==k)){ try{ blickMerk.set(traeger,{k,n}); }catch(e){} }
    return n===8?BLICK_8_AUF_4[k]:BLICK_4_AUS_SEKTOR[k];
  }

  // ACHT RICHTUNGEN FUER FIGUREN MIT DIAGONAL-STREIFEN (Chris, 13.12.: "Charaktere laufen nach oben, das Modell bewegt sich nach
  // rechts ... wir haben Nord, Sued, Ost, West und sogar schraeg"). Eigener Weg NEBEN blickAusWinkel(), damit kein anderer
  // Aufrufer (Takeshi, Staffel, TDM) sich aendert: gerechnet wird in acht Sektoren (k 0 = Osten, im Uhrzeigersinn auf dem Bildschirm:
  // 1 SO, 2 S, 3 SW, 4 W, 5 NW, 6 N, 7 NO), mit eigener Hysterese in einer eigenen WeakMap NEBEN dem Laeufer (nur Anzeige, kein
  // Feld am Objekt, kein Zufall). Ergebnis {k, r4}: r4 ist der blickAus()-Schluessel der naechsten der VIER Grundrichtungen
  // (BLICK_8_AUF_4, der Rueckfall fuer jede Figur OHNE Diagonal-Streifen), k geht als `vizBlick8` ins Zeichen-Argument, wo
  // zeichnePixelFigur() die Diagonale waehlt, falls die Figur sie hat.
  const BLICK8_HYSTERESE=0.17;                      // rad (~10 Grad) ueber die Sektorgrenze hinaus
  const blickMerk8=new WeakMap();                   // Laeufer -> k (nur Anzeige)
  function blickAusWinkel8(traeger,tx,ty){
    let k=traeger?blickMerk8.get(traeger):undefined;
    if(Math.abs(tx)+Math.abs(ty)>1e-9&&isFinite(tx)&&isFinite(ty)){
      k=blickSektor(Math.atan2(ty,tx),k==null?null:k,8,BLICK8_HYSTERESE);
      if(traeger){ try{ blickMerk8.set(traeger,k); }catch(e){} }
    }
    if(k==null)k=0;
    return {k,r4:BLICK_8_AUF_4[k]};
  }

  // VOLLBILD-CHARAKTERE (24.08.): manche neuen Monster-Blaetter (Golem/Kraken/Werwolf) sind
  // KEIN Ebenen-Baukasten wie kopf/body/ruest, sondern EIN fertiger Fremdkoerper — dieselbe
  // Idee wie zeichneFluegel (ein statisches Fremdbild direkt gezeichnet), nur mit eigenem
  // Gehzyklus statt einem einzelnen Standbild. b.vollbild ersetzt daher body/kopf/ruest/
  // Zubehoer KOMPLETT (s. Abbruch am Anfang von zeichneSprite), nicht nur eine Ebene.
  //
  // Frame-/Richtungsraster nachgezaehlt (nicht geraten), s. public/sprites/monster/quellen.json:
  //   golem_walk.png    448x256 = 7 Spalten x 4 Reihen zu 64x64, LPC-Standardreihenfolge
  //                      (0 hinten/1 links/2 vorn/3 rechts) — deckt sich mit blickAus().
  //   kraken.png         288x512 = 3 Spalten x 4 Reihen zu 96x128, STENDHAL-Reihenfolge
  //                      (oben/rechts/unten/links = N/E/S/W) — eine ANDERE Zeilenfolge als
  //                      LPC, deshalb STENDHAL_ROW als Umrechnung.
  //   werwolf.png        144x256 = 3 Spalten x 4 Reihen zu 48x64 (schmaler als 64!),
  //                      ebenfalls Stendhal-Reihenfolge laut quellen.json ("Reihenfolge N/E/S/W").
  // Alle drei werden auf die uebliche 64px-Fusshoehe skaliert (dh=64*Z), Breite proportional.
  const VOLLBILD={
    // DEATH PEACHES / CASH CREATORS (31.10., PixelLab-Sprite-Integration, Pilot-Team
    // nach Chris' "bitte alles ingame einbauen": eigene Walk/Angriff/Tod-Blaetter,
    // gleiche Technik wie beim M-M-Team.
    "dp_floodspirit":{key:"dp_floodspirit_walk",cw:92,ch:92,cols:17,stendhal:false,angriff:{key:"dp_floodspirit_angriff",cw:92,ch:92,cols:17},tod:{key:"dp_floodspirit_tod",cw:92,ch:92,cols:17}},
    "dp_lyselith":{key:"dp_lyselith_walk",cw:80,ch:80,cols:17,stendhal:false,angriff:{key:"dp_lyselith_angriff",cw:80,ch:80,cols:17},tod:{key:"dp_lyselith_tod",cw:80,ch:80,cols:17}},
    "dp_pestilence":{key:"dp_pestilence_walk",cw:88,ch:88,cols:17,stendhal:false,angriff:{key:"dp_pestilence_angriff",cw:88,ch:88,cols:17},tod:{key:"dp_pestilence_tod",cw:88,ch:88,cols:17}},
    "dp_lady-yueqin":{key:"dp_lady-yueqin_walk",cw:80,ch:80,cols:17,stendhal:false,angriff:{key:"dp_lady-yueqin_angriff",cw:80,ch:80,cols:17},tod:{key:"dp_lady-yueqin_tod",cw:80,ch:80,cols:17}},
    "dp_jihanna":{key:"dp_jihanna_walk",cw:80,ch:80,cols:17,stendhal:false,angriff:{key:"dp_jihanna_angriff",cw:80,ch:80,cols:17},tod:{key:"dp_jihanna_tod",cw:80,ch:80,cols:17}},
    "dp_katniss":{key:"dp_katniss_walk",cw:80,ch:80,cols:17,stendhal:false,angriff:{key:"dp_katniss_angriff",cw:80,ch:80,cols:17},tod:{key:"dp_katniss_tod",cw:80,ch:80,cols:17}},
    "dp_eldara":{key:"dp_eldara_walk",cw:100,ch:100,cols:17,stendhal:false,angriff:{key:"dp_eldara_angriff",cw:100,ch:100,cols:17},tod:{key:"dp_eldara_tod",cw:100,ch:100,cols:17}},
    "dp_nahli-ke":{key:"dp_nahli-ke_walk",cw:100,ch:100,cols:17,stendhal:false,angriff:{key:"dp_nahli-ke_angriff",cw:100,ch:100,cols:17},tod:{key:"dp_nahli-ke_tod",cw:100,ch:100,cols:17}},
    "dp_belinda":{key:"dp_belinda_walk",cw:84,ch:84,cols:17,stendhal:false,angriff:{key:"dp_belinda_angriff",cw:84,ch:84,cols:17},tod:{key:"dp_belinda_tod",cw:84,ch:84,cols:17}},
    "dp_yurei":{key:"dp_yurei_walk",cw:80,ch:80,cols:17,stendhal:false,angriff:{key:"dp_yurei_angriff",cw:80,ch:80,cols:17},tod:{key:"dp_yurei_tod",cw:80,ch:80,cols:17}},
    "dp_ironhoof":{key:"dp_ironhoof_walk",cw:104,ch:104,cols:17,stendhal:false,angriff:{key:"dp_ironhoof_angriff",cw:104,ch:104,cols:17},tod:{key:"dp_ironhoof_tod",cw:104,ch:104,cols:17}},
    "dp_enforcer":{key:"dp_enforcer_walk",cw:80,ch:80,cols:17,stendhal:false,angriff:{key:"dp_enforcer_angriff",cw:80,ch:80,cols:17},tod:{key:"dp_enforcer_tod",cw:80,ch:80,cols:17}},
    "dp_omniclops":{key:"dp_omniclops_walk",cw:80,ch:80,cols:17,stendhal:false,angriff:{key:"dp_omniclops_angriff",cw:80,ch:80,cols:17},tod:{key:"dp_omniclops_tod",cw:80,ch:80,cols:17}},
    "dp_babuschinka":{key:"dp_babuschinka_walk",cw:80,ch:80,cols:17,stendhal:false,angriff:{key:"dp_babuschinka_angriff",cw:80,ch:80,cols:17},tod:{key:"dp_babuschinka_tod",cw:80,ch:80,cols:17}},
    "dp_xerathis":{key:"dp_xerathis_walk",cw:80,ch:80,cols:17,stendhal:false,angriff:{key:"dp_xerathis_angriff",cw:80,ch:80,cols:17},tod:{key:"dp_xerathis_tod",cw:80,ch:80,cols:17}},
    "dp_tropfina":{key:"dp_tropfina_walk",cw:84,ch:84,cols:17,stendhal:false,angriff:{key:"dp_tropfina_angriff",cw:84,ch:84,cols:17},tod:{key:"dp_tropfina_tod",cw:84,ch:84,cols:17}},
    "dp_melody":{key:"dp_melody_walk",cw:84,ch:84,cols:17,stendhal:false,angriff:{key:"dp_melody_angriff",cw:84,ch:84,cols:17},tod:{key:"dp_melody_tod",cw:84,ch:84,cols:17}},
    "dp_alarm":{key:"dp_alarm_walk",cw:96,ch:96,cols:17,stendhal:false,angriff:{key:"dp_alarm_angriff",cw:96,ch:96,cols:17},tod:{key:"dp_alarm_tod",cw:96,ch:96,cols:17}},
    "dp_aurora":{key:"dp_aurora_walk",cw:80,ch:80,cols:17,stendhal:false,angriff:{key:"dp_aurora_angriff",cw:80,ch:80,cols:17},tod:{key:"dp_aurora_tod",cw:80,ch:80,cols:17}},

    // M-M-TEAM (28.10., PixelLab-Sprite-Integration): eigene Walk/Angriff/Tod-Blaetter
    // je Charakter statt Wiederverwendung der Gehzyklus-Frames fuer Angriff/Tod (s.
    // angriff/tod Unterobjekte, gelesen im zeichneSprite-Vollbild-Zweig weiter unten).

    mm_razorleaf:{key:"mm_razorleaf_walk",cw:96,ch:96,cols:17,stendhal:false,angriff:{key:"mm_razorleaf_angriff",cw:96,ch:96,cols:17},tod:{key:"mm_razorleaf_tod",cw:96,ch:96,cols:17}},
    mm_ronin:{key:"mm_ronin_walk",cw:92,ch:92,cols:17,stendhal:false,angriff:{key:"mm_ronin_angriff",cw:92,ch:92,cols:17},tod:{key:"mm_ronin_tod",cw:92,ch:92,cols:17}},
    mm_darkblade:{key:"mm_darkblade_walk",cw:132,ch:132,cols:17,stendhal:false,angriff:{key:"mm_darkblade_angriff",cw:132,ch:132,cols:17},tod:{key:"mm_darkblade_tod",cw:132,ch:132,cols:17}},
    mm_steelsentinel:{key:"mm_steelsentinel_walk",cw:140,ch:140,cols:17,stendhal:false,angriff:{key:"mm_steelsentinel_angriff",cw:140,ch:140,cols:17},tod:{key:"mm_steelsentinel_tod",cw:140,ch:140,cols:17}},
    mm_waechterbot:{key:"mm_waechterbot_walk",cw:136,ch:136,cols:17,stendhal:false,angriff:{key:"mm_waechterbot_angriff",cw:136,ch:136,cols:17},tod:{key:"mm_waechterbot_tod",cw:136,ch:136,cols:17}},
    mm_akalya:{key:"mm_akalya_walk",cw:172,ch:172,cols:17,stendhal:false,angriff:{key:"mm_akalya_angriff",cw:172,ch:172,cols:17},tod:{key:"mm_akalya_tod",cw:172,ch:172,cols:17}},
    mm_seraphelluxori:{key:"mm_seraphelluxori_walk",cw:128,ch:128,cols:17,stendhal:false,angriff:{key:"mm_seraphelluxori_angriff",cw:128,ch:128,cols:17},tod:{key:"mm_seraphelluxori_tod",cw:128,ch:128,cols:17}},

    golem:  {key:"golem_walk", cw:64, ch:64,  cols:7, stendhal:false},
    kraken: {key:"kraken",     cw:96, ch:128, cols:3, stendhal:true},
    werwolf:{key:"werwolf",    cw:48, ch:64,  cols:3, stendhal:true},
    // Nachverdrahtet (25.08., Rassen-Recherche): beide Blaetter lagen seit dem 24./25.08.
    // beschafft und dokumentiert im Repo, waren aber nie eingebettet.
    //   spinnenwesen.png  144x256 = 3 Spalten x 4 Reihen zu 48x64, Stendhal-Reihenfolge
    //                      (s. public/sprites/insekt/quellen.json) — exakt das Werwolf-Format.
    //   roboter_walk.png   512x256 = 8 Spalten x 4 Reihen zu 64x64, LPC-Standardreihenfolge
    //                      (s. public/sprites/monster/quellen.json, "fuer die 'bots' im Kader").
    spinne: {key:"spinnenwesen",cw:48, ch:64,  cols:3, stendhal:true},
    roboter:{key:"roboter",    cw:64, ch:64,  cols:8, stendhal:false},
    // Nachverdrahtet (25.08., Sofort-Verdrahtungs-Runde 2): vier weitere Blaetter lagen
    // beschafft und dokumentiert im Repo (quellen.json), waren aber ebenfalls nie in
    // B_SPRITES eingebettet — jetzt als Base64 ergaenzt, nach demselben Muster.
    //   geist.png          384x256 = 6 Spalten x 4 Reihen zu 64x64, "[LPC] Monsters"-Paket
    //                      wie golem_walk.png, LPC-Standardreihenfolge. Nur die ersten
    //                      3 Spalten sind ein Gehzyklus, Spalten 4-6 sind Angriffs-Frames
    //                      (weisser Blitz-Frame, dann rote Augen) — deshalb cols:3, nicht 6.
    //   froschmensch.png (Original frogman.png, Stendhal Frogmen) 144x256 = 3 Spalten x 4
    //                      Reihen zu 48x64, Stendhal-Reihenfolge — exakt das Werwolf-Format.
    //   drache_gold.png/drache_zweikopf_rot.png (Flying Dragon Rework, Stendhal) 432x512 =
    //                      3 Spalten x 4 Reihen zu 144x128, Stendhal-Reihenfolge — eigene,
    //                      deutlich groessere Zellgroesse, Mechanik sonst identisch.
    geist:        {key:"geist",              cw:64,  ch:64,  cols:3, stendhal:false},
    froschmensch: {key:"froschmensch",       cw:48,  ch:64,  cols:3, stendhal:true},
    drache_gold:  {key:"drache_gold",        cw:144, ch:128, cols:3, stendhal:true},
    drache_hydra: {key:"drache_zweikopf_rot",cw:144, ch:128, cols:3, stendhal:true},
    // Nachgetragen (25.08., Schiffs-Recherche fuer Aegirion/Kreischende Kogge, s. BAU-
    // Kommentar dort und public/sprites/schiff/quellen.json): "Pirate Ship" (David
    // Harrington, OGA-BY 3.0) ist ein EINZELNES Standbild ohne Richtungen/Gehzyklus (vom
    // Autor selbst als "still" getaggt) — anders als golem_walk.png/kraken.png/werwolf.png,
    // die echte 4-Zeilen-Blaetter sind. rows:1 ist deshalb NEU: row wird unten per Modulo
    // auf die tatsaechliche Zeilenzahl des Blattes begrenzt, sodass ein 1-zeiliges Blatt bei
    // jeder Blickrichtung dieselbe (einzige) Zeile zeigt, statt ausserhalb des Bilds zu
    // lesen. Kein perfekter Ersatz (siehe quellen.json), aber der einzige real lizenzierte
    // Kandidat, den die Suche ergab — probeweise verdrahtet, Ergebnis im Agenten-Bericht.
    schiff_pirat:{key:"schiff_pirat", cw:320, ch:152, cols:1, stendhal:false, rows:1},
    // Nachverdrahtet (26.08., Rassen-/Subclass-Luecken-Recherche): dasselbe Skorpio-SciFi-
    // Paket wie "roboter" (roboter_walk.png = Mech1 grau) lieferte zwei weitere Motive, beide
    // seit 26.08. im Repo, nie verdrahtet, s. public/sprites/monster/quellen.json.
    //   mech_gross_walk.png  768x384 = 8 Spalten x 4 Reihen zu 96x96, LPC-Standardreihenfolge
    //                         (0 hinten/1 links/2 vorn/3 rechts) — grosser Mech2 mit
    //                         Schulterkanone, andere Zellgroesse als "roboter" (96 statt 64px).
    //   roboter_braun_walk.png 512x256 = 8 Spalten x 4 Reihen zu 64x64 — IDENTISCHES Raster
    //                         wie roboter_walk.png (dieselbe Mech1-Form, nur braun statt grau).
    mech_gross:{key:"mech_gross_walk", cw:96, ch:96, cols:8, stendhal:false},
    roboter_braun:{key:"roboter_braun_walk", cw:64, ch:64, cols:8, stendhal:false},
    // Nachverdrahtet (26.08., Doppelbelegungs-Reparatur): Robofighter UND Tavascron liefen
    // beide auf "mech_gross" — sahen dadurch IDENTISCH aus. Neu gefunden: "Mechs 64x64"
    // (CruzR, OGA, CC-BY-SA 3.0/GPL 3.0, s. quellen.json) — ein komplett anderer, 3D-
    // gerenderter Kampfmech (kein LPC-Pixelart), walker3.png (bernsteinfarbene Bein-Akzente,
    // passend zu Tavascrons "leuchtende Bernstein-Lichtlinien") jetzt fuer Tavascron.
    // ACHTUNG andere Blattgeometrie als alle bisherigen VOLLBILD-Eintraege: 1024x512 = 16
    // Spalten (Gehzyklus) x 8 REIHEN (8 Blickrichtungen, nicht 4!) zu 64x64 — weder LPC-
    // Standardreihenfolge noch Stendhal. Reihenfolge nachgemessen per Bildvergleich
    // (Gesichtsvisier sichtbar = vorn, Ruecken glatt/kein Visier = hinten): S,SW,W,NW,N,NE,
    // E,SE (Zeile 0-7). Deshalb NEU: rowMap ordnet blickAus()-Index (0 hinten,1 links,2
    // vorn,3 rechts) direkt der passenden Zeile zu, statt ueber stendhal/Modulo zu rechnen
    // — die vier diagonalen Zeilen (SW/NW/NE/SE) bleiben ungenutzt, es gibt in blickAus()
    // ja nur 4 Richtungen.
    mech_transformer:{key:"mech_transformer_walk", cw:64, ch:64, cols:16, rows:8, rowMap:[4,2,0,6]},
    // Nachverdrahtet (01.09., Treantos-Fund): treant.png (Reemax, "Treant Monster", CC-BY
    // 3.0, s. public/sprites/pflanze/quellen.json) lag seit 26.08. im Repo, war als Kandidat
    // fuer Greenkraut vorgemerkt, aber die Zeilen-Reihenfolge war NIE verifiziert ("beim
    // Verdrahten nachmessen" stand ausdruecklich noch offen). Per Sichtcheck der Stehpose
    // (Spalte 2 von 9, s. quellen.json) in allen vier Zeilen nachgemessen — WEDER LPC-
    // Standardreihenfolge noch Stendhal, sondern die dritte im Repo vorkommende Ordnung
    // (nach mech_transformer_walk.png): Zeile 0 zeigt das wuetende Gesicht (zwei rote Augen,
    // offenes Maul) frontal und symmetrisch -> vorn. Zeile 3 zeigt einen reinen Ruecken ohne
    // jedes Gesichtsdetail, ebenfalls symmetrisch -> hinten. Zeilen 1/2 sind zueinander
    // spiegelbildliche Profile (ein einzelner roter Akzent/Astarm mal links, mal rechts im
    // Bild) -> die beiden Seitenblicke, in der ueblichen "unten/links/rechts/oben"-Ordnung
    // (RPG-Maker-Standard, hier zum ersten Mal im Baukasten) Zeile 1 = links, Zeile 2 =
    // rechts. Nur 3 der 9 Spalten sind der Gehzyklus (Spalten 4-9 sind Sterben/Angriff,
    // s. quellen.json), deshalb cols:3 wie bei geist/froschmensch. rowMap wie bei
    // mech_transformer_walk.png: blickAus()-Index (0 hinten,1 links,2 vorn,3 rechts) direkt
    // auf die gemessene Blattzeile abgebildet, weil weder stendhal:true noch :false passt.
    treant: {key:"treant", cw:32, ch:64, cols:3, rows:4, rowMap:[3,1,0,2]},
    // Nachgeliefert (13.10., Sprite-Fit-Nachlieferung Batch 2, Tidesprinter): Bildbefund
    // "blauhaeutiger Wassermann/Meeresdaemon mit Dreizack, Schuppenschwanz" sass bisher auf
    // froschmensch.png (kleine, geduckte Amphibie — Chris' eigene Bewertung in
    // sprite-fit-bewertung.json: "kleine kauernde Amphibie statt muskuloesem Krieger,
    // Dreizack und leuchtende Flossen-Frisur fehlen komplett"). meerjungfrau_aal.png
    // ("Electric-eel-wielding mermaid", Kiovenn, "64x64 Creature Sprites", CC-BY 4.0, s.
    // public/sprites/fisch/quellen.json) lag seit 24.08. unverdrahtet im Repo und trifft die
    // KOERPERHALTUNG spuerbar naeher: aufrechte, nach vorn gestreckte Haltung, langer
    // geschuppter Fischschwanz statt Beinen, wallendes Haar, eine lange leuchtende Waffe
    // nach vorn ausgestreckt (ein Aal statt eines Dreizacks — keine exakte Requisite, aber
    // dieselbe Pose/Silhouette: ausgestreckter Arm mit leuchtend-gelbem Energiestrahl, naeher
    // am Bild als ein Dreizack-loser Frosch). KEINE Naeherung fuer Chris' tuerkise Hautfarbe:
    // das Blatt ist braun-haeutig mit dunkelteal-blauem Schwanz statt hellblauem Schuppenkleid
    // — bleibt eine Luecke, s. Score-Eintrag. Wie schiff_pirat EIN einzelnes Standbild ohne
    // Gehzyklus/Richtungen (rows:1/cols:1), deshalb dieselbe Technik (Modulo auf 1 Zeile).
    meerjungfrau: {key:"meerjungfrau", cw:64, ch:64, cols:1, stendhal:false, rows:1},
    // Nachverdrahtet (16.10., Sprite-Fit-Nachlieferung "Wald-Riesen-Cluster", Tropfina):
    // dryade.png (JS Monster Set - Elementals III, JosephSeraph, CC-BY 3.0, s.
    // public/sprites/pflanze/quellen.json) lag seit 24.08. zugeschnitten im Repo (64x64,
    // EIN freigestelltes Standbild, keine Richtungen/Gehzyklus -- "fuer ein HUMANOIDES
    // Pendant zur 'Plant'-Rasse angelegt"), war aber nie in B_SPRITES/VOLLBILD eingebettet.
    // Dieselbe Technik wie meerjungfrau/schiff_pirat direkt oberhalb (rows:1/cols:1, Modulo
    // auf die einzige Zeile/Spalte). Fuer Tropfina (Portrait: leuchtende Wurzel-/Blattpflanze
    // ohne Humanoid-Koerper, s. BAU-Kommentar dort) ist die Dryade kein exakter Treffer (sie
    // hat Arme/Beine, Tropfina nicht), aber naeher an "Pflanzenwesen mit faecherartiger
    // Blattkrone ueber einem Wurzel-/Rankenstamm" als der vorherige Standard-Mensch-Kopf --
    // Grundsatz "Assets werden nie exklusiv reserviert", keine Konkurrenz zu treant.png
    // (Cyrn/Greenkraut/Rootheart/Treantos), andere Blattquelle.
    dryade: {key:"dryade", cw:64, ch:64, cols:1, stendhal:false, rows:1},
    // Nachgetragen (01.09., Chris' Grundsatz-Ansage "wir wollen nie mehr das mit den besten
    // Naeherungswerten haben ... 2 Richtungen ist nicht perfekt, aber besser als nichts" —
    // s. docs/design/sprite-fit-bewertungssystem.md, Abschnitt "Assets werden nie exklusiv
    // reserviert"): Vigil (Portrait: Taube mit Ueberwachungskamera als Kopf) hatte bislang
    // gar keinen Vogel-Bauplan, obwohl "Pigeon (Blue Bird Rework)" (AntumDeluge/Enquest,
    // opengameart.org/content/pigeon-blue-bird-rework, CC-BY 3.0/4.0/OGA-BY 3.0, s.
    // public/sprites/vogel/quellen.json) ein ECHTES 4-Richtungs-Blatt ist — hier reicht die
    // Notlösung "1 Richtung gespiegelt" also gar nicht erst noetig: pigeon-NESW.png ist
    // schon im "N/E/S/W"-Stendhal-Format geliefert (vom Autor selbst so benannt) und per
    // Sichtcheck bestaetigt (Zeile 0 Ruecken/hinten, 1 Seite rechts/Ost, 2 Front/Sueden,
    // 3 Seite links/West) — deckt sich exakt mit STENDHAL_ROW/stendhal:true.
    taube: {key:"vogel_taube_walk", cw:32, ch:32, cols:3, stendhal:true},
    // Seraph-11 nutzt seit 01.09. KEIN vollbild-Sprite mehr (b.reiherMech:true, prozedural
    // in zeichneSprite via zeichneReiherMech statt eines VOLLBILD-Eintrags hier — s.
    // Kommentar bei BAU["Seraph-11"] fuer die Sprite-Suche, die zu dieser Entscheidung
    // fuehrte). Der fruehere Eintrag "singvogel" (LPC-Birds bird_1, nur eine dokumentierte
    // Naeherung ohne Reiher-Koerperform) ist damit ersatzlos entfallen.
    // Nachverdrahtet (01.09., Shroomgator-Auftrag): Shroomgator ("pilzbewachsener
    // Alligator", Bildbefund public/portraits/shroomgator.jpg — vier Beine, langer
    // Schwanz, breite Zahn-Schnauze, komplett bewachsen mit Moos und roten
    // weissgepunkteten Fliegenpilzen) hatte VORHER GAR KEINEN eigenen BAU-Eintrag und
    // lief ueber den generischen Humanoid-Fallback (kopf/ruest je Rasse/Subklasse) — ein
    // echtes Reptil-Quadruped hat im Ebenen-Baukasten strukturell nichts zu suchen
    // (kein Vierbeiner-Rig), also 1-Stern-Fall nach der Sprite-Fit-Rubrik (s.
    // docs/design/sprite-fit-bewertungssystem.md), wie Krolach vor seinem Golem-Umbau.
    //
    // Repo-Suche zuerst (Chris' Grundsatz "beste verfuegbare Naeherung nehmen, nicht
    // aufgeben"): public/sprites/monster/ hat mit wolf.png/pferd_braun.png bereits zwei
    // unverdrahtete Vierbeiner, aber BEIDE sind Saeugetiere (Fell/Maehne), kein Reptil —
    // fuer eine Schuppenhaut mit Krokodilschnauze strukturell die falsche Silhouette.
    // Kein Reptil-Quadruped sonst im Repo (schlange.png ist eine Schlange ohne Beine).
    //
    // Recherche (WebSearch/WebFetch, opengameart.org): "crocodile" (Autor bleutailfly,
    // OGA-BY 3.0, https://opengameart.org/content/crocodile-1, s. quellen.json) ist ein
    // ECHTES Krokodil-Quadruped mit Gehzyklus — kein Alligator im engeren Sinn und kein
    // LPC-Stil (eigene, glattere Pixelart), aber die naechstliegende real lizenzierte
    // Naeherung, die die Suche ergab. Blatt 384x384 = 3 Spalten x 4 Reihen zu 128x96,
    // ausgezaehlt per Pixel-Diff zwischen den Spalten (echter 3-Bilder-Gehzyklus in allen
    // vier Zeilen, keine Standbild-Wiederholung). Zeilen-Reihenfolge per Sichtcheck
    // (siehe quellen.json fuer die Bildbeschreibung je Zeile), NICHT geraten: Zeile 0 =
    // Draufsicht mit Kopf nach OBEN (vom Kaempfer weg) -> hinten; Zeile 1 = Seitenansicht
    // nach LINKS -> links; Zeile 2 = Draufsicht mit Kopf nach UNTEN (zum Betrachter hin,
    // Maul/Augen sichtbar) -> vorn; Zeile 3 = Seitenansicht nach RECHTS -> rechts. Damit
    // eine seltene Identitaets-Zuordnung (rowMap gleich blickAus()-Reihenfolge) — anders
    // als bei treant/mech_transformer oben KEIN Sonderfall, aber trotzdem explizit
    // gemessen statt angenommen, per renderProbe("Shroomgator",undefined,false,dir) fuer
    // dir 0-3 gegengeprueft (s. Agenten-Bericht/Screenshots).
    //
    // UNVOLLSTAENDIGE NAEHERUNG (Chris' neuer Grundsatz: einbauen statt liegenlassen):
    // das Blatt zeigt ein GLATTHAEUTIGES Krokodil ohne jede Moos-/Pilz-Textur — das wird
    // NICHT durch echte Textur nachgebildet, sondern nur ANGEDEUTET: vollbildFarbe faerbt
    // die Grundfarbe moosig-dunkelgruen ab (statt des saftigen Hellgruens im Rohblatt),
    // UND ein neuer Effekt-Typ "pilz" (s. EFFEKT_ARTEN unten) setzt ein paar kleine rote,
    // weissgepunktete Kreise fest auf den oberen Bildbereich (Ruecken-Andeutung bei einem
    // niedrigen Quadruped) — keine echten Pilzhuete, nur ein erkennbares "da sitzt was
    // Rotes drauf". Fehlt bewusst und bleibt fuer eine spaetere Runde offen: die vier
    // Beine/Zehen und die Zahnreihe aus dem Portrait (das Blatt hat weder ausgepraegte
    // Klauen noch sichtbare Zaehne) sowie separate Pilze AUF DEM BODEN um die Figur herum
    // (Portrait zeigt mehrere Pilze im Umfeld, nicht nur auf dem Ruecken) — dafuer gibt es
    // in der Vollbild-Mechanik keinen Bodendeko-Layer.
    krokodil: {key:"krokodil", cw:128, ch:96, cols:3, rows:4, rowMap:[0,1,2,3]},
    // Nachgetragen (13.10., Sprite-Fit-Nachlieferung, Chris' Korrektur zu Orakelpfropf:
    // "fuer orakelpropf muesstest du eine katze als base modell nehmen und ihr dann ein
    // glas oder so auf den kopf setzen" — der vorige Stand auf diesem Branch, ein
    // prozeduraler Becher UEBER dem bestehenden kopf:"wolf",ohren:"katze"-Humanoid-Bauplan,
    // blieb eine bipedale Gestalt mit Wolfskopf, keine echte Katze, s. public/sprites/
    // katze/quellen.json fuer die volle Herleitung/Recherche).
    //
    // "[LPC] Cats and Dogs" (bluecarrot16, CC-BY 3.0, opengameart.org/content/lpc-cats-
    // and-dogs) ist das einzige im Repo bzw. per Recherche gefundene ECHTE Katzen-
    // Vollbild-Sheet (wolf.png/pferd_braun.png in public/sprites/monster/ sind Vierbeiner,
    // aber Wolf/Pferd, keine Katzen-Naeherung). Das Rohblatt (katze_referenz.png) ist ein
    // normales 16x5-Gehzyklus-Raster MIT einer liegenden/kauernden Seitenpose in Spalte 3
    // — aber NUR fuer die beiden Seitenansichten (Zeile 0 Kopf rechts, Zeile 3 Kopf links),
    // Front-/Ruecken-Zeilen (1/2) haben dort eine LEERE Zelle. Orakelpfropfs Portrait zeigt
    // eine klar STATIONAERE, kauernde Katze (mit dem Becher stecken geblieben, nicht in
    // Bewegung) — ein normaler cols:4-Gehzyklus haette dieses leere Feld bei jeder 4. Frame
    // in Front-/Ruecken-Blickrichtung als unsichtbaren Sprite gezeigt (echter Darstellungs-
    // fehler). Deshalb STATT des Gehzyklus ein eigens zusammengesetztes Mini-Blatt
    // (katze_liegend.png, s. quellen.json fuer die Pixel-Herkunft) mit GENAU den beiden
    // liegenden Seitenposen, dauerhaft (cols:1, kein Gehzyklus) — passt sowohl zur
    // tatsaechlichen Portrait-Pose als auch zur erzaehlten Situation (feststeckende Katze)
    // besser als ein Lauf-Sheet. rowMap wiederverwendet die beiden Seitenposen auch fuer
    // Vorn/Hinten (keine eigene Front-/Ruecken-Liegepose im Quellblatt vorhanden) —
    // dokumentierte Naeherung, s. quellen.json.
    katze: {key:"katze", cw:32, ch:32, cols:1, rowMap:[1,1,0,0]}  };
  // blickAus() liefert 0 hinten,1 links,2 vorn,3 rechts. Die Stendhal-Blaetter liegen aber in
  // der Reihenfolge oben(N)/rechts(E)/unten(S)/links(W) — Zeile 0/1/2/3 im Blatt. Umrechnung:
  // hinten(N)->0, links(W)->3, vorn(S)->2, rechts(E)->1.
  const STENDHAL_ROW=[0,3,2,1];
  // Generische Zeilenwahl fuer VOLLBILD-Blaetter (26.08., Zweitmech-Nachtrag): bislang gab es
  // nur zwei Faelle (stendhal:true/false), ein 8-Richtungs-Blatt wie mech_transformer_walk.png
  // braucht eine dritte, EXPLIZITE Zuordnung statt einer Formel — rowMap schlaegt jeden
  // blickAus()-Index direkt auf seine Zeile im Blatt nach. rowMap hat Vorrang vor stendhal.
  function vollbildRow(spec,r0){
    if(spec.rowMap)return spec.rowMap[r0];
    return (spec.stendhal?STENDHAL_ROW[r0]:r0)%(spec.rows||4);
  }

