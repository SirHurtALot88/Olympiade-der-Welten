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
 */
const ERLAUBT = new Set([0, 2, 4]);

function lies(): number {
  if (typeof process === "undefined" || !process.env) return 0;
  const roh = Number((process.env.OLY_MESS_KADER_PLUS ?? "").trim() || 0);
  return ERLAUBT.has(roh) ? roh : 0;
}

/** Verschiebung von Minimum/Optimum/Maximum der Kadergroesse in diesem Prozess (0, 2 oder 4). */
export const KADER_MESS_VERSCHIEBUNG = lies();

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
