/**
 * POSTFACH DER KABINE (07.12., Regel "profil"): Meldungen rund um die Binde eines menschlichen Teams. Abgeleitet aus dem Spielstand (wie
 * alle Postfach-Eintraege), keine eigene Ablage. Texte geschlechtsrichtig (`kapitaens-sprache.ts`).
 */
import type { GameInboxItem, GameState } from "@/lib/data/olyDataTypes";
import { anzahlGebuchterSpieltage, gespeicherterKapitaen, KAPITAEN_AUTO_QUELLE, kapitaensBindeFuer, kapitaensAufrichten } from "@/lib/morale/kapitaens-binde";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { KAPITAENS_ROLLEN_NAME } from "@/lib/morale/kapitaens-profil-rechner";
import { autoErnanntText, kapitaensIstText, vertretungSatz } from "@/lib/morale/kapitaens-sprache";

type Entwurf = Omit<GameInboxItem, "status" | "targetView"> & { status: GameInboxItem["status"]; targetView: "teams" };

const de1 = (x: number) => (x > 0 ? "+" : x < 0 ? "−" : "±") + Math.abs(x).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function kapitaensPostfach(input: { gameState: GameState; saveId: string; teamId: string; shortCode: string; aktiv: boolean; createdAt: string }): Entwurf[] {
  const { gameState, saveId, teamId, shortCode, createdAt } = input;
  const binde = kapitaensBindeFuer(gameState, teamId);
  if (!binde) return [];
  const seasonId = gameState.season.id;
  const record = gespeicherterKapitaen(gameState, teamId);
  const gebucht = anzahlGebuchterSpieltage(gameState);
  const basis = { saveId, seasonId, teamId, createdAt, targetView: "teams" as const, targetParams: { team: teamId, panel: "captain-picker" } };
  const kap = binde.kapitaen;
  const items: Entwurf[] = [];
  const auto = !record || record.source === KAPITAEN_AUTO_QUELLE;
  const vizeText = binde.vize ? `, Vize ${binde.vize.name}` : "";
  // Delegiert (Bereich „Kapitän und Vize“ bei der KI): kein Auftrag an den Menschen, nur die Meldung, wen die KI ernannt hat.
  const delegiert = isBereichDelegiert(gameState.seasonState.teamControlSettings?.[teamId], "kapitaen");
  // Der Kapitän hat den Klub verlassen (25.12.): Aufgabe zur Neuwahl, außer die KI ist zuständig.
  const weg = record && !delegiert && !gameState.rosters.some((r) => r.teamId === teamId && r.playerId === record.playerId);
  if (weg) {
    items.push({
      ...basis,
      itemId: `captain_missing:${saveId}:${seasonId}:${teamId}`,
      category: "task",
      severity: input.aktiv ? "warning" : "info",
      status: "open",
      title: "Kapitän neu wählen",
      description: `${shortCode}: ${record.playerName} hat den Klub verlassen. Wähle einen neuen Kapitän.`,
      ctaLabel: "Kapitän wählen",
      source: "team_captain_missing",
    });
  } else if (auto && gebucht === 0 && delegiert) {
    items.push({
      ...basis,
      itemId: `captain_missing:${saveId}:${seasonId}:${teamId}`,
      category: "news",
      severity: "info",
      status: "done",
      title: "Kapitän von der KI ernannt",
      description: `${shortCode}: ${kapitaensIstText(kap)}${vizeText} (Kapitän und Vize delegiert). Ändern geht jederzeit vor dem ersten Spieltag.`,
      ctaLabel: "Profil ansehen",
      source: "team_captain_auto",
    });
  } else if (auto && gebucht === 0) {
    items.push({
      ...basis,
      itemId: `captain_missing:${saveId}:${seasonId}:${teamId}`,
      category: "task",
      severity: input.aktiv ? "warning" : "info",
      status: "open",
      title: "Kapitän bestätigen",
      description: `${shortCode}: Vorschlag ${kap.name} (${KAPITAENS_ROLLEN_NAME[binde.traegerProfil.rolle]}, Summe ${de1(binde.profil.summe)}${vizeText}). Ohne Wahl wird der Vorschlag am ersten Spieltag ernannt.`,
      ctaLabel: "Kapitän wählen",
      source: "team_captain_missing",
    });
  } else if (auto) {
    items.push({
      ...basis,
      itemId: `captain_auto:${saveId}:${seasonId}:${teamId}`,
      category: "news",
      severity: "info",
      status: "open",
      title: "Kapitän automatisch ernannt",
      description: `${shortCode}: ${autoErnanntText(kap)}${vizeText}. Ein Wechsel mitten in der Saison ist einmal möglich und kostet den Kader 3 Moral.`,
      ctaLabel: "Profil ansehen",
      source: "team_captain_auto",
    });
  } else {
    items.push({
      ...basis,
      itemId: `captain_missing:${saveId}:${seasonId}:${teamId}`,
      category: "task",
      severity: "info",
      status: "done",
      title: "Kapitän ernannt",
      description: `${shortCode}: ${kapitaensIstText(kap)}${vizeText}.`,
      ctaLabel: "Kapitän wählen",
      source: "team_captain_missing",
    });
  }
  if (binde.vertretung && binde.vize) {
    const weg = !gameState.rosters.some((r) => r.teamId === teamId && r.playerId === kap.id);
    items.push({
      ...basis,
      itemId: `captain_vertretung:${saveId}:${seasonId}:${teamId}:${binde.matchdayId ?? ""}`,
      category: "news",
      severity: "info",
      status: "open",
      title: "Vize trägt die Binde",
      description: `${shortCode}: ${vertretungSatz(binde.traeger, kap, weg ? "weg" : "verletzt")}`,
      ctaLabel: "Kachel ansehen",
      source: "team_captain_vertretung",
    });
  }
  const auf = kapitaensAufrichten(gameState, teamId);
  if (auf) {
    items.push({
      ...basis,
      itemId: `captain_aufrichten:${saveId}:${seasonId}:${teamId}:${auf.matchdayId}`,
      category: "news",
      severity: "info",
      status: "open",
      title: auf.wert > 0 ? "Ansprache nach der Niederlage" : "Kabine hängt nach der Niederlage",
      description: `${shortCode}: Aufrichten ${de1(auf.wert)} Moral für den ganzen Kader (${binde.traeger.name}).`,
      ctaLabel: "Kachel ansehen",
      source: "team_captain_aufrichten",
    });
  }
  if (record?.wechsel) {
    items.push({
      ...basis,
      itemId: `captain_wechsel:${saveId}:${seasonId}:${teamId}`,
      category: "news",
      severity: "info",
      status: "open",
      title: "Kapitänswechsel",
      description: `${shortCode}: ${record.wechsel.vonPlayerName} gibt die Binde an ${kap.name} ab. Unruhe: Kader −3 Moral für zwei Spieltage; ${kap.name} wirkt am ersten Spieltag halb. Der Wechsel dieser Saison ist verbraucht.`,
      ctaLabel: "Kachel ansehen",
      source: "team_captain_wechsel",
    });
  }
  return items;
}
