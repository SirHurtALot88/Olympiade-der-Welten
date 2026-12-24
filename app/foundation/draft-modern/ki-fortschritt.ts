/**
 * FORTSCHRITT DES KI-LAUFS (24.12.): „Selbst kaufen“ rechnet mehrere Minuten. Solange fragt die Seite nur die Zaehler ab
 * (`GET /api/draft?nur=fortschritt`, liest den Spielstand nicht) und laedt die volle Sicht erst, wenn der Lauf vorbei ist.
 */
export type KiFortschritt = {
  runde: number;
  maxRunden: number;
  kaeufe: number;
  letztesTeamId: string | null;
  kiTeams: number;
  wunschPicks?: Array<{ teamId: string; playerId: string }>;
};

export function kiFortschrittText(f: KiFortschritt, teamName: (teamId: string) => string): string {
  const zuletzt = f.letztesTeamId ? ` · zuletzt ${teamName(f.letztesTeamId)}` : "";
  return `Runde ${f.runde} von höchstens ${f.maxRunden} · ${f.kaeufe} Käufe von ${f.kiTeams} KI-Teams${zuletzt}`;
}

/** Startet den Takt und gibt das Abstellen zurueck. Netz weg (Server-Neustart): der naechste Takt versucht es wieder. */
export function taktFortschritt(input: {
  saveId: string;
  ms: number;
  beiFortschritt: (fortschritt: KiFortschritt | null) => void;
  /** Der Server rechnet nicht mehr (fertig oder neu gestartet): jetzt die volle Sicht laden. */
  beiEnde: () => void;
}): () => void {
  let unterwegs = false;
  const frage = async () => {
    if (unterwegs) return;
    unterwegs = true;
    try {
      const antwort = await fetch(`/api/draft?saveId=${encodeURIComponent(input.saveId)}&nur=fortschritt`, { cache: "no-store" });
      if (!antwort.ok) return;
      const daten = (await antwort.json()) as { hintergrundLaeuft?: boolean; fortschritt?: KiFortschritt | null };
      if (daten.hintergrundLaeuft) input.beiFortschritt(daten.fortschritt ?? null);
      else input.beiEnde();
    } catch {
      /* naechster Takt */
    } finally {
      unterwegs = false;
    }
  };
  // Gleich einmal: der Anstoß antwortet oft erst, wenn die KI schon fertig ist, dann wartete die Seite einen vollen Takt umsonst.
  void frage();
  const id = window.setInterval(frage, input.ms);
  return () => window.clearInterval(id);
}
