/**
 * WERBE-FORM (22.12., nur mit der Star-Kurve): die Leistung der letzten Spieltage verschiebt das Werbegeld zwischen 60 und 125 %.
 *
 *   Faktor = 0,6 + Einsatzquote x (0,4 x min(1, Platz-Guete / 0,5) + 0,25 x max(0, Platz-Guete - 0,5) / 0,5)
 *
 * Einsatzquote = Anteil der letzten (hoechstens 5) Spieltage mit mindestens einem Einsatz; Platz-Guete = mittlerer Platz in der Disziplin, 1 = Sieger,
 * 0 = letzter (daran haengen PP und Siege). Bank = 0,6, stammspielend im Mittelfeld = 1,0, immer vorn = 1,25. Ohne gewerteten Spieltag oder ohne
 * Leistungsdaten (Kompaktladung im Browser): 1. Die Buchung friert den Faktor je Spieltag im Marketing-Stand ein (gezeigt = gebucht).
 */
import type { GameState } from "@/lib/data/olyDataTypes";

export const WERBE_FORM = { spieltage: 5, unten: 0.6, mitte: 0.4, oben: 0.25 } as const;

type Quelle = Pick<GameState, "seasonState">;
type Form = { faktoren: Map<string, number>; ohneEinsatz: number };

const cache = new WeakMap<object, Form>();

function berechne(gameState: Quelle): Form {
  const zeilen = gameState.seasonState.playerDisciplinePerformances ?? [];
  const spieltage = (gameState.seasonState.matchdayResults ?? []).slice(-WERBE_FORM.spieltage).map((m) => m.id);
  const faktoren = new Map<string, number>();
  if (!zeilen.length || !spieltage.length) return { faktoren, ohneEinsatz: 1 };
  const bekannt = cache.get(zeilen);
  if (bekannt) return bekannt;
  const fenster = new Set(spieltage);
  const feld = new Map<string, number>();
  for (const z of zeilen) {
    if (!fenster.has(z.matchdayResultId)) continue;
    const k = `${z.matchdayResultId}|${z.disciplineId}`;
    feld.set(k, Math.max(feld.get(k) ?? 0, z.rankInDiscipline));
  }
  const je = new Map<string, { tage: Set<string>; guete: number; n: number }>();
  for (const z of zeilen) {
    if (!fenster.has(z.matchdayResultId)) continue;
    const letzter = feld.get(`${z.matchdayResultId}|${z.disciplineId}`)!;
    const s = je.get(z.playerId) ?? { tage: new Set<string>(), guete: 0, n: 0 };
    s.tage.add(z.matchdayResultId);
    s.guete += letzter > 1 ? 1 - (z.rankInDiscipline - 1) / (letzter - 1) : 1;
    s.n += 1;
    je.set(z.playerId, s);
  }
  for (const [id, s] of je) faktoren.set(id, werbeForm(s.tage.size / spieltage.length, s.guete / s.n));
  const form = { faktoren, ohneEinsatz: WERBE_FORM.unten };
  cache.set(zeilen, form);
  return form;
}

/** Der Faktor aus Einsatzquote (0..1) und Platz-Guete (0..1). */
export function werbeForm(einsatzQuote: number, platzGuete: number): number {
  const q = Math.max(0, Math.min(1, platzGuete));
  return WERBE_FORM.unten + Math.max(0, Math.min(1, einsatzQuote)) * (WERBE_FORM.mitte * Math.min(1, q / 0.5) + (WERBE_FORM.oben * Math.max(0, q - 0.5)) / 0.5);
}

/** Form-Faktor eines Spielers. `imKader` = false (Kauf-Vorschau eines Spielers ohne Einsaetze): normale Form. */
export function werbeFormFuer(gameState: Quelle, playerId: string, imKader: boolean): number {
  const form = berechne(gameState);
  return form.faktoren.get(playerId) ?? (imKader ? form.ohneEinsatz : 1);
}
