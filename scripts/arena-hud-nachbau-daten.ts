// NACHBAU DER SPIELTAGS-ARENA FUER DAS HUD (28.11., docs/design/arena-hud-bau-28-11.md, Abschnitt „Pruefweg“).
// Die echte App liess sich hier nicht aufnehmen (Dev-Server: Speicher beim Uebersetzen von /api/matchday/arena-base, dazu
// ein Webpack-Cache, der die Platte fuellte; der Live-Spieltag ist ausserdem noch nicht startklar). Dieses Skript zieht aus
// einer SQLite-KOPIE alles, was Host und HUD lesen, als JSON: Spielstand (schlank), Kader, Aufstellung, Saat, Kulisse und
// Format GENAU wie der zaehlende Lauf (`bereiteFixturesVor`), dazu den HUD-Kontext aus der gespeicherten Spieltags-Vorschau.
// Aufruf: OLY_APP_SQLITE_PATH=/tmp/abb/hud.sqlite npx tsx scripts/arena-hud-nachbau-daten.ts <saveId> <matchdayId> <teamId> <disziplin,...> <ausgabe.json>
import fs from "node:fs/promises";

import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { bereiteFixturesVor } from "@/lib/battle/arena-headless-runner";
import { buildArenaMatchSeed } from "@/lib/battle/arena-seed";
import { baueArenaHudKontext } from "@/lib/foundation/battle-arena/arena-hud-kontext";
import type { LegacyMatchdayResolvePreview } from "@/lib/resolve/legacy-matchday-resolve-types";

async function main() {
  const [saveId, matchdayId, teamId, disziplinen, ausgabe] = process.argv.slice(2);
  if (!saveId || !matchdayId || !teamId || !disziplinen || !ausgabe) throw new Error("Aufruf: <saveId> <matchdayId> <teamId> <disziplin,...> <ausgabe.json>");
  const persistence = createPersistenceService();
  const save = persistence.getSaveById(saveId);
  if (!save) throw new Error(`Spielstand ${saveId} fehlt`);
  const voll = save.gameState;
  const nummer = Number(matchdayId.match(/matchday-(\d+)$/)?.[1] ?? voll.season.currentMatchday);
  const gs = { ...voll, matchdayState: { ...voll.matchdayState, matchdayId }, season: { ...voll.season, currentMatchday: nummer } };
  const fixture = gs.seasonState.schedule.find((f) => f.matchdayId === matchdayId && (f.homeTeamId === teamId || f.awayTeamId === teamId));
  if (!fixture) throw new Error("Keine Paarung des Teams an diesem Spieltag");
  const snaps = (gs.seasonState as unknown as { matchdayResolveSnapshots?: Array<{ matchdayId: string; payload?: { preview?: LegacyMatchdayResolvePreview } }> }).matchdayResolveSnapshots ?? [];
  const preview = snaps.find((s) => s.matchdayId === matchdayId)?.payload?.preview ?? null;
  const reihe = gs.seasonState.disciplineSchedule.find((r) => r.matchdayId === matchdayId);
  const spiele: Record<string, unknown> = {};
  for (const disc of disziplinen.split(",")) {
    const seed = buildArenaMatchSeed({ saveId, seasonId: gs.season.id, matchdayId, disciplineId: disc, homeTeamId: fixture.homeTeamId, awayTeamId: fixture.awayTeamId });
    const [vorbereitet] = bereiteFixturesVor(gs, [{ ...fixture, seed } as never], undefined, disc);
    const nr = reihe?.discipline1?.disciplineId === disc ? 1 : reihe?.discipline2?.disciplineId === disc ? 2 : 1;
    const danachId = nr === 1 ? reihe?.discipline2?.disciplineId ?? null : null;
    const davorId = nr === 2 ? reihe?.discipline1?.disciplineId ?? null : null;
    const name = (id: string | null | undefined) => gs.disciplines.find((d) => d.id === id)?.name ?? id ?? null;
    // Der Spielstand steht NACH diesem Spieltag: fuer die Live-Tabelle die Punkte dieser Disziplin wieder abziehen
    // (Tabelle vor der Disziplin, wie sie die Arena beim Zuschauen sieht).
    const punkteDieser = new Map<string, number>();
    for (const z of preview?.disciplinePreviews.find((d) => d.disciplineId === disc)?.teamResults ?? []) {
      if (typeof z.teamPoints === "number") punkteDieser.set(z.teamId, z.teamPoints);
    }
    const standVorher = Object.fromEntries(
      Object.entries(gs.seasonState.standings ?? {}).map(([id, r]) => [id, { ...r, points: (r?.points ?? 0) - (punkteDieser.get(id) ?? 0) }]),
    );
    const gsVorher = { ...gs, seasonState: { ...gs.seasonState, standings: standVorher } };
    spiele[disc] = {
      kader: vorbereitet,
      name: name(disc),
      kontext: baueArenaHudKontext({
        gameState: gsVorher,
        preview: preview?.disciplinePreviews.some((d) => d.disciplineId === disc) ? preview : null,
        matchdayId,
        disciplineId: disc,
        heimTeamId: fixture.homeTeamId,
        gastTeamId: fixture.awayTeamId,
        disziplinNr: nr,
        disziplinAnzahl: 2,
        danachName: danachId ? name(danachId) : null,
        davorId,
        davorName: davorId ? name(davorId) : null,
        bereitsGewertet: false,
      }),
    };
  }
  // Der Nachbau spielt auf dem Spielstand NACH dem Spieltag (Form, Moral, Aufstellung haben sich seitdem bewegt) -- sein Spiel
  // ist also nicht das gebuchte. Die gebuchten Spieler-PP und das gebuchte eigene Ergebnis passen dann nicht zum gezeigten
  // Lauf und bleiben weg (in der App ist der gezeigte Lauf der gebuchte, dort stehen sie am Ende da).
  for (const sp of Object.values(spiele) as Array<{ kontext: { gebuchtePp: Record<string, number>; paarungen: Array<{ eigenes: boolean; ergebnis: unknown; teamPunkte: unknown }> } }>) {
    sp.kontext.gebuchtePp = {};
    for (const pa of sp.kontext.paarungen) if (pa.eigenes) { pa.ergebnis = null; pa.teamPunkte = null; }
  }
  // Schlanker Spielstand: nur, was Host und HUD lesen.
  const ss = gs.seasonState as unknown as Record<string, unknown>;
  const schlank = {
    season: gs.season,
    matchdayState: gs.matchdayState,
    scenarioMeta: gs.scenarioMeta,
    disciplines: gs.disciplines,
    teams: gs.teams,
    rosters: gs.rosters,
    playerPotential: (gs as unknown as { playerPotential?: unknown }).playerPotential ?? [],
    players: gs.players.map((p) => ({ id: p.id, name: p.name, disciplineRatings: p.disciplineRatings, portraitUrl: (p as { portraitUrl?: string }).portraitUrl ?? null })),
    seasonState: Object.fromEntries(
      ["schedule", "standings", "disciplineSchedule", "wertungsSkalen", "wertungsModi", "scoutIntelByTeamId", "teamControlSettings", "hockeyTorwart", "basketballPuste", "breakingFormat", "climbingFormat", "battlefieldFormat", "einMass"].map((k) => [k, ss[k] ?? null]),
    ),
  };
  await fs.writeFile(ausgabe, JSON.stringify({ saveId, matchdayId, teamId, heimTeamId: fixture.homeTeamId, gastTeamId: fixture.awayTeamId, gameState: schlank, spiele }));
  console.log(`[nachbau] ${ausgabe}: ${Object.keys(spiele).join(", ")} · ${fixture.homeTeamId} gegen ${fixture.awayTeamId} · Vorschau ${preview ? "ja" : "nein"}`);
}

void main();
