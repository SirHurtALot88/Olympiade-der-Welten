/**
 * HANDSCHRIFT DER AUSLANDSKLUBS (20.12., Stempel `seasonState.schattenHandschrift`, Rückweg `OLY_SCHATTEN_HANDSCHRIFT=alt`,
 * Doku `docs/regeln/schatten-welt.md` Abschnitt „Handschrift“).
 *
 * Chris 20.12.: Die 160 Schatten-Klubs sollen etwas wollen (Story), Power/Speed/Mental/Social haben und eine Identität zeigen, ohne dass
 * Vorgaben das Spiel brechen: „wenn es nicht passt, wird der Fit mit der Zeit einfach schlechter, aber es bleibt eine Richtung“.
 *
 * Darum ist alles hier eine WEICHE Vorliebe, nie eine Sperre:
 *  - `schattenSaeulen`: die vier Säulen aus dem vorhandenen Schwerpunkt, nach fester Regel, nichts erfunden (Summe 20 wie bei unseren Teams).
 *  - `schattenProfil`: je Klub ein Motiv (aus der Mini-Story, von Hand zugeordnet), daraus Satz „was wir wollen“ und Gern-/Meiden-Listen
 *    (Rassen, Klassen, Unterklassen, Eigenschaften, Gesinnung). Dazu eine kleine Färbung je Kontinent.
 *  - `passungVon`: eine Zahl je Spieler und Klub (nach dem Muster von `TEAM_STORY`, `lib/ai/organic-squad/draft-story.ts`), die der Einkauf
 *    im Saisonwechsel als Gewicht liest. Keine Zahl schließt jemanden aus; ein Spieler ohne passenden Klub kommt über Preis und Kappe trotzdem unter.
 *
 * Reine Funktionen, keine Wertung, nichts verändert Spielerwerte.
 */
import type { Player } from "@/lib/data/olyDataTypes";

import type { KontinentId } from "./schatten-typen";

export type Saeule = "pow" | "spe" | "men" | "soc";
export type SchattenSaeulen = Record<Saeule, number>;

export const SAEULEN: readonly Saeule[] = ["pow", "spe", "men", "soc"];
export const SAEULEN_NAME: Record<Saeule, string> = { pow: "Power", spe: "Speed", men: "Mental", soc: "Social" };

/** Summe der Säulen, wie bei unseren 40 Teams (`data/source/team-identities.json`). */
export const SAEULEN_SUMME = 20;
/** Hauptsäule, verwandte Säule (Körper: Power–Speed, Kopf: Mental–Social) und die beiden übrigen. */
const SAEULE_HAUPT = 9;
const SAEULE_PARTNER = 5;
const SAEULE_REST = 3;
const PARTNER: Record<Saeule, Saeule> = { pow: "spe", spe: "pow", men: "soc", soc: "men" };

/** Schwerpunkt aus `data/source/schatten-teams.json` („POW“, „SPE“, „MEN“, „SOC“) als Säule; unbekannt: `null`. */
export function saeuleVonSchwerpunkt(schwerpunkt: string): Saeule | null {
  const s = String(schwerpunkt ?? "").trim().toLowerCase();
  return (SAEULEN as readonly string[]).includes(s) ? (s as Saeule) : null;
}

/** Säulen eines Klubs aus seinem Schwerpunkt: 9 Haupt, 5 verwandte, je 3 für die übrigen (Summe 20). Ohne Schwerpunkt: je 5. */
export function schattenSaeulen(schwerpunkt: string): SchattenSaeulen {
  const haupt = saeuleVonSchwerpunkt(schwerpunkt);
  if (!haupt) return { pow: 5, spe: 5, men: 5, soc: 5 };
  const werte: SchattenSaeulen = { pow: SAEULE_REST, spe: SAEULE_REST, men: SAEULE_REST, soc: SAEULE_REST };
  werte[haupt] = SAEULE_HAUPT;
  werte[PARTNER[haupt]] = SAEULE_PARTNER;
  return werte;
}

export type Vorliebe = { rassen: string[]; klassen: string[]; unter: string[]; eigen: string[]; gesinnung: string[] };

type MotivId = "H" | "A" | "W" | "K" | "S" | "G" | "T" | "B" | "F" | "L" | "R" | "M" | "U" | "Z" | "E" | "X" | "N" | "C" | "D" | "V";

type Motiv = {
  name: string;
  /** Was der Klub beim Einkauf sucht (ein Satz). */
  satz: string;
  gern: Partial<Vorliebe>;
  meiden: Partial<Vorliebe>;
};

/**
 * Die zwanzig Motive. Eigenschaften und Unterklassen sind die Marken der Spielerdaten (`FiredUp`, `Pet Master` …), verglichen in Kleinbuchstaben.
 * Gesinnung als Code `r-g` (rechtschaffen-gut) oder Muster `c-*` / `*-b`.
 */
export const MOTIVE: Record<MotivId, Motiv> = {
  H: {
    name: "Händler",
    satz: "Kauft nach Preis und Nutzen und holt gern Verhandler, die jeden Cent umdrehen.",
    gern: { rassen: ["Human", "Goblin", "Gnom", "Dwarf"], klassen: ["Overseer", "Tactician"], unter: ["Ambassador", "Controller", "Lord"], eigen: ["Eloquent", "Resourceful", "Diligent", "Mercenary"] },
    meiden: { klassen: ["Berserker"], unter: ["Maniac", "Destroyer"], eigen: ["Lazy", "Diva", "Scandalous"] },
  },
  A: {
    name: "Adel",
    satz: "Will Namen mit Haltung: Stand, Ehrgeiz und Auftritt zählen fast so viel wie die Leistung.",
    gern: { rassen: ["Human", "Divine", "Elf"], klassen: ["Templar", "Hero", "Warlord"], unter: ["Royalty", "Lord", "Knight", "Ambassador"], eigen: ["Ambitious", "Eloquent", "FanFavorite"], gesinnung: ["r-*"] },
    meiden: { rassen: ["Animal", "Goblin"], unter: ["Rebel", "Pirate", "Maniac"], eigen: ["Scandalous", "Renegade", "Lazy"], gesinnung: ["c-b"] },
  },
  W: {
    name: "Arbeiter",
    satz: "Setzt auf Schichtarbeiter: zäh, fleißig, treu und ohne Starallüren.",
    gern: { rassen: ["Dwarf", "Orc", "Construct", "Human"], klassen: ["Tank"], unter: ["Servant", "Engineer", "Guardian", "Behemoth"], eigen: ["Diligent", "Healthy", "Loyal", "Disciplined"] },
    meiden: { unter: ["Royalty", "Lord"], eigen: ["Lazy", "Diva", "Egomaniac"] },
  },
  K: {
    name: "Krieger",
    satz: "Will Disziplin und Mut in der Reihe; Zauderer und Betrüger bleiben draußen.",
    gern: { rassen: ["Human", "Orc", "Dragon"], klassen: ["Warlord", "Templar", "Hero", "Tank"], unter: ["Knight", "Warrior", "Guardian", "Viking"], eigen: ["Fearless", "Disciplined", "Motivated", "Loyal"], gesinnung: ["r-*"] },
    meiden: { klassen: ["Bard"], unter: ["Trickster", "Pirate"], eigen: ["Timid", "FaintHearted", "Cheater"] },
  },
  S: {
    name: "Seefahrer",
    satz: "Sucht Seeleute: wagemutig, einfallsreich und gern mit Salz in den Haaren.",
    gern: { rassen: ["Aqua", "Fish", "Human", "Voidborn"], klassen: ["Sprinter", "Rogue"], unter: ["Pirate", "Swashbuckler", "Wayfarer", "Viking"], eigen: ["Fearless", "Resourceful", "Flexible", "Motivated"] },
    meiden: { unter: ["Royalty", "Cleric"], eigen: ["Timid", "FaintHearted", "Lazy"] },
  },
  G: {
    name: "Gelehrte",
    satz: "Will Köpfe, die vorausdenken: Taktiker und Redner, keine Hitzköpfe.",
    gern: { rassen: ["Elf", "Human", "Divine", "Construct"], klassen: ["Tactician", "Overseer", "Mage"], unter: ["Strategist", "Controller", "Mage", "Ambassador", "Alchemist", "Warlock"], eigen: ["Eloquent", "Diligent", "Cool", "Disciplined"] },
    meiden: { klassen: ["Berserker", "Charger"], unter: ["Maniac", "Destroyer", "Beast"], eigen: ["Feisty", "Lazy", "Gambler"] },
  },
  T: {
    name: "Tüftler",
    satz: "Sucht Erfinder und Maschinenmenschen, die sich auf jede Lage einstellen.",
    gern: { rassen: ["Construct", "Alien", "Gnom", "Goblin", "Mutant", "Dwarf"], klassen: ["Mage", "Tactician"], unter: ["Engineer", "Bot", "Augmented", "Alchemist", "Controller"], eigen: ["Resourceful", "Flexible", "Diligent", "Obsessive"] },
    meiden: { unter: ["Knight", "Angel", "Druid"], eigen: ["Lazy", "Timid"] },
  },
  B: {
    name: "Künstler",
    satz: "Will Publikumslieblinge mit Auftritt, die aus jedem Spiel eine Show machen.",
    gern: { rassen: ["Elf", "Human", "Divine", "Demon"], klassen: ["Bard", "Rogue"], unter: ["Trickster", "Swashbuckler", "Succubus", "Ambassador"], eigen: ["FanFavorite", "Sexy", "Eloquent", "Flexible"] },
    meiden: { klassen: ["Tank"], unter: ["Isolated", "Bot"], eigen: ["Timid", "Lazy", "ColdBlooded"] },
  },
  F: {
    name: "Feierbiester",
    satz: "Will gute Laune im Kader: gesellige, herzliche Typen, keine Eiskalten.",
    gern: { rassen: ["Human", "Tauren", "Plant", "Divine"], klassen: ["Bard"], unter: ["Servant", "Healer", "Wayfarer"], eigen: ["Relaxed", "Caring", "FanFavorite", "Sexy", "Healthy"], gesinnung: ["*-g"] },
    meiden: { unter: ["Prime Evil", "Executioner", "Drainer"], eigen: ["ColdBlooded", "Cruel", "Obsessive", "Vindictive"], gesinnung: ["*-b"] },
  },
  L: {
    name: "Landvolk",
    satz: "Setzt auf Bodenständige vom Land: naturnah, treu und kerngesund.",
    gern: { rassen: ["Tauren", "Animal", "Plant", "Human", "Elf"], klassen: ["Tank"], unter: ["Beast", "Druid", "Pet Master", "Jungle", "Wayfarer", "Servant"], eigen: ["Loyal", "Healthy", "Diligent", "Relaxed"] },
    meiden: { unter: ["Bot", "Augmented", "Royalty"], eigen: ["Scandalous", "Cheater", "Egomaniac", "Diva"] },
  },
  R: {
    name: "Raubtiere",
    satz: "Will Jäger und Wilde, die zubeißen: Tiere, Echsen und alles, was Instinkt hat.",
    gern: { rassen: ["Animal", "Lizard", "Dragon", "Tauren"], klassen: ["Sprinter", "Charger", "Berserker"], unter: ["Beast", "Hunter", "Pet Master", "Jungle", "Assassin"], eigen: ["Feisty", "Fearless", "FiredUp", "Healthy"] },
    meiden: { rassen: ["Construct"], unter: ["Bot", "Royalty", "Cleric"], eigen: ["Timid", "FaintHearted", "Lazy"] },
  },
  M: {
    name: "Wasserwesen",
    satz: "Will Wasserwesen und Gelassene, die auch bei hohem Seegang ruhig bleiben.",
    gern: { rassen: ["Aqua", "Fish", "Animal", "Voidborn"], klassen: ["Sprinter"], unter: ["Aquatic", "Wayfarer", "Pet Master", "Beast"], eigen: ["Relaxed", "Loyal", "Flexible"] },
    meiden: { rassen: ["Construct", "Dragon"], unter: ["Royalty", "Lord", "Agent"], eigen: ["Obsessive", "ColdBlooded", "Egomaniac"] },
  },
  U: {
    name: "Schleicher",
    satz: "Sucht Listige und Leise: Taktik im Dunkeln statt Frontalangriff.",
    gern: { rassen: ["Lizard", "Demon", "Goblin", "Alien", "Elf"], klassen: ["Rogue", "Tactician"], unter: ["Trickster", "Assassin", "Agent", "Scout", "Spec Ops", "Ninja"], eigen: ["Devious", "Cool", "Manipulative", "Resourceful", "ColdBlooded"] },
    meiden: { unter: ["Royalty", "Cleric", "Healer"], eigen: ["FanFavorite", "Diva", "Egomaniac", "Timid"] },
  },
  Z: {
    name: "Hitzköpfe",
    satz: "Will Feuer im Blut: Hitzköpfe, die jedes Duell annehmen; Ruhige gehen hier unter.",
    gern: { rassen: ["Orc", "Demon", "Tauren", "Human"], klassen: ["Berserker", "Badass", "Charger"], unter: ["Warrior", "Destroyer", "Maniac", "Rebel", "Viking", "Executioner"], eigen: ["Feisty", "FiredUp", "Fearless", "Vindictive"] },
    meiden: { klassen: ["Overseer", "Tactician"], unter: ["Cleric", "Healer", "Monk", "Ambassador"], eigen: ["Relaxed", "Timid", "FaintHearted"] },
  },
  E: {
    name: "Rebellen",
    satz: "Will Rebellen und Freibeuter, die Regeln brechen, aber zusammenhalten; Obrigkeit passt nicht.",
    gern: { rassen: ["Human", "Goblin", "Demon", "Mutant", "Orc"], klassen: ["Rogue", "Badass"], unter: ["Rebel", "Pirate", "Swashbuckler", "Vigilante", "Trickster", "Wayfarer"], eigen: ["Renegade", "Ambitious", "Resourceful", "Fearless", "Devious"], gesinnung: ["c-*"] },
    meiden: { unter: ["Royalty", "Lord", "Ambassador", "Servant"], eigen: ["Timid", "FaintHearted"], gesinnung: ["r-*"] },
  },
  X: {
    name: "Mauern",
    satz: "Will unverwüstliche Mauern: Zähe und Schwere, die nicht weichen.",
    gern: { rassen: ["Dwarf", "Construct", "Tauren", "Orc", "Dragon", "Plant"], klassen: ["Tank", "Templar"], unter: ["Behemoth", "Guardian", "Creature", "Destroyer"], eigen: ["Healthy", "Disciplined", "Loyal", "Fearless"] },
    meiden: { klassen: ["Sprinter"], unter: ["Trickster", "Ninja", "Agent", "Scout"], eigen: ["Timid", "FaintHearted"] },
  },
  N: {
    name: "Nachtvolk",
    satz: "Mag Nacht und Nebel: Finstere, Geisterhafte und Unheimliche.",
    gern: { rassen: ["Demon", "Voidborn", "Alien", "Mutant"], klassen: ["Rogue", "Mage"], unter: ["Wraith", "Apparition", "Undead", "Vampire", "Assassin", "Warlock", "Fallen Angel"], eigen: ["ColdBlooded", "Obsessive", "Paranoid", "Cool"], gesinnung: ["*-b"] },
    meiden: { unter: ["Angel", "Cleric", "Healer", "Monk"], eigen: ["Caring", "FanFavorite", "Altruistic", "Relaxed"], gesinnung: ["r-g"] },
  },
  C: {
    name: "Gelassene",
    satz: "Will Gelassene, die warten können und im richtigen Moment zuschlagen.",
    gern: { rassen: ["Lizard", "Animal", "Elf", "Human"], klassen: ["Tactician", "Rogue"], unter: ["Hunter", "Wayfarer", "Isolated", "Trickster"], eigen: ["Relaxed", "Cool", "Flexible", "Healthy"] },
    meiden: { klassen: ["Berserker"], unter: ["Maniac", "Destroyer", "Rebel"], eigen: ["Feisty", "Obsessive", "Vindictive"] },
  },
  D: {
    name: "Außenseiter",
    satz: "Will Herz und Trotz: Außenseiter, die bleiben, auch wenn es nichts zu holen gibt.",
    gern: { rassen: ["Human", "Animal", "Dwarf", "Goblin"], klassen: ["Hero", "Tank"], unter: ["Guardian", "Servant", "Wayfarer"], eigen: ["Motivated", "Loyal", "Fearless", "Ambitious", "Diligent"] },
    meiden: { unter: ["Royalty", "Lord"], eigen: ["Mercenary", "Lazy", "Diva", "Egomaniac"] },
  },
  V: {
    name: "Traditionalisten",
    satz: "Hält an der Tradition fest: treue Veteranen und Bewährtes statt Söldner.",
    gern: { rassen: ["Human", "Dwarf", "Divine", "Elf"], klassen: ["Templar", "Overseer", "Warlord"], unter: ["Lord", "Knight", "Guardian", "Servant", "Monk"], eigen: ["Loyal", "Disciplined", "Diligent", "Fair"] },
    meiden: { unter: ["Pirate", "Rebel", "Trickster"], eigen: ["Mercenary", "Renegade", "Scandalous", "Gambler"] },
  },
};

/**
 * Welches Motiv ein Klub trägt, von Hand aus der Mini-Story in `data/source/schatten-teams.json` gelesen. Eine Zeile je Liga (20 Klubs,
 * Reihenfolge der Klub-Nummern 01 bis 20). Die Zuordnung ist Daten: ein Test prüft, dass jeder der 160 Klubs genau ein bekanntes Motiv hat.
 */
const MOTIVE_TABELLE: Record<string, string> = {
  //            01   02   03   04   05   06   07   08   09   10   11   12   13   14   15   16   17   18   19   20
  "AUR-1": "H W U A V S K R G R A R H L E A U B K X",
  "AUR-2": "R B D A V T W T V H D W D H N T H B V X",
  "SOL-1": "Z R B L K M B Z Z F Z K B K E B R Z F G",
  "SOL-2": "M R V F C F L R C X L L X B C C D X B D",
  "BRU-1": "G R G B V N G B F G B B K X N R E M B G",
  "BRU-2": "L U X L L W X L G R L H R Z W T E X R D",
  "VES-1": "S S S X Z U W X S S D U W M S W S M M S",
  "VES-2": "R M M M M M M S M M S D M W D N B X M D",
};

export function motivVon(klubId: string): MotivId | null {
  const m = /^([A-Z]{3}-[12])-(\d{2})$/.exec(klubId);
  if (!m) return null;
  const zeile = MOTIVE_TABELLE[m[1]!];
  if (!zeile) return null;
  const nr = Number(m[2]) - 1;
  const buchstabe = zeile.split(" ")[nr];
  return buchstabe && buchstabe in MOTIVE ? (buchstabe as MotivId) : null;
}

/** Kleine Färbung je Kontinent (Lore): nur Rassen, nur „gern“. */
const KONTINENT_GERN: Record<KontinentId, string[]> = {
  AUR: ["Construct", "Dwarf", "Human"],
  SOL: ["Tauren", "Demon", "Human"],
  BRU: ["Elf", "Divine", "Human"],
  VES: ["Aqua", "Fish", "Orc", "Voidborn"],
};

export type SchattenProfilStamm = { id: string; kontinent: KontinentId; ligaStufe: 1 | 2; ruf: number; schwerpunkt: string };

export type SchattenProfil = {
  id: string;
  motiv: MotivId | null;
  motivName: string;
  saeulen: SchattenSaeulen;
  /** Hauptsäule und Satz dazu („Schwerpunkt Power (9), daneben Speed (5).“). */
  saeulenText: string;
  /** Satz „was wir wollen“: Ziel nach Ruf und Liga plus Satz des Motivs. */
  wille: string;
  gern: Vorliebe;
  meiden: Vorliebe;
};

function ziel(stamm: SchattenProfilStamm): string {
  if (stamm.ligaStufe === 2 && stamm.ruf >= 50) return "Will in die erste Liga und holt dafür, was heute schon spielt.";
  if (stamm.ruf >= 85) return "Will Titel und kauft nur, was sofort spielt.";
  if (stamm.ruf >= 70) return "Will oben mitspielen und holt dafür gern gestandene Namen.";
  if (stamm.ruf >= 55) return "Will den Anschluss halten und nimmt, wer ins Bild passt und bezahlbar bleibt.";
  if (stamm.ruf >= 40) return "Will nicht absteigen und setzt auf Schnäppchen mit Charakter.";
  return "Will überleben und nimmt jeden, der bleiben will und wenig kostet.";
}

function vereinige(...listen: Array<readonly string[] | undefined>): string[] {
  const aus: string[] = [];
  const gesehen = new Set<string>();
  for (const liste of listen) {
    for (const eintrag of liste ?? []) {
      const k = eintrag.toLowerCase();
      if (!gesehen.has(k)) {
        gesehen.add(k);
        aus.push(eintrag);
      }
    }
  }
  return aus;
}

const PROFIL_CACHE = new Map<string, SchattenProfil>();

/** Das Profil eines Klubs (Säulen, Wille, Gern/Meiden), einmal je Klub gebaut. */
export function schattenProfil(stamm: SchattenProfilStamm): SchattenProfil {
  const gemerkt = PROFIL_CACHE.get(stamm.id);
  if (gemerkt) return gemerkt;
  const motivId = motivVon(stamm.id);
  const motiv = motivId ? MOTIVE[motivId] : null;
  const saeulen = schattenSaeulen(stamm.schwerpunkt);
  const haupt = saeuleVonSchwerpunkt(stamm.schwerpunkt);
  const saeulenText = haupt
    ? `Schwerpunkt ${SAEULEN_NAME[haupt]} (${saeulen[haupt]}), daneben ${SAEULEN_NAME[PARTNER[haupt]]} (${saeulen[PARTNER[haupt]]}).`
    : "Ausgeglichen auf allen vier Säulen.";
  const profil: SchattenProfil = {
    id: stamm.id,
    motiv: motivId,
    motivName: motiv?.name ?? "Ohne Motiv",
    saeulen,
    saeulenText,
    wille: motiv ? `${ziel(stamm)} ${motiv.satz}` : ziel(stamm),
    gern: {
      rassen: vereinige(motiv?.gern.rassen, KONTINENT_GERN[stamm.kontinent]),
      klassen: vereinige(motiv?.gern.klassen),
      unter: vereinige(motiv?.gern.unter),
      eigen: vereinige(motiv?.gern.eigen),
      gesinnung: vereinige(motiv?.gern.gesinnung),
    },
    meiden: {
      rassen: vereinige(motiv?.meiden.rassen),
      klassen: vereinige(motiv?.meiden.klassen),
      unter: vereinige(motiv?.meiden.unter),
      eigen: vereinige(motiv?.meiden.eigen),
      gesinnung: vereinige(motiv?.meiden.gesinnung),
    },
  };
  PROFIL_CACHE.set(stamm.id, profil);
  return profil;
}

// ------------------------------------------------------------------------------------------------------------------
// Passung eines Spielers zu einem Klub
// ------------------------------------------------------------------------------------------------------------------

/** Was der Einkauf von einem Spieler wissen muss; einmal je Spieler gelesen. */
export type SpielerMerkmale = { rasse: string; klasse: string; unter: string[]; eigen: string[]; gesinnung: string; achse: Saeule | null };

const lc = (s: unknown) => String(s ?? "").trim().toLowerCase();
const liste = (a: unknown): string[] => (Array.isArray(a) ? a.map(lc).filter(Boolean) : []);

/** `C-B` -> `c-b`; `N`, `Neutral`, leer -> `n-n` (wie `gesinnungsCode` im Draft). */
export function gesinnungsCodeVon(alignment: unknown): string {
  const t = lc(alignment);
  const m = /^([rnc])-([gnb])$/.exec(t);
  return m ? `${m[1]}-${m[2]}` : "n-n";
}

export function merkmaleVon(spieler: Pick<Player, "race" | "className" | "subclasses" | "traitsPositive" | "traitsNegative" | "alignment" | "coreStats">): SpielerMerkmale {
  let achse: Saeule | null = null;
  let best = -Infinity;
  const kern = spieler.coreStats as Partial<Record<Saeule, number>> | undefined;
  for (const s of SAEULEN) {
    const w = kern?.[s];
    if (typeof w === "number" && Number.isFinite(w) && w > best) {
      best = w;
      achse = s;
    }
  }
  return {
    rasse: lc(spieler.race),
    klasse: lc(spieler.className),
    unter: liste(spieler.subclasses),
    eigen: [...liste(spieler.traitsPositive), ...liste(spieler.traitsNegative)],
    gesinnung: gesinnungsCodeVon(spieler.alignment),
    achse,
  };
}

type Nachschlag = {
  gernRassen: Set<string>;
  meidenRassen: Set<string>;
  gernKlassen: Set<string>;
  meidenKlassen: Set<string>;
  gernUnter: Set<string>;
  meidenUnter: Set<string>;
  gernEigen: Set<string>;
  meidenEigen: Set<string>;
  gernGesinnung: Set<string>;
  meidenGesinnung: Set<string>;
};
const NACHSCHLAG = new WeakMap<SchattenProfil, Nachschlag>();
const menge = (a: readonly string[]) => new Set(a.map(lc));

function nachschlag(profil: SchattenProfil): Nachschlag {
  let n = NACHSCHLAG.get(profil);
  if (!n) {
    n = {
      gernRassen: menge(profil.gern.rassen),
      meidenRassen: menge(profil.meiden.rassen),
      gernKlassen: menge(profil.gern.klassen),
      meidenKlassen: menge(profil.meiden.klassen),
      gernUnter: menge(profil.gern.unter),
      meidenUnter: menge(profil.meiden.unter),
      gernEigen: menge(profil.gern.eigen),
      meidenEigen: menge(profil.meiden.eigen),
      gernGesinnung: menge(profil.gern.gesinnung),
      meidenGesinnung: menge(profil.meiden.gesinnung),
    };
    NACHSCHLAG.set(profil, n);
  }
  return n;
}

function gesinnungPasst(code: string, muster: ReadonlySet<string>): boolean {
  if (muster.size === 0) return false;
  const [o, m] = code.split("-");
  return muster.has(code) || muster.has(`*-${m}`) || muster.has(`${o}-*`);
}

/** Gewichte in „Passungs-Einheiten“; ein Treffer verschiebt nur die Reihenfolge, nie die Zulassung. */
export const PASSUNG_GEWICHT = {
  gernRasse: 0.3,
  meidenRasse: -0.5,
  gernKlasse: 0.25,
  meidenKlasse: -0.4,
  gernUnter: 0.25,
  gernUnterMax: 0.5,
  meidenUnter: -0.4,
  meidenUnterMax: -0.8,
  gernEigen: 0.25,
  gernEigenMax: 0.5,
  meidenEigen: -0.4,
  meidenEigenMax: -0.8,
  gernGesinnung: 0.3,
  meidenGesinnung: -0.4,
  /** (Anteil der Säule des Spielers an den 20 Punkten des Klubs − 0,25) × dieser Faktor. */
  saeule: 2,
} as const;
export const PASSUNG_MIN = -2;
export const PASSUNG_MAX = 1.4;

export type PassungPosten = { art: "gern" | "meiden"; quelle: string; wert: number };

/** Aufschlüsselung (Anzeige, Bericht, Test): alle Posten und die gedeckelte Summe. */
export function passungPosten(profil: SchattenProfil, m: SpielerMerkmale): { posten: PassungPosten[]; summe: number } {
  const n = nachschlag(profil);
  const w = PASSUNG_GEWICHT;
  const posten: PassungPosten[] = [];
  if (n.gernRassen.has(m.rasse)) posten.push({ art: "gern", quelle: `Rasse ${m.rasse}`, wert: w.gernRasse });
  if (n.meidenRassen.has(m.rasse)) posten.push({ art: "meiden", quelle: `Rasse ${m.rasse}`, wert: w.meidenRasse });
  if (n.gernKlassen.has(m.klasse)) posten.push({ art: "gern", quelle: `Klasse ${m.klasse}`, wert: w.gernKlasse });
  if (n.meidenKlassen.has(m.klasse)) posten.push({ art: "meiden", quelle: `Klasse ${m.klasse}`, wert: w.meidenKlasse });
  const gu = m.unter.filter((x) => n.gernUnter.has(x));
  if (gu.length) posten.push({ art: "gern", quelle: `Unterklasse ${gu.join("/")}`, wert: Math.min(w.gernUnterMax, w.gernUnter * gu.length) });
  const mu = m.unter.filter((x) => n.meidenUnter.has(x));
  if (mu.length) posten.push({ art: "meiden", quelle: `Unterklasse ${mu.join("/")}`, wert: Math.max(w.meidenUnterMax, w.meidenUnter * mu.length) });
  const ge = m.eigen.filter((x) => n.gernEigen.has(x));
  if (ge.length) posten.push({ art: "gern", quelle: `Eigenschaft ${ge.join("/")}`, wert: Math.min(w.gernEigenMax, w.gernEigen * ge.length) });
  const me = m.eigen.filter((x) => n.meidenEigen.has(x));
  if (me.length) posten.push({ art: "meiden", quelle: `Eigenschaft ${me.join("/")}`, wert: Math.max(w.meidenEigenMax, w.meidenEigen * me.length) });
  if (gesinnungPasst(m.gesinnung, n.gernGesinnung)) posten.push({ art: "gern", quelle: `Gesinnung ${m.gesinnung}`, wert: w.gernGesinnung });
  if (gesinnungPasst(m.gesinnung, n.meidenGesinnung)) posten.push({ art: "meiden", quelle: `Gesinnung ${m.gesinnung}`, wert: w.meidenGesinnung });
  if (m.achse) {
    const wert = (profil.saeulen[m.achse] / SAEULEN_SUMME - 0.25) * w.saeule;
    posten.push({ art: wert >= 0 ? "gern" : "meiden", quelle: `Säule ${SAEULEN_NAME[m.achse]}`, wert });
  }
  const roh = posten.reduce((a, p) => a + p.wert, 0);
  return { posten, summe: Math.round(Math.min(PASSUNG_MAX, Math.max(PASSUNG_MIN, roh)) * 100) / 100 };
}

/** Die Zahl für den Einkauf: 0 = egal, positiv = passt zur Handschrift, negativ = passt nicht. Nie eine Sperre. */
export function passungVon(profil: SchattenProfil, m: SpielerMerkmale): number {
  return passungPosten(profil, m).summe;
}
