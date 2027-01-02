/**
 * POSTFACH-MELDUNGEN zum Klubgespräch (KM5, Stempel `klubGespraech`, `docs/regeln/klub-gespraech.md`): Anrufe, gemeldete Gebote
 * beim Vorkaufsrecht und gebrochenes Wort. Abgeleitet aus `seasonState.klubHandel`, alles Info, hält nie einen Spieltag auf.
 */
import type { GameInboxItem, GameState, Team } from "@/lib/data/olyDataTypes";
import { anrufHindernis } from "@/lib/klub/klub-gespraech";
import { spieleDerSaison } from "@/lib/klub/klub-spiel";
import { geldText, gespraechsWoche, klubHandelVon, laufendeAbmachungen, offeneAnrufe, saisonNr, spielerName, teamName } from "@/lib/klub/klub-handel-lesen";
import { klubGespraechAktivFuer } from "@/lib/resolve/klub-gespraech";

type Eingabe = { saveId: string; gameState: GameState; team: Team; createdAt: string };

export function buildKlubGespraechMeldungen(input: Eingabe): GameInboxItem[] {
  const { gameState, team } = input;
  if (!klubGespraechAktivFuer(gameState)) return [];
  const basis = (itemId: string, title: string, description: string, gegen?: string): GameInboxItem => ({
    itemId: `klubgespraech:${input.saveId}:${itemId}`,
    saveId: input.saveId,
    seasonId: gameState.season.id,
    matchday: gameState.matchdayState.matchdayId,
    teamId: team.teamId,
    category: "transfer",
    severity: "info",
    title,
    description,
    ctaLabel: "Zur Klub-Akte",
    targetView: "klubAkte",
    targetParams: { team: team.teamId, ...(gegen ? { gegen } : {}) },
    status: "open",
    createdAt: input.createdAt,
    source: "klubgespraech",
  });
  // Zu einem Angebot, das man gerade nicht annehmen kann, ruft das Postfach nicht.
  const items = offeneAnrufe(gameState, team.teamId).filter((a) => !anrufHindernis(gameState, team.teamId, a)).map((a) => basis(a.id, `${teamName(gameState, a.vonTeamId)} rufen an`, a.satz, a.vonTeamId));
  const woche = gespraechsWoche(gameState);
  for (const recht of laufendeAbmachungen(gameState, team.teamId)) {
    if (recht.art !== "vorkaufsrecht" || recht.nehmerTeamId !== team.teamId) continue;
    for (const [angebotId, gemeldet] of Object.entries(recht.gemeldet ?? {})) {
      if (gemeldet !== woche) continue;
      const name = spielerName(gameState, recht.playerId);
      items.push(basis(`vorkauf:${recht.id}:${angebotId}`, `Vorkaufsrecht: jemand bietet für ${name}`, `${teamName(gameState, recht.geberTeamId)} haben ein Gebot für ${name}. Diese Woche kannst du mitbieten.`));
    }
  }
  // Schützenhilfe: wer sein Wort gibt, soll es am Spieltag nicht vergessen.
  for (const a of laufendeAbmachungen(gameState, team.teamId)) {
    if (a.art !== "schuetzenhilfe" || a.geberTeamId !== team.teamId || a.matchdayId !== gameState.matchdayState.matchdayId) continue;
    items.push({ ...basis(`schuetzenhilfe:${a.id}`, `Schützenhilfe heute: ${teamName(gameState, a.rivaleTeamId ?? "")}`, `Du hast ${teamName(gameState, a.nehmerTeamId)} versprochen, deine beste freie Formkarte gegen ${teamName(gameState, a.rivaleTeamId ?? "")} zu legen. Sonst ist dein Wort gebrochen.`, a.nehmerTeamId), severity: "warning" });
  }
  klubHandelVon(gameState).wortbruch.forEach((w, i) => {
    if (w.seasonNr !== saisonNr(gameState) || (w.beiTeamId !== team.teamId && w.teamId !== team.teamId)) return;
    items.push(basis(`bruch:${w.seasonNr}:${i}`, w.teamId === team.teamId ? "Du hast dein Wort gebrochen" : `${teamName(gameState, w.teamId)} haben ihr Wort gebrochen`, w.satz));
  });
  // Das Ergebnis des Freundschaftsspiels, einmal und in einer Zeile.
  for (const s of spieleDerSaison(gameState)) {
    if (s.status !== "gespielt" || (s.a !== team.teamId && s.b !== team.teamId)) continue;
    const gegner = teamName(gameState, s.a === team.teamId ? s.b : s.a);
    const ergebnis = s.siegerTeamId == null ? "Unentschieden" : s.siegerTeamId === team.teamId ? "Gewonnen" : "Verloren";
    items.push(basis(`spiel:${s.id}`, `Freundschaftsspiel gegen ${gegner}: ${ergebnis}`, `Die zweite Reihe hat gespielt. ${geldText(s.einnahmeJeKlub ?? 0)} Eintrittsgeld sind auf dem Konto, wer dabei war, geht müder in die Saison.`));
  }
  return items;
}
