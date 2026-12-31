/**
 * SPUR MENSCHEN, Schritt „gespraech“ nach dem Spieltag: gehört M7 bis M9 (Ansprache, Versprechen, Form lenken).
 * M7a (Ansprache) ist gebaut: lib/morale/ansprache.ts.
 *
 * Regeln für das Paket: rein (neuer Stand oder dieselbe Referenz), vor jeder Wirkung `menschenTeilAktiv(gameState, "<teil>",
 * kontext.matchdayId)` fragen und den Teil in `MENSCHEN_TEILE` (lib/resolve/menschen-regel.ts) eintragen.
 */
import "@/lib/morale/beschwerde-gehalt-server";
import { kiWuerdeAngebotVorlegen } from "@/lib/contracts/ki-verlaengerung-in-saison";
import { aktuelleSaisonId, ereignisEintraege, mitEreignisBuch } from "@/lib/ereignisse/buch";
import { BESCHWERDE_NR } from "@/lib/ereignisse/katalog-beschwerde";
import { antwortRechtVon } from "@/lib/ereignisse/takt";
import type { EreignisEintrag } from "@/lib/ereignisse/typen";
import { anspracheNachSpieltag } from "@/lib/morale/ansprache";
import { abgangsZeichen, beschwerdenNachSpieltag } from "@/lib/morale/beschwerde";
import { ereignisseAktivFuer } from "@/lib/resolve/ereignisse";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { MenschenKontext, MenschenSchritt } from "@/lib/season/menschen/kontext";
import { meldung } from "@/lib/season/menschen/moral-verhalten";

/**
 * Was der Manager von den Wuenschen aus dem Gespraech erfaehrt: jeder offene Wunsch als Meldung (auch die Ruecknahme). Der heimliche
 * Abschied bleibt ohne Klartext, dafuer kommt je Stufe ein Zeichen aus der Kabine.
 */
function melde(vorher: GameState, nachher: GameState, kontext: MenschenKontext): GameState {
  if (vorher === nachher || !ereignisseAktivFuer(nachher)) return nachher;
  const schluessel = (w: { teamId: string; playerId: string }) => `${w.teamId}|${w.playerId}`;
  const alt = new Map((vorher.seasonState.wechselWuensche ?? []).map((w) => [schluessel(w), w]));
  const neu = new Map((nachher.seasonState.wechselWuensche ?? []).map((w) => [schluessel(w), w]));
  const eigenes = (teamId: string) => {
    const team = nachher.teams.find((t) => t.teamId === teamId);
    return team != null && antwortRechtVon(nachher, team) !== "ki";
  };
  const post: EreignisEintrag[] = [];
  for (const key of new Set([...alt.keys(), ...neu.keys()])) {
    const a = alt.get(key);
    const n = neu.get(key);
    const w = n ?? a!;
    const player = nachher.players.find((p) => p.id === w.playerId);
    if (!player || !w.beschwerde || !eigenes(w.teamId)) continue;
    const basis = { gameState: nachher, kontext, teamId: w.teamId, player, grund: null, grundId: null };
    if (w.beschwerde === "offen") {
      const will = n?.seit != null && a?.seit == null;
      const bleibt = !n && a?.seit != null && nachher.rosters.some((r) => r.teamId === w.teamId && r.playerId === w.playerId);
      if (!will && !bleibt) continue;
      const eigenerText = will
        ? [`Nach eurem Gespräch denkt ${player.name} an einen Wechsel.`, "Er bleibt nur, wenn der Grund erledigt ist und er wieder zufrieden ist."]
        : undefined;
      post.push(meldung({ ...basis, will, eigenerText }));
    } else if (n && n.tief > (a?.tief ?? 0)) {
      const zeichen = abgangsZeichen(nachher, w.teamId, w.playerId)[n.tief - 1];
      if (!zeichen) continue;
      const vorlage = meldung({ ...basis, will: true, eigenerText: [zeichen] });
      post.push({ ...vorlage, id: `${aktuelleSaisonId(nachher)}:${w.teamId}:${BESCHWERDE_NR}:zeichen:${player.id}:${n.tief}`, katalogNr: BESCHWERDE_NR, titel: "Aus der Kabine" });
    }
  }
  return post.length ? mitEreignisBuch(nachher, [...ereignisEintraege(nachher), ...post]) : nachher;
}

export const menschenGespraech: MenschenSchritt = (gameState, kontext) => {
  const nachBeschwerden = beschwerdenNachSpieltag(gameState, {
    matchdayId: kontext.matchdayId,
    gewertet: kontext.gewertet,
    istKi: (teamId) => {
      const team = gameState.teams.find((t) => t.teamId === teamId);
      return !team || antwortRechtVon(gameState, team) === "ki";
    },
  });
  return anspracheNachSpieltag(melde(gameState, nachBeschwerden, kontext), {
    matchdayId: kontext.matchdayId,
    naechsterMatchdayId: kontext.naechster ? (gameState.season?.matchdayIds?.[kontext.naechster - 1] ?? null) : null,
    // Immer am Stand vor den Ansprachen gefragt: so rechnet der Vertragsdienst seine Saisonwerte nur einmal.
    legtAngebotVor: (teamId, playerId) => kiWuerdeAngebotVorlegen({ saveId: kontext.saveId, gameState }, teamId, playerId),
  });
};
