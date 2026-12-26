/**
 * SPUR MENSCHEN, Schritt „beziehungen“ nach dem Spieltag: M3 ZUSAMMENWACHSEN (26.12.). Die Folgen aus M5/M6 kommen spaeter dazu.
 *
 * Liest die gerade gebuchten Zeilen des Spieltags (wer stand fuer welches Team in welcher Disziplin, Sieg, Remis oder Niederlage wie in der
 * Bilanzspalte 3P-2P-U-N) und bucht sie ueber `wachseZusammen` auf die Beziehungen. Alle Klubs der Liga gleich, ob Mensch oder KI.
 *
 * Gilt nur mit dem Teil „beziehungen“ im Stempel `menschenRegel` (neue Spiele) UND mit der Regel `spielerBeziehungenRegel`; sonst
 * dieselbe Referenz. Wertungsneutral gegenueber dem gebuchten Spieltag.
 *
 * NUR SERVER: die gemeinsame Geschichte (sie bestimmt die Passung) kommt aus der grossen Lore-Datei.
 */
import { passungAusWerten, type PassungSeite, type PassungWort } from "@/lib/beziehungen/passung";
import { mitPaarGemeldet, paarEintrag, paarStufen, stempleSpielerBeziehungen, type SpielerBeziehungenStand } from "@/lib/beziehungen/spieler-beziehungen";
import { wachseZusammen, type GemeinsamerEinsatz } from "@/lib/beziehungen/zusammenwachsen";
import type { GameState } from "@/lib/data/olyDataTypes";
import { persoenlichkeitVon } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { lorePassungGeschichten } from "@/lib/resolve/lore-beziehungen-regel";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import { spielerBeziehungenRegelAktivFuer } from "@/lib/resolve/spieler-beziehungen-regel";
import type { MenschenSchritt } from "@/lib/season/menschen/kontext";
import { bilanzArtDerZeile } from "@/lib/standings/standings-bilanz";

/** Wer an diesem Spieltag je Team und Disziplin zusammen stand, mit dem Ausgang aus der Bilanz. */
export function gemeinsameEinsaetzeVon(gameState: GameState, matchdayId: string): GemeinsamerEinsatz[] {
  const { seasonState } = gameState;
  const gewertet = new Set(
    (seasonState.matchdayResults ?? [])
      .filter((r) => r.seasonId === seasonState.seasonId && r.matchdayId === matchdayId && r.status === "preview_applied")
      .map((r) => r.id),
  );
  if (gewertet.size === 0) return [];
  const schluessel = (z: { matchdayResultId: string; teamId: string; disciplineSide: string }) => `${z.matchdayResultId}|${z.teamId}|${z.disciplineSide}`;
  const spieler = new Map<string, string[]>();
  for (const zeile of seasonState.playerDisciplinePerformances ?? []) {
    if (!gewertet.has(zeile.matchdayResultId)) continue;
    const liste = spieler.get(schluessel(zeile));
    if (liste) liste.push(zeile.playerId);
    else spieler.set(schluessel(zeile), [zeile.playerId]);
  }
  const einsaetze: GemeinsamerEinsatz[] = [];
  for (const zeile of seasonState.disciplineResults ?? []) {
    if (!gewertet.has(zeile.matchdayResultId)) continue;
    const art = bilanzArtDerZeile(zeile);
    const spielerIds = spieler.get(schluessel(zeile));
    if (!art || !spielerIds || spielerIds.length < 2) continue;
    einsaetze.push({ teamId: zeile.teamId, spielerIds, ausgang: art === "N" ? "niederlage" : art === "U" ? "remis" : "sieg" });
  }
  return einsaetze;
}

/** Passung je Paar aus Wesen, Volk und Lore-Geschichte; die Charakterwerte werden je Spieler nur einmal gerechnet. */
export function passungWortNachschlagen(gameState: Pick<GameState, "players">): (a: string, b: string) => PassungWort {
  const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
  const seiten = new Map<string, PassungSeite | null>();
  const seite = (id: string): PassungSeite | null => {
    let s = seiten.get(id);
    if (s === undefined) {
      const p = spieler.get(id);
      s = p ? { werte: persoenlichkeitVon(p).werte, race: p.race, alignment: p.alignment } : null;
      seiten.set(id, s);
    }
    return s;
  };
  const geschichte = lorePassungGeschichten();
  return (a, b) => {
    const [x, y] = [seite(a), seite(b)];
    return x && y ? passungAusWerten(x, y, { geschichte: geschichte(a, b) }).wort : "neutral";
  };
}

/**
 * KABINEN-BRIEFE (M6 b): wer beim ersten gemeinsamen Einsatz schon befreundet oder verfeindet war (Vorgeschichte, gekaufter Freund), ist nicht
 * „zusammengewachsen“. Diese Stufen gelten ab hier als bekannt.
 */
function merkeVorgeschichte(vorher: SpielerBeziehungenStand | null | undefined, nachher: SpielerBeziehungenStand, einsaetze: readonly GemeinsamerEinsatz[]): SpielerBeziehungenStand {
  let stand = nachher;
  for (const { spielerIds } of einsaetze) {
    for (const a of spielerIds) {
      for (const b of spielerIds) {
        if (a >= b || paarEintrag(vorher, a, b)?.gemeinsam) continue;
        stand = mitPaarGemeldet(stand, a, b, paarStufen(vorher, a, b));
      }
    }
  }
  return stand;
}

export const menschenBeziehungen: MenschenSchritt = (gameState, kontext) => {
  if (!menschenTeilAktiv(gameState, "beziehungen", kontext.matchdayId)) return gameState;
  if (!spielerBeziehungenRegelAktivFuer(gameState, kontext.matchdayId)) return gameState;
  const einsaetze = gemeinsameEinsaetzeVon(gameState, kontext.matchdayId);
  if (einsaetze.length === 0) return gameState;
  const mitStand = stempleSpielerBeziehungen(gameState);
  const spielerBeziehungen = wachseZusammen(
    mitStand.seasonState.spielerBeziehungen,
    einsaetze,
    passungWortNachschlagen(mitStand),
    mitStand.seasonState.seasonId,
  );
  const gemerkt = menschenTeilAktiv(gameState, "kabine-paare", kontext.matchdayId)
    ? merkeVorgeschichte(mitStand.seasonState.spielerBeziehungen, spielerBeziehungen, einsaetze)
    : spielerBeziehungen;
  return { ...mitStand, seasonState: { ...mitStand.seasonState, spielerBeziehungen: gemerkt } };
};
