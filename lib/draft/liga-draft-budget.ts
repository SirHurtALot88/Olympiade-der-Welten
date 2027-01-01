/**
 * Draft: die zwei Toepfe des Vorstands und der Regler „Transfer ↔ Gehalt“ (Chris 19.12.: „da muesste auch stehen, wie viel Gehalt
 * noch frei ist, und der Schieberegler, wenn ich zwischen Transferbudget und Gehalt hin und her schieben moechte“).
 *
 * KEINE zweite Rechenstelle: gelesen wird `VorstandBudgetStand` (dieselbe Zahl wie die Finanzseite und der Kaufweg), geschrieben wird
 * ueber `setzeUmschichtung` (Schreibweg `POST /api/finance/vorstand`). Eine Verschiebung erhaelt die Summe: 1 C Transfertopf =
 * 1 C Jahresgehalt. Die Grenzen (Anteil am Gehaltstopf je Vertrauensstufe, Haelfte der Sicherheit in Richtung Transfer) bestimmt
 * der Vorstand-Stand, nicht diese Datei. Rein, ohne Server-Importe.
 */
import type { VorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";

export type LigaDraftTopf = { gesamt: number; ausgegeben: number; frei: number };

export type LigaDraftBudgetAnsicht = {
  /** Topf fuer Abloesen (und Gebaeude). */
  transfer: LigaDraftTopf;
  /** Topf fuer Jahresgehaelter. */
  gehalt: LigaDraftTopf;
  /** + = Transfer -> Gehalt (C Jahresgehalt); `von` (negativ) bis `bis` ist der erlaubte Bereich des ABSOLUTEN Werts. */
  umschichtung: { aktuell: number; von: number; bis: number; /** C Transfer je 1 C Jahresgehalt (Stempel `vorstandRegler`: 2, sonst 1). */ verhaeltnis: number; sperrGrund?: string };
};

const r2 = (v: number) => Math.round(v * 100) / 100;
const topf = (t: { gesamt: number; ausgegeben: number; frei: number }): LigaDraftTopf => ({ gesamt: r2(t.gesamt), ausgegeben: r2(t.ausgegeben), frei: r2(t.frei) });

export function baueDraftBudgetAnsicht(stand: Pick<VorstandBudgetStand, "investition" | "gehalt" | "umschichten">): LigaDraftBudgetAnsicht {
  return {
    transfer: topf(stand.investition),
    gehalt: topf(stand.gehalt),
    umschichtung: { aktuell: stand.umschichten.aktuell, von: stand.umschichten.moeglichVon, bis: stand.umschichten.moeglichBis, verhaeltnis: stand.umschichten.verhaeltnis, ...(stand.umschichten.sperrGrund ? { sperrGrund: stand.umschichten.sperrGrund } : {}) },
  };
}
