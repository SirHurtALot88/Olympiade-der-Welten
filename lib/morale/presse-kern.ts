/**
 * DIE PRESSE, KERN (28.12., Presse Schritt 1 „Er packt aus“, Menschen-Teil "presse"; docs/regeln/menschen.md).
 *
 * Zustand, Zahlen und Abkühlung der Geschichten. Bewusst ohne Ereignis-, Moral- und Versprechens-Importe: `anwenden.ts` bucht
 * hierüber die Folgen der Antworten, `zwei-ja-spielstand.ts` liest hierüber den Abzug beim Ansehen. Alle Zahlen ungemessen.
 */
import { arenaAktiv } from "@/lib/arena/arena-regel";
import { holeArenaStand } from "@/lib/arena/arena-stand";
import { fanBilanzAddiere, wendeFanGruendeAn } from "@/lib/arena/fan-modell";
import type { GameState, KaderRolle } from "@/lib/data/olyDataTypes";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";

export const PRESSE_TEIL = "presse";

export const PRESSE = {
  /** Fans in Prozent je Hitze-Stufe (einmalig, beim Höherklettern nur der Unterschied). */
  fans: [0, -0.5, -1, -2],
  /** Plätze im Ansehen (bei 40 Klubs), solange die Geschichte läuft. */
  ansehen: [0, 1, 2, 4],
  /** Kabine bei Hitze 3, einmalig. */
  kabine: -1,
  lobFans: 0.5,
  /** Höchstens so viele neue oder heißer werdende Geschichten je Spieltag über alle Klubs. */
  jeSpieltag: 3,
  /** Ein Lob nur bei jedem dritten passenden gehaltenen Wort. */
  lobJedes: 3,
} as const;

export type PresseGrund = "einsaetze" | "gehalt" | "wort" | "liste";

/** Was der Bote zu einer Geschichte drucken kann: an welchem Spieltag, wie heiß, um wen und warum. */
/** Der belegte Kern eines Vorwurfs (`presse-fakt.ts`). Ohne ihn gibt es keine Geschichte. */
/** Fassung der Sätze (`w`, beim Aufnehmen vergeben) und die echte Lage dahinter. */
type PresseLage = { w?: number; wunsch?: true; vertragEnde?: true; winter?: true };
export type PresseFakt = PresseLage & (
  | { k: "einsaetze"; nach: number; e: number; v: string; ve: number; rang: number; rolle?: KaderRolle }
  | { k: "gehalt"; nach: number; v: string; mehr: number; rang: number; vergleichRang: number; punkteRang?: number }
  | { k: "wort-einsaetze"; seit: number; bis: number; soll: number; ist: number; rolle?: KaderRolle; gehalten?: true }
  | { k: "wort-vertrag"; seit: number; bis: number; gehalten?: true }
  | { k: "wort-bau"; seit: number; bis: number; stufe: number; gehalten?: true }
  | { k: "liste"; nach: number });

export type PresseBlatt = { t: number; art: "neu" | "mehr" | "lauter" | "lob"; h: number; p: string; g: PresseGrund; f?: PresseFakt };

export type PresseGeschichte = {
  teamId: string;
  seasonId: string;
  /** Wer zuerst geredet hat. */
  playerId: string;
  /** Spieltag, an dem sie aufkam (1-basiert). */
  spieltag: number;
  /** 1 bis 3; 0 = vorbei, nur noch der Rest beim Ansehen. */
  hitze: number;
  /** Höchste erreichte Stufe (für Fans und die Hälfte zurück). */
  max: number;
  /** Plätze Ansehen, die nach dem Ende noch nachwirken. */
  rest: number;
  grund: PresseGrund;
  antwort?: "klaeren" | "ruecken" | "dagegen" | "schweigen";
  /** Kabine bei Hitze 3 schon gebucht. */
  kabine?: true;
  blatt: PresseBlatt[];
};

export type PresseWirkung = "geklaert" | "ruhiger" | "rueckhalt" | "ruhe" | "heisser" | "schweigen";

export const presseAktiv = (gameState: GameState, matchdayId?: string | null) => menschenTeilAktiv(gameState, PRESSE_TEIL, matchdayId);

export function presseGeschichten(gameState: GameState): PresseGeschichte[] {
  const saison = gameState.seasonState.seasonId;
  return (gameState.seasonState.presse ?? []).filter((s) => s.seasonId === saison);
}

/** Die laufende Geschichte eines Klubs (noch heiß), sonst `null`. */
export function laufende(gameState: GameState, teamId: string): PresseGeschichte | null {
  return presseGeschichten(gameState).filter((s) => s.teamId === teamId && s.hitze > 0).at(-1) ?? null;
}

export function mitGeschichten(gameState: GameState, geschichten: PresseGeschichte[]): GameState {
  return { ...gameState, seasonState: { ...gameState.seasonState, presse: geschichten } };
}

export function ersetze(gameState: GameState, alt: PresseGeschichte, neu: PresseGeschichte): GameState {
  return mitGeschichten(gameState, presseGeschichten(gameState).map((s) => (s === alt ? neu : s)));
}

/** Fans um `prozent` (nur mit aktiver Arena), als eigene Zeile in der Fan-Bilanz. */
export function bucheFans(gameState: GameState, teamId: string, prozent: number): GameState {
  if (!prozent || !arenaAktiv(gameState)) return gameState;
  const arena = holeArenaStand(gameState, teamId);
  const w = wendeFanGruendeAn(arena.fanbasis, arena.fanStart ?? arena.fanbasis, [{ id: "presse", label: "Schlagzeilen", delta: (arena.fanbasis * prozent) / 100 }]);
  return {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      arena: { ...gameState.seasonState.arena, [teamId]: { ...arena, fanbasis: Math.round(w.fanbasis), fanBilanz: fanBilanzAddiere(arena.fanBilanz, w.gruende) } },
    },
  };
}

/** Auf `hitze` setzen: Fans nur für den Schritt über die bisher höchste Stufe hinaus. */
export function erhitze(gameState: GameState, s: PresseGeschichte, hitze: number): { gameState: GameState; geschichte: PresseGeschichte } {
  const neu = Math.min(3, Math.max(0, hitze));
  const max = Math.max(s.max, neu);
  const stand = max > s.max ? bucheFans(gameState, s.teamId, PRESSE.fans[max]! - PRESSE.fans[s.max]!) : gameState;
  return { gameState: stand, geschichte: { ...s, hitze: neu, max, ...(neu > 0 ? { rest: 0 } : {}) } };
}

/** Kühlen auf `hitze` 0 lässt den Abzug beim Ansehen als Rest stehen. */
export function kuehle(s: PresseGeschichte, hitze: number): PresseGeschichte {
  const neu = Math.max(0, hitze);
  return { ...s, hitze: neu, ...(neu === 0 && s.hitze > 0 ? { rest: PRESSE.ansehen[s.hitze]! } : {}) };
}

/** Antwort auf den Brief. Ohne laufende Geschichte passiert nichts. */
export function antworteAufPresse(gameState: GameState, teamId: string, wirkung: PresseWirkung): GameState {
  const s = laufende(gameState, teamId);
  if (!s) return gameState;
  let stand = gameState;
  let neu: PresseGeschichte = s;
  switch (wirkung) {
    case "geklaert":
      stand = bucheFans(stand, teamId, -PRESSE.fans[s.max]! / 2);
      neu = { ...kuehle(s, 0), antwort: "klaeren" };
      break;
    case "ruhiger":
      neu = { ...kuehle(s, s.hitze - 1), antwort: "klaeren" };
      break;
    case "rueckhalt":
      stand = bucheFans(stand, teamId, PRESSE.lobFans);
      neu = { ...kuehle(s, 0), antwort: "ruecken" };
      break;
    case "ruhe":
      neu = { ...kuehle(s, 0), antwort: "dagegen" };
      break;
    case "heisser": {
      const h = erhitze(stand, s, s.hitze + 1);
      stand = bucheFans(h.gameState, teamId, -0.5);
      neu = { ...h.geschichte, antwort: "dagegen" };
      break;
    }
    case "schweigen":
      neu = { ...s, antwort: "schweigen" };
      break;
  }
  return mitGeschichten(stand, presseGeschichten(stand).map((x) => (x.teamId === teamId && x.seasonId === s.seasonId && x.spieltag === s.spieltag && x.playerId === s.playerId ? neu : x)));
}

/** Plätze, um die das Ansehen dieses Klubs gerade gedrückt ist. Beim LESEN abgezogen, nie in einen gemerkten Index. */
export function presseAnsehenPlaetze(gameState: GameState, teamId: string): number {
  if (!gameState.seasonState.presse?.length || !presseAktiv(gameState)) return 0;
  return presseGeschichten(gameState)
    .filter((s) => s.teamId === teamId)
    .reduce((m, s) => Math.max(m, s.hitze > 0 ? PRESSE.ansehen[s.hitze]! : s.rest), 0);
}

/** Wie das Duell eines Klubs an diesem Spieltag ausging (Tagespunkte wie in der Spieltagswertung); `null` ohne Wertung. */
export function duellAusgang(gameState: GameState, teamId: string, matchdayId: string): "sieg" | "remis" | "niederlage" | null {
  const paarung = (gameState.seasonState.schedule ?? []).find((f) => f.matchdayId === matchdayId && (f.homeTeamId === teamId || f.awayTeamId === teamId));
  const gegner = paarung ? (paarung.homeTeamId === teamId ? paarung.awayTeamId : paarung.homeTeamId) : null;
  if (!gegner) return null;
  const saison = gameState.seasonState.seasonId;
  const wertungen = new Set(
    (gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === saison && r.matchdayId === matchdayId && r.status === "preview_applied").map((r) => r.id),
  );
  let eigen: number | null = null;
  let fremd: number | null = null;
  for (const z of gameState.seasonState.disciplineResults ?? []) {
    if (!wertungen.has(z.matchdayResultId)) continue;
    if (z.teamId === teamId) eigen = (eigen ?? 0) + (z.teamPoints ?? 0);
    else if (z.teamId === gegner) fremd = (fremd ?? 0) + (z.teamPoints ?? 0);
  }
  if (eigen == null || fremd == null) return null;
  return eigen > fremd ? "sieg" : eigen < fremd ? "niederlage" : "remis";
}

/** Abkühlen nach dem gewerteten Spieltag: 1 Stufe, nach Sieg 2; wer auf Schweigen verliert, steht als Aufmacher im Blatt. */
export function kuehleAlle(gameState: GameState, input: { matchdayId: string; gewertet: number }): GameState {
  let stand = gameState;
  const vorher = presseGeschichten(stand);
  if (!vorher.length) return stand;
  const neu: PresseGeschichte[] = [];
  for (const s of vorher) {
    if (s.hitze === 0) {
      const rest = s.rest / 2;
      neu.push({ ...s, rest: rest < 0.5 ? 0 : rest });
      continue;
    }
    if (s.spieltag >= input.gewertet) {
      neu.push(s);
      continue;
    }
    const ausgang = duellAusgang(stand, s.teamId, input.matchdayId);
    const still = !s.antwort || s.antwort === "schweigen";
    if (still && ausgang === "niederlage" && input.gewertet === s.spieltag + 1) {
      const h = erhitze(stand, s, 3);
      stand = h.gameState;
      neu.push({ ...h.geschichte, blatt: [...s.blatt, { t: input.gewertet, art: "lauter", h: 3, p: s.playerId, g: s.grund, f: s.blatt.findLast((b) => b.p === s.playerId && b.f)?.f }] });
    } else neu.push(kuehle(s, s.hitze - (ausgang === "sieg" ? 2 : 1)));
  }
  return mitGeschichten(stand, neu);
}
