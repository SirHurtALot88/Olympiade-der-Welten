/**
 * SPUR MENSCHEN, Schritt „bekannte“ nach dem Spieltag: wer zu einem unserer Klubs gewechselt ist, bringt alte Mannschaftskameraden als
 * Bekannte mit (`lib/beziehungen/bekannte.ts`). Nur mit dem Teil `bekannte` (neue Spiele). Rueckweg `OLY_MENSCHEN_AUS=bekannte`.
 * NUR SERVER: die gemeinsame Geschichte fuer die Passung kommt aus der grossen Lore-Datei.
 */
import { BEKANNTE_TEIL, fuehreBekannteFort } from "@/lib/beziehungen/bekannte";
import { passungAusWerten, type PassungSeite } from "@/lib/beziehungen/passung";
import type { GameState } from "@/lib/data/olyDataTypes";
import { auslandKlubName } from "@/lib/market/ausland-direktkauf";
import { persoenlichkeitVon } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { lorePassungGeschichten } from "@/lib/resolve/lore-beziehungen-regel";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import type { MenschenSchritt } from "@/lib/season/menschen/kontext";

function passungPunkte(gameState: Pick<GameState, "players">): (a: string, b: string) => number {
  const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
  const geschichte = lorePassungGeschichten();
  const seite = (id: string): PassungSeite | null => {
    const p = spieler.get(id);
    return p ? { werte: persoenlichkeitVon(p).werte, race: p.race, alignment: p.alignment } : null;
  };
  return (a, b) => {
    const [x, y] = [seite(a), seite(b)];
    return x && y ? passungAusWerten(x, y, { geschichte: geschichte(a, b) }).punkte : 0;
  };
}

export const menschenBekannte: MenschenSchritt = (gameState, kontext) => {
  if (!menschenTeilAktiv(gameState, BEKANNTE_TEIL, kontext.matchdayId)) return gameState;
  const namen = new Map(gameState.teams.map((t) => [t.teamId, t.name] as const));
  return fuehreBekannteFort(gameState, {
    spieltag: kontext.gewertet,
    klubName: (id) => namen.get(id) ?? auslandKlubName(id) ?? id,
    passung: passungPunkte(gameState),
  });
};
