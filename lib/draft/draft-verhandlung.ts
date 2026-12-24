/**
 * VERHANDLUNG BEIM DRAFT-PICK (Stempel `draftVerhandlung`, Chris 24.12., Doku `docs/regeln/draft-verhandlung.md`).
 *
 * Jeder eigene Pick laeuft durch den Verhandlungstisch: die Abloese bleibt der Draft-Preis, die Ausgangsforderung ist das Draft-Gehalt
 * mal Laengenfaktor, alles Weitere (Wechselwille, Gegenangebot, Absage) rechnet die gemeinsame Verhandlung. Hier steht nur, was der Draft
 * dazu braucht: wer verhandeln darf und wer nach einem Abbruch bis zum naechsten eigenen Zug gesperrt ist. Rein, ohne Spielstand-Zugriff.
 */
import type { LigaDraftZustand } from "@/lib/data/olyDataTypes";

/** So oft darf ein Angebot als zu niedrig zurueckgewiesen werden, bevor der Spieler abbricht. Andere Absagen brechen sofort ab. */
export const DRAFT_ZU_NIEDRIG_BIS_ABBRUCH = 2;

export type DraftAbsageVerdikt = "reject_lowball" | "reject_not_about_money" | "reject_affront";

export type DraftAbsage = {
  playerId: string;
  /** Zahl der eigenen Zuege bei der Absage: sie gilt nur, solange keiner dazugekommen ist. */
  zug: number;
  anzahl: number;
  abgebrochen: boolean;
};

/** Eigene Eintraege im Verlauf (Picks und ausgelassene Runden). */
export function eigeneDraftZuege(draft: LigaDraftZustand, teamId: string): number {
  return draft.verlauf.filter((eintrag) => eintrag.teamId === teamId).length;
}

/** Spieler, die die Verhandlung mit diesem Team abgebrochen haben und erst beim naechsten eigenen Zug wieder ansprechbar sind. */
export function draftAbgesagteSpieler(draft: LigaDraftZustand, teamId: string): Set<string> {
  const zug = eigeneDraftZuege(draft, teamId);
  return new Set((draft.teams[teamId]?.absagen ?? []).filter((a) => a.abgebrochen && a.zug === zug).map((a) => a.playerId));
}

/** Haelt eine Absage fest; gibt denselben Draft zurueck, wenn das Team nicht im Draft ist. */
export function merkeDraftAbsage(draft: LigaDraftZustand, teamId: string, playerId: string, verdikt: DraftAbsageVerdikt): LigaDraftZustand {
  const team = draft.teams[teamId];
  if (!team) return draft;
  const zug = eigeneDraftZuege(draft, teamId);
  const offen = (team.absagen ?? []).filter((a) => a.zug === zug);
  const bisher = offen.find((a) => a.playerId === playerId);
  const anzahl = (bisher?.anzahl ?? 0) + 1;
  const abgebrochen = bisher?.abgebrochen === true || verdikt !== "reject_lowball" || anzahl >= DRAFT_ZU_NIEDRIG_BIS_ABBRUCH;
  const absagen: DraftAbsage[] = [...offen.filter((a) => a.playerId !== playerId), { playerId, zug, anzahl, abgebrochen }];
  return { ...draft, teams: { ...draft.teams, [teamId]: { ...team, absagen } } };
}
