/**
 * UNSICHERES POTENZIAL (29.12.): die Gruende einer Saison aus dem Spielstand, gelesen am Saisonende (vor dem Zuruecksetzen der Saisonwerte).
 *
 * LEISTUNG gegen die Erwartung an genau diesen Spieler: verglichen wird die Leistung je Einsatz mit dem, was bei seiner Staerke ueblich
 * war (Ausgleichsgerade je Gruppe). Ein gutes Team allein hebt also niemanden. Kaderspieler aus dem Trainingsverlauf, alle anderen aus der
 * Wertung der Auslandsligen; wer nirgends gewertet ist, hat keinen Leistungs- und keinen Einsatz-Grund.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import type { PotenzialGruende } from "@/lib/progression/potenzial-unsicher-modell";
import { parseSeasonNumber } from "@/lib/season/season-economy-factors";
import { gesamtwertAusAttributen } from "@/lib/training/entwicklung-alter";

type Messung = { leistung: number | null; einsatz: number; staerke: number; gruppe: "kader" | "welt" };

const GUTE_ZUEGE = ["diligent", "disciplined", "motivated", "ambitious"];
const SCHLECHTE_ZUEGE = ["lazy", "diva", "fainthearted", "paranoid", "gambler"];

function einstellungVon(spieler: Player): number {
  const gut = (spieler.traitsPositive ?? []).filter((t) => GUTE_ZUEGE.includes(t.toLowerCase())).length;
  const schlecht = (spieler.traitsNegative ?? []).filter((t) => SCHLECHTE_ZUEGE.includes(t.toLowerCase())).length;
  return Math.max(-1, Math.min(1, (gut - schlecht) / 2));
}

function messe(gameState: GameState): Map<string, Messung> {
  const aus = new Map<string, Messung>();
  const w = gameState.schattenWelt?.wertung;
  const wertung = w && w.saison === parseSeasonNumber(gameState.season.id) && w.bisSpieltag > 0 ? new Map(w.spieler.map((z) => [z[0], z] as const)) : null;
  for (const p of gameState.players) {
    if (!p.attributeSheetStats) continue;
    const staerke = gesamtwertAusAttributen(p.attributeSheetStats as never);
    const akku = p.seasonTrainingAccumulator;
    const tage = akku && akku.seasonId === gameState.season.id ? (akku.verlauf ?? []).filter((e) => e.s === "t" && !e.o) : [];
    if (tage.length > 0) {
      const mitEinsatz = tage.filter((e) => e.y && Object.keys(e.y).length > 0);
      const summe = mitEinsatz.reduce((s, e) => s + Object.values(e.y!).reduce((a, b) => a + b, 0), 0);
      aus.set(p.id, { leistung: mitEinsatz.length ? summe / mitEinsatz.length : null, einsatz: mitEinsatz.length / tage.length, staerke, gruppe: "kader" });
      continue;
    }
    const z = wertung?.get(p.id);
    if (!z) continue;
    const einsaetze = z[2] as number;
    aus.set(p.id, { leistung: einsaetze > 0 ? (z[1] as number) / einsaetze : null, einsatz: Math.min(1, einsaetze / w!.bisSpieltag), staerke, gruppe: "welt" });
  }
  return aus;
}

/** Abweichung von der Ausgleichsgeraden Leistung ueber Staerke, in Standardabweichungen. */
function gegenErwartung(messungen: Map<string, Messung>, gruppe: Messung["gruppe"]): Map<string, number> {
  const werte = [...messungen].filter((e): e is [string, Messung & { leistung: number }] => e[1].gruppe === gruppe && e[1].leistung != null);
  const n = werte.length;
  const aus = new Map<string, number>();
  if (n < 10) return aus;
  const mx = werte.reduce((s, [, m]) => s + m.staerke, 0) / n;
  const my = werte.reduce((s, [, m]) => s + m.leistung, 0) / n;
  const oben = werte.reduce((s, [, m]) => s + (m.staerke - mx) * (m.leistung - my), 0);
  const unten = werte.reduce((s, [, m]) => s + (m.staerke - mx) ** 2, 0);
  const steigung = unten > 1e-9 ? oben / unten : 0;
  const rest = werte.map(([id, m]) => [id, m.leistung - (my + steigung * (m.staerke - mx))] as const);
  const sd = Math.sqrt(rest.reduce((s, [, r]) => s + r * r, 0) / n);
  for (const [id, r] of rest) aus.set(id, sd > 1e-9 ? r / sd : 0);
  return aus;
}

export function potenzialGruendeFuer(gameState: GameState): (spieler: Player) => PotenzialGruende {
  const messungen = messe(gameState);
  const leistung = new Map([...gegenErwartung(messungen, "kader"), ...gegenErwartung(messungen, "welt")]);
  return (spieler) => {
    const schwere = (spieler.injuryHistory ?? []).filter((v) => v.seasonId === gameState.season.id).map((v) => v.schwere);
    return {
      leistung: leistung.get(spieler.id) ?? null,
      einsatz: messungen.get(spieler.id)?.einsatz ?? null,
      verletzung: schwere.includes("sehr_schwer") ? "sehr_schwer" : schwere.includes("schwer") ? "schwer" : null,
      einstellung: einstellungVon(spieler),
    };
  };
}
