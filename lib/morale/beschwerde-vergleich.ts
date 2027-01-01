/**
 * DAS GESPRAECH, DER VERGLEICH (28.12., Lebendige Welt Schritt 5, Menschen-Teil "gespraech-zwei"; docs/regeln/menschen.md).
 *
 * Wer beschwert sich worueber, und wie weit geht er? Reine Rechnung aus dem Spielstand, nichts wird gespeichert.
 * Mensch und KI gleich. Alle Zahlen sind Vorschlaege und ungemessen.
 */
import type { GameState, Player, RosterEntry } from "@/lib/data/olyDataTypes";
import { getCachedPlayerSeasonPerformanceMap } from "@/lib/foundation/player-season-performance";
import { istVerletzt } from "@/lib/marketing/marketing-kontext";
import { leistungsStufeFuer } from "@/lib/morale/leistung-vergleich";
import { getPlayerRosterStrength } from "@/lib/morale/player-morale-service";
import { ausfallTage, istAbgefallen } from "@/lib/morale/wort-zaehlt";
import { berechnePersoenlichkeitsWerte } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import { starLohnAktivFuer } from "@/lib/resolve/star-lohn";
import { erwarteteRolleImTeam } from "@/lib/contracts/tisch-vertragspunkte";
import { rollenIndex } from "@/lib/market/kaderrolle";
import { sperreFuer } from "@/lib/resolve/schiri-karten";

export const GESPRAECH_ZWEI_TEIL = "gespraech-zwei";

export const BESCHWERDE = {
  /** Der Verglichene steht mindestens so viele Raenge tiefer und ist mindestens um diesen Anteil schwaecher. */
  raenge: 3,
  schwaecher: 0.1,
  einsaetze: 4,
  starkEinsaetze: 6,
  /** „Klar mehr Gehalt“: mindestens dieser Faktor UND dieser Betrag (C). */
  gehaltFaktor: 1.2,
  gehaltBetrag: 0.5,
  starkGehaltFaktor: 1.4,
  /** Frueher gibt es nichts zu vergleichen. */
  abGewertet: 4,
  /** Laut ab diesem Wert (Rampenlicht oder Aggressivitaet): nur solche gehen an die Presse. */
  lautAb: 63,
  /** Still und heimlich geht nur, wer weder treu noch fair ist (beides darunter; rund 8 % der Kader). */
  heimlichUnter: 37,
} as const;

export type BeschwerdeGrund = "einsaetze" | "gehalt";

export type Beschwerde = {
  playerId: string;
  vergleichId: string;
  grund: BeschwerdeGrund;
  stark: boolean;
  /** "gespraech" = er kommt unter vier Augen; "heimlich" = er sagt nichts und sieht sich um. */
  stufe: "gespraech" | "heimlich";
  rang: number;
  vergleichRang: number;
  einsaetze: number;
  vergleichEinsaetze: number;
  gehalt: number;
  vergleichGehalt: number;
  /** Nur Gehalt: alle, die „klar mehr“ bekommen; wer davon zaehlt, entscheidet `beschwerde-gehalt.ts`. */
  gehaltsVergleiche?: Array<Pick<Beschwerde, "vergleichId" | "vergleichRang" | "vergleichEinsaetze" | "vergleichGehalt">>;
  /** Nur Gehalt, nach der Pruefung: was er verlangt. */
  wunsch?: number;
};

export const gespraechZweiAktiv = (gameState: GameState, matchdayId?: string | null) => menschenTeilAktiv(gameState, GESPRAECH_ZWEI_TEIL, matchdayId);

export function charakterVon(player: Player) {
  const w = berechnePersoenlichkeitsWerte(player);
  const zuege = new Set([...(player.traitsPositive ?? []), ...(player.traitsNegative ?? [])].map((t) => String(t).toLowerCase().replace(/[^a-z]/g, "")));
  return {
    werte: w,
    laut: w.RAM >= BESCHWERDE.lautAb || w.AGG >= BESCHWERDE.lautAb,
    heimlich: w.LOY < BESCHWERDE.heimlichUnter && w.FAI < BESCHWERDE.heimlichUnter,
    soeldner: zuege.has("mercenary") || w.LOY < BESCHWERDE.heimlichUnter,
    /** Schluckt Kleinigkeiten: ruhig oder ausdruecklich treu. */
    ruhig: zuege.has("loyal") || (w.AGG < 50 && w.RAM < 50),
  };
}

/** Erst in dieser Saison mitten im Betrieb gekommen: seine Einsaetze sind nicht vergleichbar. */
function neuMittendrin(gameState: GameState): Set<string> {
  const erster = gameState.season.matchdayIds?.[0];
  return new Set(
    (gameState.transferHistory ?? []).flatMap((h) => (h.seasonId === gameState.season.id && h.toTeamId && h.matchdayId && h.matchdayId !== erster ? [h.playerId] : [])),
  );
}

/** Alle berechtigten Beschwerden eines Kaders, die dringendste zuerst. */
export function beschwerdenIm(gameState: GameState, teamId: string, gewertet: number): Beschwerde[] {
  if (gewertet < BESCHWERDE.abGewertet) return [];
  const spieler = new Map(gameState.players.map((p) => [p.id, p]));
  const kader = gameState.rosters
    .flatMap((eintrag: RosterEntry) => {
      const player = eintrag.teamId === teamId && !eintrag.leihe ? spieler.get(eintrag.playerId) : undefined;
      return player ? [{ eintrag, player, staerke: getPlayerRosterStrength(player, eintrag) }] : [];
    })
    .sort((a, b) => b.staerke - a.staerke || a.player.id.localeCompare(b.player.id));
  if (kader.length <= BESCHWERDE.raenge) return [];
  const leistung = getCachedPlayerSeasonPerformanceMap(gameState);
  const einsaetze = (id: string) => leistung.get(id)?.appearances ?? 0;
  const neu = neuMittendrin(gameState);
  const matchdayId = gameState.matchdayState?.matchdayId;

  const funde: Array<Beschwerde & { gewicht: number }> = [];
  const starLohn = starLohnAktivFuer(gameState);
  kader.forEach((ich, i) => {
    const id = ich.player.id;
    const tiefere = kader.slice(i + BESCHWERDE.raenge).filter((o) => o.staerke <= ich.staerke * (1 - BESCHWERDE.schwaecher));
    if (!tiefere.length) return;
    const zusage = ich.eintrag.rollenVersprechen;
    const fehlte = zusage ? ausfallTage(gameState, zusage) : 0;
    // STAR_LOHN: wer ueber die Rolle in seinem Vertrag hinausgewachsen ist, meldet sich bei jedem schwaecheren Besserverdiener, zuerst und ohne zu schlucken.
    const gewachsen = starLohn && zusage != null && rollenIndex(erwarteteRolleImTeam(gameState, teamId, ich.player)) < rollenIndex(zusage.rolle);
    let beste: (Beschwerde & { gewicht: number }) | null = null;
    const gehaltsVergleiche: NonNullable<Beschwerde["gehaltsVergleiche"]> = [];
    for (const o of tiefere) {
      const basis = {
        playerId: id,
        vergleichId: o.player.id,
        rang: i + 1,
        vergleichRang: kader.indexOf(o) + 1,
        einsaetze: einsaetze(id),
        vergleichEinsaetze: einsaetze(o.player.id),
        gehalt: ich.eintrag.salary,
        vergleichGehalt: o.eintrag.salary,
      };
      const mehr = neu.has(id) || neu.has(o.player.id) ? 0 : basis.vergleichEinsaetze - basis.einsaetze - fehlte;
      const faktor = basis.gehalt > 0 ? basis.vergleichGehalt / basis.gehalt : 1;
      const geld = gewachsen
        ? basis.vergleichGehalt > basis.gehalt
        : faktor >= BESCHWERDE.gehaltFaktor && basis.vergleichGehalt - basis.gehalt >= BESCHWERDE.gehaltBetrag;
      if (geld) gehaltsVergleiche.push({ vergleichId: basis.vergleichId, vergleichRang: basis.vergleichRang, vergleichEinsaetze: basis.vergleichEinsaetze, vergleichGehalt: basis.vergleichGehalt });
      // Spielzeit geht vor Geld.
      const fund =
        mehr >= BESCHWERDE.einsaetze
          ? { grund: "einsaetze" as const, stark: mehr >= BESCHWERDE.starkEinsaetze, gewicht: 100 + mehr }
          : geld
            ? { grund: "gehalt" as const, stark: gewachsen || faktor >= BESCHWERDE.starkGehaltFaktor, gewicht: gewachsen ? 200 + faktor : faktor }
            : null;
      if (fund && (!beste || fund.gewicht > beste.gewicht)) beste = { ...basis, ...fund, stufe: "gespraech" };
    }
    if (!beste) return;
    if (beste.grund === "gehalt") beste.gehaltsVergleiche = gehaltsVergleiche.sort((a, b) => b.vergleichGehalt - a.vergleichGehalt || a.vergleichId.localeCompare(b.vergleichId));
    // Sperre, Verletzung oder eigene Schwaeche: kein Grund zur Beschwerde (Regeln aus Schritt 2).
    if (istVerletzt(gameState, id, teamId) || (matchdayId && sperreFuer(gameState, id, matchdayId))) return;
    if ((zusage && istAbgefallen(gameState, teamId, ich.player, zusage)) || leistungsStufeFuer(gameState, id) === "schwach") return;
    const charakter = charakterVon(ich.player);
    if (charakter.heimlich) beste.stufe = "heimlich";
    // Schlucken: ruhige und treue Spieler tragen Kleinigkeiten nicht vor.
    else if (!beste.stark && charakter.ruhig) return;
    funde.push(beste);
  });
  return funde
    .sort((a, b) => Number(b.stark) - Number(a.stark) || b.gewicht - a.gewicht || a.playerId.localeCompare(b.playerId))
    .map(({ gewicht: _gewicht, ...f }) => f);
}
