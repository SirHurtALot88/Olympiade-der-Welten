/**
 * MANAGER-GESCHMACK BEIM EINKAUF (27.12., Chris: der Manager soll „30 bis 50 % Einfluss“ haben und das auch beim Ergebnis zeigen). Doku
 * `docs/regeln/manager-karussell.md`. Nur mit Stempel `managerKarussell`; ohne ihn ist jeder Faktor genau 1.
 *
 * Der Befund: Bedarf und Marktwert bestimmten die Rangfolge der Kaufziele fast allein. Der GM kam nur über vier Charaktertypen (Geld-Aufteilung) und
 * über leicht verschobene Gewichte an, die Spieler selbst blieben dieselben. Jetzt fragt jede Rangfolge (Klub-Plan, Merkliste, Gebote) diesen Faktor:
 * Alter, Preisklasse, Risiko, Breite, Charakter und Lieblings-Eigenschaften eines Kandidaten, gewogen nach dem Profil des GM und seinem Einfluss.
 *
 * REGELN.
 *  - Er ORDNET nur um. Ob ein Spieler eine Lücke schließt, was er kosten darf und ob der Klub ihn bezahlen kann, entscheidet weiter die Rechnung davor.
 *  - Ein Spieler mit wenig Nutzen wird durch Geschmack nie nach vorn gezogen (`mindestNutzen`).
 *  - Fest je Spielstand, kein Zufall: Neuladen ändert nichts.
 */
import { SOLIDE_THRESHOLD } from "@/lib/ai/organic-squad/types";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";
import { managerKarussellAktiv } from "@/lib/resolve/manager-karussell";

export const MANAGER_GESCHMACK_WERTE = {
  /** Einfluss (in %), bei dem die Stärke 1 ist; 30 % wirkt 0,75-fach, 50 % 1,25-fach. */
  einflussNormal: 40,
  preis: 0.45,
  alter: 0.3,
  risiko: 0.25,
  breite: 0.25,
  charakter: 0.2,
  trait: 0.08,
  /** Grenzen des Faktors. */
  faktorMin: 0.35,
  faktorMax: 2.8,
  /** Unter diesem Anteil des besten Nutzens derselben Lücke gibt es keinen Bonus. */
  mindestNutzen: 0.3,
  /** Um diesen Anteil hebt ein Star-GM seine Höchstpreise (ein Sparer senkt sie). */
  preisSpanne: 0.15,
} as const;

/** Alters-Neigung je Archetyp: +1 will Junge, −1 will Erfahrene. Die Profile haben dafür keinen eigenen Wert. */
const ALTER_NEIGUNG: Readonly<Record<string, number>> = {
  talent_builder: 1,
  facility_architect: 0.6,
  risk_gambler: 0.5,
  depth_spammer: 0.2,
  systems_tinkerer: 0.1,
  star_chaser: 0,
  elite_curator: -0.2,
  rivalry_hawk: -0.4,
  culture_keeper: -0.5,
  bargain_hunter: -0.7,
};

export type ManagerGeschmack = {
  /** Aus dem Einfluss des GM. */
  staerke: number;
  /** −1 sparsam bis +1 Star. */
  preis: number;
  /** −1 Erfahrene bis +1 Junge. */
  alter: number;
  /** −1 vorsichtig bis +1 Zocker. */
  risiko: number;
  /** −1 Spezialist bis +1 Allrounder. */
  breite: number;
  /** 0 bis 1: wie stark schwierige Charaktere abschrecken. */
  harmonie: number;
  /** Spieler mehr oder weniger im Kader, die der GM von sich aus will. */
  kader: number;
  traits: ReadonlySet<string>;
};

const klemme = (wert: number, min: number, max: number) => Math.max(min, Math.min(max, wert));

/** Der Geschmack des GM dieses Klubs; `null` = keine Wirkung (Regel aus oder kein GM). */
export function managerGeschmackFuer(gameState: GameState, teamId: string): ManagerGeschmack | null {
  if (!managerKarussellAktiv(gameState)) return null;
  const gm = getTeamGeneralManager(gameState, teamId);
  if (!gm) return null;
  const bias = gm.profile.bias;
  // Profilwerte laufen von 1 bis 10; was fehlt, ist neutral (5).
  const b = (wert: number | undefined) => ((wert ?? 5) - 5) / 5;
  const teuer = (b(bias.starPriority) + b(bias.eliteSmallRosterPreference)) / 2;
  const sparsam = (b(bias.valuePriority) + b(bias.cashPriority) + b(bias.wageSensitivity)) / 3;
  return {
    staerke: (gm.assignment.influencePct || MANAGER_GESCHMACK_WERTE.einflussNormal) / MANAGER_GESCHMACK_WERTE.einflussNormal,
    preis: klemme(teuer - sparsam, -1, 1),
    alter: ALTER_NEIGUNG[gm.profile.archetype] ?? 0,
    risiko: klemme(b(bias.riskTolerance), -1, 1),
    breite: klemme(b(bias.rosterDepthPreference) - b(bias.eliteSmallRosterPreference), -1, 1),
    harmonie: klemme(b(bias.harmonyStrictness), 0, 1),
    kader: gm.profile.playerOptDelta,
    traits: new Set(gm.profile.preferredTraits),
  };
}

export type GeschmackKandidat = {
  spieler: Player;
  /** Marktwert, wie der Klub ihn einschätzt. */
  marktwert: number;
  /** Disziplinwerte, wie der Klub sie sieht. */
  werte?: Readonly<Record<string, number>>;
};

/** Rang 0 bis 1 eines Werts in einer sortierten Liste, gemittelt bei Gleichstand. */
function anteilRang(sortiert: readonly number[], wert: number): number {
  if (sortiert.length < 2) return 0.5;
  let unter = 0;
  let gleich = 0;
  for (const eintrag of sortiert) {
    if (eintrag < wert) unter += 1;
    else if (eintrag === wert) gleich += 1;
  }
  return (unter + Math.max(0, gleich - 1) / 2) / (sortiert.length - 1);
}

function alterLage(alter: number | null): number {
  if (alter == null) return 0;
  if (alter <= 22) return 1;
  if (alter <= 26) return 0.5;
  if (alter <= 30) return 0;
  return alter <= 32 ? -0.5 : -1;
}

/** 0 = berechenbar, 1 = viel Risiko: Verletzungen, schwierige Eigenschaften, sehr jung oder alt. */
function risikoLage(spieler: Player, alter: number | null): number {
  const verletzungen = klemme((spieler.injuryHistory?.length ?? 0) / 2, 0, 1);
  const eigenschaften = klemme((spieler.traitsNegative?.length ?? 0) / 2, 0, 1);
  const unsicher = alter == null ? 0 : alter <= 21 || alter >= 33 ? 1 : alter <= 23 ? 0.5 : 0;
  return klemme(0.4 * verletzungen + 0.35 * eigenschaften + 0.25 * unsicher, 0, 1);
}

const breiteVon = (k: GeschmackKandidat) =>
  Object.values(k.werte ?? k.spieler.disciplineRatings ?? {}).filter((wert) => wert > SOLIDE_THRESHOLD).length;

/**
 * Der Faktor je Kandidat (Schlüssel: Spieler-ID). `kandidaten` ist die Menge, die verglichen wird: Preisklasse und Breite zählen relativ zu ihr.
 * Ohne Geschmack ist jeder Faktor 1.
 */
export function geschmackFaktoren(
  gameState: GameState,
  geschmack: ManagerGeschmack | null,
  kandidaten: readonly GeschmackKandidat[],
): (playerId: string) => number {
  if (!geschmack || kandidaten.length === 0) return () => 1;
  const w = MANAGER_GESCHMACK_WERTE;
  const preise = kandidaten.map((k) => k.marktwert).sort((a, b) => a - b);
  const breiten = kandidaten.map(breiteVon).sort((a, b) => a - b);
  const faktoren = new Map<string, number>();
  for (const k of kandidaten) {
    const alter = alterVonSpieler(gameState, k.spieler.id);
    const preisLage = 2 * anteilRang(preise, k.marktwert) - 1;
    const breiteLage = 2 * anteilRang(breiten, breiteVon(k)) - 1;
    // Vorsicht meidet Risiko, der Zocker sucht es; die Mitte liegt bei 0,25.
    const risikoLageWert = klemme((risikoLage(k.spieler, alter) - 0.25) / 0.5, -1, 1);
    const schwierig = klemme((k.spieler.traitsNegative?.length ?? 0) / 2, 0, 1);
    const lieblinge = (k.spieler.traitsPositive ?? []).concat(k.spieler.traitsNegative ?? []).filter((t) => geschmack.traits.has(t)).length;
    const exponent =
      w.preis * geschmack.preis * preisLage +
      w.alter * geschmack.alter * alterLage(alter) +
      w.risiko * geschmack.risiko * risikoLageWert +
      w.breite * geschmack.breite * breiteLage -
      w.charakter * geschmack.harmonie * schwierig +
      w.trait * Math.min(2, lieblinge);
    faktoren.set(k.spieler.id, klemme(Math.exp(geschmack.staerke * exponent), w.faktorMin, w.faktorMax));
  }
  return (playerId) => faktoren.get(playerId) ?? 1;
}

/**
 * Nimmt den Nutzen der Kandidaten mit ihrem Faktor mal. Verglichen wird je `gruppe` (die Lücke, die sie schließen): wer weit unter dem Besten der
 * Gruppe liegt, bekommt keinen Bonus, nur einen Abschlag. So zieht Geschmack nie einen Ersatzmann an einer echten Verstärkung vorbei.
 */
export function mitGeschmack<T extends { spieler: Player; nutzen: number }>(kandidaten: T[], faktor: (playerId: string) => number, gruppe: (k: T) => string): void {
  const bester = new Map<string, number>();
  for (const k of kandidaten) bester.set(gruppe(k), Math.max(bester.get(gruppe(k)) ?? 0, k.nutzen));
  for (const k of kandidaten) {
    const wert = faktor(k.spieler.id);
    const genug = k.nutzen >= MANAGER_GESCHMACK_WERTE.mindestNutzen * (bester.get(gruppe(k)) ?? 0);
    k.nutzen *= genug ? wert : Math.min(1, wert);
  }
}
