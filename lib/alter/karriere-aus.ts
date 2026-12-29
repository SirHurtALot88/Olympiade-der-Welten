/**
 * KARRIEREENDE DURCH SCHWERE VERLETZUNG (29.12., Teil `karriere-verletzung`; Regel docs/regeln/karriere-ende.md).
 *
 * Chris (28.12.): super selten; faellt der Spieler aus, verlaesst er das Team zum Saisonende, bis dahin laeuft das Gehalt,
 * der Restvertrag endet ohne Kosten und zu Beginn der naechsten Saison kommt der Nachfolger.
 *
 * KEIN ZWEITER WEG: der Fall ist ein Eintrag im Buch `seasonState.karriereBuch` (wie jedes Karriereende, ohne `ansage`,
 * also sofort oeffentlich). Saisonende, Nachfolger, Akte, "Letzte Saison" und die KI-Nachfolgesuche laufen damit wie gehabt.
 *
 * In der Liga nur als Folge einer echten Einsatzverletzung (schwer oder sehr schwer), im Ausland mit gleicher Haeufigkeit.
 * Deterministisch (Spielstand, Ereignis bzw. Saison und Spieler), nie `Math.random`. Idempotent.
 */
import type { GameState, InjuryEventRecord, KarriereBuch, KarriereEndeEntscheidung } from "@/lib/data/olyDataTypes";
import { KARRIERE_VERLETZUNG_TEIL } from "@/lib/alter/karriere-aus-lesen";
import { hash, lebenslaufAlter, strom } from "@/lib/alter/lebenslauf";
import { aushaengeschildPlatz, aushaengeschildSpieler } from "@/lib/sponsors/sponsor-sterne-ziele";
import { getCurrentSeasonNumber } from "@/lib/foundation/season-history-clamp";
import { UNVERKAEUFLICH_GRUND } from "@/lib/market/unverkaeuflich";
import { alterRegelFuer } from "@/lib/resolve/alter-regel";
import { karriereEndeAktivFuer } from "@/lib/resolve/karriere-ende";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";

/** `@stellschraube` Haeufigkeit: Ziel 2 bis 3 Faelle je Saison in der ganzen Welt, in unserer Liga etwa einer alle zwei Saisons. Kein Deckel. */
export const KARRIERE_AUS_ZAHLEN = {
  /** Chance, dass eine echte Einsatzverletzung dieser Schwere die Karriere beendet. */
  jeVerletzung: { schwer: 0.017, sehr_schwer: 0.06 },
  /** Ausland (keine Verletzung im Bild): Chance je Spieler und Saison. */
  auslandJeSaison: 0.00082,
  /** Ab diesem Alter je Jahr etwas eher. */
  altersAb: 28,
  jeJahr: 0.06,
} as const;

export function karriereAusAltersFaktor(alter: number | null): number {
  return 1 + Math.max(0, (alter ?? KARRIERE_AUS_ZAHLEN.altersAb) - KARRIERE_AUS_ZAHLEN.altersAb) * KARRIERE_AUS_ZAHLEN.jeJahr;
}

/** Chance einer Verletzung, die Karriere zu beenden; leicht und mittel nie. */
export function karriereAusChance(schwere: InjuryEventRecord["schwere"], alter: number | null): number {
  const basis = schwere === "schwer" || schwere === "sehr_schwer" ? KARRIERE_AUS_ZAHLEN.jeVerletzung[schwere] : 0;
  return basis * karriereAusAltersFaktor(alter);
}

export function karriereAusAktiv(gameState: GameState): boolean {
  return (
    menschenTeilAktiv(gameState, KARRIERE_VERLETZUNG_TEIL) &&
    karriereEndeAktivFuer(gameState as never) &&
    alterRegelFuer(gameState as never) === "neu" &&
    (gameState.playerLifecycle?.length ?? 0) > 0
  );
}

export type KarriereAusFall = KarriereEndeEntscheidung & { verletzung: NonNullable<KarriereEndeEntscheidung["verletzung"]> };

function gebuchteSpieltage(gameState: GameState): number {
  return new Set((gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === gameState.season.id).map((r) => r.matchdayId)).size;
}

/** Die neuen Faelle dieser Saison (noch nicht im Buch). Rein. */
export function neueKarriereAusFaelle(saveId: string, gameState: GameState): KarriereAusFall[] {
  const saison = getCurrentSeasonNumber(gameState);
  if (saison == null) return [];
  const buch = gameState.seasonState.karriereBuch?.seasonId === gameState.season.id ? gameState.seasonState.karriereBuch : null;
  if (buch?.ausgefuehrt) return [];
  const schon = new Set((buch?.entscheidungen ?? []).filter((e) => e.verletzung).map((e) => e.playerId));
  const lebenVon = new Map((gameState.playerLifecycle ?? []).map((l) => [l.playerId, l] as const));
  const spieltage = gameState.season.matchdayIds ?? [];
  const faelle: KarriereAusFall[] = [];
  const neu = (playerId: string, teamId: string | null, auslandKlubId: string | null, alter: number, verletzung: KarriereAusFall["verletzung"]) => {
    schon.add(playerId);
    faelle.push({ playerId, teamId, auslandKlubId, alter, zusatzJahre: 0, chance: 0, ende: true, verletzung });
  };

  for (const event of gameState.seasonState.injuryEvents ?? []) {
    if (event.seasonId !== gameState.season.id || event.result !== "injured" || event.ursache !== "einsatz" || schon.has(event.playerId)) continue;
    const lauf = lebenVon.get(event.playerId);
    if (!lauf) continue;
    const alter = lebenslaufAlter(lauf, saison);
    const chance = karriereAusChance(event.schwere, alter);
    if (chance <= 0 || strom(hash(`${saveId}:karriere-aus:${event.eventId}`))() >= chance) continue;
    const teamId = gameState.rosters.find((r) => r.playerId === event.playerId)?.teamId;
    if (!teamId) continue;
    neu(event.playerId, teamId, null, alter, {
      matchdayId: event.matchdayId,
      spieltag: spieltage.indexOf(event.matchdayId) + 1,
      diagnose: event.diagnose ?? null,
      disziplinId: event.disziplinId ?? null,
    });
  }

  // AUSLAND: je Spieler und Saison ein Los, an einem festen Spieltag.
  const gebucht = gebuchteSpieltage(gameState);
  const unsere = new Set(gameState.rosters.map((r) => r.playerId));
  for (const klub of gameState.schattenWelt?.teams ?? []) {
    for (const vertrag of klub.spieler) {
      if (schon.has(vertrag.p) || unsere.has(vertrag.p)) continue;
      const lauf = lebenVon.get(vertrag.p);
      if (!lauf) continue;
      const alter = lebenslaufAlter(lauf, saison);
      const rnd = strom(hash(`${saveId}:karriere-aus-ausland:${saison}:${vertrag.p}`));
      if (rnd() >= KARRIERE_AUS_ZAHLEN.auslandJeSaison * karriereAusAltersFaktor(alter)) continue;
      const spieltag = 1 + Math.floor(rnd() * Math.max(1, spieltage.length));
      if (spieltag > gebucht) continue;
      neu(vertrag.p, null, klub.id, alter, { matchdayId: spieltage[spieltag - 1] ?? "", spieltag, diagnose: null, disziplinId: null });
    }
  }
  return faelle;
}

/** Buch, Ausfall bis Saisonende und alles Laufende. Ohne neue Faelle DIESELBE Referenz. Briefe schreibt `karriere-aus-meldungen.ts`. */
export function bucheKarriereAus<T extends GameState>(saveId: string, gameState: T): T {
  if (!karriereAusAktiv(gameState)) return gameState;
  const faelle = neueKarriereAusFaelle(saveId, gameState);
  if (faelle.length === 0) return gameState;
  const ids = new Set(faelle.map((f) => f.playerId));
  const s = gameState.seasonState;
  const saisonId = gameState.season.id;
  const gebucht = gebuchteSpieltage(gameState);
  const vorhanden = s.karriereBuch?.seasonId === saisonId ? s.karriereBuch : null;
  // Haengt ein Sponsorziel an ihm, gilt der Stand von heute.
  for (const f of faelle) {
    if (f.teamId && aushaengeschildSpieler(gameState, f.teamId)?.id === f.playerId) f.verletzung.sponsorPlatz = aushaengeschildPlatz(gameState, f.teamId);
  }
  const buch: KarriereBuch = vorhanden
    ? { ...vorhanden, entscheidungen: [...vorhanden.entscheidungen.filter((e) => !ids.has(e.playerId)), ...faelle] }
    : { seasonId: saisonId, saison: getCurrentSeasonNumber(gameState)!, spieltag: gebucht, entscheidungen: faelle, ausgefuehrt: false, wiedergeboren: false, vorDerMitte: true };

  const spieltage = gameState.season.matchdayIds ?? [];
  const letzter = spieltage[spieltage.length - 1];
  const fallVon = new Map(faelle.map((f) => [f.playerId, f] as const));
  const istFallEreignis = (e: InjuryEventRecord) =>
    e.seasonId === saisonId && e.result === "injured" && e.ursache === "einsatz" && fallVon.get(e.playerId)?.verletzung.matchdayId === e.matchdayId;

  const md = gameState.matchdayState?.matchdayId ?? null;
  const lebt = (status: string) => status !== "abgelehnt" && status !== "ausgefuehrt" && status !== "zurueckgezogen" && status !== "gescheitert";
  const welt = gameState.schattenWelt;
  const auslandFaelle = faelle.filter((f) => f.auslandKlubId);
  const wertung = welt?.wertung;

  return {
    ...gameState,
    ...(welt && wertung && auslandFaelle.length
      ? {
          schattenWelt: {
            ...welt,
            wertung: {
              ...wertung,
              verletzungen: [
                ...(wertung.verletzungen ?? []).filter((v) => !ids.has(v[0])),
                ...auslandFaelle.map((f) => [f.playerId, f.verletzung.spieltag, spieltage.length, "Karriereende"] as [string, number, number, string]),
              ],
            },
          },
        }
      : {}),
    seasonState: {
      ...s,
      karriereBuch: buch,
      injuryEvents: s.injuryEvents?.map((e) =>
        istFallEreignis(e) ? { ...e, karriereAus: true as const, unavailableUntil: letzter ?? null, unavailableForMatchdays: Math.max(1, spieltage.length - spieltage.indexOf(e.matchdayId) - 1) } : e,
      ),
      playerAvailabilityState: s.playerAvailabilityState?.map((v) =>
        ids.has(v.playerId) && v.injuryStatus !== "healthy" ? { ...v, injuryStatus: "injured" as const, injuryUntilMatchday: letzter } : v,
      ),
      // Laufende Gespraeche und Vormerkungen enden, ohne Wortbruch; schon bezahltes Geld holt `transfer-geld-sofort` zurueck.
      ...(s.angebote
        ? { angebote: s.angebote.map((a) => (ids.has(a.playerId) && lebt(a.status) ? { ...a, status: "abgelehnt" as const, reserviert: 0, grund: UNVERKAEUFLICH_GRUND, aktualisiertAm: md } : a)) }
        : {}),
      ...(s.auslandsAngebotListe
        ? {
            auslandsAngebotListe: s.auslandsAngebotListe.map((a) =>
              ids.has(a.playerId) && (a.status === "offen" || a.status === "angenommen") ? { ...a, status: "entfallen" as const, grund: UNVERKAEUFLICH_GRUND } : a,
            ),
          }
        : {}),
      ...(s.vorvertraege
        ? { vorvertraege: s.vorvertraege.map((v) => (ids.has(v.playerId) && (v.status === "offen" || v.status === "zugesagt") ? { ...v, status: "gescheitert" as const, grund: "karriereende" } : v)) }
        : {}),
      ...(s.verkaufVormerkungen
        ? { verkaufVormerkungen: s.verkaufVormerkungen.filter((v) => !ids.has(gameState.rosters.find((r) => r.id === v.activePlayerId)?.playerId ?? "")) }
        : {}),
      ...(s.kaufVormerkungen ? { kaufVormerkungen: s.kaufVormerkungen.filter((v) => !ids.has(v.playerId)) } : {}),
    },
  } as T;
}
