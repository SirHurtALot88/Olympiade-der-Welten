/**
 * Der neue Ton (31.12., Chris: "deutlich besser, ja"): erst die Geschichte, dann warum sie zaehlt. Fassungen je LAGE, gewaehlt
 * ueber `frisch` (Gedaechtnis ueber die Saisons). Listen nur hinten verlaengern, die Kennung ist die Stelle. Ganze Saetze,
 * keine Gedankenstriche, nur oeffentliche Werte (keine Gehaelter, kein Potenzial, keine PP je Marktwert).
 */
import type { SpielerRolle } from "@/lib/zeitung/einordnung";
import { reihe, satz, zahl, zahlwort, Zahlwort, type KlubSatz } from "@/lib/zeitung/sprache";
import type { Text } from "@/lib/zeitung/typen";

const pk = (n: number) => (n === 1 ? "ein Punkt" : `${zahlwort(n)} Punkte`);
const Pk = (n: number) => (n === 1 ? "Ein Punkt" : `${Zahlwort(n)} Punkte`);
const mit = (n: number) => (n === 1 ? "einem Punkt" : `${zahlwort(n)} Punkten`);
const ist = (n: number) => (n === 1 ? "ist" : "sind");
const war = (n: number) => (n === 1 ? "war" : "waren");
/** Wen oder was: "liegt einen Punkt vor". */
const Akk = (n: number) => (n === 1 ? "einen Punkt" : pk(n));

/* ---------- Z01 Tabelle ---------- */

export type SpitzenLage = "viele" | "gleich" | "neu" | "start" | "geloest" | "waechst" | "schrumpft" | "gleichbleibt";
export type SpitzenWerte = { A: KlubSatz; B: KlubSatz; d: number; davor: number; punkte: number; alle: KlubSatz[] };

export function spitzenTitel(art: SpitzenLage, { A, B, alle }: SpitzenWerte): Text[] {
  switch (art) {
    case "viele":
      return [
        satz`${Zahlwort(alle.length)} Teams punktgleich an der Spitze.`,
        satz`Ganz oben wird gedrängelt.`,
        satz`${Zahlwort(alle.length)} Anwärter, ein erster Platz.`,
        satz`An der Spitze passt kein Blatt dazwischen.`,
      ];
    case "gleich":
      return [
        satz`${A.Nom} und ${B.nom} punktgleich an der Spitze.`,
        satz`Gleichstand ganz oben zwischen ${A.dat} und ${B.dat}.`,
        satz`Oben entscheidet nur noch die Feinwertung.`,
        satz`${A.Nom} und ${B.nom} lassen sich nicht abschütteln.`,
      ];
    case "neu":
      return [
        satz`Wechsel an der Spitze: ${A.Nom} ${A.v("steht", "stehen")} jetzt oben.`,
        satz`${A.Nom} ${A.v("übernimmt", "übernehmen")} die Tabellenführung.`,
        satz`Neuer Erster, neue Jagd.`,
        satz`Plötzlich ${A.v("ist", "sind")} ${A.nom} vorn.`,
      ];
    case "start":
      return [
        satz`${A.Nom} ${A.v("setzt", "setzen")} die erste Marke.`,
        satz`${A.Nom} ${A.v("steht", "stehen")} als Erstes oben.`,
        satz`Die erste Tabelle führt über ${A.akk}.`,
        satz`Früher Vorteil für ${A.akk}.`,
      ];
    case "geloest":
    case "waechst":
      return [
        satz`Wer soll ${A.akk} noch holen?`,
        satz`${A.Nom} ${A.v("zieht", "ziehen")} davon.`,
        satz`Der Abstand an der Spitze wächst.`,
        satz`${A.Nom} ${A.v("macht", "machen")} es den Verfolgern schwer.`,
        satz`Oben wird die Luft für die anderen dünn.`,
        satz`${B.Nom} ${B.v("verliert", "verlieren")} ${A.akk} langsam aus den Augen.`,
      ];
    case "schrumpft":
      return [
        satz`${B.Nom} ${B.v("rückt", "rücken")} heran.`,
        satz`Es wird wieder eng für ${A.akk}.`,
        satz`${A.Nom} ${A.v("lässt", "lassen")} Federn.`,
        satz`Die Verfolger wittern etwas.`,
        satz`Der Vorsprung schmilzt.`,
        satz`${A.Nom} ${A.v("spürt", "spüren")} Atem im Nacken.`,
      ];
    default:
      return [
        satz`${A.Nom} ${A.v("bleibt", "bleiben")} vorn.`,
        satz`${A.Nom} ${A.v("gibt", "geben")} die Spitze nicht her.`,
        satz`Näher kommt ${A.dat} niemand.`,
        satz`Alles beim Alten an der Spitze.`,
        satz`${B.Nom} ${B.v("kommt", "kommen")} nicht näher.`,
        satz`${A.Nom} ${A.v("verteidigt", "verteidigen")} den ersten Platz.`,
      ];
  }
}

export function spitzenTexte(art: SpitzenLage, { A, B, d, davor, punkte, alle }: SpitzenWerte): Text[] {
  switch (art) {
    case "viele": {
      const namen = reihe(alle.map((k, i) => (i === 0 ? k.Nom : k.nom)));
      return [
        satz`${namen} haben je ${pk(punkte)}. Im Moment sortiert allein die Feinwertung.`,
        satz`${namen} stehen bei ${mit(punkte)}. Ein einziger Spieltag kann das Bild komplett drehen.`,
        satz`Alle bei ${mit(punkte)}: ${reihe(alle.map((k) => k.n))}. Wer jetzt patzt, fällt gleich mehrere Plätze.`,
      ];
    }
    case "gleich":
      return [
        satz`Beide haben ${pk(punkte)}, ${A.nom} ${A.v("liegt", "liegen")} nur nach Feinwertung vorn.`,
        satz`${A.Nom} und ${B.nom} stehen bei ${mit(punkte)}. Mehr als die Feinwertung trennt sie nicht.`,
        satz`Bei ${mit(punkte)} wird jedes einzelne Duell zum Zünglein an der Waage.`,
        satz`Keiner der beiden konnte sich absetzen: je ${pk(punkte)}.`,
      ];
    case "neu":
      return [
        satz`${Pk(d)} ${ist(d)} es vor ${B.dat}. Behaupten muss man sich dort jetzt erst einmal.`,
        satz`Der Wechsel steht: ${A.nom} vor ${B.dat}, Abstand ${pk(d)}.`,
        satz`${B.Nom} ${B.v("folgt", "folgen")} mit ${pk(d)} Rückstand und ${B.v("wird", "werden")} das kaum so stehen lassen.`,
        satz`Oben hat sich die Reihenfolge gedreht, ${A.nom} ${A.v("führt", "führen")} nun mit ${mit(d)}.`,
      ];
    case "start":
      return [
        satz`Der Vorsprung auf ${B.akk} beträgt ${d === 1 ? "einen Punkt" : pk(d)}. Für große Schlüsse ist es noch früh.`,
        satz`${Pk(d)} vor ${B.dat}: ein Anfang, mehr noch nicht.`,
        satz`${B.Nom} ${B.v("folgt", "folgen")} mit ${pk(d)} Rückstand.`,
      ];
    case "geloest":
      return [
        satz`Vor einem Spieltag stand es oben noch unentschieden, jetzt ${ist(d)} es ${pk(d)} Vorsprung auf ${B.akk}.`,
        satz`Der Gleichstand ist Geschichte: ${A.nom} ${A.v("liegt", "liegen")} ${Akk(d)} vor ${B.dat}.`,
        satz`${A.Nom} ${A.v("hat", "haben")} sich aus dem Gleichstand gelöst, Abstand ${pk(d)}.`,
      ];
    case "waechst":
      return [
        satz`Vor einem Spieltag ${war(davor)} es ${pk(davor)} Vorsprung, jetzt ${ist(d)} es ${pk(d)}. ${B.Nom} ${B.v("verliert", "verlieren")} weiter an Boden.`,
        satz`Aus ${mit(davor)} Vorsprung ${ist(d)} ${pk(d)} geworden, und ${B.nom} ${B.v("schaut", "schauen")} von unten zu.`,
        satz`${Pk(d)} ${ist(d)} es inzwischen vor ${B.dat}, zuletzt ${davor === 1 ? "war es einer" : `waren es ${zahlwort(davor)}`}.`,
        satz`${A.Nom} ${A.v("legt", "legen")} nach: ${pk(d)} Luft auf ${B.akk}, Tendenz steigend.`,
        satz`${B.Nom} ${B.v("müsste", "müssten")} jetzt ${d === 1 ? "einen Punkt" : pk(d)} aufholen, vor einem Spieltag ${davor === 1 ? "war es einer" : `waren es ${zahlwort(davor)}`}.`,
      ];
    case "schrumpft":
      return [
        satz`Vor einem Spieltag ${davor === 1 ? "lag" : "lagen"} ${pk(davor)} dazwischen, jetzt nur noch ${pk(d)}.`,
        satz`${B.Nom} ${B.v("hat", "haben")} den Rückstand von ${mit(davor)} auf ${mit(d)} gedrückt.`,
        satz`Aus ${mit(davor)} Vorsprung ${ist(d)} ${pk(d)} geworden. ${A.Nom} ${A.v("darf", "dürfen")} sich nicht mehr viel erlauben.`,
        satz`Nur noch ${pk(d)}: So nah ${B.v("war", "waren")} ${B.nom} zuletzt nicht.`,
        satz`${A.Nom} ${A.v("führt", "führen")} noch, aber nur mit ${mit(d)} statt ${mit(davor)}.`,
      ];
    default:
      return [
        satz`${Pk(d)} Abstand auf ${B.akk}, genau wie vor einem Spieltag.`,
        satz`Der Vorsprung bleibt bei ${mit(d)}. Für ${B.akk} ist ein weiterer Spieltag vergangen, ohne näher zu kommen.`,
        satz`${A.Nom} und ${B.nom} punkten im Gleichschritt, es ${d === 1 ? "bleibt" : "bleiben"} ${pk(d)}.`,
        satz`Wieder ${pk(d)} zwischen Platz eins und zwei.`,
        satz`${B.Nom} ${B.v("hält", "halten")} Schritt, mehr aber nicht: ${pk(d)} ${d === 1 ? "fehlt" : "fehlen"} weiterhin.`,
      ];
  }
}

export function kletterSaetze(K: KlubSatz, von: number, auf: number): Text[] {
  return [
    satz`Die Bewegung des Tages: ${K.nom} ${K.v("springt", "springen")} von Rang ${von} auf ${auf}.`,
    satz`Weiter hinten ${K.v("macht", "machen")} ${K.nom} Boden gut, von Rang ${von} auf ${auf}.`,
    satz`${K.Nom} ${K.v("klettert", "klettern")} von Rang ${von} auf ${auf} und ${K.v("meldet", "melden")} sich zurück.`,
    satz`Auffällig nach oben: ${K.nom}, jetzt Rang ${auf} statt ${von}.`,
    satz`Für ${K.akk} hat sich der Spieltag gelohnt: Rang ${auf} nach Rang ${von}.`,
    satz`${K.Nom} ${K.v("schiebt", "schieben")} sich von ${von} auf ${auf}.`,
  ];
}

export function rutschSaetze(K: KlubSatz, von: number, auf: number): Text[] {
  return [
    satz`Bitter lief es für ${K.akk}: von Rang ${von} hinunter auf ${auf}.`,
    satz`${K.Nom} ${K.v("rutscht", "rutschen")} von Rang ${von} auf ${auf}.`,
    satz`Den größten Dämpfer ${K.v("kassiert", "kassieren")} ${K.nom}, jetzt Rang ${auf}.`,
    satz`Wer ${K.akk} oben erwartet hat, muss nun auf Rang ${auf} suchen.`,
    satz`${K.Nom} ${K.v("verliert", "verlieren")} Plätze und ${K.v("steht", "stehen")} auf Rang ${auf}, zuvor ${von}.`,
  ];
}

export function schlussSaetze(K: KlubSatz): Text[] {
  return [
    satz`Ganz hinten ${K.v("wartet", "warten")} ${K.nom} weiter auf die Wende.`,
    satz`Am Tabellenende ${K.v("steht", "stehen")} ${K.nom}.`,
    satz`Die rote Laterne bleibt vorerst ${K.bei}.`,
    satz`Für ${K.akk} geht der Blick vom letzten Platz aus nur noch in eine Richtung.`,
    satz`Ganz unten in der Tabelle: ${K.nom}.`,
  ];
}

export function andereSaetze(A: KlubSatz, B: KlubSatz, a: number, b: number): Text[] {
  return [
    satz`${A.Nom} ${A.v("führt", "führen")} mit ${mit(a)} vor ${B.dat} mit ${mit(b)}.`,
    satz`Dort ${A.v("liegt", "liegen")} ${A.nom} vorn, ${Akk(a - b)} vor ${B.dat}.`,
    satz`${A.Nom} ${A.v("steht", "stehen")} oben, ${B.nom} ${B.v("folgt", "folgen")} mit ${mit(b)}.`,
    satz`An der Spitze dort: ${A.n} (${zahl(a)}) vor ${B.n} (${zahl(b)}).`,
    satz`${B.Nom} ${B.v("jagt", "jagen")} ${A.akk}, Rückstand ${pk(a - b)}.`,
  ];
}

export function andereGleichSaetze(A: KlubSatz, B: KlubSatz, p: number): Text[] {
  return [
    satz`${A.Nom} ${A.v("führt", "führen")} punktgleich vor ${B.dat}, beide mit ${mit(p)}.`,
    satz`Dort trennt ${A.akk} und ${B.akk} nur die Feinwertung, beide haben ${pk(p)}.`,
    satz`Gleichstand auch dort: ${A.n} und ${B.n} bei je ${mit(p)}.`,
  ];
}

export function tagesbesteSaetze(spieler: Text, K: KlubSatz, pp: string): Text[] {
  const klub = K.n;
  return [
    satz`Die meisten PP des Tages holte dort ${spieler} (${klub}): ${pp}.`,
    satz`Bester Einzelner war ${spieler} von ${K.dat} mit ${pp} PP.`,
    satz`${spieler} (${klub}) setzte dort mit ${pp} PP die Tagesmarke.`,
    satz`Für den stärksten Abend sorgte ${spieler} (${klub}), ${pp} PP.`,
    satz`${pp} PP: Damit war ${spieler} (${klub}) dort nicht zu überbieten.`,
  ];
}

/* ---------- Z31 Gerüchteküche ---------- */

export type GeruechtWerte = { I: KlubSatz; K: KlubSatz; P: { n: Text }; dz: string | null };

export function geruechtTitel({ I, P }: GeruechtWerte): Text[] {
  return [
    satz`${I.Nom} ${I.v("schaut", "schauen")} bei ${P.n} genauer hin.`,
    satz`${I.Nom} ${I.v("hat", "haben")} ${P.n} auf dem Zettel.`,
    satz`Wird ${P.n} umworben?`,
    satz`Bei ${P.n} ${I.v("wird", "werden")} ${I.nom} hellhörig.`,
    satz`Ein Name macht die Runde ${I.bei}: ${P.n}.`,
    satz`${P.n} und ${I.nom}: Da ist Interesse.`,
    satz`${I.Nom} ${I.v("erkundigt", "erkundigen")} sich nach ${P.n}.`,
    satz`Neues Ziel ${I.bei}: ${P.n}?`,
  ];
}

export function geruechtLage(art: "form" | "delle" | SpielerRolle, { K, P, dz }: GeruechtWerte): Text[] {
  const im = dz ? ` und ist vor allem ${dz} eine Adresse` : "";
  switch (art) {
    case "form":
      return [
        satz`Der Zeitpunkt ist kein Zufall: ${P.n} spielt ${K.bei} gerade stark auf${im}.`,
        satz`${P.n} kommt ${K.bei} mit Rückenwind daher${im}.`,
        satz`Die letzten Auftritte haben Eindruck gemacht. ${P.n} ist ${K.bei} in guter Form${im}.`,
        satz`Wer ${K.bei} zuschaut, sieht ${P.n} derzeit oben auf${dz ? `, besonders ${dz}` : ""}.`,
      ];
    case "delle":
      return [
        satz`${P.n} läuft ${K.bei} zuletzt der eigenen Form hinterher. Gerade dann fragt manch einer nach.`,
        satz`Die vergangenen Wochen waren für ${P.n} ${K.bei} eher zäh${dz ? `, das Können ${dz} ist aber bekannt` : ""}.`,
        satz`Ein Tief ist noch lange kein Urteil: ${P.n} von ${K.dat} bleibt interessant.`,
        satz`${P.n} spielt ${K.bei} im Moment unter Wert. Darauf scheint man zu setzen.`,
      ];
    case "leistungstraeger":
      return [
        satz`Kein kleiner Wunsch: ${P.n} gehört ${K.bei} zu den Leistungsträgern${dz ? `, vor allem ${dz}` : ""}.`,
        satz`${P.n} trägt ${K.bei} einen guten Teil der Punkte. Billig wird so jemand selten.`,
        satz`Wer ${P.n} will, greift ${K.akk} mitten ins Herz der Mannschaft.`,
        satz`${K.Nom} ${K.v("dürfte", "dürften")} wenig Lust haben, ${P.n} ziehen zu lassen.`,
      ];
    case "stammkraft":
      return [
        satz`${P.n} ist ${K.bei} Stammkraft${dz ? ` und vor allem ${dz} eine Adresse` : ""}.`,
        satz`${K.Bei} steht ${P.n} regelmäßig in der Aufstellung${dz ? `, mit Stärken ${dz}` : ""}.`,
        satz`Verlässlich, eingespielt, fast immer dabei: ${P.n} von ${K.dat}.`,
        satz`${P.n} hat sich ${K.bei} einen festen Platz erarbeitet.`,
      ];
    default:
      return [
        satz`${K.Bei} kommt ${P.n} bisher nur dosiert zum Zug${dz ? `, ${dz} aber mit Ertrag` : ""}.`,
        satz`${P.n} sitzt ${K.bei} eher in der zweiten Reihe. Woanders könnte mehr Einsatz winken.`,
        satz`Mehr als eine Ergänzung ist ${P.n} ${K.bei} derzeit nicht. Das sieht anderswo offenbar jemand anders.`,
        satz`Viel Spielzeit gibt es ${K.bei} für ${P.n} nicht, Interesse dafür schon.`,
      ];
  }
}

export function geruechtStand({ I }: GeruechtWerte): Text[] {
  return [
    satz`Aus dem Umfeld von ${I.dat} heißt es, man habe den Namen notiert. Mehr ist es noch nicht.`,
    satz`${I.Bei} spricht man von Beobachtung, nicht von Verhandlungen.`,
    satz`Zu hören ist, dass ${I.nom} die Sache im Blick ${I.v("behält", "behalten")}.`,
    satz`Ob daraus etwas wird, ist völlig offen.`,
    satz`Offiziell sagt ${I.bei} dazu niemand etwas.`,
    satz`Noch ist das ein Gerücht und keine Anfrage, die jemand bestätigt.`,
    satz`Die Scouts sollen jedenfalls schon Dienstreisen beantragt haben.`,
    satz`Wie ernst es ${I.dat} ist, wird sich erst im Fenster zeigen.`,
  ];
}

/* ---------- Z06 Serie ---------- */

export type SerienWerte = { K: KlubSatz; G: KlubSatz; len: number; eigen: string; gegner: string };

export function serienTitel(art: "s" | "n" | "o", { K, len }: SerienWerte): Text[] {
  if (art === "s")
    return [
      satz`${Zahlwort(len)} Siege in Folge für ${K.akk}.`,
      satz`${Zahlwort(len)} am Stück: ${K.nom} ${K.v("läuft", "laufen")}.`,
      satz`${K.Nom} ${K.v("gewinnt", "gewinnen")} schon wieder.`,
      satz`Der Lauf ${K.bei} hält an.`,
      satz`Wer stoppt ${K.akk}?`,
      satz`${K.Nom} ${K.v("ist", "sind")} nicht zu bremsen.`,
    ];
  if (art === "n")
    return [
      satz`${Zahlwort(len)} Niederlagen in Folge ${K.bei}.`,
      satz`${K.Nom} ${K.v("wartet", "warten")} seit ${zahlwort(len)} Spieltagen auf einen Sieg.`,
      satz`Die Krise ${K.bei} geht weiter.`,
      satz`${K.Nom} ${K.v("findet", "finden")} nicht aus dem Loch.`,
      satz`${Zahlwort(len)} Mal nichts: Bei ${K.dat} wird die Luft dünn.`,
    ];
  return [
    satz`${K.Nom} ${K.v("ist", "sind")} seit ${zahlwort(len)} Spieltagen ungeschlagen.`,
    satz`${Zahlwort(len)} Spiele, keine Niederlage ${K.bei}.`,
    satz`${K.Nom} ${K.v("lässt", "lassen")} sich nicht schlagen.`,
    satz`Gegen ${K.akk} findet derzeit keiner ein Mittel.`,
    satz`${K.Nom} ${K.v("verliert", "verlieren")} einfach nicht.`,
  ];
}

export function zuletztSaetze(ausgang: "s" | "u" | "n", art: "u" | "deutlich" | "knapp", { K, G, eigen, gegner }: SerienWerte): Text[] {
  const stand = `${eigen} zu ${gegner}`;
  if (ausgang === "u")
    return [
      satz`Zuletzt gab es ein ${stand} gegen ${G.akk}. Gehalten hat die Serie damit, gewachsen ist die Gewissheit nicht.`,
      satz`Das ${stand} gegen ${G.akk} war kein Glanzstück, aber auch kein Bruch.`,
      satz`Gegen ${G.akk} reichte ein ${stand}, um ungeschlagen zu bleiben.`,
    ];
  if (ausgang === "s" && art === "deutlich")
    return [
      satz`${stand} gegen ${G.akk}: Da wird nicht mehr knapp gewonnen, da wird abgeräumt.`,
      satz`Das ${stand} gegen ${G.akk} war das Deutlichste, was man zu sehen bekam.`,
      satz`Zuletzt ${stand} gegen ${G.akk}. Da gab es nichts zu diskutieren.`,
    ];
  if (ausgang === "s")
    return [
      satz`Das ${stand} gegen ${G.akk} war eng, gezählt wird es trotzdem.`,
      satz`Gegen ${G.akk} wurde es mit ${stand} knapp, am Ende reichte es wieder.`,
      satz`Zuletzt ${stand} gegen ${G.akk}: Auch die schweren Abende gehen derzeit auf das eigene Konto.`,
    ];
  if (art === "deutlich")
    return [
      satz`Das ${stand} gegen ${G.akk} war eine klare Sache, leider in die falsche Richtung.`,
      satz`Zuletzt ${stand} gegen ${G.akk}. Von Wende war nichts zu sehen.`,
      satz`Gegen ${G.akk} setzte es ein ${stand}, und knapp war daran nichts.`,
    ];
  return [
    satz`Das ${stand} gegen ${G.akk} war knapp, geholfen hat das nicht.`,
    satz`Zuletzt ${stand} gegen ${G.akk}: nah dran und wieder nichts.`,
    satz`Auch gegen ${G.akk} fehlte mit ${stand} nur ein Schritt.`,
  ];
}

export function weiterSaetze(art: "s" | "n" | "o", K: KlubSatz, g: KlubSatz): Text[] {
  if (art === "n")
    return [
      satz`Als Nächstes ${g.v("wartet", "warten")} ${g.nom}.`,
      satz`Gegen ${g.akk} muss jetzt etwas passieren.`,
      satz`Die nächste Gelegenheit heißt ${g.n}.`,
      satz`${g.Nom} ${g.v("ist", "sind")} der nächste Prüfstein für ${K.akk}.`,
    ];
  return [
    satz`${g.Nom} ${g.v("ist", "sind")} als Nächstes dran.`,
    satz`Als Nächstes ${g.v("wartet", "warten")} ${g.nom}.`,
    satz`Die Aufgabe, das zu beenden, fällt nun ${g.dat} zu.`,
    satz`Gegen ${g.akk} geht es weiter.`,
  ];
}

export const SERIE_POINTE_GUT: Text[] = [
  satz`Die Liga sucht ein Gegenmittel.`,
  satz`In der Kabine redet keiner darüber, aus Aberglauben.`,
  satz`Irgendwann wird es jemand merken und etwas dagegen tun.`,
  satz`Der Zeugwart wäscht seitdem nichts mehr.`,
  satz`Beim nächsten Gegner dürfte man das Video zweimal ansehen.`,
  satz`Selbstvertrauen muss dort gerade niemand bestellen.`,
];

export const SERIE_POINTE_SCHLECHT: Text[] = [
  satz`Der Kapitän hat eine Aussprache angekündigt.`,
  satz`Der Vorstand schaut sehr genau auf den Kalender.`,
  satz`Aufgegeben wird nicht, sagt die Kabine, und zwar zweimal.`,
  satz`Die Fans üben inzwischen Geduld.`,
  satz`Die Erklärungen werden länger, die Punkte nicht mehr.`,
];

/* ---------- Z09 Bester Auftritt ---------- */

export function auftrittTitel(n: Text, im: string, wert: string): Text[] {
  const Im = im.replace(/^i/, "I");
  return [
    satz`${wert}: ${n} spielt ${im} in einer eigenen Klasse.`,
    satz`Bester Auftritt des Tages: ${n} ${im}.`,
    satz`${n} setzt ${im} die Marke.`,
    satz`${Im} kommt an ${n} niemand vorbei.`,
    satz`Dieser Abend ${im} gehört ${n}.`,
    satz`${n} und die ${wert} ${im}.`,
  ];
}

export function auftrittTexte(erster: boolean, wert: string, im: string): Text[] {
  if (erster)
    return [
      satz`Kein anderer Auftritt des Spieltags kam auf ${wert}, in keiner Disziplin.`,
      satz`Eine Wertung von ${wert}: Höher ging es an diesem Spieltag nirgends.`,
      satz`Mit ${wert} stand ${im} die beste Zahl des ganzen Spieltags auf der Tafel.`,
      satz`Die Wertung steht bei ${wert}, und alle anderen Auftritte blieben darunter.`,
    ];
  return [
    satz`Die Wertung von ${wert} gehört zu den besten des Spieltags.`,
    satz`${wert} ist eine Zahl, die man an einem Spieltag selten zu sehen bekommt.`,
    satz`Nur ganz wenige kamen an diesem Spieltag über ${wert} hinaus.`,
    satz`Mit ${wert} war das ${im} ein Abend zum Merken.`,
  ];
}

export function auftrittKlub(ErOderName: Text, K: KlubSatz): Text[] {
  return [
    satz`${K.Nom} ${K.v("darf", "dürfen")} den Abend gern einrahmen.`,
    satz`${ErOderName} tritt für ${K.akk} an.`,
    satz`Gefeiert wird das ${K.bei}.`,
    satz`${K.Bei} wird man das nicht so schnell vergessen.`,
  ];
}

/* ---------- Z34 Verträge ---------- */

export function vertragTitel(K: KlubSatz, n: number): Text[] {
  return [
    satz`${K.Bei} laufen ${zahlwort(n)} Verträge aus.`,
    satz`${Zahlwort(n)} Verträge ${K.bei} enden mit der Saison.`,
    satz`${K.Bei} steht ein Umbruch im Kalender.`,
    satz`${K.Nom} ${K.v("hat", "haben")} ${zahlwort(n)} offene Verträge.`,
    satz`Im Büro ${K.bei} stapelt sich Papier.`,
    satz`${K.Nom} ${K.v("muss", "müssen")} bald Antworten geben.`,
  ];
}

export function vertragKern(K: KlubSatz, n: number): Text[] {
  return [
    satz`Für ${zahlwort(n)} Leute ${K.bei} ist es das letzte Vertragsjahr.`,
    satz`${Zahlwort(n)} Verträge ${K.bei} enden mit der Saison. Wer nicht verlängert wird, kann ablösefrei gehen.`,
    satz`${K.Nom} ${K.v("geht", "gehen")} mit ${zahlwort(n)} auslaufenden Verträgen in den Rest der Saison.`,
    satz`Gleich ${zahlwort(n)} Unterschriften ${K.bei} gelten nur noch bis zum Saisonende.`,
  ];
}

export function vertragFolge(zone: "oben" | "mitte" | "unten", rang: number | null): Text[] {
  if (zone === "oben")
    return [
      satz`Sportlich läuft es mit Rang ${rang!}, umso genauer schaut die Konkurrenz auf den Termin.`,
      satz`Ausgerechnet auf Rang ${rang!} will niemand eine Mannschaft auseinandergehen sehen.`,
      satz`Erfolg macht solche Gespräche nicht billiger.`,
    ];
  if (zone === "unten")
    return [
      satz`Auf Rang ${rang!} ist das auch eine Gelegenheit, neu anzufangen.`,
      satz`Wer bei dieser Tabelle bleiben will, dürfte gut überlegen.`,
      satz`Der Vorstand nennt das eine Gelegenheit zum Gestalten.`,
    ];
  return [
    satz`Die anderen Klubs haben sich den Termin notiert.`,
    satz`In der Kabine wird viel telefoniert.`,
    satz`Wer bleiben will, sollte jetzt freundlich sein.`,
  ];
}

/* ---------- K01 Sensation ---------- */

export type SensationWerte = {
  n: Text; ErOderName: Text; erOderName: Text; er: "er" | "sie" | null; K: KlubSatz; im: string; Im: string; ergebnis: Text; stufe: string;
  einsaetze: number; spieltage: number; rolle: SpielerRolle | null;
  /** Warum vorher kein Einsatz (02.01.): erst waehrend der Saison gekommen oder verletzt; sonst nur draussen. */
  neu?: boolean; verletzt?: boolean;
};

const grossWort = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);

export const sensationLage = (s: SensationWerte) => (s.einsaetze <= 3 ? "selten" : s.rolle === "ergaenzung" ? "ergaenzung" : "bekannt");

export function sensationTitel({ n, im }: SensationWerte): Text[] {
  return [
    satz`Niemand hatte ${n} auf dem Zettel.`,
    satz`${n} verblüfft die ganze Liga.`,
    satz`Sensation ${im}: ${n}.`,
    satz`Damit hatte keiner gerechnet: ${n}.`,
    satz`Der große Abend von ${n}.`,
    satz`Plötzlich reden alle über ${n}.`,
  ];
}

/** 02.01. (Chris: „warum erstmals?“): der erste Einsatz nennt, was vorher war. */
function ersterEinsatz({ n, K, spieltage, neu, verletzt }: SensationWerte): Text[] {
  if (neu) return [satz`${n} kam erst während der Saison und durfte ${K.bei} jetzt zum ersten Mal ran.`];
  if (verletzt) return [satz`Nach einer Verletzung war es für ${n} der erste Einsatz der Saison.`];
  const davor = spieltage - 1;
  if (davor < 2) return [satz`Erster Einsatz der Saison und gleich so etwas.`, satz`${n} kam ${K.bei} in dieser Saison erstmals zum Zug.`];
  return [
    satz`${grossWort(zahlwort(davor))} Spieltage hatte ${n} ${K.bei} nur zugesehen, jetzt kam der erste Einsatz.`,
    satz`${n} saß ${K.bei} ${zahlwort(davor)} Spieltage lang nur draußen und durfte jetzt zum ersten Mal ran.`,
  ];
}

export function sensationEinordnung(s: SensationWerte): Text[] {
  const { n, K, einsaetze } = s;
  const lage = sensationLage(s);
  if (lage === "selten")
    return einsaetze <= 1
      ? ersterEinsatz(s)
      : [satz`Erst Einsatz Nummer ${einsaetze} der Saison, dann so ein Auftritt.`, satz`${n} durfte ${K.bei} bisher nur selten ran.`, satz`Mit ${zahlwort(einsaetze)} Einsätzen zählte ${n} nicht zu den Vielgesehenen.`];
  if (lage === "ergaenzung")
    return [satz`${K.Bei} gilt ${n} bisher als Ergänzung.`, satz`Die großen Auftritte ${K.bei} hatten sonst andere.`, satz`${n} stand ${K.bei} selten im Mittelpunkt.`];
  return [satz`${n} ist ${K.bei} kein unbeschriebenes Blatt, aber damit war nicht zu rechnen.`, satz`${K.Bei} kennt man ${n}, so stark war das aber nicht angekündigt.`, satz`Ein bekanntes Gesicht ${K.bei} hat sich selbst übertroffen.`];
}

export function sensationPapier({ n, erOderName, er, Im, im, ergebnis, stufe }: SensationWerte): Text[] {
  if (!er)
    return [
      satz`Auf dem Papier zählte ${n} ${stufe}. ${Im} wurde es trotzdem ${ergebnis}.`,
      satz`Wer nur die Werte las, hätte ${im} nie auf ${n} getippt. Es wurde ${ergebnis}.`,
      satz`Die Werte sprachen klar gegen ${n}, und doch stand ${im} ${ergebnis} auf der Tafel.`,
    ];
  return [
    satz`Auf dem Papier gehörte ${erOderName} ${stufe}. ${Im} wurde es trotzdem ${ergebnis}.`,
    satz`Nach den Werten hätte ${n} dort nicht stehen dürfen: ${ergebnis} ${im}.`,
    satz`${Im} ging es bis auf ${ergebnis}, gegen jede Papierform.`,
    satz`Die Werte sprachen klar dagegen, und doch stand ${im} ${ergebnis} auf der Tafel.`,
  ];
}

export function sensationPp(pp: string, allein: boolean): Text[] {
  if (allein) return [satz`Mehr als diese ${pp} PP gab es dort für niemanden.`, satz`Mit ${pp} PP holte dort keiner mehr.`, satz`${pp} PP, und damit die Spitze des ganzen Feldes.`];
  return [satz`Das brachte ${pp} PP.`, satz`Dafür gab es ${pp} PP.`, satz`Am Ende standen ${pp} PP auf dem Konto.`, satz`Wert war das ${pp} PP.`];
}

export const SENSATION_POINTE: Text[] = [
  satz`Die Scouts blättern noch in ihren Notizen.`,
  satz`In der Kabine wird seitdem sehr laut nachgerechnet.`,
  satz`Wer das vorher behauptet hat, möge sich bitte melden.`,
  satz`Die Wettbüros möchten dazu nichts sagen.`,
];
