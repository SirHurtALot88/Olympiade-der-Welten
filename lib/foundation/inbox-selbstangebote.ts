/**
 * POSTFACH-MELDUNGEN „Vertragslose bieten sich selbst an“ (20.12., Stempel `vertragsloseAngebot`, Doku `docs/regeln/gehalts-markt.md`).
 *
 * Quelle ist das Buch `seasonState.selbstAngebote.liste` (`lib/contracts/selbstangebot-spielstand.ts`, am Ende der Fenster geschrieben); die Meldung ist daraus
 * abgeleitet und braucht keinen eigenen Zustand. Reine Info-Schwere, haelt nie einen Spieltag auf. Wer inzwischen einen Vertrag hat, verschwindet.
 * Nur Lesen, leichte Importe (laeuft auch im Browser-Buendel). Kein React.
 */
import { pronomen } from "@/lib/text/pronomen";
import type { GameInboxItem, GameState, Team } from "@/lib/data/olyDataTypes";
import { vertragsloseAngebotAktivFuer } from "@/lib/resolve/vertragslose-angebot";

export const SELBST_ANGEBOT_QUELLE = "selbst_angebot";

type Eingabe = { saveId: string; gameState: GameState; team: Team; createdAt: string };

const zahl = (wert: number) => wert.toFixed(1).replace(".", ",");

export function buildSelbstAngebotMeldungen(input: Eingabe): GameInboxItem[] {
  const gs = input.gameState;
  if (!vertragsloseAngebotAktivFuer(gs, gs.matchdayState?.matchdayId ?? null)) return [];
  const liste = (gs.seasonState.selbstAngebote?.liste ?? []).filter((a) => a.teamId === input.team.teamId);
  if (liste.length === 0) return [];
  const vergeben = new Set((gs.rosters ?? []).map((r) => r.playerId));
  const items: GameInboxItem[] = [];
  for (const a of liste) {
    if (vergeben.has(a.playerId)) continue;
    const spieler = gs.players.find((p) => p.id === a.playerId);
    if (!spieler) continue;
    const gesenkt = a.forderungJetzt < a.forderungNormal - 0.05;
    const pr = pronomen(spieler);
    const grundText =
      a.grund === "einigung_gescheitert"
        ? `${pr.Sein("e")} Einigung mit einem anderen Team ist gescheitert, jetzt sucht ${pr.er} sich einen neuen Klub.`
        : `Bisher wollte ${pr.ihn} kein Team zu ${pr.sein("er")} Forderung haben, jetzt sucht ${pr.er} sich selbst einen Klub.`;
    items.push({
      saveId: input.saveId,
      seasonId: gs.season.id,
      matchday: gs.matchdayState?.matchdayId ?? null,
      teamId: input.team.teamId,
      createdAt: input.createdAt,
      status: "open" as const,
      itemId: `${SELBST_ANGEBOT_QUELLE}:${input.saveId}:${a.id}`,
      category: "transfer" as const,
      severity: "info" as const,
      playerId: a.playerId,
      title: `${spieler.name} bietet sich dir an`,
      description:
        `${spieler.name} (Marktwert ${zahl(a.marktwert)} C) ist vertragslos und passt zu deinem Kader. ${grundText} ` +
        `${pr.Er} verlangt ${zahl(a.forderungJetzt)} C Gehalt je Saison${gesenkt ? ` (zu Beginn waren es ${zahl(a.forderungNormal)} C)` : ""}. ` +
        `Willst du ${pr.ihn}, merkst du ${pr.ihn} im Transfermarkt vor; ein Hochgebot eines anderen Teams kann ${pr.ihn} dir wegnehmen, und die Einigung kann scheitern.`,
      ctaLabel: "Zum Spieler",
      targetView: "playerProfile",
      targetParams: {
        team: input.team.teamId,
        player: a.playerId,
        playerId: a.playerId,
        marktwert: a.marktwert,
        forderungNormal: a.forderungNormal,
        forderungJetzt: a.forderungJetzt,
        grund: a.grund,
        passung: a.passung,
        spieler: spieler.name,
      },
      source: SELBST_ANGEBOT_QUELLE,
    });
  }
  return items;
}
