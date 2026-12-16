/**
 * Eingabeprüfung für „Auswahl bei eBay beenden“ (Chris 15.12.2026: er kreuzt auf Papier an, der Agent beendet nach seinem Okay gesammelt).
 * Rein, ohne Datenbank; die Route ruft sie vor jedem Zugriff.
 */
export const BEENDEN_AUSWAHL_MAX = 40;

export type AuswahlPruefung = { ok: true; ids: string[]; vorschau: boolean } | { ok: false; message: string };

export function pruefeBeendenAuswahl(body: unknown): AuswahlPruefung {
  const b = (body && typeof body === "object" ? body : null) as { articleIds?: unknown; bestaetigt?: unknown; vorschau?: unknown } | null;
  if (!b || !Array.isArray(b.articleIds) || b.articleIds.some((x) => typeof x !== "string" || !x.trim())) return { ok: false, message: "articleIds (Liste von Artikel-Ids) fehlt." };
  const ids = [...new Set((b.articleIds as string[]).map((x) => x.trim()))];
  if (ids.length === 0) return { ok: false, message: "Die Auswahl ist leer." };
  if (ids.length > BEENDEN_AUSWAHL_MAX) return { ok: false, message: `Höchstens ${BEENDEN_AUSWAHL_MAX} Artikel je Aufruf (jetzt ${ids.length}).` };
  const vorschau = b.vorschau === true;
  if (!vorschau && b.bestaetigt !== true) return { ok: false, message: "Ohne ausdrückliche Bestätigung (bestaetigt: true) wird nichts beendet." };
  return { ok: true, ids, vorschau };
}
