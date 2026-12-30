/**
 * GELDSTRAFEN FUER KARTEN (Regel `kartenStrafen`, Stempel in `lib/resolve/karten-strafen.ts`): Rechnung und Buchung.
 *
 * Strafe = Spieltagslohn (Jahresgehalt / 20, Jahresgehalt mindestens 1 C) mal Art (Gelb ¼, Zeitstrafe ½, Rot 2), je frueherer Karte
 * derselben Saison +50 % auf die naechste. Gerechnet in Cent.
 *
 * Wer zahlt, sagt die Hausregel des Teams: `klub` (Standard) oder `spieler`. Zahlt der Spieler, wird der Betrag vom Gehalt einbehalten
 * (Spieler haben keine Kasse): die Klubkasse bekommt ihn gutgeschrieben und gibt ihn sofort weiter, unterm Strich zahlt sie nichts.
 * Jede Strafe geht in den Topf ihrer Liga und wird noch in derselben Buchung zu gleichen Teilen an alle Klubs der Liga verteilt.
 *
 * Idempotent ueber den Schluessel der Karten-Buchung: gerufen wird nur aus `bucheKartenNachSpieltag` fuer neu gebuchte Karten.
 */
import type { GameState, KartenAntwort, KartenHaltung, KartenStrafeZahler, KartenStrafenStand } from "@/lib/data/olyDataTypes";
import { beziehungFuer, spielerBeziehungenVon, stufeFuerWert } from "@/lib/beziehungen/spieler-beziehungen";
import type { EreignisFolge } from "@/lib/ereignisse/typen";
import { traitsVon } from "@/lib/market/kaderrolle";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { verteileCent } from "@/lib/reisen/reisen-buch";
import { kartenStrafenAktivFuer } from "@/lib/resolve/karten-strafen";
import type { Karte, KartenArt, KartenKonto } from "@/lib/resolve/schiri-karten";
import { getLeagueOf } from "@/lib/season/league-split";

/** Anteil am Spieltagslohn je Kartenart. */
export const STRAFE_ANTEIL: Record<KartenArt, number> = { gelb: 0.25, zeit: 0.5, rot: 2 };
/** Aufschlag je frueherer Karte derselben Saison. */
export const STRAFE_AUFSCHLAG_JE_KARTE = 0.5;
export const STRAFE_SPIELTAGE_JE_GEHALT = 20;
export const STRAFE_MINDEST_JAHRESGEHALT = 1;

/** Die Strafe einer Karte in Cent. `frueher` = Zahl der Karten, die der Spieler in dieser Saison schon hatte. */
export function strafeCent(art: KartenArt, jahresgehalt: number, frueher: number): number {
  const gehalt = Math.max(STRAFE_MINDEST_JAHRESGEHALT, Number.isFinite(jahresgehalt) ? jahresgehalt : 0);
  return Math.round((gehalt / STRAFE_SPIELTAGE_JE_GEHALT) * STRAFE_ANTEIL[art] * (1 + STRAFE_AUFSCHLAG_JE_KARTE * Math.max(0, frueher)) * 100);
}

export function strafenHausregelVon(gameState: Pick<GameState, "seasonState">, teamId: string): KartenStrafeZahler {
  return gameState.seasonState.kartenStrafenStand?.hausregel?.[teamId] === "spieler" ? "spieler" : "klub";
}

/** Setzt die Hausregel eines Teams (die App ruft `stelleHausregelUm` aus `karten-gespraech.ts`). */
export function setzeStrafenHausregel<T extends Pick<GameState, "seasonState">>(gameState: T, teamId: string, zahler: KartenStrafeZahler): T {
  const stand = gameState.seasonState.kartenStrafenStand ?? {};
  return { ...gameState, seasonState: { ...gameState.seasonState, kartenStrafenStand: { ...stand, hausregel: { ...stand.hausregel, [teamId]: zahler } } } };
}

export type StrafenZeile = {
  disziplinId: string;
  karten: readonly Karte[];
  /** Das Kartenkonto VOR dieser Buchung: daraus die Zahl der frueheren Karten der Saison. */
  kontoVorher: KartenKonto;
};

type StrafenBuchbar = Pick<GameState, "seasonState" | "season" | "teams" | "players" | "rosters">;

/** Nur die laufende und die vorige Saison behalten (wie bei den Reisen), damit der Spielstand nicht mit den Jahren waechst. */
function gekuerzt(stand: KartenStrafenStand, seasonId: string): KartenStrafenStand {
  const saisons = new Set([...new Set([...(stand.strafen ?? []).map((z) => z.s), seasonId])].slice(-2));
  return { ...stand, gespraeche: (stand.gespraeche ?? []).filter((z) => saisons.has(z.s)), strafen: (stand.strafen ?? []).filter((z) => saisons.has(z.s)), topf: (stand.topf ?? []).filter((z) => saisons.has(z.s)) };
}

/** Verteilt `cent` zu gleichen Teilen an die Klubs einer Liga und schreibt die Topf-Zeilen fort. */
export function verteileTopf(
  topf: NonNullable<KartenStrafenStand["topf"]>,
  dazu: (teamId: string, cent: number) => void,
  ligaTeams: string[],
  cent: number,
  seasonId: string,
  matchdayId: string,
): void {
  const ids = [...ligaTeams].sort();
  const anteile = verteileCent(cent, ids.map(() => 1));
  ids.forEach((id, i) => {
    const c = anteile[i]!;
    if (!c) return;
    dazu(id, c);
    const k = topf.findIndex((z) => z.s === seasonId && z.m === matchdayId && z.t === id);
    if (k >= 0) topf[k] = { ...topf[k]!, c: topf[k]!.c + c };
    else topf.push({ s: seasonId, m: matchdayId, t: id, c });
  });
}

export function mitKasse<T extends Pick<GameState, "teams">>(gameState: T, kasse: Map<string, number>): T["teams"] {
  return gameState.teams.map((t) => (kasse.get(t.teamId) ? { ...t, cash: Math.round(((t.cash ?? 0) + kasse.get(t.teamId)! / 100) * 100) / 100 } : t));
}

/** Bucht die Strafen der neu gebuchten Karten eines Spieltags. Ohne gueltige Regel oder ohne Karten dieselbe Referenz. */
export function bucheKartenStrafen<T extends StrafenBuchbar>(gameState: T, matchdayId: string, zeilen: readonly StrafenZeile[]): T {
  if (zeilen.length === 0 || !gameState.teams || !kartenStrafenAktivFuer(gameState, matchdayId)) return gameState;
  const seasonId = gameState.season.id;
  const teamIds = new Set(gameState.teams.map((t) => t.teamId));
  const spieler = new Map((gameState.players ?? []).map((p) => [p.id, p] as const));
  const strafen: NonNullable<KartenStrafenStand["strafen"]> = [];
  /** Karten je Spieler in dieser Saison, fortlaufend ueber die Disziplinen dieser Buchung. */
  const anzahl = new Map<string, number>();
  for (const zeile of zeilen) {
    for (const karte of zeile.karten) {
      const eintraege = (gameState.rosters ?? []).filter((r) => r.playerId === karte.spielerId);
      const eintrag = eintraege.find((r) => r.teamId === karte.teamId) ?? eintraege[0] ?? null;
      const teamId = karte.teamId ?? eintrag?.teamId ?? null;
      let frueher = anzahl.get(karte.spielerId);
      if (frueher === undefined) {
        const saison = zeile.kontoVorher.spieler[karte.spielerId]?.saisons[seasonId];
        frueher = saison ? saison.gelb + saison.zeit + saison.rot : 0;
      }
      anzahl.set(karte.spielerId, frueher + 1);
      if (!teamId || !teamIds.has(teamId)) continue;
      const gehalt = resolvePlayerEconomyContract({ player: spieler.get(karte.spielerId) ?? null, rosterEntry: eintrag }).salary ?? 0;
      strafen.push({ s: seasonId, m: matchdayId, d: zeile.disziplinId, t: teamId, p: karte.spielerId, art: karte.art, c: strafeCent(karte.art, gehalt, frueher), z: strafenHausregelVon(gameState, teamId) });
    }
  }
  if (strafen.length === 0) return gameState;

  const kasse = new Map<string, number>();
  const dazu = (teamId: string, cent: number) => kasse.set(teamId, (kasse.get(teamId) ?? 0) + cent);
  const topfJeLiga = new Map<string, number>();
  const ligaVon = (teamId: string) => getLeagueOf(gameState as unknown as GameState, teamId) ?? "liga";
  for (const s of strafen) {
    // Zahlt der Spieler, bleibt die Klubkasse unberuehrt: einbehaltenes Gehalt rein, Strafe raus.
    if (s.z === "klub") dazu(s.t, -s.c);
    topfJeLiga.set(ligaVon(s.t), (topfJeLiga.get(ligaVon(s.t)) ?? 0) + s.c);
  }
  const stand = gameState.seasonState.kartenStrafenStand ?? {};
  const topf = [...(stand.topf ?? [])];
  for (const [liga, cent] of topfJeLiga) verteileTopf(topf, dazu, [...teamIds].filter((id) => ligaVon(id) === liga), cent, seasonId, matchdayId);
  const neu = gekuerzt({ ...stand, strafen: [...(stand.strafen ?? []), ...strafen], topf }, seasonId);
  return {
    ...gameState,
    teams: mitKasse(gameState, kasse),
    seasonState: { ...gameState.seasonState, kartenStrafenStand: neu },
  };
}

/* ---------- Gespraech (Schritt 2): entscheidet fuer EINE Karte statt der Hausregel ---------- */

export type KartenStrafeZeile = NonNullable<KartenStrafenStand["strafen"]>[number];
export type KartenEntscheidung = Extract<EreignisFolge, { art: "karte" }>;

const zeileZu = (z: KartenStrafeZeile, f: KartenEntscheidung, teamId: string) =>
  z.s === f.seasonId && z.m === f.matchdayId && z.d === f.disziplinId && z.p === f.spielerId && z.t === teamId && z.art === f.karte && z.c === f.cent;

/** Wie teuer kam es den Spieler? 0 Klub zahlt, 1 Spieler zahlt, 2 Spieler zahlt doppelt. */
const haerte = (z: Pick<KartenStrafeZeile, "z" | "k">) => (z.z === "spieler" ? (z.k ? 2 : 1) : 0);

/**
 * Bucht die Antwort eines Gespraechs: der Zahler der Karte wechselt (statt ein zweites Mal zu buchen), eine Klubstrafe geht in gleicher
 * Hoehe vom Gehalt in den Liga-Topf. Jede Strafe nimmt genau ein Gespraech an.
 */
export function entscheideKartenStrafe<T extends StrafenBuchbar>(gameState: T, teamId: string, f: KartenEntscheidung): T {
  const stand = gameState.seasonState.kartenStrafenStand;
  const i = stand?.strafen?.findIndex((z) => !z.g && zeileZu(z, f, teamId)) ?? -1;
  if (!stand || i < 0) return gameState;
  const zeile = stand.strafen![i]!;
  const kasse = new Map<string, number>();
  const dazu = (id: string, cent: number) => kasse.set(id, (kasse.get(id) ?? 0) + cent);
  if (zeile.z !== f.zahler) dazu(teamId, f.zahler === "spieler" ? zeile.c : -zeile.c);
  const topf = [...(stand.topf ?? [])];
  if (f.klubstrafe) {
    const liga = getLeagueOf(gameState as unknown as GameState, teamId) ?? "liga";
    const ids = gameState.teams.map((t) => t.teamId).filter((id) => (getLeagueOf(gameState as unknown as GameState, id) ?? "liga") === liga);
    verteileTopf(topf, dazu, ids, zeile.c, zeile.s, zeile.m);
  }
  const strafen = stand.strafen!.map((z, n) => (n === i ? { ...z, z: f.zahler, g: true as const, ...(f.klubstrafe ? { k: z.c } : {}) } : z));
  const gespraeche = [...(stand.gespraeche ?? []), { s: zeile.s, m: zeile.m, t: teamId, p: zeile.p, a: f.antwort as KartenAntwort, h: f.haltung as KartenHaltung }];
  return { ...gameState, teams: mitKasse(gameState, kasse), seasonState: { ...gameState.seasonState, kartenStrafenStand: { ...stand, strafen, gespraeche, topf } } };
}

/**
 * HAUSREGEL UMGESTELLT, Gespraech noch offen: fuer diese eine Karte wechselt der Zahler mit (ohne Gespraechs-Eintrag, `g` bleibt leer),
 * damit „ohne Antwort gilt die Hausregel“ stimmt.
 */
export function wechsleKartenZahler<T extends StrafenBuchbar>(gameState: T, teamId: string, f: KartenEntscheidung, zahler: KartenStrafeZahler): T {
  const stand = gameState.seasonState.kartenStrafenStand;
  const i = stand?.strafen?.findIndex((z) => !z.g && zeileZu(z, f, teamId)) ?? -1;
  if (!stand || i < 0 || stand.strafen![i]!.z === zahler) return gameState;
  const kasse = new Map([[teamId, zahler === "spieler" ? stand.strafen![i]!.c : -stand.strafen![i]!.c]]);
  const strafen = stand.strafen!.map((z, n) => (n === i ? { ...z, z: zahler } : z));
  return { ...gameState, teams: mitKasse(gameState, kasse), seasonState: { ...gameState.seasonState, kartenStrafenStand: { ...stand, strafen } } };
}

/**
 * GLEICHES MASS: kam mit derselben Karte ein anderer Spieler des Klubs billiger (oder teurer) davon, verlieren faire Mitspieler 1 Moral,
 * ebenso enge Freunde (Freund, Bund) des haerter Bestraften. Verglichen wird mit Karten, deren Zahler feststeht.
 */
export function ungleichesMass(gameState: StrafenBuchbar, teamId: string, f: KartenEntscheidung): EreignisFolge[] {
  const neu = f.klubstrafe ? 2 : f.zahler === "spieler" ? 1 : 0;
  const andere = (gameState.seasonState.kartenStrafenStand?.strafen ?? []).filter(
    (z) => z.s === f.seasonId && z.t === teamId && z.art === f.karte && z.p !== f.spielerId && (z.g || z.m !== f.matchdayId) && haerte(z) !== neu,
  );
  if (!andere.length) return [];
  const hart = new Set(andere.map((z) => (haerte(z) > neu ? z.p : f.spielerId)));
  const beziehungen = spielerBeziehungenVon(gameState);
  const spieler = new Map((gameState.players ?? []).map((p) => [p.id, p] as const));
  const ids = (gameState.rosters ?? [])
    .filter((r) => r.teamId === teamId && r.playerId !== f.spielerId && !hart.has(r.playerId) && spieler.has(r.playerId))
    .map((r) => r.playerId)
    .filter((id) => {
      if (traitsVon(spieler.get(id)!).includes("fair")) return true;
      return Boolean(beziehungen) && [...hart].some((h) => ["freund", "bund"].includes(stufeFuerWert(beziehungFuer(beziehungen, id, h))));
    });
  return ids.length ? [{ art: "moral", spielerIds: ids, punkte: -1, wer: "Mitspieler", grund: "nicht gleiches Maß" }] : [];
}
