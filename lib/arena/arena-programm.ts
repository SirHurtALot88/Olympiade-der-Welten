/**
 * SPIELTAGS-PROGRAMM IN DER ARENA (07.12., Teil D von docs/design/punkte-grossdisziplinen-07-12.md).
 *
 * Chris, 07.12.: „punkt D finde ich auch gut, arena wird eher gefuellt bei grossereignissen und 6er als 2er spielen, beliebt sind immer
 * die 4er kaempfe die geben auch einen bonus standardmaessig“.
 *
 * DIE REGEL: jedes Heimspiel bekommt einen Nachfrage-Faktor aus dem Programm des Spieltags (zwei Disziplinen):
 *   je Disziplin nach Startern je Team   k=2 ×0,85 · k=3 ×0,925 · k=4 ×1,00 · k=5 ×1,075 · k=6 ×1,15
 *   Vierer-Kampf (Vierergruppe/Pod)       zusaetzlich ×1,10
 *   Spieltag = Mittel der beiden Disziplinen, geteilt durch das Saisonmittel (`programmNorm`).
 * Die Teilung durch das Saisonmittel macht die Regel zur UMVERTEILUNG, nicht zur Inflation: ueber eine Saison ist der mittlere Faktor
 * aller Spieltage genau 1,00 (jeder Spieltag hat in beiden Ligen gleich viele Heimspiele). Die Liga-Wert-Abnahme (±3 %) bleibt damit
 * erhalten; gemessen in docs/design/punkte-grossdisziplinen-07-12.md.
 *
 * Gezeigt = gebucht: der Faktor steht als Ereignis-Zeile „Spieltagsprogramm“ in den Ereignissen des Heimspiels (Produkt mit Derby,
 * Spitzenspiel, ... wie jede andere Zeile, auf 0,5 bis 2,0 begrenzt) und als `programm` am gebuchten Heimspiel. Starter und Vierer-Kampf
 * kommen aus DEMSELBEN Saison-Spielplan wie Einsatzliste, Wertung und Tabellenpunkte (`getSeasonDisciplineSchedule`).
 *
 * REGEL IM SPIELSTAND: `seasonState.arenaRegel.programm === "an"` (gesetzt mit dem Arena-Stempel einer neuen Saison bzw. eines neuen
 * Spiels, `arenaRegelFuerNeueSaison`). Ein laufender Spielstand bekommt das Programm ab dem naechsten Saisonwechsel.
 * SCHALTER `OLY_ARENA_PROGRAMM` (nur Server): leer = an; "aus" = Rueckweg ab der naechsten Saison; "aus-sofort" = Notbremse ab dem
 * naechsten gebuchten Heimspiel (gebuchte Heimspiele behalten ihre Kasse). Abfrage nur ueber `arenaProgrammAktiv(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import type { ArenaEreignisZeile } from "@/lib/arena/arena-typen";
import { arenaAktiv, gueltigerArenaStempel, type ArenaQuelle } from "@/lib/arena/arena-regel";
import { getSeasonDisciplineSchedule, isViererPodDiscipline } from "@/lib/season/season-discipline-schedule";

/** Nachfrage-Faktor je Disziplin nach Startern je Team (k). Mittel ueber k = 2..6 ist 1,00. */
export const PROGRAMM_FAKTOR_JE_STARTER: Readonly<Record<number, number>> = { 2: 0.85, 3: 0.925, 4: 1.0, 5: 1.075, 6: 1.15 };
/** Publikums-Bonus eines Vierer-Kampfs (Vierergruppe, Chris: „beliebt sind immer die 4er kaempfe“). */
export const VIERER_KAMPF_BONUS = 1.1;

type Schalter = "an" | "aus" | "aus-sofort";

export function arenaProgrammSchalter(): Schalter {
  const w = (process.env.OLY_ARENA_PROGRAMM ?? "").trim().toLowerCase();
  if (w === "") return "an";
  if (w === "aus-sofort" || w === "aus_sofort" || w === "alt-sofort" || w === "notbremse") return "aus-sofort";
  if (["aus", "alt", "0", "false", "nein", "off", "standard"].includes(w)) return "aus";
  return "an";
}

/** Gilt das Programm in dieser Saison? Arena aktiv, Stempel `programm: "an"`, keine Notbremse. */
export function arenaProgrammAktiv(gameState: ArenaQuelle): boolean {
  if (arenaProgrammSchalter() === "aus-sofort") return false;
  if (!arenaAktiv(gameState)) return false;
  return gueltigerArenaStempel(gameState)?.programm === "an";
}

/** Faktor EINER Disziplin des Programms. Unbekannte Groesse = 1. */
export function programmFaktorDerDisziplin(starter: number | null | undefined, viererKampf: boolean): number {
  const k = typeof starter === "number" && Number.isFinite(starter) ? Math.max(2, Math.min(6, Math.round(starter))) : null;
  const basis = k != null ? PROGRAMM_FAKTOR_JE_STARTER[k] ?? 1 : 1;
  return basis * (viererKampf ? VIERER_KAMPF_BONUS : 1);
}

export type ProgrammSlot = { disciplineId: string; name: string; starter: number | null; viererKampf: boolean };

/** Roh-Faktor eines Spieltags: Mittel seiner Disziplinen (ohne Saison-Norm). */
export function programmRohFaktor(slots: readonly ProgrammSlot[]): number {
  if (slots.length === 0) return 1;
  return slots.reduce((s, slot) => s + programmFaktorDerDisziplin(slot.starter, slot.viererKampf), 0) / slots.length;
}

type Quelle = Pick<GameState, "season" | "seasonState" | "disciplines">;

const PLAN_MEMO = new WeakMap<object, Map<string, ProgrammSlot[]>>();

/** Programm je Spieltag der laufenden Saison aus dem Saison-Spielplan (memoisiert je Spielstand-Objekt). */
export function programmJeSpieltag(gameState: Quelle): Map<string, ProgrammSlot[]> {
  const gemerkt = PLAN_MEMO.get(gameState);
  if (gemerkt) return gemerkt;
  const aus = new Map<string, ProgrammSlot[]>();
  for (const eintrag of getSeasonDisciplineSchedule(gameState as GameState)) {
    const slots = [eintrag.discipline1, eintrag.discipline2]
      .filter((s): s is NonNullable<typeof s> => s != null && Boolean(s.disciplineId))
      .map((s) => ({ disciplineId: s.disciplineId, name: s.displayName ?? s.disciplineId, starter: s.playerCount ?? null, viererKampf: isViererPodDiscipline(s.disciplineId) }));
    aus.set(eintrag.matchdayId, slots);
  }
  PLAN_MEMO.set(gameState, aus);
  return aus;
}

/** Saisonmittel der Roh-Faktoren (die Norm, durch die geteilt wird); 1 ohne Spielplan. */
export function programmNorm(gameState: Quelle): number {
  const plan = [...programmJeSpieltag(gameState).values()].filter((slots) => slots.length > 0);
  if (plan.length === 0) return 1;
  return plan.reduce((s, slots) => s + programmRohFaktor(slots), 0) / plan.length;
}

export type SpieltagsProgramm = { faktor: number; roh: number; norm: number; slots: ProgrammSlot[]; label: string };

/** Faktor und Beschriftung eines Spieltags (rein, ohne Regelabfrage). `null` ohne Spielplan-Eintrag. */
export function spieltagsProgramm(gameState: Quelle, matchdayId: string): SpieltagsProgramm | null {
  const slots = programmJeSpieltag(gameState).get(matchdayId);
  if (!slots || slots.length === 0) return null;
  const roh = programmRohFaktor(slots);
  const norm = programmNorm(gameState);
  const faktor = Math.round((roh / (norm > 0 ? norm : 1)) * 1000) / 1000;
  const teile = slots.map((s) => `${s.name} ${s.starter ?? "?"}er${s.viererKampf ? " (Vierer-Kampf)" : ""}`);
  return { faktor, roh, norm, slots, label: `Spieltagsprogramm: ${teile.join(" + ")}` };
}

/** Die Ereignis-Zeile eines Heimspiels, wenn das Programm gilt und der Faktor merklich von 1 abweicht; sonst `null`. */
export function programmEreignisZeile(gameState: Quelle & ArenaQuelle, matchdayId: string): ArenaEreignisZeile | null {
  if (!arenaProgrammAktiv(gameState)) return null;
  const p = spieltagsProgramm(gameState, matchdayId);
  if (!p || Math.abs(p.faktor - 1) < 0.005) return null;
  return { id: "programm", label: `${p.label} ×${p.faktor.toLocaleString("de-DE", { maximumFractionDigits: 2 })}`, faktor: { steh: p.faktor, sitz: p.faktor, loge: p.faktor } };
}
