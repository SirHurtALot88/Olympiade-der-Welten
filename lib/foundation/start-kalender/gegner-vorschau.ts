/**
 * GEGNERVORSCHAU auf der Startseite (27.12.; Chris: „Nächster Spieltag ist gegen die. Das ist das Team, das ist der Star. Da musst du
 * aufpassen.“). Rein, ohne Bildschirm, nur Anzeige.
 *
 * Keine zweite Rechnung: Namen und Spannen kommen aus `schaetzeGegnerAufstellung` (dieselbe Schätzung wie auf der Taktik-Seite,
 * also nur das, was das eigene Scouting hergibt), die Ränge aus `berechneDisziRang` (dieselben wie im Kopf der Einsatzliste).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { slotsJeEinsatz } from "@/lib/foundation/siegpunkte-je-einsatz";
import type { SpieltagsKarte } from "@/lib/foundation/startseite-modern";
import { verletzteIdsVon } from "@/lib/foundation/team-seite-modell";
import { berechneDisziRang } from "@/lib/lineups/einsatzliste-diszi-rang";
import { schaetzeGegnerAufstellung, type GegnerSchaetzung, type GegnerSeite } from "@/lib/lineups/gegner-schaetzung";
import { getSeasonDisciplineScheduleEntry } from "@/lib/season/season-discipline-schedule";
import { getOpponentOf } from "@/lib/season/season-fixture-schedule";
import { verletzungsAngabeFuer } from "@/lib/verletzung/verletzungs-anzeige";

/** Ab so vielen Plätzen Abstand gilt eine Seite als klar stärker (bzw. schwächer). */
export const GEGNER_RANG_ABSTAND = 3;
/** Vierergruppe und Staffel: so viele Gegner stehen einzeln da, der Rest wird nur gezählt. */
export const GEGNER_FELD_MAX = 3;

export type VorschauUrteil = "chance" | "gefahr" | "offen";

export type VorschauSpieler = {
  playerId: string;
  name: string;
  /** Sichtbare Spanne (Scouting), `null` wenn nicht erkennbar. */
  spanne: { min: number; max: number } | null;
  /** Nur im Feld (Vierergruppe, Staffel): für welches Team er startet. */
  teamName?: string;
};

export type VorschauDisziplin = {
  disciplineId: string;
  name: string;
  art: "duell" | "vierer";
  /** Rang 1 ist der beste; in der eigenen Liga, ohne Liga-Split unter allen. */
  rangEigen: number | null;
  rangGegner: number | null;
  /** Woraus die Ränge stammen (vor der ersten Wertung die Kaderstärke). */
  rangQuelle: "kader" | "saison" | null;
  urteil: VorschauUrteil | null;
  /** Duell: die erwartete Aufstellung des Gegners. Feld: je Gegner sein stärkster erwarteter Starter. */
  namen: VorschauSpieler[];
  /** Feld: die stärksten Gegner nach Rang, höchstens `GEGNER_FELD_MAX`. */
  feld: Array<{ teamId: string; teamName: string; rang: number | null }>;
  /** Feld: Gegner insgesamt (ohne eigenes Team). */
  feldGroesse: number;
};

export type GegnerVorschau = {
  gegnerTeamId: string;
  gegnerName: string;
  disziplinen: VorschauDisziplin[];
  /** Stärkster erwarteter Starter DES TAGESGEGNERS (Mitte seiner sichtbaren Spanne) in den heutigen Disziplinen. */
  star: (VorschauSpieler & { disziplinName: string }) | null;
  verletzte: Array<{ playerId: string; name: string; angabe: string }>;
  /** Grobe Treffsicherheit der Namen, `null` ohne Schätzung. */
  treffsicherheitPct: number | null;
  /** Kaum gescoutet: die Namen sind nur eine Vermutung. */
  vermutung: boolean;
};

const mitte = (s: { min: number; max: number } | null) => (s ? (s.min + s.max) / 2 : -1);

export function vorschauUrteil(rangEigen: number | null, rangGegner: number | null): VorschauUrteil | null {
  if (rangEigen == null || rangGegner == null) return null;
  if (rangGegner - rangEigen >= GEGNER_RANG_ABSTAND) return "chance";
  if (rangEigen - rangGegner >= GEGNER_RANG_ABSTAND) return "gefahr";
  return "offen";
}

export function baueGegnerVorschau(input: {
  gameState: GameState;
  teamId: string;
  matchdayId: string;
  /** Die Karten des nächsten Spieltags (Startseite): sagen, welche Disziplin eine Vierergruppe ist und wer darin steht. */
  karten?: ReadonlyArray<Pick<SpieltagsKarte, "disciplineId" | "art" | "gruppe">>;
}): GegnerVorschau | null {
  const { gameState, teamId, matchdayId } = input;
  const gegnerId = getOpponentOf(gameState, teamId, matchdayId);
  if (!gegnerId) return null;
  const teamName = (id: string) => gameState.teams.find((t) => t.teamId === id)?.name ?? id;
  const spielerName = (id: string) => gameState.players.find((p) => p.id === id)?.name ?? id;

  let plan: ReturnType<typeof getSeasonDisciplineScheduleEntry> = null;
  try {
    plan = getSeasonDisciplineScheduleEntry(gameState, matchdayId);
  } catch {
    // unvollständiger Spielplan: dann eben ohne Disziplinen
  }
  const seiten = (["d1", "d2"] as const).flatMap((seite) => {
    const disciplineId = (seite === "d1" ? plan?.discipline1 : plan?.discipline2)?.disciplineId ?? null;
    const slotCount = disciplineId ? (slotsJeEinsatz(gameState, matchdayId, disciplineId) ?? 0) : 0;
    return disciplineId && slotCount > 0 ? [{ seite: seite as GegnerSeite, disciplineId, slotCount }] : [];
  });

  const schaetze = (gegnerTeamId: string, nur?: (typeof seiten)[number]): GegnerSchaetzung | null => {
    try {
      return schaetzeGegnerAufstellung({
        gameState,
        eigenesTeamId: teamId,
        seasonId: gameState.season.id,
        matchdayId,
        seiten: nur ? [nur] : seiten,
        gegnerTeamId,
      });
    } catch {
      return null;
    }
  };
  const duell = seiten.length > 0 ? schaetze(gegnerId) : null;

  const rang = (id: string, disciplineId: string) => {
    const r = berechneDisziRang(gameState, id, disciplineId);
    return r ? { platz: r.liga ?? r.gesamt, quelle: r.quelle } : null;
  };

  const namenAus = (schaetzung: GegnerSchaetzung | null, seite: GegnerSeite): VorschauSpieler[] =>
    schaetzung?.status === "geschaetzt"
      ? (schaetzung.seiten[seite]?.slots ?? []).flatMap((slot) =>
          slot.spielerId && slot.spielerName ? [{ playerId: slot.spielerId, name: slot.spielerName, spanne: slot.spanne }] : [],
        )
      : [];

  // Kandidaten für den Star: nur Spieler des Tagesgegners, auch dort, wo er in einer Vierergruppe steht.
  const kandidaten: Array<VorschauSpieler & { disziplinName: string }> = [];
  const disziplinen = seiten.map((eintrag): VorschauDisziplin => {
    const { seite, disciplineId } = eintrag;
    const name = gameState.disciplines.find((d) => d.id === disciplineId)?.name ?? disciplineId;
    const eigen = rang(teamId, disciplineId);
    const karte = input.karten?.find((k) => k.disciplineId === disciplineId);
    if (karte?.art === "vierer") {
      const andere = karte.gruppe
        .filter((m) => m.teamId !== teamId)
        .map((m) => ({ teamId: m.teamId, teamName: m.name, rang: rang(m.teamId, disciplineId)?.platz ?? null }))
        .sort((a, b) => (a.rang ?? 999) - (b.rang ?? 999) || a.teamName.localeCompare(b.teamName, "de"));
      const vorne = andere.slice(0, GEGNER_FELD_MAX);
      kandidaten.push(...namenAus(schaetze(gegnerId, eintrag), seite).map((n) => ({ ...n, disziplinName: name })));
      const namen = vorne.flatMap((g) => {
        const bester = namenAus(schaetze(g.teamId, eintrag), seite).sort((a, b) => mitte(b.spanne) - mitte(a.spanne))[0];
        return bester ? [{ ...bester, teamName: g.teamName }] : [];
      });
      return { disciplineId, name, art: "vierer", rangEigen: eigen?.platz ?? null, rangGegner: null, rangQuelle: eigen?.quelle ?? null, urteil: null, namen, feld: vorne, feldGroesse: andere.length };
    }
    const sie = rang(gegnerId, disciplineId);
    kandidaten.push(...namenAus(duell, seite).map((n) => ({ ...n, disziplinName: name })));
    return {
      disciplineId,
      name,
      art: "duell",
      rangEigen: eigen?.platz ?? null,
      rangGegner: sie?.platz ?? null,
      rangQuelle: eigen?.quelle ?? null,
      urteil: vorschauUrteil(eigen?.platz ?? null, sie?.platz ?? null),
      namen: namenAus(duell, seite),
      feld: [],
      feldGroesse: 0,
    };
  });

  const star = kandidaten.filter((n) => n.spanne).sort((a, b) => mitte(b.spanne) - mitte(a.spanne) || a.name.localeCompare(b.name, "de"))[0] ?? null;

  // Verletzte nur für den laufenden Spieltag: was in drei Wochen ist, weiß heute niemand.
  const verletztIds = matchdayId === gameState.matchdayState?.matchdayId ? verletzteIdsVon(gameState) : new Set<string>();
  const verletzte = gameState.rosters
    .filter((r) => r.teamId === gegnerId && verletztIds.has(r.playerId))
    .map((r) => ({ playerId: r.playerId, name: spielerName(r.playerId), angabe: verletzungsAngabeFuer(gameState, r.playerId)?.restText ?? "verletzt" }));

  const geschaetzt = duell?.status === "geschaetzt" ? duell : null;
  return {
    gegnerTeamId: gegnerId,
    gegnerName: teamName(gegnerId),
    disziplinen,
    star,
    verletzte,
    treffsicherheitPct: geschaetzt?.treffsicherheitPct ?? null,
    vermutung: geschaetzt != null && geschaetzt.stufe <= 1,
  };
}
