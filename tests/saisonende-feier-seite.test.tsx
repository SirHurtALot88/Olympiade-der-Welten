/**
 * SAISONENDE-FEIER, SEITE (29.11.): gerendert, nicht am Quelltext gelesen. Prueft, dass die Feier aus dem ARCHIV zeichnet (Datensatz, kein Bild),
 * Aufsteller und Figuren nebeneinander stehen, der Rueckblick aus vorhandenen Rechenstellen kommt, das Album alle Fotos zeigt und die Seite
 * keinen zweiten Seitentitel traegt.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import SaisonendeFeier from "@/app/foundation/saisonende-feier/SaisonendeFeier";
import type { GameState, SeasonSnapshotRecord } from "@/lib/data/olyDataTypes";
import { baueErinnerungsfotos } from "@/lib/feier/erinnerungsfoto";
import type { FeierKaderSpieler, FeierTabellenZeile } from "@/lib/feier/feier-typen";
import { projiziereSaisonHistorie } from "@/lib/persistence/foundation-season-history-projection";

const FIGUREN = ["a-kalya", "abu-t", "abyssalfin", "aegirion", "akali"];
function kader(kurz: string, n: number, mit: string[] = []): FeierKaderSpieler[] {
  return Array.from({ length: n }, (_, i) => {
    const slug = mit[i] ?? `ohne-${kurz}-${i}`;
    return { playerId: `player-${String(i + 1).padStart(4, "0")}-${slug}`, name: `Spieler ${kurz}${i}`, portraitStamm: slug, pp: 40 - i * 3, einsaetze: 16 };
  });
}
const TABELLE: FeierTabellenZeile[] = [
  { teamId: "t-g1", teamCode: "G-G", teamName: "Golden Gladiators", liga: 1, rank: 1, points: 48 },
  { teamId: "t-c1", teamCode: "C-S", teamName: "Cold Steel", liga: 1, rank: 2, points: 46 },
  { teamId: "t-s1", teamCode: "S-S", teamName: "Silver Soldiers", liga: 1, rank: 3, points: 44 },
  { teamId: "t-u2", teamCode: "U-A", teamName: "Undercover Agents", liga: 2, rank: 1, points: 49 },
  { teamId: "t-r2", teamCode: "R-C", teamName: "Royal Court", liga: 2, rank: 2, points: 47 },
  { teamId: "t-d2", teamCode: "D-P", teamName: "Death Peaches", liga: 2, rank: 3, points: 45 },
];
const KADER: Record<string, FeierKaderSpieler[]> = {
  "t-g1": kader("g", 8, FIGUREN),
  "t-c1": kader("c", 7),
  "t-s1": kader("s", 7),
  "t-u2": kader("u", 7),
  "t-r2": kader("r", 7),
  "t-d2": kader("d", 8, FIGUREN),
};

function spielstand(): GameState {
  const fotos = baueErinnerungsfotos({ saison: "season-1", nr: 1, tabelle: TABELLE, kader: (id) => KADER[id] ?? [], menschlicheTeamIds: ["t-d2"] });
  const eintrag = projiziereSaisonHistorie([
    {
      seasonId: "season-1",
      seasonName: "Saison 1",
      status: "completed",
      archivedAt: "2026-11-27T00:00:00Z",
      finalStandings: TABELLE.map((z) => ({ teamId: z.teamId, teamCode: z.teamCode, teamName: z.teamName, rank: z.rank, points: z.points, startplatz: 4, rankDiff: 1, leagueTier: `liga${z.liga}`, disciplinePointsByArea: { pow: 10, spe: 11, men: 12, soc: 13 } })),
      playerPerformances: Object.entries(KADER).flatMap(([teamId, liste]) => liste.map((k) => ({ playerId: k.playerId, playerName: k.name, teamId, teamCode: teamId, appearances: 16, pps: k.pp, totalPoints: k.pp, powPoints: k.pp / 2, spePoints: 1, menPoints: 1, socPoints: 1 }))),
      erinnerungsfotos: fotos,
    } as unknown as SeasonSnapshotRecord,
  ])[0]!;
  return {
    season: { id: "season-2", name: "Saison 2", matchdayIds: ["m1"], currentMatchday: 1 },
    seasonState: {
      seasonId: "season-2",
      feierRegel: { seasonId: "season-2", regel: "an" },
      foundationSeasonHistory: [eintrag],
      standings: {},
      schedule: [],
      matchdayResults: [],
      standingsApplyLogs: [],
      teamControlSettings: { "t-d2": { teamId: "t-d2", controlMode: "manual", ownerId: "user_local" } },
    },
    matchdayState: { matchdayId: "m1", status: "open" },
    teams: TABELLE.map((z) => ({ teamId: z.teamId, shortCode: z.teamCode, name: z.teamName, cash: 12 })),
    players: [],
    rosters: [],
    disciplines: [],
  } as unknown as GameState;
}

const basis = { gameState: spielstand(), viewerTeamId: "t-d2", onOpenAlbum: () => undefined, onOpenFeier: () => undefined };

describe("Saisonende-Feier: Seite", () => {
  it("die Feier zeichnet die Siegerehrung aus dem Datensatz: Meister-Banner, Pokal, Figuren UND Aufsteller, kein zweiter Seitentitel", () => {
    const html = renderToStaticMarkup(<SaisonendeFeier {...basis} start="feier" />);
    expect(html).toContain('data-testid="saisonende-feier"');
    expect(html).toContain('data-quelle="archiv"');
    expect(html).toContain("Golden Gladiators");
    expect(html).toContain("/sprites/feier/pokal-liga1.png");
    expect(html).toContain("/sprites/feier/buehne-banner.png");
    // Figuren (a-kalya hat eine) und Aufsteller (ohne-c-0 hat keine) stehen im selben Bild.
    expect(html).toContain("/sprites/figuren/a-kalya/south.png");
    expect(html).toContain('data-aufsteller="1"');
    expect(html).toContain("/portraits/ohne-c-0.jpg");
    // Reiter und Fotowahl: zwei Siegerehrungen und das Mannschaftsfoto des Betrachters.
    expect(html).toContain("feier-wahl-foto__season-1__liga1");
    expect(html).toContain("feier-wahl-foto__season-1__liga2");
    expect(html).toContain("feier-wahl-foto__season-1__team-t-d2");
    expect(html).not.toMatch(/<h1/);
  });

  it("der Rueckblick zeigt beide Abschlusstabellen aus der Historie, Auf- und Absteiger, Auszeichnungen und das eigene Team", () => {
    const html = renderToStaticMarkup(<SaisonendeFeier {...basis} start="feier" startReiter="rueckblick" />);
    expect(html).toContain('data-ansicht="rueckblick"');
    expect(html).toContain('data-testid="rueckblick-liga-1"');
    expect(html).toContain('data-testid="rueckblick-liga-2"');
    expect(html).toContain("Abschlusstabelle Liga 2");
    expect(html).toContain("Steigen auf in Liga 1");
    expect(html).toContain("MVP der Saison");
    expect(html).toContain("Spieler c0");
    expect(html).toContain("Medaillenspiegel");
    // Das eigene Team (Death Peaches, Liga 2, Platz 3) steigt auf; das Fazit sagt es in Worten, ohne erfundenen Vorstandssatz.
    expect(html).toContain("Der Aufstieg in Liga 1 ist geschafft.");
    expect(html).toContain("Katalog folgt");
    expect(html).not.toMatch(/<h1/);
  });

  it("das Album zeigt alle Fotos der Saison, das eigene Mannschaftsfoto ist vorgewaehlt, und der gespeicherte Datensatz steht daneben", () => {
    const html = renderToStaticMarkup(<SaisonendeFeier {...basis} start="galerie" />);
    expect(html).toContain('data-ansicht="galerie"');
    expect(html).toContain("album-foto-foto__season-1__liga1");
    expect(html).toContain("album-foto-foto__season-1__liga2");
    expect(html).toContain("album-foto-foto__season-1__team-t-d2");
    expect(html).toContain("Was gespeichert ist");
    expect(html).toContain("&quot;id&quot;: &quot;foto__season-1__team-t-d2&quot;");
    expect(html).toContain("Kein Bild im Spielstand.");
    expect(html).toContain("Alte Fotos wachsen mit");
  });

  it("ohne Fotos (Feier-Regel aus, keine Saison archiviert) steht ein ehrlicher Leerzustand statt einer kaputten Buehne", () => {
    const leer = { ...spielstand(), seasonState: { ...spielstand().seasonState, foundationSeasonHistory: [] } } as GameState;
    expect(renderToStaticMarkup(<SaisonendeFeier {...basis} gameState={leer} start="feier" />)).toContain("data-leer");
    expect(renderToStaticMarkup(<SaisonendeFeier {...basis} gameState={leer} start="galerie" />)).toContain("Noch keine Erinnerungsfotos");
  });
});
