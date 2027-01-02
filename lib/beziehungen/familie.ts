/**
 * FAMILIE UND EHE (2.1.). Chris: „direkte Verwandtschaft soll nicht einfach nur wie Freunde behandelt werden … Ehe Mutter, Vater,
 * Tochter, wie auch immer, solche Beziehungen zählen natürlich noch mehr“.
 *
 * EINE Quelle für jeden Brief, jede Geschichte, die Zeitung und die Anzeige: `data/source/spieler-familie.json` (von Hand aus den
 * Vorgeschichten gelesen, nie per Wortsuche im Spiel geraten). Das Band ist eine Tatsache der Figuren, kein Spielstand: es verblasst
 * nie. Ob es auf Moral und Wechsel WIRKT, entscheidet der Teil `familie` der Regel `menschenRegel` (`familieAktiv`, nur neue Spiele).
 *
 * Fragen: `bandZwischen(a, b)` (was ist b für a?), `familienWort(a, b)` („Tochter“), `meinFamilienWort(a, b)` („meine Tochter“).
 * Verwandte nie als bloße Freunde und nie als Liebespaar erzählen.
 */
import quelle from "@/data/source/spieler-familie.json";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";

export const FAMILIE_TEIL = "familie";
/** Eigene Farbe (warmes Rosa), damit Familie nie wie Freundschaft aussieht. */
export const FAMILIE_FARBE = "#f08bb4";

/** paar = Ehe, Partner, verlobt; verwandt = Onkel, Tante, Cousins, Großeltern und übrige Verwandte. */
export type FamilienBand = "paar" | "eltern-kind" | "geschwister" | "verwandt";

export type FamilienRolle = keyof typeof ROLLEN;

/** Wort je Rolle und Geschlecht des Worts (m/f/n) für das besitzanzeigende Fürwort. */
const ROLLEN = {
  ehemann: ["Ehemann", "m"], ehefrau: ["Ehefrau", "f"], partner: ["Partner", "m"], partnerin: ["Partnerin", "f"],
  verlobter: ["Verlobter", "m"], verlobte: ["Verlobte", "f"],
  mutter: ["Mutter", "f"], vater: ["Vater", "m"], tochter: ["Tochter", "f"], sohn: ["Sohn", "m"], kind: ["Kind", "n"],
  ziehmutter: ["Ziehmutter", "f"], ziehvater: ["Ziehvater", "m"], ziehtochter: ["Ziehtochter", "f"],
  schwester: ["Schwester", "f"], bruder: ["Bruder", "m"], geschwister: ["Geschwisterkind", "n"],
  zwillingsschwester: ["Zwillingsschwester", "f"], zwillingsbruder: ["Zwillingsbruder", "m"],
  halbschwester: ["Halbschwester", "f"], halbbruder: ["Halbbruder", "m"], ziehbruder: ["Ziehbruder", "m"],
  onkel: ["Onkel", "m"], tante: ["Tante", "f"], neffe: ["Neffe", "m"], nichte: ["Nichte", "f"],
  grossonkel: ["Großonkel", "m"], grosstante: ["Großtante", "f"], grossnichte: ["Großnichte", "f"],
  grossvater: ["Großvater", "m"], enkel: ["Enkel", "m"], enkelin: ["Enkelin", "f"],
  vetter: ["Vetter", "m"], base: ["Base", "f"], verwandter: ["Verwandter", "m"],
} as const satisfies Record<string, readonly [string, "m" | "f" | "n"]>;

export type FamilienPaar = { a: string; b: string; aName: string; bName: string; band: FamilienBand; aIst: FamilienRolle; bIst: FamilienRolle };

export function familienPaare(): FamilienPaar[] {
  return (quelle as { paare: FamilienPaar[] }).paare;
}

/** Aus der Sicht von `a`: welches Band, und was ist der andere für `a`. */
export type Familienband = { band: FamilienBand; rolle: FamilienRolle };

let karte: Map<string, Map<string, Familienband>> | null = null;

/** Alle Verwandten eines Spielers (Gegenüber → Band). */
export function familieVon(spielerId: string): ReadonlyMap<string, Familienband> {
  if (!karte) {
    karte = new Map();
    const setze = (von: string, zu: string, eintrag: Familienband) => {
      let zeile = karte!.get(von);
      if (!zeile) karte!.set(von, (zeile = new Map()));
      zeile.set(zu, eintrag);
    };
    for (const p of familienPaare()) {
      setze(p.a, p.b, { band: p.band, rolle: p.bIst });
      setze(p.b, p.a, { band: p.band, rolle: p.aIst });
    }
  }
  return karte.get(spielerId) ?? LEER;
}
const LEER: ReadonlyMap<string, Familienband> = new Map();

export function bandZwischen(a: string, b: string): Familienband | null {
  return familieVon(a).get(b) ?? null;
}

/** „Tochter“: was `b` für `a` ist; `null` ohne Verwandtschaft. */
export function familienWort(a: string, b: string): string | null {
  const band = bandZwischen(a, b);
  return band ? ROLLEN[band.rolle][0] : null;
}

/** 1. Fall „meine Tochter“, 3. Fall „meiner Tochter“, 4. Fall „meine Tochter“. */
export type Fall = "nom" | "dat" | "akk";
const MEIN: Record<"m" | "f" | "n", Record<Fall, string>> = {
  m: { nom: "mein", dat: "meinem", akk: "meinen" },
  f: { nom: "meine", dat: "meiner", akk: "meine" },
  n: { nom: "mein", dat: "meinem", akk: "mein" },
};

/** Schwach gebeugte Wörter bzw. Sonderformen im 3. und 4. Fall („meinen Neffen“, „meinem Verlobten“). */
const GEBEUGT: Partial<Record<FamilienRolle, string>> = { neffe: "Neffen", vetter: "Vetter", verlobter: "Verlobten", verwandter: "Verwandten" };

export function meinFamilienWort(a: string, b: string, fall: Fall = "nom"): string | null {
  const band = bandZwischen(a, b);
  if (!band) return null;
  const [wort, genus] = ROLLEN[band.rolle];
  // „mein Verlobter“ und „mein Verwandter“ beugen sich wie Eigenschaftswörter.
  return `${MEIN[genus][fall]} ${fall === "nom" ? wort : (GEBEUGT[band.rolle] ?? wort)}`;
}

/** Wirkt Familie in diesem Spiel (Moral, Wechsel, Zusammenhalt)? Teil `familie` der Regel `menschenRegel`, nur neue Spiele. */
export function familieAktiv(gameState: Parameters<typeof menschenTeilAktiv>[0]): boolean {
  return menschenTeilAktiv(gameState, FAMILIE_TEIL);
}
