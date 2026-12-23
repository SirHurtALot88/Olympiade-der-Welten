/**
 * DER PERSÖNLICHE IRRTUM DES SCOUTS (Chris, 22.12.: „ich will ne eindeutige note nciht 1-3^^ da muss der scout sich schon festlegen ich erwarte
 * ja nichts perfektes“). Der Scout gibt immer genau EINE Note und darf damit danebenliegen: je Spiel, Klub und Spieler fest (beim Neuladen springt
 * nichts; der Aufrufer mischt die Saat des Spiels in `teamId`, `mitSpannenSaat`), mit mehr Wissen kleiner, bei 100 % null. Der Irrtum hängt von keinem wahren Wert ab, aus der Note lässt sich nichts zurückrechnen.
 */

/** STELLSCHRAUBE: größter Irrtum ohne jedes Wissen, in Notenpunkten (6 Punkte = eine Drittelnote). */
export const SCOUT_IRRTUM_PUNKTE = 16;

function fnv(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b);
  hash ^= hash >>> 13;
  return (hash >>> 0) / 4294967295;
}

/** Notenpunkte, um die sich dieser Klub bei diesem Spieler verschätzt (positiv = er sieht ihn zu gut). */
export function scoutIrrtum(teamId: string, playerId: string, wissenProzent: number): number {
  const offen = 1 - Math.min(1, Math.max(0, wissenProzent / 100));
  return (fnv(`${teamId}|${playerId}|scout-irrtum`) * 2 - 1) * SCOUT_IRRTUM_PUNKTE * offen;
}

/** Wie sicher sich der Scout ist; steht neben jeder Note. */
export function scoutSicherheit(wissenProzent: number): "erster Eindruck" | "recht sicher" | "sicher" {
  return wissenProzent >= 80 ? "sicher" : wissenProzent >= 45 ? "recht sicher" : "erster Eindruck";
}
