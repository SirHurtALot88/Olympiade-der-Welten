/**
 * EIN HANDSCHLAG GILT (27.12., Stempel `vermittlerBieter`, nur neue Spiele; Doku `docs/regeln/vermittler-bieter.md`).
 *
 * Solange eine Einigung für einen Spieler eines KI-Klubs lebt, nimmt dieser Klub nichts anderes für ihn an (Klub oder Ausland) und nichts
 * anderes wird vorher bezahlt. Und was trotzdem platzt, steht beim Menschen im Postfach. Rein, ohne node:-Importe.
 */
import type { GameLogEntry, GameState } from "@/lib/data/olyDataTypes";
import { angebotGrundText } from "@/lib/market/angebot-lesen";
import { vereinsName } from "@/lib/market/ausland-direktkauf";
import { kiEntscheidetAbgabe } from "@/lib/market/erwarteter-kader";
import { ZUSAGE_GEPLATZT_KENNUNG } from "@/lib/market/kauf-zusage";
import { vermittlerBieterAktivFuer } from "@/lib/resolve/vermittler-bieter";

export type Handschlag = { id: string; art: "angebot" | "ausland"; verkaeuferTeamId: string; kaeuferTeamId: string };

/** Die lebende Einigung über einen Spieler, den eine KI abgibt; `null` ohne Regel, ohne Einigung oder bei einem Menschen als Verkäufer. */
export function handschlagFuer(gameState: GameState, playerId: string): Handschlag | null {
  if (!vermittlerBieterAktivFuer(gameState)) return null;
  const saison = gameState.season.id;
  const klub = (gameState.seasonState.angebote ?? []).find(
    (a) => a.seasonId === saison && a.playerId === playerId && a.status === "angenommen" && kiEntscheidetAbgabe(gameState, a.verkaeuferTeamId),
  );
  if (klub) return { id: klub.id, art: "angebot", verkaeuferTeamId: klub.verkaeuferTeamId, kaeuferTeamId: klub.kaeuferTeamId };
  const ausland = (gameState.seasonState.auslandsAngebotListe ?? []).find(
    (a) => a.seasonId === saison && a.playerId === playerId && a.status === "angenommen" && kiEntscheidetAbgabe(gameState, a.teamId),
  );
  return ausland ? { id: ausland.id, art: "ausland", verkaeuferTeamId: ausland.teamId, kaeuferTeamId: ausland.kaeuferId } : null;
}

const istMensch = (gameState: GameState, teamId: string) => gameState.teams.some((t) => t.teamId === teamId) && !kiEntscheidetAbgabe(gameState, teamId);

/**
 * Verlaufszeilen für jede Einigung, die zwischen `vorher` und `nachher` weggefallen ist und einen Menschen betrifft (Käufer oder Verkäufer).
 * Die Kennung liest `buildZusageGeplatztMeldungen` (Postfach). Nur Anzeige, nichts wird gebucht; ohne Fall dieselbe Referenz.
 */
export function meldeGeplatzteEinigungen(vorher: GameState, nachher: GameState, jetzt: string = new Date().toISOString()): GameState {
  const war = new Set((vorher.seasonState.angebote ?? []).filter((a) => a.status === "angenommen").map((a) => a.id));
  if (war.size === 0) return nachher;
  const bekannt = new Set((nachher.logs ?? []).map((log) => log.id));
  const zeilen: GameLogEntry[] = [];
  for (const a of nachher.seasonState.angebote ?? []) {
    if (!war.has(a.id) || (a.status !== "gescheitert" && a.status !== "abgelehnt" && a.status !== "verfallen")) continue;
    const spieler = nachher.players.find((p) => p.id === a.playerId)?.name ?? "Spieler";
    const grund =
      a.grund === "kader_voll" ? "Beim Käufer ist kein Kaderplatz frei" : angebotGrundText(a.grund) || "Der Wechsel ging nicht";
    for (const teamId of [a.kaeuferTeamId, a.verkaeuferTeamId]) {
      const id = `${ZUSAGE_GEPLATZT_KENNUNG}${nachher.season.id}--${teamId}--${a.id}`;
      if (!istMensch(nachher, teamId) || bekannt.has(id)) continue;
      const weiter = teamId === a.verkaeuferTeamId && a.vermittler ? " Der Vermittler sucht weiter." : "";
      zeilen.push({
        id,
        type: "transfer",
        message: `Vereinbarter Wechsel geplatzt: ${spieler} (${vereinsName(nachher, a.verkaeuferTeamId)} an ${vereinsName(nachher, a.kaeuferTeamId)}). ${grund}.${weiter}`,
        createdAt: jetzt,
      });
    }
  }
  return zeilen.length > 0 ? { ...nachher, logs: [...(nachher.logs ?? []), ...zeilen] } : nachher;
}
