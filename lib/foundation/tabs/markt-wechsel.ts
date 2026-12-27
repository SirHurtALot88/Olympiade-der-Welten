export type MarktStand = { saveId: string; teamId: string; source: string };

/**
 * VERHANDELN-KNOPF (27.12.): Beim ersten Betreten des Markts wird nur das eigene Team eingetragen (leer -> Team). Das ist kein
 * Wechsel. Wird dabei trotzdem aufgeräumt, verschwindet das gerade angeforderte Verhandlungsfenster und man landet in der Liste.
 */
export function istNurErstesEintragenDesTeams(vorher: MarktStand | null, jetzt: MarktStand): boolean {
  return Boolean(vorher && !vorher.teamId && jetzt.teamId && vorher.saveId === jetzt.saveId && vorher.source === jetzt.source);
}
