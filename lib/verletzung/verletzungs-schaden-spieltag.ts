/**
 * FOLGESCHADEN JE SPIELTAG (V4, 30.12., Stempel `verletzungsSchaden`). EINE Buchung nach dem vollstaendig gewerteten Spieltag:
 * laufende Erholungen ruecken vor, neue Einsatzverletzungen dieses Spieltags (unsere Klubs und Ausland) koennen Attribute kosten.
 * Abgezogen wird im Abzug-Konto (`lib/leiden/attribut-abzug.ts`, Quelle "verletzung"): Wertung, Arena, KI, Marktwert und Anzeige sehen denselben Bogen.
 * Rein, saatfest, idempotent. Gilt die Regel nicht, werden alle Abzuege zurueckgegeben.
 *
 * Kein doppelter Abbau: Ausdauer- und Trainingsverletzungen kosten nie Werte (Trainingsverletzungen treffen nur Alte, die schon abbauen), und der
 * Saisonstart der Trainingsbilanz wandert mit, damit die Bremsen der Entwicklung den Verlust weder als Abbau noch als Luft fuer Zuwachs lesen.
 */
import type { GameState, Player, VerletzungsSchadenRecord } from "@/lib/data/olyDataTypes";
import { gibAbzuegeZurueck, setzeAttributAbzug, unbelasteterWert } from "@/lib/leiden/attribut-abzug";
import { verletzungsSchadenAktivFuer } from "@/lib/resolve/verletzungs-schaden";
import { parseSeasonNumber } from "@/lib/season/season-economy-factors";
import { withRefreshedDisciplineRatings } from "@/lib/training/matchday-training-accumulator";
import { artVonDiagnose } from "@/lib/verletzung/verletzungs-diagnosen";
import { restAbzug, wuerfleVerletzungsSchaden } from "@/lib/verletzung/verletzungs-schaden";
import type { VerletzungsSchwere } from "@/lib/verletzung/verletzungs-tabelle";

export type SchadenScope = { saveId: string; seasonId: string; matchdayId: string };

export const schadenRef = (eintrag: Pick<VerletzungsSchadenRecord, "id">) => `verletzung:${eintrag.id}`;

/** Der gemerkte Saisonstart macht jede Aenderung durch Verletzung mit (sie ist weder Training noch Entwicklung). */
function mitSaisonstart(vorher: Player, nachher: Player, seasonId: string): Player {
  const akku = nachher.seasonTrainingAccumulator;
  if (vorher === nachher || !akku?.startAttribute || akku.seasonId !== seasonId) return nachher;
  const alt = vorher.attributeSheetStats as unknown as Record<string, number>;
  const neu = nachher.attributeSheetStats as unknown as Record<string, number>;
  const start = { ...akku.startAttribute } as Record<string, number>;
  for (const [a, wert] of Object.entries(start)) start[a] = Math.round((wert + (neu[a]! - alt[a]!)) * 100) / 100;
  return { ...nachher, seasonTrainingAccumulator: { ...akku, startAttribute: start as typeof akku.startAttribute } };
}

/** Alle Folgeschaeden zuruecknehmen (Rueckweg). Ohne Schaeden derselbe Spielstand. */
export function entferneVerletzungsSchaeden(gameState: GameState): GameState {
  if (!gameState.players.some((p) => p.verletzungsSchaeden)) return gameState;
  const players = gameState.players.map((player) => {
    if (!player.verletzungsSchaeden) return player;
    const zurueck = { ...mitSaisonstart(player, gibAbzuegeZurueck(player, "verletzung"), gameState.season.id) };
    delete zurueck.verletzungsSchaeden;
    return zurueck;
  });
  return withRefreshedDisciplineRatings({ ...gameState, players });
}

type Fall = {
  id: string;
  matchdayId: string;
  /** Letzter Spieltag des Ausfalls; `null` = bis Saisonende. */
  ausBis: string | null;
  diagnose: string | null;
  art: string;
  schwere: Exclude<VerletzungsSchwere, "leicht">;
};

const schwereAusDauer = (dauer: number): VerletzungsSchwere => (dauer >= 9 ? "sehr_schwer" : dauer >= 4 ? "schwer" : dauer >= 2 ? "mittel" : "leicht");

/** Neue Faelle, die Werte kosten KOENNEN: je Spieler die Einsatzverletzungen ab „mittel“ (unsere Klubs dieses Spieltags, Ausland alle der Saison). */
function sammleFaelle(gameState: GameState, scope: SchadenScope): Map<string, Fall[]> {
  const faelle = new Map<string, Fall[]>();
  const merke = (playerId: string, fall: Fall) => faelle.set(playerId, [...(faelle.get(playerId) ?? []), fall]);
  for (const e of gameState.seasonState.injuryEvents ?? []) {
    if (e.seasonId !== scope.seasonId || e.matchdayId !== scope.matchdayId || e.result !== "injured" || e.ursache !== "einsatz") continue;
    if (!e.schwere || e.schwere === "leicht" || !e.art) continue;
    merke(e.playerId, { id: e.eventId, matchdayId: e.matchdayId, ausBis: e.unavailableUntil ?? null, diagnose: e.diagnose ?? null, art: e.art, schwere: e.schwere });
  }
  // Auslandsklubs werten nach uns: ihre juengsten Verletzungen kommen erst am naechsten Spieltag hier an. Gespeichert ist [Spieler, Spieltag, Dauer, Name].
  const wertung = gameState.schattenWelt?.wertung;
  if (wertung && wertung.saison === parseSeasonNumber(scope.seasonId)) {
    const spieltage = gameState.season.matchdayIds ?? [];
    for (const [playerId, spieltag, dauer, diagnose] of wertung.verletzungen ?? []) {
      const schwere = schwereAusDauer(dauer);
      const art = diagnose ? artVonDiagnose(diagnose) : null;
      if (schwere === "leicht" || !art) continue;
      merke(playerId, {
        id: `ausland:${scope.seasonId}:${playerId}:${spieltag}`,
        matchdayId: spieltage[spieltag - 1] ?? scope.matchdayId,
        ausBis: spieltage[spieltag + dauer - 1] ?? null,
        diagnose: diagnose ?? null,
        art,
        schwere,
      });
    }
  }
  return faelle;
}

export function bucheVerletzungsSchadenNachSpieltag(gameState: GameState, scope: SchadenScope): GameState {
  if (!verletzungsSchadenAktivFuer(gameState, scope.matchdayId)) return entferneVerletzungsSchaeden(gameState);
  const spieltage = gameState.season.matchdayIds ?? [];
  const index = spieltage.indexOf(scope.matchdayId);
  const marke = `${scope.seasonId}:${scope.matchdayId}`;
  const faelle = sammleFaelle(gameState, scope);

  let geaendert = false;
  const players = gameState.players.map((original) => {
    const neueFaelle = faelle.get(original.id);
    if (!neueFaelle && !original.verletzungsSchaeden?.some((s) => !s.fertig)) return original;
    let player = original;
    const eintraege: VerletzungsSchadenRecord[] = [];
    let anders = false;

    // Erholung: ein Schritt je Spieltag, den er nach dem Ausfall wieder verfuegbar war (ueber das Saisonende hinweg in der neuen Saison).
    for (const s of original.verletzungsSchaeden ?? []) {
      const zurueck = s.seit.seasonId !== scope.seasonId || (s.ausBis != null && index > spieltage.indexOf(s.ausBis));
      if (s.fertig || s.zuletzt === marke || !zurueck) {
        eintraege.push(s);
        continue;
      }
      const schritt = s.schritt + 1;
      player = setzeAttributAbzug(player, "verletzung", schadenRef(s), restAbzug(s, schritt));
      eintraege.push({ ...s, schritt, zuletzt: marke, ...(schritt >= s.dauer ? { fertig: { seasonId: scope.seasonId, matchdayId: scope.matchdayId } } : {}) });
      anders = true;
    }

    for (const fall of neueFaelle ?? []) {
      if (eintraege.some((s) => s.id === fall.id)) continue;
      const basis = player;
      const wurf = wuerfleVerletzungsSchaden({
        saat: `${scope.saveId}:${fall.id}`,
        schwere: fall.schwere,
        art: fall.art,
        wert: (a) => unbelasteterWert(basis, a),
      });
      if (!wurf) continue;
      const ref = schadenRef(fall);
      player = setzeAttributAbzug(player, "verletzung", ref, wurf.ziel);
      const verlust = player.attributAbzuege?.find((z) => z.quelle === "verletzung" && z.ref === ref)?.werte;
      if (!verlust) continue;
      eintraege.push({
        id: fall.id,
        seit: { seasonId: scope.seasonId, matchdayId: fall.matchdayId },
        ausBis: fall.ausBis,
        diagnose: fall.diagnose,
        art: fall.art,
        schwere: fall.schwere,
        verlust,
        zurueckAnteil: wurf.zurueckAnteil,
        dauer: wurf.dauer,
        schritt: 0,
      });
      anders = true;
    }

    if (!anders) return original;
    geaendert = true;
    return { ...mitSaisonstart(original, player, scope.seasonId), verletzungsSchaeden: eintraege };
  });

  return geaendert ? withRefreshedDisciplineRatings({ ...gameState, players }) : gameState;
}
