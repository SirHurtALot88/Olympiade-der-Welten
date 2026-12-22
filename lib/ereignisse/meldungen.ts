/**
 * EREIGNISSE im Postfach: eine Meldung je Brief der laufenden Saison. Die Meldung ist nur der Umschlag, Inhalt und Antworten
 * liest die Seite direkt aus dem Ereignisbuch (`targetParams.eintragId`).
 */
import type { GameInboxItem, GameState } from "@/lib/data/olyDataTypes";
import { aktuelleSaisonId, aktuellerSpieltag, ereignisEintraege, istOffen } from "@/lib/ereignisse/buch";

export const EREIGNIS_QUELLE = "ereignis";

/** Kurzer Anreisser fuer die Liste. */
function anreisser(text: string[] | undefined): string {
  const erster = text?.[0] ?? "";
  const satz = erster.split(/(?<=[.!?])\s/)[0] ?? "";
  return satz.length > 140 ? `${satz.slice(0, 137)}…` : satz;
}

export function buildEreignisMeldungen(input: { saveId: string; gameState: GameState; teamId: string; createdAt: string }): GameInboxItem[] {
  const saison = aktuelleSaisonId(input.gameState);
  const heute = aktuellerSpieltag(input.gameState);
  const gelesen = input.gameState.seasonState.ereignisBuch ? ereignisEintraege(input.gameState) : [];
  return gelesen
    .filter((e) => e.seasonId === saison && e.teamId === input.teamId)
    .map((e) => {
      // Eine Info-Meldung verlangt nichts, auch wenn ihr Knopf noch offen ist.
      const offen = istOffen(e) && !e.info;
      // Gerade beantwortet oder frischer Bericht: bleibt bis zum naechsten Spieltag im Posteingang, danach Erledigt.
      const frisch = e.art === "bericht" ? e.spieltag >= heute : (e.antwort?.spieltag ?? 0) >= heute;
      return {
        itemId: `ereignis:${e.id}`,
        saveId: input.saveId,
        seasonId: saison,
        matchday: e.matchdayId,
        teamId: e.teamId,
        playerId: e.spielerId ?? null,
        category: e.pflicht ? ("warning" as const) : ("task" as const),
        severity: offen ? (e.pflicht ? ("critical" as const) : ("warning" as const)) : ("info" as const),
        title: e.titel,
        description: anreisser(e.text),
        ctaLabel: null,
        targetView: "inboxV2",
        targetParams: { team: e.teamId, eintragId: e.id, absender: e.absender, ebene: e.ebene },
        status: offen || frisch ? ("open" as const) : ("done" as const),
        createdAt: input.createdAt,
        source: EREIGNIS_QUELLE,
      };
    });
}
