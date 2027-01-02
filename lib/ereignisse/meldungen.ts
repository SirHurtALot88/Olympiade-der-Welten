/**
 * EREIGNISSE im Postfach: eine Meldung je Brief der laufenden Saison. Die Meldung ist nur der Umschlag, Inhalt und Antworten
 * liest die Seite direkt aus dem Ereignisbuch (`targetParams.eintragId`).
 */
import type { GameInboxItem, GameState } from "@/lib/data/olyDataTypes";
import { aktuelleSaisonId, aktuellerSpieltag, ereignisEintraege, istOffen } from "@/lib/ereignisse/buch";
import { ZUSAGE_ENDE_NR } from "@/lib/ereignisse/zusage-ende";
import type { EreignisEintrag } from "@/lib/ereignisse/typen";

export const EREIGNIS_QUELLE = "ereignis";

/** Kurzer Anreisser fuer die Liste. */
function anreisser(text: string[] | undefined): string {
  const erster = text?.[0] ?? "";
  const satz = erster.split(/(?<=[.!?])\s/)[0] ?? "";
  const kurz = satz.length > 140 ? `${satz.slice(0, 137)}…` : satz;
  // Nur der erste Satz eines Zitats: das Anführungszeichen wird wieder geschlossen.
  return kurz.split("„").length > kurz.split("“").length ? `${kurz}“` : kurz;
}

export function buildEreignisMeldungen(input: { saveId: string; gameState: GameState; teamId: string; createdAt: string }): GameInboxItem[] {
  const saison = aktuelleSaisonId(input.gameState);
  const heute = aktuellerSpieltag(input.gameState);
  const gelesen = input.gameState.seasonState.ereignisBuch ? ereignisEintraege(input.gameState) : [];
  const eigene = gelesen.filter((e) => e.seasonId === saison && e.teamId === input.teamId);
  // Die Quittung eines Versprechens haengt am urspruenglichen Brief (29.12.): der kommt neu und ungelesen hoch, statt dass eine zweite Meldung entsteht.
  const ids = new Set(eigene.map((e) => e.id));
  const quittung = new Map(eigene.filter((e) => e.katalogNr === ZUSAGE_ENDE_NR && ids.has(e.id.replace(/:ende$/, ""))).map((e) => [e.id.replace(/:ende$/, ""), e] as const));
  return eigene
    // Der Ausgleich Werbetopf steht nur im Kontoauszug.
    .filter((e) => e.katalogNr !== "MA-topf" && !(e.katalogNr === ZUSAGE_ENDE_NR && quittung.has(e.id.replace(/:ende$/, ""))))
    .map((e) => {
      const offen = istOffen(e);
      const ende: EreignisEintrag | undefined = quittung.get(e.id);
      // Gerade beantwortet oder frischer Bericht: bleibt bis zum naechsten Spieltag im Posteingang, danach Erledigt.
      const frisch = e.art === "bericht" ? e.spieltag >= heute : (e.antwort?.spieltag ?? 0) >= heute;
      const neuesEnde = (ende?.spieltag ?? 0) >= heute;
      return {
        itemId: ende ? `ereignis:${ende.id}` : `ereignis:${e.id}`,
        saveId: input.saveId,
        seasonId: saison,
        matchday: ende?.matchdayId ?? e.matchdayId,
        teamId: e.teamId,
        playerId: e.spielerId ?? null,
        category: e.pflicht ? ("warning" as const) : ("task" as const),
        severity: offen ? (e.pflicht ? ("critical" as const) : ("warning" as const)) : ("info" as const),
        title: ende?.titel ?? e.titel,
        description: anreisser(ende?.text ?? e.text),
        ctaLabel: null,
        targetView: "inboxV2",
        targetParams: { team: e.teamId, eintragId: e.id, absender: e.absender, ebene: e.ebene },
        status: offen || frisch || neuesEnde ? ("open" as const) : ("done" as const),
        createdAt: input.createdAt,
        source: EREIGNIS_QUELLE,
      };
    });
}
