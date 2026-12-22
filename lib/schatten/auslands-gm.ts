/**
 * GMs DER AUSLANDSKLUBS (22.12., Stempel `auslandsGm`, Doku `docs/regeln/auslands-gm.md`).
 *
 * Chris 22.12.: „die brauchen ja auch noch einen GM ... so einen Auslands-GM-Pool ... mit verschiedenen Charakteren, die so ein bisschen Flow
 * da reinbringen ... die dann auch mal die Stats verändern, wo die Auslandsteams dann Wert drauf legen.“
 *
 * Eigener Pool (300 erfundene Namen, 75 je Kontinent, ohne Bild), die GMs unserer Liga bleiben bei uns. Gebaut wie unsere GMs: Typ, Spielart,
 * Werte, Rasse; jeder weicht etwas von seinem Grundprofil ab. Die Zuteilung steht am Klub (`SchattenTeam.gm`); ein Klub ohne GM rechnet ueberall wie vorher.
 * Reine Funktionen, kein Spielstand, keine Deckel: der GM verschiebt Gewichte, Geld bremst wie bisher.
 */
import daten from "@/data/source/auslands-gms.json";
import { gmReserveFaktor } from "@/lib/ai/gm-reserve";
import type { TeamGeneralManagerArchetype, TeamGeneralManagerProfile } from "@/lib/data/olyDataTypes";
import { TEAM_GENERAL_MANAGER_PROFILES } from "@/lib/foundation/team-general-managers";

import type { SchattenSaeulen } from "./schatten-profil";
import type { KontinentId, SchattenTeam } from "./schatten-typen";

/** Anteil, mit dem die Vorlieben des GM die Säulen des Klubs (POW/SPE/MEN/SOC) verschieben. */
export const AUSLANDS_GM_EINFLUSS = 0.5;

/** So viel verschiebt ein ganz mutiger (+1) bzw. ganz vorsichtiger (-1) GM. */
export const GM_MUT = {
  /** Aufschlag auf den Spielraum im Wettbieten. */
  bieten: 0.6,
  /** Aufschlag auf den Preis, den der Klub unseren Teams bietet. */
  angebot: 0.06,
  /** Anteil des freien Geldes, den ein einzelner Kauf kosten darf (mal `AUSLAND_KASSE_ANTEIL_MAX`). */
  kasseJeKauf: 0.3,
  /** Gehaltsrahmen der Erstverteilung (je Liga ausgeglichen). */
  gehaltStart: 0.05,
  /** Wie viel besser ein Neuer beim Aufrüsten sein muss: 1,15 minus Mut mal diesem Wert. */
  tauschSchwelle: 0.08,
} as const;

/**
 * Sparbremse im Ausland (Koordinator 22.12., Chris: keine Klubs, die ohne Grund auf Geld sitzen): was ein Sparer ueber dem Normalmass zurueckhielte,
 * zaehlt nur noch zu diesem Anteil. Weiche Bremse statt Deckel; Mutige bleiben, wie sie sind. `lib/ai/gm-reserve.ts` bleibt unberuehrt.
 */
export const GM_SPAR_ANTEIL = 0.1;
export function gmSparBremse(faktor: number): number {
  return faktor <= 1 ? faktor : 1 + (faktor - 1) * GM_SPAR_ANTEIL;
}

const CHARAKTER_SATZ: Record<TeamGeneralManagerArchetype, string> = {
  bargain_hunter: "Zahlt nie mehr als nötig und kauft lieber zweimal günstig als einmal teuer.",
  talent_builder: "Holt junge Spieler und wartet geduldig, bis sie aufblühen.",
  star_chaser: "Will die großen Namen, koste es, was es wolle.",
  depth_spammer: "Lieber eine volle Bank als drei Diven.",
  elite_curator: "Kauft wenig, aber nur vom Feinsten.",
  facility_architect: "Steckt das Geld zuerst in Mauern, Hallen und Labore.",
  risk_gambler: "Setzt alles auf eine Karte und schläft trotzdem gut.",
  culture_keeper: "Hält die Truppe zusammen und spart für schlechte Tage.",
  rivalry_hawk: "Kauft, was den Nachbarn ärgert, und bietet gern drüber.",
  systems_tinkerer: "Sucht die Lücke im Kader und schließt sie mit dem passenden Teil.",
};

export type AuslandsGm = {
  id: string;
  k: KontinentId;
  name: string;
  /** Rassenname wie im Spiel (Human, Voidborn, Gnom ...). */
  rasse: string;
  archetype: TeamGeneralManagerArchetype;
  /** Titel des Profils („Wild Star Chaser GM“), Anzeige über `gmTitelDeutsch`. */
  title: string;
  satz: string;
  pow: number;
  spe: number;
  men: number;
  soc: number;
  ambition: number;
  finances: number;
  preferredTraits: readonly string[];
  /** -1 (spart, zögert) bis +1 (wagt alles). */
  mut: number;
  /** Faktor auf die Rücklage, gemeinsam mit unseren KI-Klubs (`lib/ai/gm-reserve.ts`). */
  reserve: number;
};

const ARCHETYPEN: readonly TeamGeneralManagerArchetype[] = [...new Set(TEAM_GENERAL_MANAGER_PROFILES.map((p) => p.archetype))];
const SPIELARTEN = TEAM_GENERAL_MANAGER_PROFILES.length / ARCHETYPEN.length;
const KONTINENT_REIHE: readonly KontinentId[] = ["AUR", "SOL", "BRU", "VES"];

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

const RASSEN: readonly string[] = [
  "Human", "Orc", "Elf", "Dwarf", "Gnom", "Goblin", "Mutant", "Lizard", "Alien",
  "Plant", "Construct", "Divine", "Tauren", "Demon", "Aqua", "Voidborn", "Animal", "Dragon",
];

/** Kleine eigene Abweichung vom Grundprofil (-1, 0 oder +1), fest je GM und Wert. */
function eigen(id: string, feld: string): number {
  return (hash(`${id}:${feld}`) % 3) - 1;
}

function mutVon(profil: TeamGeneralManagerProfile, id: string): number {
  const risiko = (profil.bias.riskTolerance ?? 5) + eigen(id, "risiko");
  const stern = (profil.bias.starPriority ?? 5) + eigen(id, "stern");
  const kasse = (profil.bias.cashPriority ?? 5) + eigen(id, "kasse");
  return Math.round(Math.max(-1, Math.min(1, ((risiko + stern) / 2 - kasse) / 8)) * 100) / 100;
}

const stufe = (wert: number) => Math.max(1, Math.min(10, wert));

/** Der ganze Pool: Platz i eines Kontinents trägt Typ i mod 10 und eine Spielart, die je Zehnerblock und Kontinent weiterrückt; die Rassen wechseln reihum. */
export const AUSLANDS_GM_POOL: readonly AuslandsGm[] = KONTINENT_REIHE.flatMap((k, kontinentNr) =>
  (daten.namen as Record<KontinentId, string[]>)[k].map((name, i) => {
    const typNr = i % ARCHETYPEN.length;
    const spielart = (Math.floor(i / ARCHETYPEN.length) * 3 + kontinentNr + typNr) % SPIELARTEN;
    const profil = TEAM_GENERAL_MANAGER_PROFILES[typNr * SPIELARTEN + spielart]!;
    const id = `ag-${k.toLowerCase()}-${String(i + 1).padStart(2, "0")}`;
    return {
      id,
      k,
      name,
      rasse: RASSEN[(i * 7 + kontinentNr * 5) % RASSEN.length]!,
      archetype: profil.archetype,
      title: profil.title,
      satz: CHARAKTER_SATZ[profil.archetype],
      pow: stufe(profil.pow + eigen(id, "pow")),
      spe: stufe(profil.spe + eigen(id, "spe")),
      men: stufe(profil.men + eigen(id, "men")),
      soc: stufe(profil.soc + eigen(id, "soc")),
      ambition: stufe(profil.ambition + eigen(id, "ambition")),
      finances: stufe(profil.finances + eigen(id, "finances")),
      preferredTraits: profil.preferredTraits,
      mut: mutVon(profil, id),
      reserve: gmReserveFaktor(profil.archetype),
    };
  }),
);

const NACH_ID: ReadonlyMap<string, AuslandsGm> = new Map(AUSLANDS_GM_POOL.map((g) => [g.id, g] as const));

export function auslandsGm(id: string | null | undefined): AuslandsGm | null {
  return (id ? NACH_ID.get(id) : undefined) ?? null;
}

export function gmVonKlub(klub: Pick<SchattenTeam, "gm"> | null | undefined): AuslandsGm | null {
  return auslandsGm(klub?.gm);
}

/** Mut des Klubs; ohne GM 0 (alles wie vorher). */
export function gmMut(klub: Pick<SchattenTeam, "gm"> | null | undefined): number {
  return gmVonKlub(klub)?.mut ?? 0;
}

/** Rücklage-Faktor des Klubs; ohne GM 1. */
export function gmReserve(klub: Pick<SchattenTeam, "gm"> | null | undefined): number {
  return gmSparBremse(gmVonKlub(klub)?.reserve ?? 1);
}

/** Anteil des freien Geldes, den der Klub in Spieler oder Bauten steckt: Mutige und Normale alles, Sparer weniger. */
export function gmAusgabeAnteil(reserve: number): number {
  return Math.min(1, Math.max(0.5, 2 - reserve));
}

/** Was der GM beim Kaufen nach Rolle anders macht (Star, Stamm, Breite, Talent, Spezialist). */
export type GmRollen = {
  /** Bis zu welcher Kadergröße er jede Verstärkung in der Breite nimmt. */
  breiteUnter: number;
  /** So viele junge Spieler will er mindestens haben. */
  talentPlaetze: number;
  /** Er sucht auch ohne Topklub Ersatz für alternde Stars. */
  sternErsatzImmer: boolean;
  /** So viele Lücken in POW/SPE/MEN/SOC geht er je Fenster an. */
  kernJeFenster: number;
  /** Ab welchem Anteil des Liga-Medians ein Wert für ihn eine Lücke ist. */
  luecke: number;
  /** Womit er anfängt, wenn das Geld nicht für alles reicht. */
  zuerst: "nachfolge" | "spezialist" | "talent";
};

const ROLLEN_STANDARD: GmRollen = { breiteUnter: 12, talentPlaetze: 2, sternErsatzImmer: false, kernJeFenster: 2, luecke: 0.9, zuerst: "nachfolge" };
const ROLLEN: Partial<Record<TeamGeneralManagerArchetype, Partial<GmRollen>>> = {
  talent_builder: { talentPlaetze: 4, zuerst: "talent" },
  star_chaser: { breiteUnter: 10, sternErsatzImmer: true, kernJeFenster: 1 },
  elite_curator: { breiteUnter: 10, kernJeFenster: 1 },
  depth_spammer: { breiteUnter: 15, kernJeFenster: 3 },
  systems_tinkerer: { kernJeFenster: 3, luecke: 0.95, zuerst: "spezialist" },
  rivalry_hawk: { luecke: 0.95, zuerst: "spezialist" },
  // Sparer kaufen guenstig und dafuer oefter: groessere Breite statt Geld auf dem Konto.
  bargain_hunter: { breiteUnter: 14 },
  culture_keeper: { breiteUnter: 13 },
};

export function gmRollen(gm: AuslandsGm | null | undefined): GmRollen {
  return { ...ROLLEN_STANDARD, ...(gm ? ROLLEN[gm.archetype] : undefined) };
}

/** Säulen des Klubs, verschoben in Richtung der Vorlieben seines GM (Summe bleibt). */
export function saeulenMitGm(saeulen: SchattenSaeulen, gm: AuslandsGm | null): SchattenSaeulen {
  if (!gm) return saeulen;
  const summe = saeulen.pow + saeulen.spe + saeulen.men + saeulen.soc;
  const gmSumme = Math.max(1, gm.pow + gm.spe + gm.men + gm.soc);
  const misch = (s: keyof SchattenSaeulen) => Math.round((saeulen[s] * (1 - AUSLANDS_GM_EINFLUSS) + (gm[s] / gmSumme) * summe * AUSLANDS_GM_EINFLUSS) * 10) / 10;
  return { pow: misch("pow"), spe: misch("spe"), men: misch("men"), soc: misch("soc") };
}

/** Faktor je Klub, so ausgeglichen, dass der Liga-Schnitt 1 bleibt: GMs verteilen um, sie schaffen kein Geld. */
export function ligaAusgeglichen(klubs: ReadonlyArray<{ id: string; liga: string; roh: number }>): Map<string, number> {
  const summe = new Map<string, { s: number; n: number }>();
  for (const k of klubs) {
    const z = summe.get(k.liga) ?? { s: 0, n: 0 };
    summe.set(k.liga, { s: z.s + k.roh, n: z.n + 1 });
  }
  return new Map(klubs.map((k) => [k.id, k.roh / (summe.get(k.liga)!.s / summe.get(k.liga)!.n)] as const));
}

/** Jeder Klub bekommt einen GM seines Kontinents, keinen zweimal; dieselbe Saat gibt dieselbe Verteilung. */
export function verteileAuslandsGms(klubs: ReadonlyArray<{ id: string; kontinent: KontinentId }>, saat: string): Map<string, string> {
  const zuteilung = new Map<string, string>();
  for (const k of KONTINENT_REIHE) {
    const gms = AUSLANDS_GM_POOL.filter((g) => g.k === k).sort((a, b) => hash(`${saat}:${a.id}`) - hash(`${saat}:${b.id}`));
    klubs
      .filter((klub) => klub.kontinent === k)
      .forEach((klub, i) => {
        const gm = gms[i % gms.length];
        if (gm) zuteilung.set(klub.id, gm.id);
      });
  }
  return zuteilung;
}

/**
 * GM-WECHSEL BEI MISSERFOLG (Chris 22.12.). Unsere Liga entlaesst nach dem Vertrauen des Vorstands, das es im Ausland nicht gibt. Darum gemessen am
 * erwarteten Platz (Rang der Kaderstaerke in der Liga): je weiter darunter, desto wahrscheinlicher geht der GM; ehrgeizige Klubs (hoher Ruf) sind
 * ungeduldiger. Hoechstens ein Wechsel je Klub und Saison.
 */
export const GM_WECHSEL = {
  /** Ab so vielen Plaetzen unter der Erwartung wird es eng ... */
  eng: 5,
  chanceEng: 0.4,
  /** ... und ab so vielen ist der Stuhl fast weg. */
  krise: 8,
  chanceKrise: 0.8,
  /** Die letzten drei (Platz 18 bis 20) mit mindestens zwei Plaetzen unter der Erwartung. */
  keller: 18,
  chanceKeller: 0.35,
  rufUngeduldig: 80,
  aufschlagUngeduldig: 0.15,
} as const;

export function gmEntlassungsChance(i: { platz: number; erwartet: number; ruf: number }): number {
  const darunter = i.platz - i.erwartet;
  const chance =
    darunter >= GM_WECHSEL.krise ? GM_WECHSEL.chanceKrise : darunter >= GM_WECHSEL.eng ? GM_WECHSEL.chanceEng : i.platz >= GM_WECHSEL.keller && darunter >= 2 ? GM_WECHSEL.chanceKeller : 0;
  return chance > 0 && i.ruf >= GM_WECHSEL.rufUngeduldig ? Math.min(1, chance + GM_WECHSEL.aufschlagUngeduldig) : chance;
}

/**
 * Entlassungen am Saisonende. `tabelle`: je Klub der Platz, der erwartete Platz und der Ruf; ohne Eintrag bleibt alles. Ein freier GM des Kontinents
 * uebernimmt; wer in dieser Runde gehen musste, kommt nicht sofort woanders unter.
 */
export function wechsleAuslandsGms<T extends Pick<SchattenTeam, "id" | "k" | "gm" | "gmSeit" | "gmVorher">>(
  teams: readonly T[],
  tabelle: ReadonlyMap<string, { platz: number; erwartet: number; ruf: number }>,
  saison: number,
  saat: string,
): T[] {
  const vergeben = new Set(teams.map((t) => t.gm).filter(Boolean));
  return teams.map((team) => {
    const zeile = tabelle.get(team.id);
    if (!team.gm || !zeile || (hash(`${saat}:${saison}:geht:${team.id}`) % 100) / 100 >= gmEntlassungsChance(zeile)) return team;
    const frei = AUSLANDS_GM_POOL.filter((g) => g.k === team.k && !vergeben.has(g.id)).sort((a, b) => hash(`${saat}:${saison}:${team.id}:${a.id}`) - hash(`${saat}:${saison}:${team.id}:${b.id}`));
    const neu = frei[0];
    if (!neu) return team;
    vergeben.add(neu.id);
    return { ...team, gm: neu.id, gmSeit: saison + 1, gmVorher: team.gm };
  });
}
