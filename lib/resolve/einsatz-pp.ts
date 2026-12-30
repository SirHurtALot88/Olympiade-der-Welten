/**
 * REGEL EINSATZ_PP (29.12., Doku `docs/regeln/dirty-sport.md`, Abschnitt „Einsatz-PP“).
 *
 * Chris am 29.12.: „wenn ein Spieler sich Mühe gibt und für sein Team kämpft, sollte das auch sich in den Player Points niederschlagen. [...] auf der anderen
 * Seite kriegt er am Ende eine Strafe, muss vom Platz [...]. Da sollte es auch die Möglichkeit geben, da ein bisschen mehr letztendlich zu bekommen.“
 *
 * WAS: je gelungene harte Aktion (Stören, Beschützen, Dazwischengehen, Duell; im Zeitfahren Rausschub, Sturz, Anschieben, Hochziehen) ein Zuschlag auf die PP
 * dieses Spielers in dieser Disziplin: 0,3 für die erste, 0,2 für die zweite, je 0,1 danach, höchstens `EINSATZ_PP_MAX`. Verdiente Punkte bleiben auch bei Gelb
 * und Rot stehen, die Strafe ist die Sperre. NUR PP: Leistungswert, Disziplinpunkte, Tabelle und rho bleiben, wie sie sind. Gebucht wird in
 * `scoreContribution` (damit Platz, Medaillen, MVS folgen), der Anteil steht zusätzlich als `einsatzPp` an der Zeile.
 *
 * NUR NEUE SPIELE (Muster `dirtySport`): nur der Weg „neues Spiel“ legt den Stempel an.
 * SCHALTER `OLY_EINSATZ_PP` (Server): nicht gesetzt | "neu" = an; "alt" | "aus" = ab dem nächsten Spieltag ohne Zuschlag.
 */
import type { Begegnung } from "@/lib/beziehungen/begegnungen";
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type EinsatzPp = "alt" | "neu";
export type EinsatzPpWechsel = RegelWechsel<EinsatzPp>;
/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt. */
export type EinsatzPpStempel = RegelStempel<EinsatzPp> & { ursprung?: "neu" };

export const EINSATZ_PP_VORGABE: EinsatzPp = "neu";

/** PP der ersten, zweiten und jeder weiteren Aktion, je Spieler und Disziplin. */
export const EINSATZ_PP_STUFEN = [0.3, 0.2, 0.1] as const;
/** Höchstens so viel je Spieler und Disziplin („kein riesiger Einfluss“). */
export const EINSATZ_PP_MAX = 0.8;

/** Gelungene harte Aktionen je Spieler in einer Disziplin. */
export type EinsatzAktion = { playerId: string; n: number };

export function einsatzPpAus(anzahl: number): number {
  let summe = 0;
  for (let i = 0; i < anzahl && summe < EINSATZ_PP_MAX; i += 1) summe += EINSATZ_PP_STUFEN[Math.min(i, EINSATZ_PP_STUFEN.length - 1)]!;
  return Math.round(Math.min(EINSATZ_PP_MAX, summe) * 10) / 10;
}

/** Motor-Liste mit Namen (`window.__olyEinsatzLesen()`) → Spieler-IDs. Ein nicht eindeutiger Name fällt weg (nie raten). */
export function einsatzAusProtokoll(roh: unknown, idVonName: (name: string) => string | null): EinsatzAktion[] {
  if (!Array.isArray(roh)) return [];
  const aus: EinsatzAktion[] = [];
  for (const z of roh as Array<{ name?: unknown; n?: unknown } | null>) {
    if (!z || typeof z.name !== "string" || typeof z.n !== "number" || !(z.n > 0)) continue;
    const playerId = idVonName(z.name);
    if (playerId) aus.push({ playerId, n: Math.floor(z.n) });
  }
  return aus;
}

/** Zeitfahren hat keinen Dirty-Sport-Kern: dort zählen die Körperkontakte. Gegen den Gegner Rausschub und Sturz, für den Mitfahrer Anschieben und Hochziehen. */
export function einsatzAusKontakten(begegnungen: readonly Begegnung[]): EinsatzAktion[] {
  const aktionen: EinsatzAktion[] = [];
  for (const b of begegnungen) {
    if (b.akteurTeamId == null || b.zielTeamId == null) continue;
    const gegner = b.akteurTeamId !== b.zielTeamId;
    if (((b.art === "rempler" || b.art === "sturz") && gegner) || (b.art === "hilfe" && !gegner)) aktionen.push({ playerId: b.akteurId, n: 1 });
  }
  return aktionen;
}

/** Aktionen mehrerer Fixtures/Pods je Spieler zusammenzählen. */
export function einsatzJeSpieler(listen: ReadonlyArray<readonly EinsatzAktion[] | undefined>): Map<string, number> {
  const je = new Map<string, number>();
  for (const liste of listen) for (const a of liste ?? []) je.set(a.playerId, (je.get(a.playerId) ?? 0) + a.n);
  return je;
}

const kern = definiereRegelStempel<EinsatzPp>({
  feld: "einsatzPp",
  envName: "OLY_EINSATZ_PP",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: EINSATZ_PP_VORGABE,
});

/** Der Wert, den der Schalter für künftige Spieltage verlangt. */
export const einsatzPpSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { einsatzPp?: EinsatzPpStempel | null } | null };

const istEinsatzSpiel = (gameState: Quelle): boolean => gameState?.seasonState?.einsatzPp?.ursprung === "neu";

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<EinsatzPp> | null): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: EinsatzPpStempel = { ...stempel, ursprung: "neu" };
  if (JSON.stringify(gameState.seasonState.einsatzPp) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, einsatzPp: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: führt nur einen vorhandenen Stempel fort. Rein und idempotent. */
export function stempleEinsatzPp<T extends Pick<GameState, "seasonState" | "season">>(gameState: T): T {
  if (!istEinsatzSpiel(gameState as Quelle)) return gameState;
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, kern.schalter()));
}

/** NEUES SPIEL (einziger Weg zum Stempel). Ohne Schalter „neu“ passiert nichts. */
export function stempleEinsatzPpNeuesSpiel<T extends Pick<GameState, "seasonState" | "season">>(gameState: T): T {
  if (!gameState?.seasonState || kern.schalter() !== "neu") return gameState;
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, "neu"));
}

/** Die Regel eines Spieltags. */
export function einsatzPpFuer(gameState: Quelle, matchdayId?: string | null): EinsatzPp {
  if (!istEinsatzSpiel(gameState)) return "alt";
  const stempel = gameState?.seasonState?.einsatzPp;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return kern.schalter();
}
