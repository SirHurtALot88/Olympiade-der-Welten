/**
 * MESS-SCHALTER KADERGROESSE (28.11., docs/design/form-last-kadergroesse-28-11.md Teil B). NUR FUER MESSLAEUFE.
 *
 * Chris am 27.11.: „ich überlege ob wir minimum optimum und maximum spieleranzahl um 2 anheben … oder +4 … am besten mit den
 * 3 versionen messen". `OLY_MESS_KADER_PLUS` verschiebt Minimum (Pflichtkader), Optimum und Maximum der Kadergroesse um
 * dieselbe Zahl: 0 (Standard = heute: 8 / Team-Opt / 14), 2 (10 / Opt+2 / 16) oder 4 (12 / Opt+4 / 18).
 *
 * Es ist KEINE Spielregel: kein Stempel im Spielstand, keine Anzeige, der Server setzt die Variable nicht. Ohne Variable (der
 * Normalfall, auch im Browser, wo `process` fehlt oder die Variable nicht ins Bundle kommt) ist der Wert 0 und alles rechnet
 * Zeichen fuer Zeichen wie vorher. Das Team-Opt der Identitaet verschiebt das Messskript im Wegwerf-Spielstand selbst
 * (`scripts/miss-teamfinanzen-saison.ts --kader-messung`); hier stehen nur die festen Grenzen.
 *
 * ZWEITE MESSUNG (29.11., docs/design/kadergroesse-messung2-29-11.md). Chris am 29.11.: „Bei Kadergröße +2 und 4 regeln wir das über
 * das Startbudget. Bei Kadergröße +2 gibt es 40 Millionen on top für jedes Team und bei +4 gibt es 80 Millionen on top.“ Dazu gehoert:
 *  - `KADER_MESS_STARTKASSE_PLUS` (0 / 40 / 80 C): Zuschlag auf die Startkasse jedes Teams beim Anlegen eines neuen Spiels, ueber
 *    denselben Weg wie die Startbudget-Staffel (`startbudgetStaffelFuerNeuesSpiel`, lib/resolve/startbudget-staffel.ts). Wie dort waechst
 *    nur die Kasse, nicht `team.budget` (Rang, Liga-Split, Draft-Stufen, Sponsor-Rang bleiben).
 *  - `kaderMessFuelltBisOpt()`: der KI-Kaderplan fuellt im Messlauf bis zum neuen Opt auf (lib/ai/organic-squad/draft-builder.ts,
 *    `kaderplanRahmen`). Ruecklage nach Finanzwert, Vorstands-Freigabe und Verkaufsregeln bleiben unberuehrt.
 */
const ERLAUBT = new Set([0, 2, 4]);

function lies(): number {
  if (typeof process === "undefined" || !process.env) return 0;
  const roh = Number((process.env.OLY_MESS_KADER_PLUS ?? "").trim() || 0);
  return ERLAUBT.has(roh) ? roh : 0;
}

/** Verschiebung von Minimum/Optimum/Maximum der Kadergroesse in diesem Prozess (0, 2 oder 4). */
export const KADER_MESS_VERSCHIEBUNG = lies();

/** Startkassen-Zuschlag je Stufe der Verschiebung (Chris 29.11.: +2 -> 40 C, +4 -> 80 C). */
export const KADER_MESS_STARTKASSE_JE_PLATZ_C = 20;

/** Startkassen-Zuschlag jedes Teams fuer eine Verschiebung (0 -> 0, 2 -> 40, 4 -> 80). */
export function kaderMessStartkassePlusFuer(verschiebung: number): number {
  return ERLAUBT.has(verschiebung) ? verschiebung * KADER_MESS_STARTKASSE_JE_PLATZ_C : 0;
}

/** Startkassen-Zuschlag in diesem Prozess (0, 40 oder 80 C). Ohne Variable 0. */
export const KADER_MESS_STARTKASSE_PLUS = kaderMessStartkassePlusFuer(KADER_MESS_VERSCHIEBUNG);

/**
 * Fuellt der KI-Kaderplan in diesem Prozess bis zum (verschobenen) Opt auf? Nur im Messlauf mit Verschiebung; ohne Variable nie.
 * `OLY_MESS_KADER_AUFFUELLEN=0` schaltet es im Messlauf ab (Kontrollvergleich „wie in der ersten Messung“).
 */
export function kaderMessFuelltBisOpt(): boolean {
  if (KADER_MESS_VERSCHIEBUNG === 0) return false;
  if (typeof process === "undefined" || !process.env) return false;
  return (process.env.OLY_MESS_KADER_AUFFUELLEN ?? "").trim() !== "0";
}

/**
 * Team-Opt der Identitaeten aus der Team-Matrix (`data/source/team-identities.json`) um die Mess-Verschiebung anheben. Die Quelle
 * wird bei jedem Laden neu gelesen (`buildResolvedTeamIdentities`), deshalb muss die Verschiebung hier sitzen und nicht im Spielstand.
 * Ohne Verschiebung dieselbe Liste (gleiche Referenz).
 */
export function verschiebeIdentitaetsOpt<T extends { playerOpt?: number | null; playerMin?: number | null }>(zeilen: T[]): T[] {
  if (KADER_MESS_VERSCHIEBUNG === 0) return zeilen;
  return zeilen.map((z) => ({
    ...z,
    ...(typeof z.playerOpt === "number" ? { playerOpt: z.playerOpt + KADER_MESS_VERSCHIEBUNG } : {}),
    ...(typeof z.playerMin === "number" ? { playerMin: z.playerMin + KADER_MESS_VERSCHIEBUNG } : {}),
  }));
}
