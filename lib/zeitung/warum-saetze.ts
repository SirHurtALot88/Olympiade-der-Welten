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

/** Genitiv: „der Blazing Beasts“, „des Lost Kingdom“, ohne Artikel „von Well Done“. */
function gen(T: KlubSatz): Text {
  const artikel = typeof T.dat[0] === "string" ? T.dat[0] : "";
  if (artikel === "den " || artikel === "der ") return ["der ", ...T.n];
  if (artikel === "dem ") return ["des ", ...T.n];
  return ["von ", ...T.n];
}

/** Schlagzeilen ohne Ergebnis; das Ergebnis („10:0.“) stellt der Baustein voran. */
export const TITEL: Record<Ursache, Bau[]> = {
  vorbereitungPlus: [
    () => satz`Perfekt vorbereitet.`,
    ({ W }) => satz`${W.Nom} in Topform.`,
    () => satz`Die Vorbereitung hat sich ausgezahlt.`,
    () => satz`Besser vorbereitet geht es kaum.`,
  ],
  vorbereitungMinus: [
    ({ L }) => satz`${L.Nom} ${L.v("war", "waren")} schlecht vorbereitet.`,
    ({ L }) => satz`${L.Nom} völlig neben der Spur.`,
    ({ L }) => satz`Ein Tag zum Vergessen für ${L.akk}.`,
    ({ L }) => satz`${L.Nom} ${L.v("erwischt", "erwischen")} einen ganz schwachen Tag.`,
  ],
  vorbereitungBeide: [
    () => satz`Hellwach gegen völlig verschlafen.`,
    ({ W, L }) => satz`${W.Nom} in Topform, ${L.nom} neben der Spur.`,
    () => satz`Zwei Welten in der Vorbereitung.`,
    () => satz`Die einen hellwach, die anderen nicht.`,
  ],
  form: [
    ({ W }) => satz`${W.Nom} ${W.v("hat", "haben")} derzeit einen Lauf.`,
    ({ W }) => satz`In dieser Form ${W.v("ist", "sind")} ${W.nom} kaum zu schlagen.`,
    ({ W }) => satz`${W.Nom} ${W.v("spielt", "spielen")} sich in Schwung.`,
    () => satz`Die Form hat den Ausschlag gegeben.`,
  ],
  formSchwach: [
    () => satz`Die Formkrise geht weiter.`,
    ({ L }) => satz`${L.Nom} ${L.v("steckt", "stecken")} im Formtief.`,
    ({ L }) => satz`${L.Nom} ${L.v("hat", "haben")} gerade keinen Lauf.`,
    ({ L }) => satz`Von ${L.dat} kam zu wenig.`,
  ],
  besetzung: [
    () => satz`Hier setzte sich die Klasse durch.`,
    ({ W }) => satz`${W.Nom} ${W.v("war", "waren")} einfach besser besetzt.`,
    ({ W, L }) => satz`${W.Nom} ${W.v("lässt", "lassen")} ${L.dat} keine Chance.`,
    () => satz`Am Ende zählte die Qualität.`,
  ],
  star: [
    ({ P }) => satz`${P ?? "Ein Spieler"} entscheidet es fast allein.`,
    ({ P }) => satz`${P ?? "Ein Spieler"} macht den Unterschied.`,
    ({ P }) => satz`Alle reden nur von ${P ?? "einem Spieler"}.`,
    ({ P }) => satz`${P ?? "Ein Spieler"} war nicht zu halten.`,
  ],
  gedreht: [
    () => satz`Keiner weiß, wie. Am wenigsten der Sieger.`,
    ({ W }) => satz`Außenseiter vorn: ${W.Nom} ${W.v("gewinnt", "gewinnen")}.`,
    () => satz`Die Papierform war nichts wert.`,
    ({ W }) => satz`${W.Nom} ${W.v("gewinnt", "gewinnen")} gegen alle Erwartungen.`,
  ],
  augenhoehe: [
    () => satz`Eine Münze hätte es auch getan.`,
    () => satz`Vorher war nicht zu sagen, wer gewinnt.`,
    () => satz`Ein Duell auf Augenhöhe.`,
    ({ W }) => satz`${W.Nom} ${W.v("hat", "haben")} am Schluss die Nase vorn.`,
  ],
  kapitaen: [
    () => satz`Einer ruft, alle laufen.`,
    ({ W }) => satz`${W.Nom} ${W.v("hat", "haben")} den besseren Anführer.`,
    () => satz`Der Kapitän hat den Unterschied gemacht.`,
    () => satz`Der Kapitän reißt alle mit.`,
  ],
  verletzung: [
    ({ L }) => satz`Verletzungssorgen bremsen ${L.akk}.`,
    ({ L }) => satz`${L.Nom} ${L.v("muss", "müssen")} angeschlagen antreten.`,
    ({ L }) => satz`${L.Nom} ${L.v("fehlt", "fehlen")} die volle Kraft.`,
    ({ L }) => satz`Angeschlagen reichte es für ${L.akk} nicht.`,
  ],
  frische: [
    ({ W }) => satz`${W.Nom} ${W.v("war", "waren")} einfach frischer.`,
    ({ L }) => satz`${L.Nom} ${L.v("hatte", "hatten")} schwere Beine.`,
    () => satz`Die frischeren Beine gewinnen.`,
    ({ L }) => satz`Die Müdigkeit kostet ${L.akk} das Duell.`,
  ],
  kleinigkeiten: [
    () => satz`Viele Kleinigkeiten, ein klares Ergebnis.`,
    ({ W }) => satz`${W.Nom} ${W.v("war", "waren")} überall ein Stück besser.`,
    () => satz`Die Summe macht den Unterschied.`,
    () => satz`Diesmal passte vieles auf einmal.`,
  ],
};

/** Unterzeile: wer gegen wen. */
export const UNTER: Bau[] = [
  ({ W, L, dz }) => satz`${W.Nom} ${W.v("schlägt", "schlagen")} ${L.akk} ${dz.im}.`,
  ({ W, L, dz }) => satz`${gross(dz.im)} ${W.v("setzt", "setzen")} sich ${W.nom} gegen ${L.akk} durch.`,
  ({ W, L, dz }) => satz`${L.Nom} ${L.v("unterliegt", "unterliegen")} ${W.dat} ${dz.im}.`,
  ({ W, L, dz }) => satz`Für ${L.akk} gab es ${dz.im} gegen ${W.akk} nichts zu holen.`,
];

/** Der Grund im Fließtext. */
export const GRUND: Record<Ursache, Bau[]> = {
  vorbereitungPlus: [
    ({ W }) => satz`${W.Nom} ${W.v("hatte", "hatten")} sich besonders gut vorbereitet und ${W.v("kam", "kamen")} in Topform.`,
    ({ W, L }) => satz`${W.Nom} ${W.v("war", "waren")} hellwach, ${L.nom} nicht.`,
    ({ W }) => satz`${W.Nom} ${W.v("ging", "gingen")} mit dem besseren Plan in das Duell.`,
    ({ W }) => satz`${W.Nom} ${W.v("hat", "haben")} in der Woche davor offenbar vieles richtig gemacht.`,
  ],
  vorbereitungMinus: [
    ({ L }) => satz`${L.Nom} ${L.v("war", "waren")} schlecht vorbereitet und ${L.v("fand", "fanden")} nie in den Rhythmus.`,
    ({ L }) => satz`Der Grund lag beim Verlierer: ${L.nom} ${L.v("war", "waren")} an diesem Tag neben der Spur.`,
    ({ L }) => satz`${L.Nom} ${L.v("wirkte", "wirkten")} von Anfang an unvorbereitet.`,
    ({ L, W }) => satz`${W.Nom} ${W.v("musste", "mussten")} gar nicht glänzen, weil ${L.nom} einen schwachen Tag ${L.v("hatte", "hatten")}.`,
  ],
  vorbereitungBeide: [
    ({ W, L }) => satz`${W.Nom} ${W.v("war", "waren")} in Topform, ${L.nom} ${L.v("stand", "standen")} völlig neben der Spur.`,
    ({ W, L }) => satz`${W.Nom} ${W.v("hatte", "hatten")} alles im Griff, ${L.nom} ${L.v("hatte", "hatten")} sich kaum vorbereitet.`,
    ({ W, L }) => satz`Während ${W.nom} voll da ${W.v("war", "waren")}, ${L.v("fand", "fanden")} ${L.nom} nicht ins Spiel.`,
    () => satz`Weit auseinander lagen die beiden vor allem in der Vorbereitung.`,
  ],
  form: [
    ({ W }) => satz`${W.Nom} ${W.v("ist", "sind")} derzeit in starker Form.`,
    ({ W }) => satz`Die gute Form trug ${W.akk} zum Sieg.`,
    ({ W }) => satz`${W.Nom} ${W.v("konnte", "konnten")} auf eine Mannschaft in bester Verfassung bauen.`,
    ({ W, L }) => satz`Die bessere Form ${W.v("hatte", "hatten")} klar ${W.nom}, nicht ${L.nom}.`,
  ],
  formSchwach: [
    ({ L }) => satz`${L.Nom} ${L.v("steckt", "stecken")} in einem Formtief.`,
    ({ L }) => satz`${L.Nom} ${L.v("brachte", "brachten")} nicht die gewohnte Leistung.`,
    ({ L }) => satz`${L.Nom} ${L.v("muss", "müssen")} dringend wieder in Form kommen.`,
    ({ W, L }) => satz`${W.Nom} ${W.v("nutzte", "nutzten")} das Formtief ${gen(L)} aus.`,
  ],
  besetzung: [
    ({ W }) => satz`${W.Nom} ${W.v("hatte", "hatten")} die stärkere Mannschaft aufgeboten.`,
    ({ W }) => satz`${W.Nom} ${W.v("war", "waren")} in dieser Disziplin schlicht besser besetzt.`,
    ({ W }) => satz`Der Kader gab den Ausschlag: ${W.Nom} ${W.v("hatte", "hatten")} mehr zu bieten.`,
    ({ W }) => satz`${W.Nom} ${W.v("schickte", "schickten")} die besseren Leute ins Rennen.`,
  ],
  star: [
    ({ P, W }) => satz`${P ?? "Ein Spieler"} hat ${W.akk} fast allein durch das Duell getragen.`,
    ({ P, W }) => satz`Die Mitspieler blieben unauffällig, ${P ?? "der Beste"} rettete ${W.dat} den Sieg.`,
    ({ P }) => satz`Ohne den starken Auftritt von ${P ?? "diesem Spieler"} wäre es anders ausgegangen.`,
    ({ P }) => satz`${P ?? "Der Beste"} war mit Abstand der stärkste Spieler des Duells.`,
  ],
  gedreht: [
    ({ L }) => satz`Vorher sprach mehr für ${L.akk}. Gedreht hat sich das Duell erst im Spiel selbst.`,
    ({ W, L }) => satz`Auf dem Papier ${L.v("lag", "lagen")} ${L.nom} vorn. Trotzdem ${W.v("jubelt", "jubeln")} ${W.nom}.`,
    ({ W }) => satz`${W.Nom} ${W.v("hat", "haben")} sich den Sieg erst im Spiel erkämpft.`,
    ({ L }) => satz`Vorher hätten die meisten auf ${L.akk} gesetzt.`,
  ],
  augenhoehe: [
    () => satz`Vorher lagen beide fast gleichauf.`,
    () => satz`Weder Kader noch Form sprachen klar für eine Seite.`,
    ({ W }) => satz`Entschieden hat es sich im Spiel selbst, und dort ${W.v("war", "waren")} ${W.nom} besser.`,
    () => satz`Einen Favoriten gab es nicht.`,
  ],
  kapitaen: [
    ({ W }) => satz`${W.Nom} ${W.v("hatte", "hatten")} den Vorteil beim Kapitän.`,
    ({ W }) => satz`Der Kapitän ${gen(W)} hat die Mannschaft mitgezogen.`,
    ({ W, L }) => satz`In der Führung ${W.v("war", "waren")} ${W.nom} ${L.dat} voraus.`,
    ({ W }) => satz`Auch dank des Kapitäns ging der Sieg an ${W.akk}.`,
  ],
  verletzung: [
    ({ L }) => satz`${L.Nom} ${L.v("musste", "mussten")} mit angeschlagenen Spielern antreten.`,
    ({ L }) => satz`Verletzungen haben ${L.akk} geschwächt.`,
    ({ L }) => satz`${L.Nom} ${L.v("ging", "gingen")} mit Sorgen ins Duell, und das war zu spüren.`,
    ({ W }) => satz`${W.Nom} ${W.v("traf", "trafen")} auf einen angeschlagenen Gegner.`,
  ],
  frische: [
    ({ W, L }) => satz`${W.Nom} ${W.v("hatte", "hatten")} mehr Kraft als ${L.nom}.`,
    ({ L }) => satz`${L.Nom} ${L.v("wirkte", "wirkten")} müde.`,
    ({ W }) => satz`${W.Nom} ${W.v("konnte", "konnten")} länger durchziehen.`,
    ({ L }) => satz`${L.Nom} ${L.v("hat", "haben")} zuletzt viel gearbeitet, vielleicht zu viel.`,
  ],
  kleinigkeiten: [
    ({ W }) => satz`${W.Nom} ${W.v("hatte", "hatten")} an mehreren Stellen kleine Vorteile.`,
    ({ W, L }) => satz`Keine einzelne Sache erklärt das Ergebnis. ${W.Nom} ${W.v("war", "waren")} ${L.dat} überall ein wenig voraus.`,
    () => satz`Viele kleine Dinge haben zusammengepasst.`,
    ({ W, L }) => satz`Am Ende ${W.v("lag", "lagen")} ${W.nom} in vielen Punkten knapp vor ${L.dat}.`,
  ],
};

/** Zweitstärkster Grund im Aufmacher: ein weiterer Posten, in dem der Sieger vorn lag. */
export const ZWEITER: Partial<Record<Posten, Bau[]>> = {
  besetzung: [
    ({ W }) => satz`Dazu ${W.v("war", "waren")} ${W.nom} besser besetzt.`,
    ({ W }) => satz`Auch beim Kader ${W.v("lag", "lagen")} ${W.nom} vorn.`,
  ],
  vorbereitung: [
    ({ W }) => satz`Dazu ${W.v("war", "waren")} ${W.nom} besser vorbereitet.`,
    ({ W }) => satz`Auch die Vorbereitung sprach für ${W.akk}.`,
  ],
  form: [
    ({ W }) => satz`Auch die Form sprach für ${W.akk}.`,
    ({ W }) => satz`Dazu kam die bessere Form ${gen(W)}.`,
  ],
  kapitaen: [
    ({ W }) => satz`Auch der Kapitän half ${W.dat} mehr.`,
    ({ W }) => satz`Dazu kam ein Vorteil beim Kapitän für ${W.akk}.`,
  ],
  verletzung: [
    ({ L }) => satz`Dazu kamen die Verletzungssorgen ${gen(L)}.`,
    ({ L }) => satz`Auch die Verletzungen bremsten ${L.akk}.`,
  ],
  frische: [
    ({ W }) => satz`Dazu ${W.v("war", "waren")} ${W.nom} frischer.`,
    ({ W }) => satz`Auch die frischeren Beine ${W.v("hatte", "hatten")} ${W.nom}.`,
  ],
};

/** Der Verlierer war in einem Posten vorn und hat trotzdem verloren. Die erste Fassung gilt auch für kleine Unterschiede. */
export const DAGEGEN: Partial<Record<Posten, Bau[]>> = {
  besetzung: [
    ({ L }) => satz`Dabei ${L.v("war", "waren")} ${L.nom} besser besetzt.`,
    ({ L }) => satz`An den Spielern hat es nicht gelegen: ${L.Nom} ${L.v("hatte", "hatten")} den stärkeren Kader.`,
    ({ L }) => satz`Vom Kader her ${L.v("hätte", "hätten")} ${L.nom} gewinnen müssen.`,
  ],
  vorbereitung: [
    ({ L }) => satz`Dabei ${L.v("war", "waren")} ${L.nom} besser vorbereitet.`,
    () => satz`An der Vorbereitung des Verlierers lag es nicht.`,
    ({ L }) => satz`${L.Nom} ${L.v("hatte", "hatten")} die bessere Vorbereitung, doch das reichte nicht.`,
  ],
  form: [
    ({ L }) => satz`Dabei ${L.v("war", "waren")} ${L.nom} in besserer Form.`,
    ({ L }) => satz`Die bessere Form ${L.v("hatte", "hatten")} ${L.nom}, genützt hat sie nichts.`,
    ({ L }) => satz`Formschwach ${L.v("war", "waren")} ${L.nom} nicht.`,
  ],
  kapitaen: [
    ({ L }) => satz`Beim Kapitän ${L.v("hatte", "hatten")} ${L.nom} allerdings die Nase vorn.`,
    ({ L }) => satz`Der Kapitän ${gen(L)} konnte daran nichts ändern.`,
    () => satz`An der Führung des Verlierers lag es nicht.`,
  ],
  frische: [
    ({ L }) => satz`Frischer ${L.v("war", "waren")} dabei ${L.nom}.`,
    ({ L }) => satz`Müde ${L.v("wirkte", "wirkten")} ${L.nom} dagegen nicht.`,
    () => satz`An der Kraft des Verlierers lag es nicht.`,
  ],
};

/** Zusatz im Klettern und im TDM: nur dort werden Hilfen gezählt. */
export const HILFEN: Bau[] = [
  ({ W }) => satz`${W.Nom} ${W.v("half", "halfen")} sich öfter gegenseitig.`,
  ({ W }) => satz`Auch beim Zusammenspiel ${W.v("hatte", "hatten")} ${W.nom} die Nase vorn.`,
  ({ L }) => satz`Die Sieger halfen sich untereinander besser als ${L.nom}.`,
];

/** Bester Spieler des Siegers in dieser Disziplin. */
export const BESTER: Bau[] = [
  ({ P, W }) => satz`${P ?? []} holte die meisten PP für ${W.akk}.`,
  ({ P }) => satz`Die beste Leistung der Sieger kam von ${P ?? []}.`,
  ({ P, W }) => satz`Für ${W.akk} glänzte vor allem ${P ?? []}.`,
];

/** Ein Verlierer ganz vorn im Feld: Name und Platz setzt der Baustein ein. */
export const BITTER: Array<(k: WarumKontext, q: Text, platz: number) => Text> = [
  ({ dz }, q, platz) => satz`Bitter für ${q}: Platz ${platz} ${dz.im} und trotzdem verloren.`,
  ({ L }, q, platz) => satz`${q} kam auf Platz ${platz} und geht mit ${L.dat} leer aus.`,
  ({ dz }, q, platz) => satz`An ${q} lag es nicht: Platz ${platz} ${dz.im}.`,
];

export const ZITAT: Partial<Record<Ursache, string[]>> = {
  vorbereitungPlus: ["Wir wussten genau, was uns erwartet.", "So gut vorbereitet waren wir lange nicht.", "Heute saß jeder Handgriff.", "Die Arbeit der Woche hat sich gelohnt."],
  vorbereitungMinus: ["Die anderen kamen nie richtig rein.", "Wir haben einfach unser Ding gemacht.", "So leicht hatte ich es nicht erwartet.", "Manchmal läuft es beim Gegner einfach nicht."],
  vorbereitungBeide: ["Heute waren wir wach, und zwar alle.", "Wir waren bereit. Das war der ganze Unterschied.", "Bei uns passte alles, bei denen wenig.", "So muss man in ein Duell gehen."],
  form: ["Gerade läuft es einfach.", "Ich fühle mich so gut wie lange nicht.", "Wenn die Form stimmt, macht es Spaß.", "So darf es gern weitergehen."],
  formSchwach: ["Wir haben genommen, was uns angeboten wurde.", "Die anderen haben gerade zu kämpfen.", "Ich hoffe, sie kommen bald wieder in Schwung.", "Wir haben uns auf uns konzentriert."],
  besetzung: ["Wir haben einfach die Leute dafür.", "Qualität setzt sich durch.", "Mit diesem Kader traut man sich was.", "Das war die Mannschaft, nicht ich allein."],
  star: ["Ich habe mein Ding gemacht.", "Irgendwer musste ja ran.", "Die anderen haben mir den Rücken freigehalten.", "Heute ging einfach alles."],
  gedreht: ["Keine Ahnung, wie wir das gemacht haben.", "Wir haben einfach nie aufgehört.", "Damit hat keiner gerechnet, ich auch nicht.", "Papier ist eben nur Papier."],
  augenhoehe: ["Das hätte auch anders ausgehen können.", "Beide waren gut, einer musste gewinnen.", "Ich nehme den Sieg, egal wie knapp.", "Morgen sieht das vielleicht anders aus."],
  kapitaen: ["Unser Kapitän hat uns mitgerissen.", "Wenn er spricht, hören wir zu.", "Er hat den Ton angegeben.", "Ohne die Ansage wäre das nichts geworden."],
  frische: ["Die Beine waren heute leicht.", "Am Ende hatten wir mehr Luft.", "Wir konnten bis zum Schluss zulegen.", "Ich hätte noch eine Runde gekonnt."],
  kleinigkeiten: ["Viele kleine Dinge haben gepasst.", "Wir haben überall ein bisschen zugelegt.", "Nichts Großes, aber alles solide.", "Jeder hat seinen Teil beigetragen."],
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
type ZeilenBau = (T: KlubSatz) => Text;
const vorteil: ZeilenBau = (T) => satz`Vorteil für ${T.akk}.`;
const klarVorteil: ZeilenBau = (T) => satz`Klarer Vorteil für ${T.akk}.`;
/** Kurzer Satz unter jedem Balken. `T` = der Verein, für den der Posten spricht. */
export const ZEILE: Record<Posten, Record<Seite, ZeilenBau[]>> = {
  besetzung: {
    sieger: [(T) => satz`${T.Nom} ${T.v("hatte", "hatten")} die besseren Leute.`, (T) => satz`Stärker aufgestellt ${T.v("war", "waren")} ${T.nom}.`, klarVorteil],
    verlierer: [(T) => satz`Besser besetzt ${T.v("war", "waren")} ${T.nom}.`, (T) => satz`Beim Kader ${T.v("lag", "lagen")} ${T.nom} vorn.`, vorteil],
    gleich: [() => satz`Beide Kader waren etwa gleich stark.`, () => satz`Kaum ein Unterschied im Kader.`],
  },
  vorbereitung: {
    sieger: [(T) => satz`${T.Nom} ${T.v("war", "waren")} besser vorbereitet.`, (T) => satz`Die bessere Vorbereitung ${T.v("hatte", "hatten")} ${T.nom}.`, klarVorteil],
    verlierer: [(T) => satz`Besser vorbereitet ${T.v("war", "waren")} ${T.nom}.`, vorteil],
    gleich: [() => satz`Beide waren ähnlich gut vorbereitet.`, () => satz`Kein Unterschied in der Vorbereitung.`],
  },
  form: {
    sieger: [(T) => satz`${T.Nom} ${T.v("kam", "kamen")} in besserer Form.`, (T) => satz`Die Form sprach für ${T.akk}.`, klarVorteil],
    verlierer: [(T) => satz`In besserer Form ${T.v("war", "waren")} ${T.nom}.`, (T) => satz`Die Form sprach eigentlich für ${T.akk}.`, vorteil],
    gleich: [() => satz`Beide waren ähnlich in Form.`, () => satz`Kaum ein Unterschied in der Form.`],
  },
  kapitaen: {
    sieger: [(T) => satz`Der Kapitän ${gen(T)} half mehr.`, (T) => satz`${T.Nom} ${T.v("hatte", "hatten")} mehr vom Kapitän.`, vorteil],
    verlierer: [(T) => satz`Der Kapitän ${gen(T)} half mehr.`, vorteil],
    gleich: [() => satz`Beide Kapitäne halfen gleich viel.`, () => satz`Beim Kapitän stand es unentschieden.`],
  },
  verletzung: {
    sieger: [(T) => satz`${T.Nom} ${T.v("hatte", "hatten")} weniger Verletzungssorgen.`, (T) => satz`Gesünder ${T.v("war", "waren")} ${T.nom}.`, vorteil],
    verlierer: [(T) => satz`${T.Nom} ${T.v("hatte", "hatten")} weniger Verletzungssorgen.`, (T) => satz`Gesünder ${T.v("war", "waren")} ${T.nom}.`, vorteil],
    gleich: [() => satz`Verletzungen spielten keine Rolle.`, () => satz`Beide waren ähnlich betroffen.`],
  },
  frische: {
    sieger: [(T) => satz`${T.Nom} ${T.v("war", "waren")} ausgeruhter.`, (T) => satz`Mehr Luft ${T.v("hatte", "hatten")} ${T.nom}.`, klarVorteil],
    verlierer: [(T) => satz`Frischer ${T.v("war", "waren")} ${T.nom}.`, (T) => satz`Mehr Luft ${T.v("hatte", "hatten")} ${T.nom}.`, vorteil],
    gleich: [() => satz`Beide waren ähnlich frisch.`, () => satz`Müdigkeit spielte keine Rolle.`],
  },
  kleinigkeiten: {
    sieger: [(T) => satz`Viele kleine Dinge sprachen für ${T.akk}.`, (T) => satz`Im Kleinen ${T.v("war", "waren")} ${T.nom} vorn.`, vorteil],
    verlierer: [(T) => satz`Im Kleinen ${T.v("war", "waren")} ${T.nom} vorn.`, (T) => satz`Manches sprach für ${T.akk}.`, vorteil],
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
  for (const [p, l] of Object.entries(ZWEITER)) dazu(`Zweiter Grund ${p}`, l!.map((f) => f(k)));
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
