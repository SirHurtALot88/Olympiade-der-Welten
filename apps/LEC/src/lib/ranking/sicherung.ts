/** Game Ranking: Aufbau der Sicherungsdatei (alle Dokumente, Pfad aufsteigend). Defekte Zeilen werden mit Fehlerhinweis uebernommen, nicht verschluckt. */
export type SicherungsZeile = { path: string; data: string; updatedAt: Date };
export type Sicherung = {
  format: "game-ranking-sicherung-1";
  erstelltAm: string;
  anzahl: number;
  docs: { path: string; updatedAt: string; data: unknown; fehler?: string }[];
};

export function baueSicherung(rows: SicherungsZeile[], jetzt: Date = new Date()): Sicherung {
  const docs = rows.map((r) => {
    try {
      return { path: r.path, updatedAt: r.updatedAt.toISOString(), data: JSON.parse(r.data) as unknown };
    } catch {
      return { path: r.path, updatedAt: r.updatedAt.toISOString(), data: r.data, fehler: "kein gueltiges JSON" };
    }
  });
  return { format: "game-ranking-sicherung-1", erstelltAm: jetzt.toISOString(), anzahl: docs.length, docs };
}
