/**
 * KAUF NACH BEDARF (22.12., Stempel `kaufBedarf`, Doku `docs/regeln/kauf-bedarf.md`): was fehlt einem Klub, und welcher Spieler behebt das?
 * Reine Rechnung ohne Spielstand; Geld, Gehalt und Kaderplatz pruefen die Aufrufer wie bei jedem Kauf.
 *
 *  - "nachfolge":   ein Star unter den besten sechs eines Topklubs ist alt; ein juengerer, fast gleich guter soll nachruecken. Hoechstens einer je Fenster.
 *  - "spezialist":  in POW, SPE, MEN oder SOC liegt der Klub unter seiner Liga; gesucht ist der Beste in diesem Wert, nicht der teuerste.
 *  - "talent":      weniger als zwei Spieler bis 23 (die beiden Jugendplaetze).
 */
import type { AuslandsGm, GmRollen } from "@/lib/schatten/auslands-gm";
import { gmRollen } from "@/lib/schatten/auslands-gm";

export type Kern = "pow" | "spe" | "men" | "soc";
export const KERNE: readonly Kern[] = ["pow", "spe", "men", "soc"];

/** Was ein Klub ueber einen Spieler weiss (eigene genau, fremde ueber `fremde-werte.ts`). */
export type SpielerBild = { id: string; mw: number; alter: number | null; kern: Record<Kern, number> };

export type Bedarf =
  | { art: "nachfolge"; /** Der alternde Star. */ fuer: string; mwAb: number }
  | { art: "spezialist"; kern: Kern; /** Heutige Staerke des Klubs in diesem Wert. */ ab: number; /** Anteil, um den er unter der Liga liegt. */ rueckstand: number }
  | { art: "talent" };

export type BedarfArt = Bedarf["art"];

export const BEDARF_REGELN = {
  /** Die Staerke eines Klubs in einem Kernwert ist der Schnitt seiner besten so vielen Spieler. */
  kernBeste: 3,
  /** Eine Luecke ist es erst unter diesem Anteil des Liga-Medians. */
  luecke: 0.9,
  /** Hoechstens so viele Kernwerte geht ein Klub in einem Fenster an (die groessten Luecken zuerst). */
  kernJeFenster: 2,
  talentAlter: 23,
  talentPlaetze: 2,
  /** Ab diesem Alter sucht ein Topklub Ersatz fuer einen seiner besten sechs. */
  nachfolgeAlter: 32,
  nachfolgerHoechstAlter: 27,
  nachfolgerAnteil: 0.9,
  /** Schutz unserer Liga: so viele Spieler je Team gelten als Stamm ... */
  stammSchutz: 6,
} as const;

/** ... und von ihnen wird ein Team je Fenster hoechstens EINEN an Klubs mit Bedarf los; einer, den schon die Welle holt, zaehlt mit. */
export function stammSchutz(unsere: ReadonlyArray<{ teamId: string; playerId: string; mw: number }>, schonGefragt: ReadonlyArray<{ teamId: string; playerId: string }>) {
  const jeTeam = new Map<string, Array<{ playerId: string; mw: number }>>();
  for (const s of unsere) jeTeam.set(s.teamId, [...(jeTeam.get(s.teamId) ?? []), s]);
  const stamm = new Set([...jeTeam.values()].flatMap((kader) => [...kader].sort((a, b) => b.mw - a.mw).slice(0, BEDARF_REGELN.stammSchutz).map((s) => s.playerId)));
  const weg = new Set<string>();
  const merke = (teamId: string, playerId: string) => {
    if (stamm.has(playerId)) weg.add(teamId);
  };
  for (const a of schonGefragt) merke(a.teamId, a.playerId);
  return { frei: (teamId: string, playerId: string) => !(stamm.has(playerId) && weg.has(teamId)), istStamm: (playerId: string) => stamm.has(playerId), merke };
}

export function kernStaerke(kader: readonly SpielerBild[], kern: Kern): number {
  const beste = kader.map((s) => s.kern[kern]).sort((a, b) => b - a).slice(0, BEDARF_REGELN.kernBeste);
  return beste.length > 0 ? beste.reduce((a, b) => a + b, 0) / beste.length : 0;
}

/** Median der Klubstaerken je Kernwert: der Massstab, an dem ein Klub seine Luecken misst. */
export function ligaMedianKern(liga: ReadonlyArray<readonly SpielerBild[]>): Record<Kern, number> {
  const median = (werte: number[]) => {
    const sortiert = [...werte].sort((a, b) => a - b);
    const mitte = Math.floor(sortiert.length / 2);
    return sortiert.length === 0 ? 0 : sortiert.length % 2 ? sortiert[mitte]! : (sortiert[mitte - 1]! + sortiert[mitte]!) / 2;
  };
  return Object.fromEntries(KERNE.map((k) => [k, median(liga.map((kader) => kernStaerke(kader, k)))])) as Record<Kern, number>;
}

/** Die Kernwerte, in denen der Klub unter seiner Liga liegt, die groesste Luecke zuerst. */
export function kernLuecken(kader: readonly SpielerBild[], median: Record<Kern, number>, luecke: number = BEDARF_REGELN.luecke, gm: AuslandsGm | null = null): Array<Extract<Bedarf, { art: "spezialist" }>> {
  // GM (Stempel `auslandsGm`): worauf er Wert legt, das stopft er zuerst.
  const gewicht = (kern: Kern) => (gm ? 4 * (gm[kern] / Math.max(1, gm.pow + gm.spe + gm.men + gm.soc)) : 1);
  return KERNE.map((kern) => {
    const ab = kernStaerke(kader, kern);
    return { art: "spezialist" as const, kern, ab, rueckstand: median[kern] > 0 ? 1 - ab / median[kern] : 0 };
  })
    .filter((l) => l.rueckstand > 1 - luecke)
    .sort((a, b) => b.rueckstand * gewicht(b.kern) - a.rueckstand * gewicht(a.kern) || (a.kern < b.kern ? -1 : 1));
}

/** Alles, was dem Klub heute fehlt, in der Reihenfolge, in der er sich darum kuemmert. */
export function bedarfVon(kader: readonly SpielerBild[], median: Record<Kern, number>, topklub: boolean, gm: AuslandsGm | null = null): Bedarf[] {
  const rollen: GmRollen = gmRollen(gm);
  const bedarf: Bedarf[] = [];
  if (topklub || rollen.sternErsatzImmer) {
    const besteSechs = [...kader].sort((a, b) => b.mw - a.mw).slice(0, 6);
    const alt = besteSechs.filter((s) => (s.alter ?? 0) >= BEDARF_REGELN.nachfolgeAlter).sort((a, b) => b.alter! - a.alter! || b.mw - a.mw)[0];
    // Steht der Nachfolger schon im Kader (juenger und fast gleich gut, ausserhalb der besten sechs), braucht es keinen neuen.
    const nachfolgerDa = alt && kader.some((s) => !besteSechs.includes(s) && (s.alter ?? 99) <= BEDARF_REGELN.nachfolgerHoechstAlter && s.mw >= BEDARF_REGELN.nachfolgerAnteil * alt.mw);
    if (alt && !nachfolgerDa) bedarf.push({ art: "nachfolge", fuer: alt.id, mwAb: BEDARF_REGELN.nachfolgerAnteil * alt.mw });
  }
  bedarf.push(...kernLuecken(kader, median, rollen.luecke, gm).slice(0, rollen.kernJeFenster));
  if (kader.filter((s) => (s.alter ?? 99) <= BEDARF_REGELN.talentAlter).length < rollen.talentPlaetze) bedarf.push({ art: "talent" });
  // Womit der GM anfaengt (stabil: der Rest behaelt seine Reihenfolge).
  return [...bedarf.filter((b) => b.art === rollen.zuerst), ...bedarf.filter((b) => b.art !== rollen.zuerst)];
}

/** Wie gut behebt dieser Spieler den Bedarf? `null` = gar nicht; sonst hoeher ist besser. */
export function bedarfWert(bedarf: Bedarf, kader: readonly SpielerBild[], s: SpielerBild): number | null {
  if (bedarf.art === "nachfolge") return (s.alter ?? 99) <= BEDARF_REGELN.nachfolgerHoechstAlter && s.mw >= bedarf.mwAb ? s.mw : null;
  // Spezialist: er muss die Staerke des Klubs in diesem Wert anheben, also besser sein als der Schnitt seiner heutigen Besten.
  if (bedarf.art === "spezialist") return s.kern[bedarf.kern] > bedarf.ab ? s.kern[bedarf.kern] : null;
  // Talent: jung und mindestens so viel wert wie der Schwaechste im Kader.
  const schwaechster = kader.length > 0 ? Math.min(...kader.map((x) => x.mw)) : 0;
  return (s.alter ?? 99) <= BEDARF_REGELN.talentAlter && s.mw >= schwaechster ? s.mw : null;
}
