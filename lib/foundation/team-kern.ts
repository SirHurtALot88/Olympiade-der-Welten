/**
 * KERN-TYP JE TEAM (23.12., Stempel `teamKern`, Doku `docs/regeln/ki-draft-story.md`). Reine Daten und Funktionen, auch im Browser.
 *
 * Chris 23.12.: „bei den Pirates eben auch die Subklasse Pirate hervorhebt, bei den Vikings die Wikinger und bei … Vicious and Delicious die Amazonen …
 * gerade die Signature-Players, die müssen einen guten Fit haben … die Positionen, die am allerbesten passen, den gibt man auch als Positives eine 10.“
 *
 * Die Fit-Matrix (`data/source/team-fit-matrix.json`, höchstens 5 je Merkmal, Unterklassen summiert) bleibt unangetastet: der Sheet-Abgleich
 * (`scripts/sync-team-fit-matrix-from-sheet.ts`) würde sie überschreiben, und Gehalt, Vertrag und Moral rechnen weiter mit ihr. Der Kern liegt
 * als eigene Schicht darüber. Ein Merkmal zählt nur, wenn es hier steht (1 bis 2 je Team).
 */

export type TeamKern = {
  /** Unterklassen, die das Team ausmachen (Schreibweise wie im Spielerbestand). */
  unter?: string[];
  /** Rassen, die das Team ausmachen (nur bei Rassen-Identität). */
  rassen?: string[];
  /** Eigenschaften, die das Team ausmachen (nur Söldner). */
  eigen?: string[];
  /** Zweiter Kern: passt, zählt aber klar weniger als der Kern (halber Zuschlag, kein Superfit). */
  zweit?: { unter?: string[]; rassen?: string[] };
  /** Stichwörter der Bildbeschreibung, die auch ohne Unterklasse zum Kern zählen (nur Draft, braucht `spieler-optik.json`). */
  bild?: string[];
  /** Nahe Verwandte: passen, zählen aber klar weniger als der Kern (deckelt die Draft-Passung). */
  neben?: string[];
  /** Nur Füller: zählen für den Draft kaum als Thema. */
  fueller?: string[];
};

export const TEAM_KERN: Record<string, TeamKern> = {
  "C-C": { unter: ["Ambassador", "Controller"] },
  "D-P": { unter: ["Succubus"], rassen: ["Demon"] },
  "H-R": { unter: ["Prime Evil"], rassen: ["Demon"] },
  "L-R": { unter: ["Undead"] },
  "M-M": { unter: ["Maniac", "Executioner"] },
  "N-N": { unter: ["Ninja", "Assassin"] },
  "N-W": { unter: ["Druid", "Jungle"], rassen: ["Plant"] },
  "R-L": { unter: ["Beast"], rassen: ["Animal"] },
  "R-R": { unter: ["Aquatic"], rassen: ["Aqua"] },
  "S-C": { unter: ["Knight", "Executioner"] },
  "S-S": { unter: ["Bot"], rassen: ["Construct"] },
  "T-C": { unter: ["Cleric", "Angel"] },
  "U-A": { unter: ["Agent", "Spec Ops"] },
  "V-D": { unter: ["Amazoness", "Pet Master"] },
  "V-V": { unter: ["Viking"] },
  "V-W": { unter: ["Vigilante"] },
  // Chris 23.12.: „A-A isolated passt gut human ggf. auch“; Menschen nur als zweiter Kern, es gibt zu viele.
  "A-A": { unter: ["Isolated", "Hunter"], zweit: { rassen: ["Human"] } },
  "B-B": { unter: ["Beast", "Behemoth"] },
  "B-P": { unter: ["Spec Ops", "Warrior"] },
  "C-S": { unter: ["Swashbuckler", "Knight"] },
  "D-L": { rassen: ["Human"] },
  "G-G": { unter: ["Angel", "Knight"] },
  "P-S": { unter: ["Isolated", "Maniac"] },
  "L-K": { unter: ["Undead", "Vampire"] },
  "M-S": { unter: ["Ambassador", "Succubus"] },
  "P-C": {
    unter: ["Pirate"],
    bild: ["pirat", "piratin", "piratenschiff", "geisterschiff", "segelschiff", "schiffsdeck", "dreispitz", "entermesser"],
    neben: ["Swashbuckler"],
    fueller: ["Wayfarer"],
  },
  "R-C": { unter: ["Royalty", "Lord"] },
  "T-G": { unter: ["Behemoth"] },
  "T-T": { unter: ["Strategist", "Guardian"] },
  "W-L": { eigen: ["Mercenary"] },
  "W-W": { unter: ["Mage", "Warlock"] },
  // Chris 23.12.: „Z-H auf jeden fall lizard“; Trickster nur als zweiter Kern.
  "Z-H": { rassen: ["Lizard"], zweit: { unter: ["Trickster"] } },
  "L-D": { unter: ["Trickster", "Swashbuckler"] },
  // Adel wie R-C, dazu eigene Merkmale, sonst bleibt fuer die Kronenlosen kaum etwas uebrig.
  "C-K": { unter: ["Royalty", "Lord", "Prime Evil", "Vampire"] },
  "C-D": { unter: ["Beast"], rassen: ["Animal"] },
  "L-B": { unter: ["Druid", "Guardian"] },
  "H-T": { unter: ["Destroyer"], rassen: ["Voidborn", "Alien"] },
  "P-I": { unter: ["Guardian", "Servant"] },
  "W-D": { unter: ["Hunter", "Alchemist"] },
  "S-E": { unter: ["Alchemist", "Maniac"] },
};

/** Fit-Wert eines Kern-Merkmals („Superfit“, Chris 23.12.). Die Matrix bleibt bei höchstens 5. */
export const KERN_FIT = 10;

const lc = (s: unknown) => String(s ?? "").trim().toLowerCase();
const enthaelt = (liste: readonly string[] | undefined, werte: readonly unknown[]) => {
  if (!liste?.length) return false;
  const menge = new Set(liste.map(lc));
  return werte.some((w) => menge.has(lc(w)));
};

export type KernSpieler = {
  race?: string | null;
  subclasses?: readonly string[] | null;
  traitsPositive?: readonly string[] | null;
  traitsNegative?: readonly string[] | null;
};

export function teamKernVon(teamId: string | null | undefined): TeamKern | null {
  return (teamId && TEAM_KERN[teamId]) || null;
}

export type KernStufe = "kern" | "zweit" | "neben" | "fueller" | "keine";

/** Wo steht der Spieler zum Kern des Teams? `bildText` = Text und Schlagworte der Bildbeschreibung (nur im Draft). */
export function kernStufe(teamId: string, spieler: KernSpieler, bildText?: string | null): KernStufe {
  const k = teamKernVon(teamId);
  if (!k) return "keine";
  const unter = spieler.subclasses ?? [];
  if (enthaelt(k.unter, unter)) return "kern";
  if (enthaelt(k.rassen, [spieler.race])) return "kern";
  if (enthaelt(k.eigen, [...(spieler.traitsPositive ?? []), ...(spieler.traitsNegative ?? [])])) return "kern";
  if (bildText && k.bild?.some((wort) => new RegExp(`(^|[^a-zäöüß])${wort}`, "i").test(bildText))) return "kern";
  if (enthaelt(k.zweit?.unter, unter) || enthaelt(k.zweit?.rassen, [spieler.race])) return "zweit";
  if (enthaelt(k.neben, unter)) return "neben";
  if (enthaelt(k.fueller, unter)) return "fueller";
  return "keine";
}
