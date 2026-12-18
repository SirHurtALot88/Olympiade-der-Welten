/**
 * VERKAUFS-EINSCHÄTZUNG: WIE PASST DER SPIELER INS TEAM? (18.12., Chris: „wie hat er sich in mein Team eingefügt, hat er Sachen, wo der
 * unverzichtbar ist“). REINE ANZEIGE: liest Eignungswerte, Kaderränge (`kaderraengeWennErGeht`), Beziehungen und Kapitänsbinde aus dem
 * Spielstand, bucht nichts und fließt in keine Wertung zurück. Eigene Spieler sind voll bekannt, kein Scouting-Nebel.
 *
 * UNVERZICHTBAR heißt: er gehört in der Disziplin zu den besten 6 des Teams UND sein Abgang kostet Rang in der Liga oder der Ersatz
 * (der Siebte) ist deutlich schwächer. EINZIGER AUF DIESEM NIVEAU: kein gesunder Mitspieler liegt höchstens `NIVEAU_ABSTAND` unter ihm.
 * Die eigene Verletzung zählt hier nicht (er ist ja nur ein paar Spieltage weg), die der anderen schon.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { zusammenhaltFuer } from "@/lib/beziehungen/beziehungen-anzeige";
import { isPlayerAvailabilityInjured } from "@/lib/fatigue/fatigue-injury-service";
import { kaderraengeWennErGeht } from "@/lib/market/abgang-kaderraenge";
import { DISZIPLINEN_GEORDNET } from "@/lib/market/disziplin-reihenfolge";
import { FEHLPLATZ_WERT, KADER_TOP_ANZAHL } from "@/lib/market/transfermarkt-kaderstaerke";

/** Lücke zum Ersatz (Eignungspunkte), ab der er auch ohne Rangverlust als unverzichtbar gilt. */
export const LUECKE_UNVERZICHTBAR = 12;
/** Wie weit ein Mitspieler unter ihm liegen darf und noch als „Alternative auf gleichem Niveau“ zählt. */
export const NIVEAU_ABSTAND = 8;
/** Unter diesem Eignungswert ist ein „einziger“ kein Argument (der einzige Mittelmäßige zählt nicht). */
export const NIVEAU_MINDEST = 55;

export type PassungsZeile = {
  disziplinId: string;
  /** Eignung des Spielers und des Ersatzes (der Siebte im Team, sonst Fehlplatz). */
  wert: number;
  ersatzWert: number;
  luecke: number;
  rangVorher: number;
  rangNachher: number;
  /** Platz im Team (1 = bester). */
  teamPlatz: number;
  /** Gesunde Mitspieler höchstens `NIVEAU_ABSTAND` unter ihm. */
  alternativen: number;
  unverzichtbar: boolean;
  einziger: boolean;
};

export type VerkaufsPassung = {
  /** In wie vielen Disziplinen er zu den besten 6 des Teams gehört (Stamm). */
  stamm: number;
  disziplinen: number;
  unverzichtbar: PassungsZeile[];
  einzige: PassungsZeile[];
  /** Summe der Ränge, die das Team ohne ihn in allen Disziplinen verliert. */
  rangVerlust: number;
  rolle: { kapitaen: boolean; vize: boolean; nachfolger: string | null };
  beziehungen: {
    /** Mitspieler, mit denen er ein deutliches Freundespaar bzw. Reibung hat (Stufe als Wort, nie als Zahl). */
    freunde: Array<{ name: string; stufe: string }>;
    reibung: Array<{ name: string; stufe: string }>;
  } | null;
};

export function baueVerkaufsPassung(gameState: GameState, teamId: string, playerId: string): VerkaufsPassung | null {
  if (!teamId || !playerId) return null;
  const imTeam = gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId);
  if (!imTeam.includes(playerId)) return null;
  const spielerNachId = new Map(gameState.players.map((p) => [p.id, p] as const));
  const verletzt = new Set(
    (gameState.seasonState.playerAvailabilityState ?? []).filter((e) => isPlayerAvailabilityInjured(e)).map((e) => e.playerId),
  );
  const raenge = new Map(kaderraengeWennErGeht(gameState, teamId, playerId, { eigeneVerletzungIgnorieren: true }).map((w) => [w.disziplinId, w] as const));
  const zeilen: PassungsZeile[] = [];
  for (const disziplinId of DISZIPLINEN_GEORDNET as readonly string[]) {
    const eigen = spielerNachId.get(playerId)?.disciplineRatings?.[disziplinId];
    if (typeof eigen !== "number" || !Number.isFinite(eigen)) continue;
    const andere: number[] = [];
    for (const id of imTeam) {
      if (id === playerId || verletzt.has(id)) continue;
      const wert = spielerNachId.get(id)?.disciplineRatings?.[disziplinId];
      if (typeof wert === "number" && Number.isFinite(wert)) andere.push(wert);
    }
    andere.sort((a, b) => b - a);
    const teamPlatz = 1 + andere.filter((w) => w > eigen).length;
    if (teamPlatz > KADER_TOP_ANZAHL) continue;
    const ersatzWert = andere[KADER_TOP_ANZAHL - 1] ?? FEHLPLATZ_WERT;
    const luecke = Math.round((eigen - ersatzWert) * 10) / 10;
    const rang = raenge.get(disziplinId);
    const rangVorher = rang?.vorher ?? 0;
    const rangNachher = rang?.nachherBest ?? rangVorher;
    const alternativen = andere.filter((w) => w >= eigen - NIVEAU_ABSTAND).length;
    zeilen.push({
      disziplinId,
      wert: Math.round(eigen * 10) / 10,
      ersatzWert: Math.round(ersatzWert * 10) / 10,
      luecke,
      rangVorher,
      rangNachher,
      teamPlatz,
      alternativen,
      unverzichtbar: rangNachher > rangVorher || luecke >= LUECKE_UNVERZICHTBAR,
      einziger: alternativen === 0 && eigen >= NIVEAU_MINDEST,
    });
  }
  const nachWirkung = (a: PassungsZeile, b: PassungsZeile) =>
    b.rangNachher - b.rangVorher - (a.rangNachher - a.rangVorher) || b.luecke - a.luecke;
  const unverzichtbar = zeilen.filter((z) => z.unverzichtbar).sort(nachWirkung);
  const einzige = zeilen.filter((z) => z.einziger).sort((a, b) => b.wert - a.wert);

  const binde = (gameState.teamCaptains ?? []).find((c) => c.teamId === teamId && c.seasonId === gameState.season.id) ?? null;
  const kapitaen = binde?.playerId === playerId;
  const vize = binde?.vizePlayerId === playerId;
  const rolle = { kapitaen, vize, nachfolger: kapitaen ? binde?.vizePlayerName ?? null : null };

  // Zusammenhalt: nur deutliche Paare unter den Mitspielern (Freund/Bund ab +30, Reibung ab −10), `null` ohne Beziehungsstand (Regel aus).
  const zusammenhalt = zusammenhaltFuer(gameState, imTeam);
  const mitIhm = (zusammenhalt?.paare ?? []).filter((p) => p.a === playerId || p.b === playerId);
  const zeile = (p: (typeof mitIhm)[number]) => ({ name: p.a === playerId ? p.bName : p.aName, stufe: p.stufeName });
  const beziehungen: VerkaufsPassung["beziehungen"] = zusammenhalt
    ? { freunde: mitIhm.filter((p) => p.freund).map(zeile), reibung: mitIhm.filter((p) => !p.freund).map(zeile) }
    : null;

  return {
    stamm: zeilen.length,
    disziplinen: (DISZIPLINEN_GEORDNET as readonly string[]).length,
    unverzichtbar,
    einzige,
    rangVerlust: zeilen.reduce((s, z) => s + Math.max(0, z.rangNachher - z.rangVorher), 0),
    rolle,
    beziehungen,
  };
}
