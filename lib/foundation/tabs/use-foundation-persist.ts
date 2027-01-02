import type { GameState } from "@/lib/data/olyDataTypes";
import { compactFoundationInitialGameState } from "@/lib/persistence/foundation-initial-compact-state";

/**
 * Inhaltsunterschrift fuer den Autosave: aendert sie sich, gab es eine Aenderung, die geschrieben
 * werden muss. Sie ignoriert deshalb alles, was der Client NICHT selbst schreibt.
 *
 * `saveVersion` — reine Buchhaltung des Servers.
 *
 * `persistedSeasonDerivations` — serverseitig materialisiert, nie vom Client verfasst.
 *
 * `seasonSnapshots` — NACHGETRAGEN, und der Grund ist ein Schaden, den die Schreib-Sicherheits-
 * pruefung im Smoke-Lauf aufgedeckt hat („Destructive signature unchanged" schlug fehl, obwohl der
 * Lauf nur gelesen hat). Seit die Saison-Archiv-Nachladung wirklich feuert, holt sie die
 * Schnappschuesse ueber `/api/season/snapshots` und legt sie in den React-Zustand. Damit aenderte
 * sich diese Unterschrift — und der Autosave schrieb den Spielstand, WEIL DER SPIELER EINE ANSICHT
 * GEOEFFNET HAT. Blosses Blaettern hat den Stand angefasst.
 *
 * Der Client verfasst Schnappschuesse nie: sie entstehen beim Saisonwechsel auf dem Server, und der
 * Schreibpfad hat gegen versehentliches Ueberschreiben ohnehin einen eigenen Archivschutz. Sie aus
 * der Aenderungserkennung zu nehmen kann also keine echte Aenderung verschlucken — beim
 * Saisonwechsel aendern sich Tabelle, Kasse und Saison-Id gleich mit und loesen den Schreibvorgang
 * aus.
 */
export function buildAutoPersistContentSignature(gameState: GameState) {
  return JSON.stringify({
    ...gameState,
    saveVersion: undefined,
    seasonState: {
      ...gameState.seasonState,
      persistedSeasonDerivations: undefined,
      seasonSnapshots: undefined,
    },
  });
}

/** Gemerkte Unterschrift: ihr Text entsteht erst, wenn wirklich verglichen wird. */
export type AutoPersistSignatur = { text(): string };

/**
 * TEMPO (31.12.): Die Unterschrift ist der ganze Spielstand als Text (gemessen rund 0,3 s je Aufruf). Beim Laden und nach dem
 * Speichern wird sie nur gemerkt und oft nie verglichen, weil `TeilSpeicherStand` vorher schon „nichts geändert" sagt. Gemerkt wird
 * deshalb der Stand selbst. Voraussetzung wie dort: ein Stand im Browser wird nie nachträglich verändert, nur ersetzt.
 */
export function merkeAutoPersistSignatur(gameState: GameState): AutoPersistSignatur {
  let quelle: GameState | null = gameState;
  let text = "";
  return {
    text() {
      if (quelle) {
        text = buildAutoPersistContentSignature(quelle);
        quelle = null;
      }
      return text;
    },
  };
}

export type FoundationPersistPutBody = {
  saveId: string;
  gameState: GameState;
  expectedSaveVersion: number;
  compactPut?: boolean;
  skipMaterializeIfUnchanged?: boolean;
  materializeSeasonDerivations?: boolean;
  schreibId?: string;
  offeneSchreibIds?: string[];
};

/** Ein beschäftigter Server (Spieltag, KI) braucht länger als die 30 s fürs Lesen; ein Abbruch verliert nur die Antwort. */
const SPEICHERN_ZEITLIMIT_MS = 90_000;

export function buildFoundationPersistPutBody(input: {
  saveId: string;
  gameState: GameState;
  compactPut?: boolean;
  materializeSeasonDerivations?: boolean;
}): FoundationPersistPutBody {
  return {
    saveId: input.saveId,
    gameState: input.compactPut
      ? compactFoundationInitialGameState(input.gameState)
      : input.gameState,
    expectedSaveVersion: input.gameState.saveVersion ?? 0,
    compactPut: input.compactPut ?? false,
    skipMaterializeIfUnchanged: true,
    ...(input.materializeSeasonDerivations ? { materializeSeasonDerivations: true } : {}),
  };
}

import type { FoundationFetchRetryOptions } from "@/lib/foundation/foundation-fetch-with-retry";
import { foundationFetchWithRetryResponse } from "@/lib/foundation/foundation-fetch-with-retry";

/**
 * TEMPO (24.12.): Der Browser schickt beim Speichern den ganzen Spielstand hoch (rund 15 MB). Gepackt sind es knapp 2 MB; bei
 * langsamem Heim-Upload sonst viele Sekunden bis zum Zeitlimit. Nur der Transport aendert sich, der Inhalt ist Zeichen fuer Zeichen
 * derselbe (Gegenstueck: `lib/server/spielstand-upload.ts`). Ohne `CompressionStream` geht er wie bisher ungepackt.
 */
export async function packeSpielstandUpload(json: string): Promise<{ body: BodyInit; headers: Record<string, string> }> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (json.length < 200_000 || typeof CompressionStream === "undefined") return { body: json, headers };
  try {
    const gepackt = await new Response(new Blob([json]).stream().pipeThrough(new CompressionStream("gzip"))).blob();
    return { body: gepackt, headers: { ...headers, "Content-Encoding": "gzip" } };
  } catch {
    return { body: json, headers };
  }
}

export async function putFoundationGameState(
  body: FoundationPersistPutBody,
  options?: FoundationFetchRetryOptions,
): Promise<Response> {
  const upload = await packeSpielstandUpload(JSON.stringify(body));
  const result = await foundationFetchWithRetryResponse(
    "/api/singleplayer-state",
    {
      method: "PUT",
      headers: upload.headers,
      body: upload.body,
    },
    { timeoutMs: SPEICHERN_ZEITLIMIT_MS, ...options },
  );
  if (!result.ok) {
    if (result.response) {
      return result.response;
    }
    throw result.cause instanceof Error ? result.cause : new Error("Save konnte nicht gespeichert werden.");
  }
  return result.response;
}
