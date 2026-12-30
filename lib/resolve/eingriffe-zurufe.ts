/**
 * ZURUFE IM SPIEL (30.12., docs/regeln/eingriffe-zurufe.md): die gerufenen Befehle im Spielstand (`seasonState.zurufe[Spieltag][Disziplin][Team]`) und ihr Weg zum Motor
 * (`zurufeByDisciplineId`, Seite 0 = Heim, 1 = Gast). Rein: kein `process.env`, kein Schreiben ausser ueber den zurueckgegebenen Spielstand.
 * Gebucht = gezeigt: Anzeige, Vorlauf, Buchung und Eingabe-Hash lesen alle `zurufeUmschlag`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { EINGRIFFE_DISZIPLINEN, eingriffeRegelFuer } from "@/lib/resolve/eingriffe-regel";

export type ZurufArt = "zuruf" | "haltung" | "uebernahme";
export type ZurufEintrag = { e: number; t: number; art: ZurufArt; befehl: string; n?: string | null };
export type ZurufTeamStand = { liste: ZurufEintrag[]; fertig?: boolean };
export type ZurufUmschlagEintrag = ZurufEintrag & { seite: 0 | 1 };

/** Obergrenze je Team und Spiel (der Motor laesst ohnehin nur den Vorrat wirken; das schuetzt nur den Spielstand). */
const MAX_EINTRAEGE = 40;

export function istZurufDisziplin(disziplin: string | null | undefined): boolean {
  return Boolean(disziplin) && disziplin !== "alle" && EINGRIFFE_DISZIPLINEN.has(disziplin as string);
}

export function zurufTeamStand(gameState: GameState, matchdayId: string, disziplin: string, teamId: string): ZurufTeamStand {
  return gameState.seasonState?.zurufe?.[matchdayId]?.[disziplin]?.[teamId] ?? { liste: [] };
}

/** Der Teil des Kader-Umschlags: nur unter der Regel und nur mit mindestens einem Ruf, sonst leer (Umschlag wie vorher). */
export function zurufeUmschlag(
  gameState: GameState,
  disziplin: string | null | undefined,
  matchdayId: string | null | undefined,
  heimTeamId: string,
  gastTeamId: string,
): { zurufeByDisciplineId?: Record<string, ZurufUmschlagEintrag[]> } {
  if (!matchdayId || !istZurufDisziplin(disziplin) || eingriffeRegelFuer(gameState, matchdayId) !== "neu") return {};
  const liste = [heimTeamId, gastTeamId].flatMap((teamId, seite) =>
    zurufTeamStand(gameState, matchdayId, disziplin as string, teamId).liste.map((ruf) => ({ seite: seite as 0 | 1, e: ruf.e, t: ruf.t, art: ruf.art, befehl: ruf.befehl, n: ruf.n ?? null })),
  );
  return liste.length ? { zurufeByDisciplineId: { [disziplin as string]: liste } } : {};
}

/** Fingerabdruck der Rufe eines Spieltags (ohne `fertig`); `null` ohne Ruf, damit Signaturen ohne Zurufe unveraendert bleiben. */
export function zurufeSignatur(gameState: GameState, matchdayId: string, filter?: { teamId?: string; disziplin?: string }): string | null {
  const proDisziplin = gameState.seasonState?.zurufe?.[matchdayId];
  if (!proDisziplin) return null;
  const teile: string[] = [];
  for (const disziplin of Object.keys(proDisziplin).sort()) {
    if (filter?.disziplin && filter.disziplin !== disziplin) continue;
    for (const teamId of Object.keys(proDisziplin[disziplin]!).sort()) {
      if (filter?.teamId && filter.teamId !== teamId) continue;
      const liste = proDisziplin[disziplin]![teamId]!.liste;
      if (liste.length) teile.push(`${disziplin}|${teamId}|${liste.map((r) => [r.e, r.t, r.art, r.befehl, r.n ?? ""].join(",")).join(";")}`);
    }
  }
  return teile.length ? teile.join("/") : null;
}

export type ZurufAblehnung = "regel_aus" | "disziplin" | "ungueltig" | "schon_gesehen" | "zu_spaet" | "voll";

export function pruefeZurufEintrag(roh: unknown): ZurufEintrag | null {
  const r = roh as Partial<ZurufEintrag> | null;
  if (!r || typeof r !== "object") return null;
  if (r.art !== "zuruf" && r.art !== "haltung" && r.art !== "uebernahme") return null;
  if (!Number.isInteger(r.e) || (r.e as number) < 0 || (r.e as number) > 99) return null;
  if (typeof r.t !== "number" || !Number.isFinite(r.t) || r.t < 0 || r.t > 1_000_000) return null;
  if (typeof r.befehl !== "string" || r.befehl.length > 30) return null;
  if (r.n != null && (typeof r.n !== "string" || r.n.length > 120)) return null;
  return { e: r.e as number, t: r.t, art: r.art, befehl: r.befehl, n: r.n ?? null };
}

/**
 * Haengt einen Ruf eines Teams an bzw. schliesst das Spiel fuer das Team (`fertig`). Kein Zurueckdrehen: ein Ruf darf nicht vor dem letzten liegen,
 * und nach `fertig` (das Team hat das Ende gesehen) gilt keiner mehr. Der Aufrufer prueft die Berechtigung (Mehrspieler).
 */
export function zurufAnhaengen(
  gameState: GameState,
  input: { matchdayId: string; disziplin: string; teamId: string; ruf?: unknown; fertig?: boolean },
): { ok: true; gameState: GameState } | { ok: false; grund: ZurufAblehnung } {
  const { matchdayId, disziplin, teamId } = input;
  if (!istZurufDisziplin(disziplin)) return { ok: false, grund: "disziplin" };
  if (eingriffeRegelFuer(gameState, matchdayId) !== "neu") return { ok: false, grund: "regel_aus" };
  const vorher = zurufTeamStand(gameState, matchdayId, disziplin, teamId);
  const liste = vorher.liste.slice();
  if (input.ruf !== undefined) {
    const ruf = pruefeZurufEintrag(input.ruf);
    if (!ruf) return { ok: false, grund: "ungueltig" };
    if (vorher.fertig) return { ok: false, grund: "schon_gesehen" };
    if (liste.length >= MAX_EINTRAEGE) return { ok: false, grund: "voll" };
    const letzter = liste[liste.length - 1];
    if (letzter && (ruf.e < letzter.e || (ruf.e === letzter.e && ruf.t < letzter.t))) return { ok: false, grund: "zu_spaet" };
    liste.push(ruf);
  }
  const stand: ZurufTeamStand = { liste, ...(vorher.fertig || input.fertig ? { fertig: true } : {}) };
  const alle = gameState.seasonState.zurufe ?? {};
  const tag = alle[matchdayId] ?? {};
  return {
    ok: true,
    gameState: {
      ...gameState,
      seasonState: { ...gameState.seasonState, zurufe: { ...alle, [matchdayId]: { ...tag, [disziplin]: { ...(tag[disziplin] ?? {}), [teamId]: stand } } } },
    },
  };
}
