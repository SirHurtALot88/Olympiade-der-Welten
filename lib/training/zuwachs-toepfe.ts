/**
 * DIE DREI TÖPFE (Chris, 25.12.): „es muss klar sein wo steht jetzt attribute durch trianing und wo steht train + diszi“.
 * Jeder Attributpunkt der Saison liegt in genau einem Topf, die Summe geht auf:
 *
 *  - Training: was der Plan bringt (ohne die Grundentwicklung).
 *  - Spiel: was Einsätze und Leistung bringen.
 *  - Alter: was von allein passiert: Grundentwicklung (bzw. Entfaltung) minus Abbau.
 *
 * Gesamt = Training + Spiel + Alter = schon gebuchte Spieltage + Prognose bis Saisonende. Reine Anzeige.
 */
import type { GameState, Player, PlayerGeneratorAttributeName } from "@/lib/data/olyDataTypes";
import { PROGRESSION_ATTRIBUTE_ORDER } from "@/lib/training/class-progression-config";

type Attribute = Partial<Record<PlayerGeneratorAttributeName, number>>;

export type Topf = { training: number; spiel: number; alter: number; gesamt: number };

export type ZuwachsToepfe = Topf & {
  /** Davon schon gebucht (steht fest). */
  sicher: Topf;
  jeAttribut: Partial<Record<PlayerGeneratorAttributeName, Topf & { sicher: Topf }>>;
  /** Für den Hover „Alter“: Grundentwicklung und Abbau getrennt (beide positiv), ganze Saison. */
  grund: number;
  abbau: number;
};

/** Aus der Prognose: je Attribut Training (inkl. Grundentwicklung), Anteil davon ohne Training, Leistung und Abbau. */
export type ToepfePrognose = {
  training: Attribute;
  grund: Attribute;
  leistung: Attribute;
  abbau: Attribute;
};

const r3 = (w: number) => Math.round(w * 1000) / 1000;
const leer = (): Topf => ({ training: 0, spiel: 0, alter: 0, gesamt: 0 });
const summe = (werte: Attribute) => Object.values(werte).reduce<number>((a, b) => a + (b ?? 0), 0);

/** Die gebuchten (schon auf die Attribute gelegten) Spieltage dieser Saison. */
function gebuchteTage(gameState: GameState, player: Player | undefined) {
  const akku = player?.seasonTrainingAccumulator;
  return akku && akku.seasonId === gameState.season.id ? (akku.verlauf ?? []).filter((e) => !e.o) : [];
}

export function baueZuwachsToepfe(gameState: GameState, player: Player | undefined, prognose: ToepfePrognose | null): ZuwachsToepfe {
  const tage = gebuchteTage(gameState, player);
  const trainingGesamt = prognose ? summe(prognose.training) : 0;
  // Gebuchte Tage kennen die Grundentwicklung nicht einzeln: sie wird mit dem Anteil der Prognose herausgerechnet.
  const anteilAlle = trainingGesamt > 0 ? Math.max(0, Math.min(1, summe(prognose!.grund) / trainingGesamt)) : 0;
  const jeAttribut: ZuwachsToepfe["jeAttribut"] = {};
  const gesamt = leer();
  const sicher = leer();
  let grundSumme = 0;
  let abbauSumme = 0;
  for (const a of PROGRESSION_ATTRIBUTE_ORDER) {
    const pt = prognose?.training[a] ?? 0;
    const pg = prognose?.grund[a] ?? 0;
    const anteil = pt > 0 ? Math.max(0, Math.min(1, pg / pt)) : anteilAlle;
    let z = 0;
    let p = 0;
    let ab = 0;
    for (const e of tage) {
      z += e.z?.[a] ?? 0;
      p += e.p?.[a] ?? 0;
      ab += e.a?.[a] ?? 0;
    }
    const s: Topf = { training: r3(z * (1 - anteil)), spiel: r3(p), alter: r3(z * anteil - ab), gesamt: 0 };
    s.gesamt = r3(s.training + s.spiel + s.alter);
    const t: Topf = {
      training: r3(s.training + pt - pg),
      spiel: r3(s.spiel + (prognose?.leistung[a] ?? 0)),
      alter: r3(s.alter + pg - (prognose?.abbau[a] ?? 0)),
      gesamt: 0,
    };
    t.gesamt = r3(t.training + t.spiel + t.alter);
    jeAttribut[a] = { ...t, sicher: s };
    for (const k of ["training", "spiel", "alter", "gesamt"] as const) {
      gesamt[k] = r3(gesamt[k] + t[k]);
      sicher[k] = r3(sicher[k] + s[k]);
    }
    grundSumme += z * anteil + pg;
    abbauSumme += ab + (prognose?.abbau[a] ?? 0);
  }
  return { ...gesamt, sicher, jeAttribut, grund: r3(grundSumme), abbau: r3(abbauSumme) };
}
