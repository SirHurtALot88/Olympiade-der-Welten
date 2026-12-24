/**
 * LEIDEN im Postfach: eine Meldung je Ereignis (neu, Besserung, ausgeheilt, bleibende Folge) der eigenen Spieler in der laufenden Saison.
 * Reine Information: hält keinen Spieltag auf. Frisch bis zum nächsten Spieltag, danach Erledigt.
 */
import type { GameInboxItem, GameState, LeidenEreignisRecord } from "@/lib/data/olyDataTypes";
import { aktuelleSaisonId, aktuellerSpieltag } from "@/lib/ereignisse/buch";
import { spielerLeidenAktivFuer } from "@/lib/resolve/spieler-leiden";
import { LEIDEN_STUFE_NAME, leidenDef } from "./leiden-anzeige";

export const LEIDEN_QUELLE = "player_leiden";

function texte(e: LeidenEreignisRecord, name: string, zielSpieltag: number): { titel: string; text: string } {
  const leiden = leidenDef(e.leidenId).name;
  const stufe = LEIDEN_STUFE_NAME[e.stufe];
  if (e.art === "besser") return { titel: `${name}: ${leiden} bessert sich`, text: `Jetzt nur noch ${stufe}.` };
  if (e.art === "geheilt") return { titel: `${name}: ${leiden} ist ausgeheilt`, text: "Die Werte sind wieder wie vorher." };
  if (e.art === "verweigert") {
    return { titel: `${name} tritt an Spieltag ${zielSpieltag} nicht an`, text: `${e.ausloeser ?? ""} Grund: ${leiden} (${stufe}). Für diesen Spieltag bitte anders aufstellen.`.trim() };
  }
  if (e.art === "bleibend") return { titel: `${name}: von ${leiden} bleibt etwas zurück`, text: "Ausgeheilt, aber ein Teil der Einbuße bleibt." };
  return {
    titel: `${name}: ${leiden} (${stufe})`,
    text: `Anlass: ${e.ausloeser ?? "nicht bekannt"} Weiter einsetzbar, aber geschwächt. Näheres in der Akte.`,
  };
}

export function buildLeidenMeldungen(input: { saveId: string; gameState: GameState; teamId: string; createdAt: string }): GameInboxItem[] {
  const ereignisse = input.gameState.seasonState.leidenEreignisse;
  if (!ereignisse?.length || !spielerLeidenAktivFuer(input.gameState)) return [];
  const saison = aktuelleSaisonId(input.gameState);
  const heute = aktuellerSpieltag(input.gameState);
  const namen = new Map(input.gameState.players.map((p) => [p.id, p.name] as const));
  return ereignisse
    .filter((e) => e.seasonId === saison && e.teamId === input.teamId)
    .map((e) => {
      const spieltag = (input.gameState.season.matchdayIds?.indexOf(e.matchdayId) ?? -1) + 1;
      const ziel = e.zielMatchdayId ? (input.gameState.season.matchdayIds?.indexOf(e.zielMatchdayId) ?? -1) + 1 : spieltag;
      const { titel, text } = texte(e, namen.get(e.playerId) ?? "Spieler", ziel);
      const neu = e.art === "neu" || e.art === "verweigert";
      return {
        itemId: `leiden:${input.saveId}:${e.id}`,
        saveId: input.saveId,
        seasonId: saison,
        matchday: e.matchdayId,
        teamId: e.teamId,
        playerId: e.playerId,
        category: "warning" as const,
        severity: neu ? ("warning" as const) : ("info" as const),
        title: titel,
        description: text,
        // Der Hauptknopf öffnet die Akte (Reiter Karriere, „Gesundheit“); die Taktik ist im Postfach der zweite Knopf.
        ctaLabel: "Akte öffnen",
        targetView: "playerProfile",
        targetParams: { team: e.teamId, player: e.playerId, tab: "career" },
        // Die Verweigerung bleibt offen, bis der betroffene Spieltag vorbei ist.
        status: (e.art === "verweigert" ? ziel >= heute : spieltag >= heute - 1) ? ("open" as const) : ("done" as const),
        createdAt: input.createdAt,
        source: LEIDEN_QUELLE,
      };
    });
}
