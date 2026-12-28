/**
 * WIEDERSEHEN MIT DEM ALTEN KLUB (28.12., „Lebendige Welt“ Schritt 10a, Teil `wiedersehen` der Regel `menschenRegel`).
 *
 * Chris: Wiedersehen ja, im Streit gegangen = besonders heiss. Ein Spieler trifft im Spieltagsduell auf einen Klub, den er
 * verlassen hat:
 *   streit  Abgangsgrund Wortbruch, Spielzeit oder Stimmung (juengste Saisons) oder Wert im `klubBuch` ab „kuehl“:
 *           er und die alte Kabine bekommen fuer DIESEN Spieltag etwas Form und Moral auf die Wertung.
 *   gut     Wert im `klubBuch` ab „wohlgesonnen“: nur eine Geste in der Zeitung, keine Wirkung.
 *   sonst   nichts (die meisten Wechsel).
 *
 * NICHTS WIRD GESPEICHERT: alles folgt aus Spielplan, Transfer-Historie und `klubBuch`. Die gespeicherte Form und Moral bleiben,
 * wie sie sind; die Zugabe wirkt nur in der Rechnung dieses Spieltags (`mitWiedersehen`). Keine Extrapunkte, Mensch und KI gleich.
 * Ohne Vorgeschichte (keine Abgaenge, kein `klubBuch`) passiert nichts. Browser-tauglich: nur Typen und der Regel-Stempel.
 */
import type { GameState, TransferHistoryEntry } from "@/lib/data/olyDataTypes";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";

export const WIEDERSEHEN_TEIL = "wiedersehen";

/** Alle Zahlen sind Vorschlaege und ungemessen. */
export const WIEDERSEHEN = {
  /** `klubBuch`-Wert, ab dem es Streit bzw. ein Wiedersehen im Guten ist (Stufen „Kuehl“ und „Wohlgesonnen“). */
  streitAb: -12,
  gutAb: 12,
  /** So viele Saisons zaehlt der Abgangsgrund allein; danach nur noch der (verblassende) Wert im klubBuch. */
  grundSaisons: 3,
  /** Gewicht des Abgangsgrunds fuer „wer hat den groessten Streit“. */
  grundHitze: { wort: 30, spielzeit: 20, stimmung: 15 },
  /** Zugabe auf Form und Moral (0..100) fuer diesen Spieltag. */
  spieler: { form: 10, moral: 6 },
  kabine: { form: 2, moral: 1 },
} as const;

export type WiedersehenArt = "streit" | "gut";

export type Wiedersehen = {
  playerId: string;
  /** Klub, fuer den er heute spielt, und der alte Klub. */
  klubId: string;
  alterKlubId: string;
  art: WiedersehenArt;
  /** Groesser = mehr Streit (bzw. mehr Zuneigung); entscheidet, welche Geschichte die Zeitung nimmt. */
  staerke: number;
};

export type WiedersehenZugabe = { form: number; moral: number };

const saisonNummer = (seasonId: string) => Number(seasonId.replace(/\D+/g, "")) || 1;

type Abgang = { saison: number; spieltag: number; eintrag: TransferHistoryEntry };

const MEMO = new WeakMap<readonly TransferHistoryEntry[], Map<string, Abgang[]>>();

/** Alle Abschiede je „Spieler|alter Klub“, aelteste zuerst. */
function abgaenge(gameState: GameState): Map<string, Abgang[]> {
  const historie = gameState.transferHistory ?? [];
  const gemerkt = MEMO.get(historie);
  if (gemerkt) return gemerkt;
  const spieltage = gameState.season?.matchdayIds ?? [];
  const aus = new Map<string, Abgang[]>();
  for (const eintrag of historie) {
    if (eintrag.transferType !== "sell" && eintrag.transferType !== "contract_exit") continue;
    if (!eintrag.fromTeamId || eintrag.fromTeamId === eintrag.toTeamId || eintrag.source === "ai_roster_fill") continue;
    const key = `${eintrag.playerId}|${eintrag.fromTeamId}`;
    const liste = aus.get(key) ?? [];
    liste.push({ saison: saisonNummer(eintrag.seasonId), spieltag: spieltage.indexOf(eintrag.matchdayId ?? "") + 1, eintrag });
    aus.set(key, liste);
  }
  for (const liste of aus.values()) liste.sort((a, b) => a.saison - b.saison || a.spieltag - b.spieltag);
  MEMO.set(historie, aus);
  return aus;
}

/**
 * Wie steht dieser Spieler zum alten Klub? `null` = nie dort weggegangen oder ohne Groll und ohne Zuneigung.
 * `bisSpieltag` (Nummer ab 1, laufende Saison) schneidet spaetere Abgaenge ab, damit die Zeitung nie aus der Zukunft liest.
 */
export function wiedersehenLage(
  gameState: GameState,
  playerId: string,
  alterKlubId: string,
  bisSpieltag = Number.POSITIVE_INFINITY,
): { art: WiedersehenArt; staerke: number } | null {
  const jetzt = saisonNummer(gameState.season.id);
  const liste = abgaenge(gameState).get(`${playerId}|${alterKlubId}`);
  const letzter = liste?.filter((a) => a.saison < jetzt || (a.saison === jetzt && a.spieltag <= bisSpieltag)).at(-1);
  if (!letzter) return null;
  const paar = gameState.seasonState.klubBuch?.paare[playerId]?.[alterKlubId];
  const wert = paar ? paar.f + paar.b : 0;
  const grund = jetzt - letzter.saison < WIEDERSEHEN.grundSaisons ? letzter.eintrag.abgang : undefined;
  const hitze = grund === "wort" || grund === "spielzeit" || grund === "stimmung" ? WIEDERSEHEN.grundHitze[grund] : 0;
  if (hitze > 0 || wert <= WIEDERSEHEN.streitAb) return { art: "streit", staerke: hitze + Math.max(0, -wert) };
  return wert >= WIEDERSEHEN.gutAb ? { art: "gut", staerke: wert } : null;
}

/** Der Gegner laut Spielplan an diesem Spieltag. */
function gegnerAm(gameState: GameState, klubId: string, matchdayId: string): string | null {
  const f = (gameState.seasonState.schedule ?? []).find((x) => x.matchdayId === matchdayId && (x.homeTeamId === klubId || x.awayTeamId === klubId));
  if (!f) return null;
  const gegner = f.homeTeamId === klubId ? f.awayTeamId : f.homeTeamId;
  return gegner && gegner !== klubId ? gegner : null;
}

/** Die Wiedersehen eines Klubs an diesem Spieltag: seine Spieler, die auf ihren alten Klub treffen (heutiger Kader). */
export function wiedersehenAm(gameState: GameState, klubId: string, matchdayId: string): Wiedersehen[] {
  if (!menschenTeilAktiv(gameState, WIEDERSEHEN_TEIL, matchdayId)) return [];
  const alterKlubId = gegnerAm(gameState, klubId, matchdayId);
  if (!alterKlubId) return [];
  const aus: Wiedersehen[] = [];
  for (const r of gameState.rosters) {
    if (r.teamId !== klubId) continue;
    const lage = wiedersehenLage(gameState, r.playerId, alterKlubId);
    if (lage) aus.push({ playerId: r.playerId, klubId, alterKlubId, ...lage });
  }
  return aus;
}

/**
 * Die Zugabe fuer den Kader eines Klubs am laufenden Spieltag: wer im Streit ging, brennt (`spieler`); wessen Klub einen
 * solchen Heimkehrer als Gegner hat, ist als ganze Kabine dabei (`kabine`, einmal je Begegnung, egal wie viele es sind).
 */
export function wiedersehenZugaben(
  gameState: GameState,
  klubId: string,
  matchdayId: string | null | undefined = gameState.matchdayState?.matchdayId,
): Map<string, WiedersehenZugabe> {
  const aus = new Map<string, WiedersehenZugabe>();
  if (!matchdayId || !menschenTeilAktiv(gameState, WIEDERSEHEN_TEIL, matchdayId)) return aus;
  const gegner = gegnerAm(gameState, klubId, matchdayId);
  if (!gegner) return aus;
  const kabine = wiedersehenAm(gameState, gegner, matchdayId).some((w) => w.art === "streit");
  const eigene = new Set(wiedersehenAm(gameState, klubId, matchdayId).filter((w) => w.art === "streit").map((w) => w.playerId));
  if (!kabine && eigene.size === 0) return aus;
  for (const r of gameState.rosters) {
    if (r.teamId !== klubId) continue;
    const selbst = eigene.has(r.playerId);
    if (!selbst && !kabine) continue;
    aus.set(r.playerId, {
      form: (selbst ? WIEDERSEHEN.spieler.form : 0) + (kabine ? WIEDERSEHEN.kabine.form : 0),
      moral: (selbst ? WIEDERSEHEN.spieler.moral : 0) + (kabine ? WIEDERSEHEN.kabine.moral : 0),
    });
  }
  return aus;
}
