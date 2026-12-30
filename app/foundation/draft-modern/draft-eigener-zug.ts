/**
 * MEHRERE EIGENE KLUBS IM DRAFT (30.12.): Welcher andere eigene Klub ist gerade dran? Reine Funktion auf der Draft-Ansicht.
 * „Eigen“ = derselbe Besitzer wie der Klub, auf dem man gerade steht; Klubs mit Auto-Pick zählen nicht.
 */
import type { LigaDraftAnsicht } from "@/lib/draft/liga-draft-ansicht";

export function naechsterEigenerZug(
  ansicht: Pick<LigaDraftAnsicht, "status" | "wartetAufStart" | "amZug" | "teams">,
  aktivTeamId: string | null,
): { teamId: string; name: string; schluessel: string } | null {
  const aktiv = ansicht.teams.find((t) => t.teamId === aktivTeamId);
  if (!aktiv || aktiv.art !== "mensch" || !aktiv.ownerId || ansicht.wartetAufStart) return null;
  const eigen = (t: (typeof ansicht.teams)[number]) => t.teamId !== aktiv.teamId && t.art === "mensch" && t.ownerId === aktiv.ownerId && !t.autoPick;
  if (ansicht.status === "laeuft") {
    const zug = ansicht.amZug;
    const ziel = zug && !zug.automatisch ? ansicht.teams.find((t) => t.teamId === zug.teamId) : undefined;
    return zug && ziel && eigen(ziel) ? { teamId: ziel.teamId, name: ziel.name, schluessel: `${zug.runde}:${zug.platz}:${ziel.teamId}` } : null;
  }
  // Nachzug: ohne Reihenfolge; erst wechseln, wenn der eigene Klub fertig ist.
  if (ansicht.status === "nachzug" && aktiv.status !== "nachzug") {
    const ziel = ansicht.teams.find((t) => t.status === "nachzug" && eigen(t));
    return ziel ? { teamId: ziel.teamId, name: ziel.name, schluessel: `nachzug:${ziel.teamId}` } : null;
  }
  return null;
}

/** Satz für die Startwahl, wenn derselbe Mensch mehrere Klubs mit offener Wahl führt (die Wahl gilt für alle). */
export function weitereKlubsHinweis(ansicht: Pick<LigaDraftAnsicht, "teams">, aktivTeamId: string | null): string | null {
  const aktiv = ansicht.teams.find((t) => t.teamId === aktivTeamId);
  if (!aktiv?.ownerId) return null;
  const offene = ansicht.teams.filter((t) => t.art === "mensch" && t.ownerId === aktiv.ownerId && t.startWahl === "offen");
  return offene.length > 1 ? `Gilt für alle deine Klubs: ${offene.map((t) => t.name).join(", ")}. Ist einer dran, wechselst du von selbst dorthin.` : null;
}
