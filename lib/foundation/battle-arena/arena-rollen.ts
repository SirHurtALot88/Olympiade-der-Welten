/**
 * ROLLEN AUS DEM ENTWURF IN DIE AUFSTELLUNG (02.01., Stempel `rennRollen`). Nur Time Trial und nur unter dem Stempel; ohne ihn bleibt jeder Eintrag Zeichen
 * fuer Zeichen der alte. Wer nichts gewaehlt hat (KI, Delegation, abwesender Manager), faehrt den Vorschlag aus `lib/rollen/time-trial.ts`.
 */
import type { GameState, LineupDraft, PlayerAttributeSheetStats } from "@/lib/data/olyDataTypes";
import { istGrundtaktik, loeseRollenPlan } from "@/lib/rollen/time-trial";
import { zfFahrerVon } from "@/lib/rollen/time-trial-fahrer";
import { rennRollenFuer } from "@/lib/resolve/renn-rollen";

type Eintrag = { d: string; rolle?: string; rolleFuer?: string; rolleGehtMit?: string };

export function rollenEintragen(
  gameState: GameState,
  teamId: string,
  matchdayId: string,
  entwurf: LineupDraft,
  aufstellung: Record<string, Eintrag>,
  attributeSheets: ReadonlyMap<string, PlayerAttributeSheetStats | null | undefined> | null,
): void {
  if (rennRollenFuer(gameState, matchdayId) !== "neu") return;
  const spielerVonId = new Map(gameState.players.map((p) => [p.id, p] as const));
  const spielerZuKaderzeile = new Map(gameState.rosters.map((z) => [z.id, z.playerId]));
  for (const side of ["d1", "d2"] as const) {
    const eintraege = entwurf.entries.filter((e) => e.disciplineId === "time-trial" && e.disciplineSide === side);
    if (eintraege.length === 0) continue;
    const modifier = entwurf.modifiers?.[side];
    const zeilen = eintraege.flatMap((e) => {
      const spielerId = e.activePlayerId ? spielerZuKaderzeile.get(e.activePlayerId) ?? e.playerId : e.playerId;
      const player = spielerVonId.get(spielerId);
      if (!player || aufstellung[player.name]?.d !== "time-trial") return [];
      return [{ spielerId, schluessel: e.activePlayerId ?? spielerId, fahrer: zfFahrerVon(player, { kapitaen: e.isCaptain, attribute: attributeSheets?.get(spielerId) }) }];
    });
    // Die Wahl steht unter der Kader-Zeilen-Id (wie die Anweisungen) oder der Spieler-Id; intern zaehlt nur die Spieler-Id.
    const idVon = new Map<string, string>();
    for (const z of zeilen) { idVon.set(z.schluessel, z.spielerId); idVon.set(z.spielerId, z.spielerId); }
    const wahlen: Record<string, { rolle?: string | null; fuer?: string | null; gehtMit?: string | null }> = {};
    for (const z of zeilen) {
      const w = modifier?.rollen?.[z.schluessel] ?? modifier?.rollen?.[z.spielerId];
      if (w) wahlen[z.spielerId] = { rolle: w.rolle, fuer: w.fuer ? idVon.get(w.fuer) ?? w.fuer : w.fuer, gehtMit: w.gehtMit ? idVon.get(w.gehtMit) ?? w.gehtMit : w.gehtMit };
    }
    const taktik = istGrundtaktik(modifier?.grundtaktik) ? modifier.grundtaktik : "kapitaen";
    const plan = loeseRollenPlan(zeilen.map((z) => z.fahrer), taktik, wahlen);
    const nameVon = new Map(zeilen.map((z) => [z.spielerId, z.fahrer.name] as const));
    for (const z of zeilen) {
      const p = plan[z.spielerId]!;
      const name = z.fahrer.name;
      const fuer = p.fuer ? nameVon.get(p.fuer) : undefined;
      const mit = p.gehtMit === "gegner" ? "gegner" : p.gehtMit ? nameVon.get(p.gehtMit) : undefined;
      aufstellung[name] = { ...aufstellung[name]!, rolle: p.rolle, ...(fuer ? { rolleFuer: fuer } : {}), ...(mit ? { rolleGehtMit: mit } : {}) };
    }
  }
}
