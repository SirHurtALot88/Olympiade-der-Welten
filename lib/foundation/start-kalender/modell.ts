/**
 * STARTSEITE MIT KALENDER (27.12., P8): was in den Wochenzellen und in der Wochen-Auskunft steht. Rein, ohne Bildschirm.
 * Nichts wird erfunden: Gegner aus dem Spielplan, Punkte aus dem Verlauf, Derby aus derselben Funktion, die es bucht.
 * Nichts verrät ein Karriereende; bei Verträgen steht nur, dass sie auslaufen.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { derbyGegnerAm } from "@/lib/rivalries/derby";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import { getSeasonDisciplineScheduleEntry } from "@/lib/season/season-discipline-schedule";
import type { KalenderWoche, Saisonkalender } from "@/lib/season/saison-kalender";
import type { SaisonVerlauf } from "@/lib/season/saisonstand-modern-logik";

export type KalenderTeam = { name: string; logoUrl: string | null; logoInitials: string };

export type KalenderBlock = "preseason" | "hinrunde" | "winter" | "rueckrunde" | "postseason";

export type KalenderZelle = {
  nr: number;
  block: KalenderBlock;
  spieltag: number | null;
  /** Nur Spieltag-Wochen mit Paarung. */
  gegner: (KalenderTeam & { teamId: string }) | null;
  heim: boolean | null;
  /** Eigene Tagespunkte eines gewerteten Spieltags. */
  punkte: number | null;
  stand: "vorbei" | "jetzt" | "kommt";
  derby: boolean;
  /** Ausrufezeichen: hier wartet etwas Besonderes (Derby, auslaufende Verträge). */
  hinweis: boolean;
  /** Die Auskunft unter dem Kalender. */
  titel: string;
  auskunft: string[];
};

export type StartKalenderModell = {
  zellen: KalenderZelle[];
  aktuellNr: number;
  wochenGesamt: number;
  /** „Noch 8 Spieltage, dann der große Abend“. */
  countdown: string;
};

const PAUSEN_WORT: Record<"preseason" | "winterpause" | "postseason", [string, string, string]> = {
  preseason: ["Vorstand und Sponsor", "Transfermarkt", "Training, Gebäude und Kapitän"],
  winterpause: ["Verträge und Angebote", "Verträge und Angebote", "Verträge und Angebote"],
  postseason: ["Auf- und Abstieg", "Der große Abend", "Verträge und Transfers"],
};
const PHASE_NAME = { preseason: "Preseason", winterpause: "Winterpause", postseason: "Postseason" } as const;

const aufzaehlen = (namen: string[]) => (namen.length <= 1 ? (namen[0] ?? "") : `${namen.slice(0, -1).join(", ")} und ${namen.at(-1)}`);

/** Eigene Verträge, die mit dieser Saison auslaufen. */
export function auslaufendeVertraege(gameState: GameState, teamId: string): string[] {
  const namen = new Map(gameState.players.map((p) => [p.id, p.name] as const));
  return gameState.rosters
    .filter((r) => r.teamId === teamId && (r.contractLength ?? 0) <= 1 && r.inSaisonVerlaengerung?.seasonId !== gameState.season.id)
    .map((r) => namen.get(r.playerId) ?? "")
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, "de"));
}

function blockVon(woche: KalenderWoche, winterNr: number | null): KalenderBlock {
  if (woche.art === "preseason") return "preseason";
  if (woche.art === "winterpause") return "winter";
  if (woche.art === "postseason") return "postseason";
  return winterNr != null && woche.nr > winterNr ? "rueckrunde" : "hinrunde";
}

export function baueStartKalender(input: {
  gameState: GameState;
  teamId: string;
  kalender: Saisonkalender;
  verlauf?: SaisonVerlauf | null;
  teamFuer: (teamId: string) => KalenderTeam;
}): StartKalenderModell {
  const { gameState, teamId, kalender } = input;
  const derbyAn = menschenTeilAktiv(gameState, "derby");
  const winterNr = kalender.wochen.find((w) => w.art === "winterpause")?.nr ?? null;
  const gewertet = new Set(
    (gameState.seasonState.matchdayResults ?? [])
      .filter((r) => r.seasonId === gameState.season.id && r.status === "preview_applied")
      .map((r) => r.matchdayId),
  );
  const disziplinName = (id: string) => gameState.disciplines.find((d) => d.id === id)?.name ?? id;
  const enden = auslaufendeVertraege(gameState, teamId);

  const zellen = kalender.wochen.map((woche): KalenderZelle => {
    const stand = woche.nr < kalender.aktuell.nr ? "vorbei" : woche.nr === kalender.aktuell.nr ? "jetzt" : "kommt";
    const basis = { nr: woche.nr, block: blockVon(woche, winterNr), spieltag: woche.spieltag, stand } as const;

    if (woche.art !== "spieltag" || !woche.matchdayId) {
      const art = woche.art as "preseason" | "winterpause" | "postseason";
      const auskunft = [PAUSEN_WORT[art][woche.imBlock - 1] ?? ""].filter(Boolean);
      const vertragsWoche = art === "postseason" && woche.imBlock === 3 && enden.length > 0;
      if (vertragsWoche) {
        auskunft.push(
          `${enden.length === 1 ? "Ein Vertrag endet" : `${enden.length} Verträge enden`}: ${aufzaehlen(enden.slice(0, 4))}${enden.length > 4 ? ` und ${enden.length - 4} weitere` : ""}`,
        );
      }
      return {
        ...basis,
        gegner: null,
        heim: null,
        punkte: null,
        derby: false,
        hinweis: vertragsWoche && stand === "kommt",
        titel: `${PHASE_NAME[art]}, Woche ${woche.imBlock}`,
        auskunft,
      };
    }

    const paarung = (gameState.seasonState.schedule ?? []).find(
      (f) => f.matchdayId === woche.matchdayId && (f.homeTeamId === teamId || f.awayTeamId === teamId),
    );
    const heim = paarung ? paarung.homeTeamId === teamId : null;
    const gegnerId = paarung ? (heim ? paarung.awayTeamId : paarung.homeTeamId) : null;
    const gegner = gegnerId ? { teamId: gegnerId, ...input.teamFuer(gegnerId) } : null;
    const gespielt = gewertet.has(woche.matchdayId);
    const punkte = gespielt ? (input.verlauf?.byTeamId[teamId]?.[woche.spieltag! - 1]?.tagespunkte ?? null) : null;
    const derby = derbyAn && derbyGegnerAm(gameState, teamId, woche.matchdayId) != null;
    const plan = getSeasonDisciplineScheduleEntry(gameState, woche.matchdayId);
    const disziplinen = [plan?.discipline1?.disciplineId, plan?.discipline2?.disciplineId].filter((x): x is string => Boolean(x)).map(disziplinName);

    const auskunft: string[] = [];
    if (gegner) auskunft.push(`${heim ? "Heim" : "Auswärts"} gegen ${gegner.name}`);
    if (disziplinen.length > 0) auskunft.push(aufzaehlen(disziplinen));
    if (derby) auskunft.push("Derby");
    if (punkte != null) auskunft.push(`${punkte.toLocaleString("de-DE", { maximumFractionDigits: 1 })} Punkte geholt`);

    return { ...basis, gegner, heim, punkte, derby, hinweis: derby && stand !== "vorbei", titel: `Spieltag ${woche.spieltag}`, auskunft };
  });

  const offeneSpieltage = kalender.wochen.filter((w) => w.art === "spieltag" && w.matchdayId && !gewertet.has(w.matchdayId) && w.nr >= kalender.aktuell.nr).length;
  const countdown =
    offeneSpieltage > 0
      ? `Noch ${offeneSpieltage} ${offeneSpieltage === 1 ? "Spieltag" : "Spieltage"}, dann der große Abend`
      : "Die Spieltage sind gespielt";

  return { zellen, aktuellNr: kalender.aktuell.nr, wochenGesamt: kalender.wochen.length, countdown };
}
