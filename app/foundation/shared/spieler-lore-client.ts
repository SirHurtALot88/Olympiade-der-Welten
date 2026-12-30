/**
 * Lore-Texte eines Spielers im Browser. Die große Quelldatei bleibt am Server (`/api/player/karriere?nur=lore`, ohne Spielstand);
 * je Spieler einmal holen. Bei Fehlern wird beim nächsten Öffnen neu versucht.
 */
export type SpielerLore = { geschichte: string | null; spruch: string | null; beziehungsGruende: Record<string, string> };

const geholt = new Map<string, Promise<SpielerLore | null>>();

export function holeSpielerLore(playerId: string): Promise<SpielerLore | null> {
  let anfrage = geholt.get(playerId);
  if (!anfrage) {
    anfrage = fetch(`/api/player/karriere?nur=lore&playerId=${encodeURIComponent(playerId)}`)
      .then(async (antwort) => {
        const daten = (await antwort.json()) as { lore?: Partial<SpielerLore> };
        if (!antwort.ok || !daten.lore) throw new Error("ohne Lore");
        return { geschichte: daten.lore.geschichte ?? null, spruch: daten.lore.spruch ?? null, beziehungsGruende: daten.lore.beziehungsGruende ?? {} };
      })
      .catch(() => {
        geholt.delete(playerId);
        return null;
      });
    geholt.set(playerId, anfrage);
  }
  return anfrage;
}
