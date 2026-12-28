/**
 * DIE SÄTZE DES WARUM (Arenabote). Fertige, kurze Sätze in richtigem Deutsch; eingesetzt werden nur Namen.
 *
 * Chris 28.12.: Die Vorbereitung auf eine Disziplin heißt in der Zeitung nie „Karte“. Plus = besonders gut vorbereitet und
 * in Topform, Minus = schlecht vorbereitet und neben der Spur. Rote und gelbe Karten vom Schiri dürfen so heißen.
 * Wächter: `tests/zeitung-warum.test.ts`. Keine Pointe über Verletzungen.
 */
import { satz, type KlubSatz } from "@/lib/zeitung/sprache";
import type { Text } from "@/lib/zeitung/typen";
import type { Posten, Ursache } from "@/lib/zeitung/warum";

export type WarumKontext = {
  /** Sieger und Verlierer des Duells. */
  W: KlubSatz;
  L: KlubSatz;
  dz: { das: string; im: string; name: string };
  /** Bester Spieler des Siegers (Name anklickbar); `null`, wenn unbekannt. */
  P: Text | null;
};

type Bau = (k: WarumKontext) => Text;

const gross = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Schlagzeilen ohne Ergebnis; das Ergebnis („10:0.“) stellt der Baustein voran. */
export const TITEL: Record<Ursache, Bau[]> = {
  vorbereitungPlus: [
    ({ W }) => satz`${W.Nom} ${W.v("war", "waren")} perfekt vorbereitet.`,
    ({ W }) => satz`${W.Nom} ${W.v("kommt", "kommen")} in Topform.`,
    ({ W }) => satz`Die Vorbereitung ${W.bei} hat sich ausgezahlt.`,
    ({ dz }) => satz`Perfekte Vorbereitung ${dz.im}.`,
    ({ W }) => satz`${W.Nom} ${W.v("hat", "haben")} genau den richtigen Zeitpunkt erwischt.`,
    () => satz`Besser vorbereitet geht es kaum.`,
  ],
  vorbereitungMinus: [
    ({ L }) => satz`${L.Nom} ${L.v("war", "waren")} schlecht vorbereitet.`,
    ({ L }) => satz`${L.Nom} ${L.v("steht", "stehen")} völlig neben der Spur.`,
    ({ L }) => satz`Ein Tag zum Vergessen für ${L.akk}.`,
    ({ L }) => satz`${L.Nom} ${L.v("findet", "finden")} nie ins Spiel.`,
    ({ L }) => satz`Schlechte Vorbereitung ${L.bei}.`,
    ({ L }) => satz`${L.Nom} ${L.v("erwischt", "erwischen")} einen ganz schwachen Tag.`,
  ],
  vorbereitungBeide: [
    () => satz`Hellwach gegen völlig verschlafen.`,
    ({ W, L }) => satz`${W.Nom} in Topform, ${L.nom} neben der Spur.`,
    () => satz`Zwei Welten in der Vorbereitung.`,
    ({ L }) => satz`Da kam ${L.bei} alles Schlechte zusammen.`,
    ({ W }) => satz`Bei ${W.dat} passte alles, beim Gegner nichts.`,
    ({ W }) => satz`${W.Nom} ${W.v("trifft", "treffen")} auf einen unvorbereiteten Gegner.`,
  ],
  form: [
    ({ W }) => satz`${W.Nom} ${W.v("reitet", "reiten")} die Welle.`,
    ({ W }) => satz`Die gute Form ${W.bei} entscheidet.`,
    ({ W }) => satz`${W.Nom} ${W.v("hat", "haben")} derzeit einen Lauf.`,
    ({ W }) => satz`In dieser Form ${W.v("ist", "sind")} ${W.nom} kaum zu schlagen.`,
    ({ W }) => satz`${W.Nom} ${W.v("spielt", "spielen")} sich in Schwung.`,
    () => satz`Die Form hat den Ausschlag gegeben.`,
  ],
  formSchwach: [
    ({ L }) => satz`${L.Nom} ${L.v("läuft", "laufen")} der Form hinterher.`,
    ({ L }) => satz`Die Formkrise ${L.bei} geht weiter.`,
    ({ L }) => satz`${L.Nom} ${L.v("hat", "haben")} gerade keinen Lauf.`,
    ({ L }) => satz`${L.Nom} ${L.v("bleibt", "bleiben")} weit unter ${L.v("seinen", "ihren")} Möglichkeiten.`,
    ({ L }) => satz`Von ${L.dat} kam zu wenig.`,
    ({ L }) => satz`Ohne Form geht es für ${L.akk} nicht.`,
  ],
  besetzung: [
    () => satz`Hier setzte sich die Klasse durch.`,
    ({ W }) => satz`${W.Nom} ${W.v("war", "waren")} einfach besser besetzt.`,
    ({ W, L }) => satz`${W.Nom} ${W.v("lässt", "lassen")} ${L.dat} keine Chance.`,
    () => satz`Am Ende zählte die Qualität.`,
    () => satz`Gegen diesen Kader gab es nichts zu holen.`,
    ({ W, dz }) => satz`${W.Nom} ${W.v("zeigt", "zeigen")}, wer ${dz.im} besser ist.`,
  ],
  star: [
    ({ P }) => satz`${P ?? "Ein Spieler"} entscheidet es fast allein.`,
    ({ P }) => satz`${P ?? "Ein Spieler"} macht den Unterschied.`,
    ({ P, W }) => satz`${W.Nom} ${W.v("lebt", "leben")} heute von ${P ?? "einem Spieler"}.`,
    ({ P }) => satz`Ohne ${P ?? "diesen einen"} wäre es eng geworden.`,
    ({ P }) => satz`Alle reden nur von ${P ?? "einem Spieler"}.`,
    ({ P }) => satz`${P ?? "Ein Spieler"} war nicht zu halten.`,
  ],
  gedreht: [
    () => satz`Keiner weiß, wie. Am wenigsten der Sieger.`,
    ({ W }) => satz`${W.Nom} ${W.v("dreht", "drehen")} ein verloren geglaubtes Duell.`,
    ({ L }) => satz`${L.Nom} ${L.v("verschenkt", "verschenken")} den Sieg.`,
    ({ W }) => satz`Außenseiter vorn: ${W.Nom} ${W.v("gewinnt", "gewinnen")}.`,
    () => satz`Die Papierform war nichts wert.`,
    ({ W }) => satz`${W.Nom} ${W.v("gewinnt", "gewinnen")} gegen alle Erwartungen.`,
  ],
  augenhoehe: [
    () => satz`Eine Münze hätte es auch getan.`,
    () => satz`Vorher war nicht zu sagen, wer gewinnt.`,
    () => satz`Gleich stark, ungleiches Ergebnis.`,
    () => satz`Auf dem Papier war es völlig offen.`,
    () => satz`Ein Duell auf Augenhöhe.`,
    ({ W }) => satz`${W.Nom} ${W.v("hat", "haben")} am Schluss die Nase vorn.`,
  ],
  kapitaen: [
    () => satz`Einer ruft, alle laufen.`,
    ({ W }) => satz`${W.Nom} ${W.v("hat", "haben")} den besseren Anführer.`,
    () => satz`Der Kapitän hat den Unterschied gemacht.`,
    () => satz`Der Kapitän reißt alle mit.`,
    ({ W }) => satz`${W.Nom} ${W.v("folgt", "folgen")} ${W.v("seinem", "ihrem")} Kapitän.`,
    () => satz`Führung entscheidet das Duell.`,
  ],
  verletzung: [
    ({ L }) => satz`Verletzungssorgen bremsen ${L.akk}.`,
    ({ L }) => satz`${L.Nom} ${L.v("muss", "müssen")} angeschlagen antreten.`,
    ({ L }) => satz`Personalsorgen ${L.bei}.`,
    ({ L }) => satz`${L.Nom} ${L.v("fehlt", "fehlen")} die volle Kraft.`,
    ({ W }) => satz`${W.Nom} ${W.v("nutzt", "nutzen")} die Verletzungssorgen beim Gegner.`,
    ({ L }) => satz`Angeschlagen reichte es für ${L.akk} nicht.`,
  ],
  frische: [
    ({ W }) => satz`${W.Nom} ${W.v("war", "waren")} einfach frischer.`,
    ({ L }) => satz`${L.Nom} ${L.v("hatte", "hatten")} schwere Beine.`,
    () => satz`Die frischeren Beine gewinnen.`,
    ({ L }) => satz`Am Ende ging ${L.bei} die Luft aus.`,
    ({ W }) => satz`${W.Nom} ${W.v("hatte", "hatten")} die Kraft, die dem Gegner fehlte.`,
    ({ L }) => satz`Die Müdigkeit kostet ${L.akk} das Duell.`,
  ],
  kleinigkeiten: [
    () => satz`Von allem ein bisschen.`,
    () => satz`Viele Kleinigkeiten, ein klares Ergebnis.`,
    ({ W }) => satz`${W.Nom} ${W.v("war", "waren")} überall ein Stück besser.`,
    () => satz`Die Summe macht den Unterschied.`,
    ({ W }) => satz`Bei ${W.dat} stimmte vieles auf einmal.`,
    ({ W }) => satz`${W.Nom} ${W.v("gewinnt", "gewinnen")} an vielen Ecken.`,
  ],
};

/** Unterzeile: wer gegen wen. */
export const UNTER: Bau[] = [
  ({ W, L, dz }) => satz`Der Sieg ${dz.im} geht an ${W.akk} und nicht an ${L.akk}.`,
  ({ W, L, dz }) => satz`${W.Nom} ${W.v("schlägt", "schlagen")} ${L.akk} ${dz.im}.`,
  ({ W, L, dz }) => satz`${gross(dz.im)} ${W.v("setzt", "setzen")} sich ${W.nom} gegen ${L.akk} durch.`,
  ({ W, L, dz }) => satz`${L.Nom} ${L.v("unterliegt", "unterliegen")} ${W.dat} ${dz.im}.`,
  ({ W, L, dz }) => satz`Für ${L.akk} gab es ${dz.im} gegen ${W.akk} nichts zu holen.`,
  ({ W, L, dz }) => satz`${W.Nom} ${W.v("behält", "behalten")} ${dz.im} gegen ${L.akk} die Oberhand.`,
];

/** Der Grund im Fließtext. */
export const GRUND: Record<Ursache, Bau[]> = {
  vorbereitungPlus: [
    ({ W }) => satz`${W.Nom} ${W.v("hatte", "hatten")} sich besonders gut vorbereitet und ${W.v("kam", "kamen")} in Topform.`,
    ({ W, L }) => satz`Den Unterschied machte die Vorbereitung: ${W.Nom} ${W.v("war", "waren")} voll da, ${L.nom} nicht in gleichem Maße.`,
    ({ W }) => satz`${W.Nom} ${W.v("war", "waren")} richtig gut in Form.`,
    ({ W }) => satz`${W.Nom} ${W.v("ging", "gingen")} mit dem besseren Plan in das Duell.`,
    ({ W }) => satz`In der Woche davor muss ${W.bei} vieles richtig gelaufen sein.`,
    ({ W }) => satz`Die Vorbereitung saß ${W.bei} bis ins Detail.`,
  ],
  vorbereitungMinus: [
    ({ L }) => satz`${L.Nom} ${L.v("war", "waren")} schlecht vorbereitet und ${L.v("fand", "fanden")} nie in den Rhythmus.`,
    ({ L }) => satz`Der Grund lag beim Verlierer: ${L.nom} ${L.v("war", "waren")} an diesem Tag neben der Spur.`,
    ({ L }) => satz`${L.Nom} ${L.v("wirkte", "wirkten")} von Anfang an unvorbereitet.`,
    ({ L }) => satz`Die Vorbereitung ${L.bei} hat offenbar nicht gepasst.`,
    ({ L }) => satz`${L.Nom} ${L.v("kam", "kamen")} nicht in Schwung.`,
    ({ L, W }) => satz`${W.Nom} ${W.v("musste", "mussten")} gar nicht glänzen, weil ${L.nom} einen schwachen Tag ${L.v("hatte", "hatten")}.`,
  ],
  vorbereitungBeide: [
    ({ W, L }) => satz`${W.Nom} ${W.v("war", "waren")} in Topform, ${L.nom} ${L.v("stand", "standen")} völlig neben der Spur.`,
    ({ W, L }) => satz`Der Unterschied in der Vorbereitung war riesig: hellwach ${W.bei}, völlig unsortiert ${L.bei}.`,
    ({ W, L }) => satz`${W.Nom} ${W.v("hatte", "hatten")} alles im Griff, ${L.nom} ${L.v("hatte", "hatten")} sich kaum vorbereitet.`,
    ({ W, L }) => satz`Während ${W.nom} voll da ${W.v("war", "waren")}, ${L.v("fand", "fanden")} ${L.nom} nicht ins Spiel.`,
    () => satz`Weit auseinander lagen die beiden vor allem in der Vorbereitung.`,
    ({ W, L }) => satz`Die Frage des Tages war nicht, wer besser ist, sondern wer bereit ist. ${W.Nom} ${W.v("war", "waren")} es.`,
  ],
  form: [
    ({ W }) => satz`${W.Nom} ${W.v("ist", "sind")} derzeit in starker Form.`,
    ({ W }) => satz`Die gute Form trug ${W.akk} zum Sieg.`,
    ({ W }) => satz`${W.Nom} ${W.v("konnte", "konnten")} auf eine Mannschaft in bester Verfassung bauen.`,
    ({ W, L }) => satz`Die bessere Form ${W.v("hatte", "hatten")} klar ${W.nom}, nicht ${L.nom}.`,
    ({ W }) => satz`Zurzeit läuft bei ${W.dat} fast alles.`,
    ({ W }) => satz`Die Spieler ${W.bei} sind derzeit gut drauf.`,
  ],
  formSchwach: [
    ({ L }) => satz`${L.Nom} ${L.v("steckt", "stecken")} in einem Formtief.`,
    ({ L }) => satz`${L.Nom} ${L.v("brachte", "brachten")} nicht die gewohnte Leistung.`,
    ({ L }) => satz`Die Form ${L.bei} stimmt im Moment nicht.`,
    ({ L }) => satz`Bei ${L.dat} läuft es gerade nicht rund.`,
    ({ L }) => satz`${L.Nom} ${L.v("muss", "müssen")} dringend wieder in Form kommen.`,
    ({ W, L }) => satz`${W.Nom} ${W.v("nutzte", "nutzten")} das Formtief ${L.bei} aus.`,
  ],
  besetzung: [
    ({ W }) => satz`${W.Nom} ${W.v("hatte", "hatten")} die stärkere Mannschaft aufgeboten.`,
    ({ W }) => satz`${W.Nom} ${W.v("war", "waren")} in dieser Disziplin schlicht besser besetzt.`,
    ({ W, L }) => satz`Von den Spielern her ${W.v("war", "waren")} ${W.nom} klar überlegen, und ${L.nom} ${L.v("konnte", "konnten")} das nicht ausgleichen.`,
    ({ W }) => satz`Der Kader gab den Ausschlag: ${W.Nom} ${W.v("hatte", "hatten")} mehr zu bieten.`,
    ({ W }) => satz`Gegen die Aufstellung ${W.bei} war nicht viel zu machen.`,
    ({ W }) => satz`${W.Nom} ${W.v("schickte", "schickten")} die besseren Leute ins Rennen.`,
  ],
  star: [
    ({ P, W }) => satz`${P ?? "Ein Spieler"} hat ${W.akk} fast allein durch das Duell getragen.`,
    ({ P, W }) => satz`Die Mitspieler blieben unauffällig, ${P ?? "der Beste"} rettete ${W.dat} den Sieg.`,
    ({ P, W }) => satz`${W.Nom} ${W.v("hatte", "hatten")} einen Spieler, den keiner stoppte: ${P ?? "den Besten"}.`,
    ({ P }) => satz`Ohne den starken Auftritt von ${P ?? "diesem Spieler"} wäre es anders ausgegangen.`,
    ({ P, W }) => satz`Alles hing ${W.bei} an ${P ?? "einem Mann"}.`,
    ({ P }) => satz`${P ?? "Der Beste"} war mit Abstand der stärkste Spieler des Duells.`,
  ],
  gedreht: [
    ({ L }) => satz`Vorher sprach mehr für ${L.akk}. Gedreht hat sich das Duell erst im Spiel selbst.`,
    ({ W, L }) => satz`Auf dem Papier ${L.v("lag", "lagen")} ${L.nom} vorn. Trotzdem ${W.v("jubelt", "jubeln")} ${W.nom}.`,
    ({ W }) => satz`Erklären lässt sich das nicht mit dem, was vorher zu sehen war: ${W.Nom} ${W.v("hat", "haben")} es im Spiel geholt.`,
    ({ L }) => satz`${L.Nom} ${L.v("war", "waren")} vorher stärker einzuschätzen und ${L.v("steht", "stehen")} trotzdem mit leeren Händen da.`,
    ({ W }) => satz`${W.Nom} ${W.v("hat", "haben")} sich den Sieg im Spiel erkämpft, nicht vor dem Anpfiff.`,
    ({ L }) => satz`Vor dem Anpfiff hätten die meisten auf ${L.akk} gesetzt.`,
  ],
  augenhoehe: [
    () => satz`Vor dem Anpfiff lagen beide fast gleichauf.`,
    () => satz`Weder Kader noch Form sprachen klar für eine Seite.`,
    ({ W }) => satz`Entschieden hat es sich im Spiel selbst, und dort ${W.v("war", "waren")} ${W.nom} besser.`,
    () => satz`Einen Favoriten gab es nicht.`,
    ({ W, L }) => satz`${W.Nom} und ${L.nom} waren fast gleich stark aufgestellt.`,
    ({ W }) => satz`Den Ausschlag gab erst der Verlauf, und der lief für ${W.akk}.`,
  ],
  kapitaen: [
    ({ W }) => satz`${W.Nom} ${W.v("hatte", "hatten")} den Vorteil beim Kapitän.`,
    ({ W }) => satz`Der Kapitän ${W.bei} hat die Mannschaft mitgezogen.`,
    ({ W, L }) => satz`In der Führung ${W.v("war", "waren")} ${W.nom} ${L.dat} voraus.`,
    ({ W }) => satz`Der Kapitän ${W.bei} war heute eine echte Hilfe.`,
    ({ W }) => satz`Beim Kapitän stimmte es ${W.bei}.`,
    ({ W }) => satz`Auch dank des Kapitäns ging der Sieg an ${W.akk}.`,
  ],
  verletzung: [
    ({ L }) => satz`${L.Nom} ${L.v("musste", "mussten")} mit angeschlagenen Spielern antreten.`,
    ({ L }) => satz`Verletzungen haben ${L.akk} geschwächt.`,
    ({ L }) => satz`Bei ${L.dat} fehlte die volle Kraft, weil Verletzte dabei waren.`,
    ({ L }) => satz`${L.Nom} ${L.v("ging", "gingen")} mit Sorgen ins Duell, und das war zu spüren.`,
    ({ L }) => satz`Ohne die Verletzungen wäre es ${L.bei} vielleicht anders gelaufen.`,
    ({ W, L }) => satz`${W.Nom} ${W.v("traf", "trafen")} auf einen angeschlagenen Gegner.`,
  ],
  frische: [
    ({ W, L }) => satz`${W.Nom} ${W.v("hatte", "hatten")} mehr Kraft als ${L.nom}.`,
    ({ L }) => satz`${L.Nom} ${L.v("wirkte", "wirkten")} müde.`,
    ({ L }) => satz`Die letzten Wochen haben ${L.bei} Spuren hinterlassen.`,
    ({ W }) => satz`${W.Nom} ${W.v("konnte", "konnten")} länger durchziehen.`,
    ({ L }) => satz`${L.Nom} ${L.v("hat", "haben")} zuletzt viel gearbeitet, vielleicht zu viel.`,
    ({ W }) => satz`Frische Spieler ${W.bei} gaben am Ende den Ton an.`,
  ],
  kleinigkeiten: [
    ({ W }) => satz`${W.Nom} ${W.v("hatte", "hatten")} an mehreren Stellen kleine Vorteile.`,
    ({ W, L }) => satz`Keine einzelne Sache erklärt das Ergebnis. ${W.Nom} ${W.v("war", "waren")} ${L.dat} überall ein wenig voraus.`,
    () => satz`Viele kleine Dinge haben zusammengepasst.`,
    ({ W }) => satz`${W.Nom} ${W.v("sammelte", "sammelten")} Vorteil um Vorteil.`,
    ({ W, L }) => satz`Am Ende ${W.v("lag", "lagen")} ${W.nom} in vielen Punkten knapp vor ${L.dat}.`,
    ({ W }) => satz`Nicht ein großer Grund, sondern viele kleine brachten ${W.dat} den Sieg.`,
  ],
};

/** Der Verlierer war in einem Posten vorn und hat trotzdem verloren. */
export const DAGEGEN: Partial<Record<Posten, Bau[]>> = {
  besetzung: [
    ({ L }) => satz`Dabei ${L.v("war", "waren")} ${L.nom} besser besetzt.`,
    ({ L }) => satz`An den Spielern ${L.v("hat", "haben")} es ${L.bei} nicht gelegen.`,
    ({ L }) => satz`Vom Kader her ${L.v("hätte", "hätten")} ${L.nom} gewinnen müssen.`,
  ],
  vorbereitung: [
    ({ L }) => satz`Dabei ${L.v("war", "waren")} ${L.nom} besser vorbereitet.`,
    ({ L }) => satz`An der Vorbereitung ${L.v("hat", "haben")} es ${L.bei} nicht gelegen.`,
    ({ L }) => satz`${L.Nom} ${L.v("hatte", "hatten")} die bessere Vorbereitung, doch das reichte nicht.`,
  ],
  form: [
    ({ L }) => satz`Dabei ${L.v("war", "waren")} ${L.nom} in besserer Form.`,
    ({ L }) => satz`Die bessere Form ${L.v("hatte", "hatten")} ${L.nom}, genützt hat sie nichts.`,
    ({ L }) => satz`Formschwach ${L.v("war", "waren")} ${L.nom} nicht.`,
  ],
  kapitaen: [
    ({ L }) => satz`Beim Kapitän ${L.v("hatte", "hatten")} ${L.nom} allerdings die Nase vorn.`,
    ({ L }) => satz`Der Kapitän ${L.bei} konnte daran nichts ändern.`,
    ({ L }) => satz`An der Führung ${L.bei} lag es nicht.`,
  ],
  frische: [
    ({ L }) => satz`Frischer ${L.v("war", "waren")} dabei ${L.nom}.`,
    ({ L }) => satz`Müde ${L.v("wirkte", "wirkten")} ${L.nom} dagegen nicht.`,
    ({ L }) => satz`An der Kraft ${L.bei} lag es nicht.`,
  ],
};

/** Zusatz im Klettern und im TDM: nur dort werden Hilfen gezählt. */
export const HILFEN: Bau[] = [
  ({ W }) => satz`${W.Nom} ${W.v("half", "halfen")} sich öfter gegenseitig.`,
  ({ W }) => satz`Auch beim Zusammenspiel ${W.v("hatte", "hatten")} ${W.nom} die Nase vorn.`,
  ({ W }) => satz`Die Hilfe untereinander klappte ${W.bei} besser.`,
];

/** Bester Spieler des Siegers in dieser Disziplin. */
export const BESTER: Bau[] = [
  ({ P, W }) => satz`${P ?? []} holte die meisten PP für ${W.akk}.`,
  ({ P, W }) => satz`Am stärksten ${W.bei} war ${P ?? []}.`,
  ({ P, W }) => satz`${P ?? []} war ${W.bei} nicht zu übersehen.`,
  ({ P, W }) => satz`Für ${W.akk} glänzte vor allem ${P ?? []}.`,
];

/** Ein Verlierer ganz vorn im Feld: Name und Platz setzt der Baustein ein. */
export const BITTER: Array<(k: WarumKontext, q: Text, platz: number) => Text> = [
  ({ dz }, q, platz) => satz`Bitter für ${q}: Platz ${platz} ${dz.im} und trotzdem verloren.`,
  ({ L }, q, platz) => satz`${q} wurde Platz ${platz} und geht mit ${L.dat} leer aus.`,
  ({ dz }, q, platz) => satz`An ${q} lag es nicht: Platz ${platz} ${dz.im}.`,
  ({ L }, q, platz) => satz`Trost ${L.bei} gibt nur ${q} mit Platz ${platz}.`,
];

export const ZITAT: Partial<Record<Ursache, string[]>> = {
  vorbereitungPlus: ["Wir wussten genau, was uns erwartet.", "So gut vorbereitet waren wir lange nicht.", "Heute saß jeder Handgriff.", "Die Arbeit der Woche hat sich gelohnt.", "Ich war vom ersten Moment an voll da.", "Wir hatten unsere Hausaufgaben gemacht."],
  vorbereitungMinus: ["Die anderen kamen nie richtig rein.", "Wir haben einfach unser Ding gemacht.", "So leicht hatte ich es nicht erwartet.", "Heute haben die anderen nicht mitgespielt.", "Manchmal läuft es beim Gegner einfach nicht.", "Wir nehmen das gern mit."],
  vorbereitungBeide: ["Heute waren wir wach, und zwar alle.", "Wir waren bereit. Das war der ganze Unterschied.", "Bei uns passte alles, bei denen wenig.", "So muss man in ein Duell gehen.", "Der Kopf war von Anfang an da.", "Wir waren von Anfang an besser drauf."],
  form: ["Gerade läuft es einfach.", "Ich fühle mich so gut wie lange nicht.", "Wenn die Form stimmt, macht es Spaß.", "Wir wollen diesen Lauf mitnehmen.", "Die Beine machen gerade alles mit.", "So darf es gern weitergehen."],
  formSchwach: ["Wir haben genommen, was uns angeboten wurde.", "Die anderen haben gerade zu kämpfen.", "Bei uns passte der Rhythmus.", "Ich hoffe, sie kommen bald wieder in Schwung.", "Wir haben uns auf uns konzentriert.", "Heute war es unser Tag."],
  besetzung: ["Wir haben einfach die Leute dafür.", "Qualität setzt sich durch.", "Mit diesem Kader traut man sich was.", "Wir hatten mehr Möglichkeiten.", "Das war die Mannschaft, nicht ich allein.", "Darauf sind wir stolz, auf diesen Kader."],
  star: ["Ich habe mein Ding gemacht.", "Irgendwer musste ja ran.", "Die anderen haben mir den Rücken freigehalten.", "Heute ging einfach alles.", "Fragt nicht, wie. Es hat geklappt.", "Beim nächsten Mal dürfen die anderen auch."],
  gedreht: ["Keine Ahnung, wie wir das gemacht haben.", "Wir haben einfach nie aufgehört.", "Damit hat keiner gerechnet, ich auch nicht.", "Papier ist eben nur Papier.", "Wir haben es uns erkämpft.", "Manchmal gewinnt der, der mehr will."],
  augenhoehe: ["Das hätte auch anders ausgehen können.", "Heute hatten wir die bessere Hand.", "Kleinigkeiten haben den Unterschied gemacht.", "Beide waren gut, einer musste gewinnen.", "Ich nehme den Sieg, egal wie knapp.", "Morgen sieht das vielleicht anders aus."],
  kapitaen: ["Unser Kapitän hat uns mitgerissen.", "Wenn er spricht, hören wir zu.", "Der Zusammenhalt kommt von vorne.", "Er hat den Ton angegeben.", "Ohne die Ansage wäre das nichts geworden.", "Wir sind ihm einfach gefolgt."],
  frische: ["Die Beine waren heute leicht.", "Am Ende hatten wir mehr Luft.", "Gut geschlafen ist halb gewonnen.", "Wir konnten bis zum Schluss zulegen.", "Die anderen waren platt.", "Ich hätte noch eine Runde gekonnt."],
  kleinigkeiten: ["Die Summe macht es.", "Viele kleine Dinge haben gepasst.", "Wir haben überall ein bisschen zugelegt.", "Nichts Großes, aber alles solide.", "So kann man arbeiten.", "Jeder hat seinen kleinen Teil beigetragen."],
};

export const BOX_TITEL = { vorsprung: "Woher der Vorsprung kam", offen: "So standen die Chancen" };

export const ZEILEN_NAME: Record<Posten, string> = {
  besetzung: "Besetzung",
  vorbereitung: "Vorbereitung",
  form: "Form",
  kapitaen: "Kapitän",
  verletzung: "Verletzte",
  frische: "Frische",
  kleinigkeiten: "Kleinigkeiten",
};

type Seite = "sieger" | "verlierer" | "gleich";
/** Kurzer Satz unter jedem Balken. `T` = der Verein, für den der Posten spricht. */
export const ZEILE: Record<Posten, Record<Seite, Array<(T: KlubSatz) => Text>>> = {
  besetzung: {
    sieger: [(T) => satz`${T.Nom} ${T.v("hatte", "hatten")} die besseren Leute.`, (T) => satz`Stärker aufgestellt ${T.v("war", "waren")} ${T.nom}.`, (T) => satz`Der bessere Kader stand ${T.bei}.`],
    verlierer: [(T) => satz`Besser besetzt ${T.v("war", "waren")} ${T.nom}.`, (T) => satz`Beim Kader ${T.v("lag", "lagen")} ${T.nom} vorn.`, (T) => satz`Das stärkere Aufgebot kam von ${T.dat}.`],
    gleich: [() => satz`Beide Kader waren etwa gleich stark.`, () => satz`Von den Spielern her gab es kaum einen Unterschied.`],
  },
  vorbereitung: {
    sieger: [(T) => satz`${T.Nom} ${T.v("war", "waren")} besser vorbereitet.`, (T) => satz`Die bessere Vorbereitung ${T.v("hatte", "hatten")} ${T.nom}.`, (T) => satz`Voll bereit ${T.v("war", "waren")} ${T.nom}.`],
    verlierer: [(T) => satz`Besser vorbereitet ${T.v("war", "waren")} ${T.nom}.`, (T) => satz`Hier ${T.v("lag", "lagen")} ${T.nom} vorn.`, (T) => satz`Bei der Vorbereitung ${T.v("hatte", "hatten")} ${T.nom} mehr zu bieten.`],
    gleich: [() => satz`Vorbereitet waren beide ähnlich gut.`, () => satz`Kein Unterschied in der Vorbereitung.`],
  },
  form: {
    sieger: [(T) => satz`${T.Nom} ${T.v("kam", "kamen")} in besserer Form.`, (T) => satz`Die Form sprach für ${T.akk}.`, (T) => satz`Besser im Rhythmus ${T.v("war", "waren")} ${T.nom}.`],
    verlierer: [(T) => satz`In besserer Form ${T.v("war", "waren")} ${T.nom}.`, (T) => satz`Die Form sprach eigentlich für ${T.akk}.`, (T) => satz`Hier ${T.v("lag", "lagen")} ${T.nom} vorn.`],
    gleich: [() => satz`Beide waren ähnlich in Form.`, () => satz`Bei der Form gab es kaum einen Unterschied.`],
  },
  kapitaen: {
    sieger: [(T) => satz`Der Kapitän ${T.bei} half mehr.`, (T) => satz`${T.Nom} ${T.v("hatte", "hatten")} mehr vom Kapitän.`, (T) => satz`Die Führung stimmte ${T.bei}.`],
    verlierer: [(T) => satz`Der Kapitän ${T.bei} half mehr.`, (T) => satz`Hier ${T.v("lag", "lagen")} ${T.nom} vorn.`, (T) => satz`Die stärkere Führung ${T.v("hatte", "hatten")} ${T.nom}.`],
    gleich: [() => satz`Beide Kapitäne halfen gleich viel.`, () => satz`Beim Kapitän stand es unentschieden.`],
  },
  verletzung: {
    sieger: [(T) => satz`${T.Nom} ${T.v("hatte", "hatten")} weniger Verletzungssorgen.`, (T) => satz`Gesünder ${T.v("war", "waren")} ${T.nom}.`, (T) => satz`Weniger Verletzte gab es ${T.bei}.`],
    verlierer: [(T) => satz`${T.Nom} ${T.v("hatte", "hatten")} weniger Verletzungssorgen.`, (T) => satz`Gesünder ${T.v("war", "waren")} ${T.nom}.`, (T) => satz`Weniger Verletzte gab es ${T.bei}.`],
    gleich: [() => satz`Verletzungen spielten keine Rolle.`, () => satz`Beide waren ähnlich betroffen.`],
  },
  frische: {
    sieger: [(T) => satz`${T.Nom} ${T.v("war", "waren")} ausgeruhter.`, (T) => satz`Mehr Luft ${T.v("hatte", "hatten")} ${T.nom}.`, (T) => satz`Die frischeren Beine gab es ${T.bei}.`],
    verlierer: [(T) => satz`${T.Nom} ${T.v("war", "waren")} ausgeruhter.`, (T) => satz`Frischer ${T.v("war", "waren")} ${T.nom}.`, (T) => satz`Mehr Luft ${T.v("hatte", "hatten")} ${T.nom}.`],
    gleich: [() => satz`Beide waren ähnlich frisch.`, () => satz`Müdigkeit spielte keine Rolle.`],
  },
  kleinigkeiten: {
    sieger: [(T) => satz`Viele kleine Dinge sprachen für ${T.akk}.`, (T) => satz`Im Kleinen ${T.v("war", "waren")} ${T.nom} vorn.`, (T) => satz`Dazu kamen Vorteile ${T.bei}.`],
    verlierer: [(T) => satz`Im Kleinen ${T.v("war", "waren")} ${T.nom} vorn.`, (T) => satz`Manches sprach für ${T.akk}.`, (T) => satz`Kleine Vorteile gab es ${T.bei}.`],
    gleich: [() => satz`Bei den Kleinigkeiten stand es gleich.`, () => satz`Im Rest nahm sich keiner etwas.`],
  },
};

/** Jeder Satz dieser Datei, fuer den Waechter-Test und die Satzliste. `gruppe` = wofuer er steht. */
export function alleWarumSaetze(k: WarumKontext): Array<{ gruppe: string; text: Text }> {
  const aus: Array<{ gruppe: string; text: Text }> = [];
  const dazu = (gruppe: string, liste: Text[]) => liste.forEach((text) => aus.push({ gruppe, text }));
  for (const [u, l] of Object.entries(TITEL)) dazu(`Schlagzeile ${u}`, l.map((f) => f(k)));
  dazu("Unterzeile", UNTER.map((f) => f(k)));
  for (const [u, l] of Object.entries(GRUND)) dazu(`Grund ${u}`, l.map((f) => f(k)));
  for (const [p, l] of Object.entries(DAGEGEN)) dazu(`Dagegen ${p}`, l!.map((f) => f(k)));
  dazu("Hilfen (Klettern, TDM)", HILFEN.map((f) => f(k)));
  dazu("Bester Spieler", BESTER.map((f) => f(k)));
  dazu("Bitter", BITTER.map((f) => f(k, k.P ?? [], 2)));
  for (const [u, l] of Object.entries(ZITAT)) dazu(`Zitat ${u}`, l!.map((t) => [t]));
  dazu("Kasten Titel", Object.values(BOX_TITEL).map((t) => [t]));
  dazu("Kasten Zeilenname", Object.values(ZEILEN_NAME).map((t) => [t]));
  for (const [p, seiten] of Object.entries(ZEILE)) for (const [s, l] of Object.entries(seiten)) dazu(`Balken ${p} (${s})`, l.map((f) => f(k.W)));
  return aus;
}
