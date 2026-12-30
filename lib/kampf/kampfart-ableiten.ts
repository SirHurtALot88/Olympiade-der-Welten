/**
 * KAMPFART AUS BILDBESCHREIBUNG UND UNTERKLASSEN (30.12.). Für Figuren ohne handgesichteten Eintrag in
 * `data/generated/kampfrollen.json`: Rolle, Waffe, Rüstung und Element. Regel wie bei der Handsichtung (Chris, 13.12.):
 * die Tags geben die Heilung, das Bild die Kampfart. Rein und ohne Würfel; gleiche Eingabe, gleiches Ergebnis.
 */
export type KampfRolle = "nahkampf" | "fernkampf" | "magie" | "heiler" | "assassine";
export type Kampfart = { rolle: KampfRolle; waffe: string; ruestung: "keine" | "leicht" | "mittel" | "schwer"; element?: string };

/** Die Felder der Bildbeschreibung (`data/generated/spieler-optik.json`), die hier gelesen werden. */
export type KampfartOptik = {
  wesen?: string;
  wesenFrei?: string;
  waffen?: Array<{ art?: string; reichweite?: string }>;
  ruestung?: { gewicht?: string };
  farben?: string[];
  schlagworte?: string[];
};

const HEIL_TAGS = new Set(["Cleric", "Healer", "Shaman", "Druid"]);
const ROLLEN: KampfRolle[] = ["nahkampf", "fernkampf", "magie", "heiler", "assassine"];

/** Gezählt an den 788 handgesichteten Figuren: je Unterklasse [nahkampf, fernkampf, magie, heiler, assassine]. */
const JE_UNTERKLASSE: Record<string, [number, number, number, number, number]> = {
  Guardian: [72, 1, 10, 6, 0], Beast: [60, 0, 11, 2, 11], Warrior: [65, 4, 4, 0, 2], Trickster: [28, 2, 23, 0, 17],
  Wayfarer: [37, 1, 15, 5, 11], Undead: [33, 1, 25, 6, 1], Servant: [43, 0, 10, 9, 2], Mage: [7, 0, 53, 3, 0],
  Isolated: [25, 1, 18, 2, 13], Destroyer: [46, 4, 2, 0, 2], Assassin: [2, 3, 0, 0, 47], Behemoth: [45, 2, 3, 1, 0],
  Knight: [46, 1, 3, 0, 1], Bot: [22, 14, 6, 0, 7], Apparition: [9, 1, 30, 7, 2], Ambassador: [19, 0, 22, 5, 2],
  Jungle: [20, 4, 11, 6, 5], Warlock: [5, 2, 35, 1, 2], Druid: [4, 0, 13, 25, 1], Cleric: [6, 0, 2, 23, 0],
  Shaman: [0, 0, 15, 15, 0], Ninja: [1, 0, 0, 1, 28], Agent: [8, 10, 4, 0, 7], Augmented: [9, 7, 6, 1, 5],
  Swashbuckler: [19, 2, 2, 0, 4], Viking: [22, 0, 1, 2, 1], Royalty: [11, 0, 12, 3, 0], Maniac: [17, 1, 4, 0, 3],
  Wraith: [5, 2, 11, 1, 6], Angel: [12, 0, 5, 8, 0], "Pet Master": [7, 1, 13, 2, 1], Lord: [15, 0, 8, 0, 0],
  Healer: [0, 0, 1, 22, 0], Hunter: [7, 12, 0, 0, 2], Succubus: [8, 0, 10, 0, 2], Vigilante: [6, 9, 2, 0, 2],
  Alchemist: [2, 0, 14, 1, 1], "Fallen Angel": [9, 0, 7, 1, 1], "Spec Ops": [7, 4, 1, 0, 3], Rebel: [8, 1, 5, 0, 1],
  Monk: [9, 0, 4, 2, 0], Vampire: [3, 0, 8, 0, 2], Pirate: [5, 1, 4, 2, 1], Scout: [9, 0, 3, 0, 0],
  Amazoness: [5, 0, 2, 2, 1], Creature: [4, 0, 2, 0, 3], Controller: [2, 0, 7, 0, 0], Whore: [3, 0, 4, 1, 0],
  Drainer: [1, 0, 7, 0, 0], Strategist: [2, 0, 4, 0, 0], God: [3, 0, 2, 0, 0], "Prime Evil": [1, 0, 2, 0, 0],
  Executioner: [3, 0, 0, 0, 0], Engineer: [1, 0, 1, 0, 0],
};

/** Reihenfolge zählt: die erste Zeile, die auf den Namen der Waffe passt. */
const WAFFEN_MUSTER: Array<[string, RegExp]> = [
  ["armbrust", /armbrust/],
  ["kanone", /kanone|rakete|geschütz|werfer|mörser/],
  ["schusswaffe", /pistole|gewehr|revolver|flinte|muskete|blaster|büchse|colt|karabiner|schrot/],
  ["bogen", /bogen(?!säge)/],
  ["sense", /sense|sichel/],
  ["speer", /speer|dreizack|lanze|harpune|hellebarde|gabel|spieß/],
  ["axt", /axt|äxte|beil/],
  ["hammer", /hammer|hämmer|hacke|schlägel/],
  ["peitsche", /peitsche|kette|flegel|netz/],
  ["keule", /keule|knüppel|kolben|kelle|schaufel|spaten|schieber|löffel|pfanne/],
  ["dolch", /dolch|messer|skalpell|nadel|ahle|schere|bohrer|haken/],
  ["schwert", /schwert|säbel|klinge|katana|rapier|degen|machete|florett/],
  ["stab", /stab|stock|zepter|szepter|laterne|kerze/],
  ["instrument", /flöte|trommel|gitarre|harfe|laute|geige|horn(?!ed)|mikro|posaune|trompete/],
  ["klauen", /klaue|kralle|zähne|stachel|tentakel/],
  ["faeuste", /faust|fäuste|handschuh|schlagring/],
  ["schild", /schild/],
  ["zauber", /zauber|magie|orb|kugel|flamme|blitz|buch|rune|fluch/],
];
const FERN_WAFFEN = new Set(["armbrust", "kanone", "schusswaffe", "bogen"]);
const KLAUEN_WESEN = new Set(["tier", "monster", "echse", "drache", "insekt", "vogel", "fisch_wasser", "alien", "mutant", "voidborn"]);

const ELEMENT_MUSTER: Array<[string, RegExp]> = [
  ["feuer", /feuer|flamme|glut|lava|brand|kerze/],
  ["eis", /eis(?!en)|frost|schnee/],
  ["blitz", /blitz|sturm|donner|elektr/],
  ["gift", /gift|sumpf|säure|pilz|moor/],
  ["licht", /licht|sonne|heilig|leucht|strahl|segen/],
  ["schatten", /schatten|nacht|dunkel|tod|schädel|geist|fluch|mond/],
];

function waffeAusBild(optik: KampfartOptik | undefined): { waffe: string | null; fern: boolean; magisch: boolean } {
  const waffen = optik?.waffen ?? [];
  const treffer = waffen.map((w) => ({
    waffe: WAFFEN_MUSTER.find(([, muster]) => muster.test((w.art ?? "").toLowerCase()))?.[0] ?? null,
    reichweite: w.reichweite ?? "",
  }));
  const erste = treffer.find((t) => t.waffe !== null) ?? null;
  return { waffe: erste?.waffe ?? null, fern: treffer[0]?.reichweite === "fern", magisch: treffer[0]?.reichweite === "magie" };
}

function rolleAusUnterklassen(subclasses: readonly string[]): Record<KampfRolle, number> {
  const punkte = { nahkampf: Math.log(0.49), fernkampf: Math.log(0.05), magie: Math.log(0.26), heiler: Math.log(0.09), assassine: Math.log(0.11) };
  for (const name of subclasses) {
    const zeile = JE_UNTERKLASSE[name];
    if (!zeile) continue;
    const summe = zeile.reduce((a, b) => a + b, 0);
    ROLLEN.forEach((rolle, i) => {
      const grund = [0.49, 0.05, 0.26, 0.09, 0.11][i]!;
      punkte[rolle] += Math.log((zeile[i]! + 3 * grund) / (summe + 3) / grund);
    });
  }
  return punkte;
}

export function leiteKampfartAb(subclasses: readonly string[], optik?: KampfartOptik | null): Kampfart {
  const bild = waffeAusBild(optik ?? undefined);
  const heilt = subclasses.some((s) => HEIL_TAGS.has(s));
  const punkte = rolleAusUnterklassen(subclasses);
  if (bild.waffe && FERN_WAFFEN.has(bild.waffe) && bild.fern) punkte.fernkampf += 6;
  else if (bild.magisch) punkte.magie += 2;
  else if (bild.waffe && !FERN_WAFFEN.has(bild.waffe) && !["stab", "zauber", "instrument"].includes(bild.waffe)) {
    punkte.nahkampf += 1.2;
    punkte.assassine += bild.waffe === "dolch" ? 1.6 : 0.3;
  } else if (bild.waffe === "stab" || bild.waffe === "zauber") punkte.magie += 1;
  if (!heilt) punkte.heiler = -Infinity;
  const rolle = ROLLEN.reduce((beste, r) => (punkte[r] > punkte[beste] ? r : beste), "nahkampf" as KampfRolle);

  let waffe = bild.waffe;
  if (rolle === "fernkampf") waffe = waffe && (FERN_WAFFEN.has(waffe) || waffe === "speer") ? waffe : "schusswaffe";
  else if (rolle === "magie" || rolle === "heiler") waffe = waffe === "stab" || waffe === "instrument" ? waffe : "zauber";
  else if (!waffe || FERN_WAFFEN.has(waffe) || waffe === "zauber") {
    waffe = rolle === "assassine" ? "dolch" : KLAUEN_WESEN.has(optik?.wesen ?? "") ? "klauen" : "faeuste";
  }

  const gewicht = optik?.ruestung?.gewicht;
  const ruestung = gewicht === "leicht" || gewicht === "mittel" || gewicht === "schwer" ? gewicht : "keine";
  const art: Kampfart = { rolle, waffe, ruestung };
  if (rolle === "magie" || rolle === "heiler" || waffe === "stab" || waffe === "zauber") {
    const text = [optik?.wesenFrei ?? "", ...(optik?.schlagworte ?? [])].join(" ").toLowerCase();
    art.element = ELEMENT_MUSTER.find(([, muster]) => muster.test(text))?.[0] ?? (rolle === "heiler" ? "licht" : "arkan");
  }
  return art;
}
