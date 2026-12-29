/**
 * UMSCHICHTEN FÜRS GROSSE ZIEL (29.12., Regel `kiGrossesZiel`, Doku `docs/regeln/ki-grosses-ziel.md`): ein KI-Klub mit vollem Kader oder zu wenig
 * freiem Geld gibt je Saison höchstens einen mittleren Spieler abseits seiner Linie über den Spielervermittler ab (mit dem Rückspieler beim Kauf
 * sind es zwei), wenn er damit einen Spitzenspieler holen kann. Der Erlös bleibt als Sparziel liegen; klappt der Kauf nicht, wird nur günstig
 * aufgefüllt. Nur Preseason-Auftakt.
 */
import { GROSSES_ZIEL, darfSparen, grossesZielFuer, merkeSparziele, saisonNummer } from "@/lib/ai/ki-grosses-ziel";
import { achsWerte } from "@/lib/ai/klub-philosophie";
import { tauschKandidaten } from "@/lib/ai/ki-tausch";
import { istKiTeam } from "@/lib/ai/ki-merkliste";
import type { GameState } from "@/lib/data/olyDataTypes";
import { rosterMaxFuer } from "@/lib/foundation/roster-limits";
import { bucheVermittler, vermittlerAngebotFuer } from "@/lib/market/spielervermittler";
import { fuehreVermittlerAuftraegeAus } from "@/lib/market/spielervermittler-markt";
import type { PersistenceService } from "@/lib/persistence/types";
import { MINDESTKADER, kaderPlusFuer } from "@/lib/resolve/kader-regel";
import { kaufRahmen } from "@/lib/finance/vorstand-budgetfreigabe";

/** Welcher Spieler geht, damit ein Topspieler Platz bzw. Geld bekommt; `null` = keiner nötig oder keiner sinnvoll. Rein. */
export function umschichtKandidat(gameState: GameState, teamId: string): { activePlayerId: string; erloes: number } | null {
  const gross = grossesZielFuer(gameState, teamId);
  if (!gross || gross.erledigt || !darfSparen(gameState, teamId)) return null;
  if (gameState.seasonState.kiSparziel?.[teamId]?.verkauft === saisonNummer(gameState)) return null;
  const kader = gameState.rosters.filter((r) => r.teamId === teamId);
  const identity = gameState.teamIdentities.find((i) => i.teamId === teamId);
  if (kader.length - 1 < Math.max(MINDESTKADER, identity?.playerMin ?? 0)) return null;
  const frei = kaufRahmen(gameState, teamId).abloeseFrei;
  // Voll: auch nach dem Rückspieler beim Kauf bliebe kein regulärer Platz.
  const voll = kader.length - 1 >= rosterMaxFuer(kaderPlusFuer(gameState));
  const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
  const jeId = (id: string) => gross.staerke(achsWerte(spieler.get(id)));
  const kandidaten = tauschKandidaten(gameState, teamId)
    .filter((z) => jeId(z.eintrag.playerId) < gross.schwelle)
    .sort((a, b) => b.wert - a.wert || (a.eintrag.playerId < b.eintrag.playerId ? -1 : 1));
  for (const zeile of kandidaten) {
    const angebot = vermittlerAngebotFuer(gameState, zeile.eintrag.id);
    if (!angebot) continue;
    const erloes = angebot.preisMin;
    // Lohnt nur, wenn danach ein Spitzenspieler zum Marktwert bezahlbar ist, der heute noch nicht geht.
    const budget = Math.min(frei + erloes, gross.tragbar + erloes);
    const ziel = gameState.rosters.some((r) => r.teamId !== teamId && jeId(r.playerId) >= gross.schwelle && (spieler.get(r.playerId)?.marketValue ?? 0) > 0 && (spieler.get(r.playerId)?.marketValue ?? 0) <= budget);
    if (!ziel) continue;
    if (!voll && frei >= GROSSES_ZIEL.geldKnapp * budget) return null;
    return { activePlayerId: zeile.eintrag.id, erloes };
  }
  return null;
}

/** Führt die Umschichtung aller KI-Klubs aus (Vermittler, sofort). Gibt die Zahl der Verkäufe zurück. */
export function schaffeFuersGrosseZiel(input: { saveId: string; persistence: PersistenceService }): number {
  const start = input.persistence.getSaveById(input.saveId);
  if (!start) return 0;
  // Erst alle Sparziele merken: sonst kauft ein Klub, der gleich selbst umschichtet, vorher noch einen mittleren Spieler aus dem Verkauf eines anderen.
  const sparer = start.gameState.teams.filter((t) => istKiTeam(start.gameState, t.teamId) && umschichtKandidat(start.gameState, t.teamId) != null);
  if (sparer.length === 0) return 0;
  input.persistence.saveSingleplayerState(input.saveId, merkeSparziele(start.gameState, new Set(sparer.map((t) => t.teamId))), { status: start.status });
  let verkauft = 0;
  for (const team of sparer) {
    const save = input.persistence.getSaveById(input.saveId)!;
    const wahl = umschichtKandidat(save.gameState, team.teamId);
    if (!wahl) continue;
    const gebucht = bucheVermittler(save.gameState, { teamId: team.teamId, activePlayerId: wahl.activePlayerId, quelle: "ki" });
    if (!gebucht.ok) continue;
    input.persistence.saveSingleplayerState(input.saveId, gebucht.gameState, { status: save.status });
    const ergebnis = fuehreVermittlerAuftraegeAus({ saveId: input.saveId, persistence: input.persistence, nur: [wahl.activePlayerId] });
    if (!ergebnis.some((e) => e.ergebnis === "verkauft")) continue;
    verkauft += 1;
    const danach = input.persistence.getSaveById(input.saveId)!;
    const gemerkt = merkeSparziele(danach.gameState, new Set([team.teamId]));
    const eintrag = gemerkt.seasonState.kiSparziel![team.teamId]!;
    input.persistence.saveSingleplayerState(
      input.saveId,
      { ...gemerkt, seasonState: { ...gemerkt.seasonState, kiSparziel: { ...gemerkt.seasonState.kiSparziel, [team.teamId]: { ...eintrag, verkauft: saisonNummer(gemerkt) } } } },
      { status: danach.status },
    );
  }
  return verkauft;
}
