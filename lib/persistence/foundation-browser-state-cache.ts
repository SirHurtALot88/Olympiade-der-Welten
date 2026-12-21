/**
 * ZWISCHENSPEICHER FUER DEN SPIELSTAND, DEN DER BROWSER BEKOMMT (nur Tempo, keine Wertung).
 *
 * Jeder Aufruf der Seite `/foundation` und von `GET /api/singleplayer-state?compact=foundation-initial` rechnete den
 * kompakten, gefilterten Stand (normalisieren, kompaktieren, Ausruestungs- und Nebel-Filter) und schrieb ihn neu als Text
 * (Tempo-Check 16.12.: Seite 2,5 s bis zum ersten Byte, 15 MB). Hier steht das Ergebnis je Stand und Betrachter einmal bereit,
 * einmal als Objekt und einmal als fertiger JSON-Text. Der Text ist der Hauptgewinn: die Seite reicht ihn als EINE Zeichenkette
 * an den Client weiter, statt dass Next den ganzen Objektbaum Knoten fuer Knoten in sein Seitenformat umschreibt.
 *
 * SCHLUESSEL UND UNGUELTIGKEIT
 * - Die Ablage haengt (WeakMap) am Objekt `save.gameState` aus dem Sitzungs-Cache der Persistenz (`save-session-cache.ts`).
 *   Jeder Schreibvorgang (`saveGameState`), jede Verdraengung und jede Abweichung bei `updated_at`/Inhaltssignatur liefert dort ein
 *   NEUES Objekt, die alte Ablage ist damit nicht mehr erreichbar und wird vom Muellsammler entsorgt. Es gibt also keinen Weg,
 *   einen aelteren Stand auszuliefern, und nichts, das man bei einem neuen Schreibweg vergessen koennte.
 * - Zusaetzlich steht `saveId`, Name, `updatedAt` und `saveVersion` im Schluessel (Guertel zum Hosentraeger).
 * - NEBEL: Der Betrachter (`ownerId`) und der Urheber des Spielstands (`erstellerId`) gehoeren in den Schluessel. Die Filter
 *   (`spielstandFuerBrowser`, `nebelKasseFuerBrowser`) laufen je Betrachter einzeln, nie wird ein Stand eines Betrachters an einen
 *   anderen ausgeliefert. Je Stand sind hoechstens `MAX_BETRACHTER` Ablagen offen (es spielen hoechstens drei Menschen).
 * - Die Ergebnisse sind schreibgeschuetzt zu behandeln (sie gehen nur in die Antwort).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { spielstandFuerBrowser } from "@/lib/ausruestung/ausruestung-sicht";
import { nebelKasseFuerBrowser } from "@/lib/finance/nebel-kasse-filter";
import { withNormalizedTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { withNormalizedTeamGeneralManagers } from "@/lib/foundation/team-general-managers";
import { withNormalizedTeamIdentityOverrides } from "@/lib/foundation/team-identity-settings";
import { withNormalizedTeamStrategyProfiles } from "@/lib/foundation/team-strategy-profiles";
import { compactFoundationInitialGameState } from "@/lib/persistence/foundation-initial-compact-state";
import { marktwertFuerBrowser } from "@/lib/marktwert/marktwert-sicht";

const MAX_BETRACHTER = 6;

export function withNormalizedLocalTeamSettings(gameState: GameState): GameState {
  return withNormalizedTeamStrategyProfiles(
    withNormalizedTeamControlSettings(
      withNormalizedTeamGeneralManagers(withNormalizedTeamIdentityOverrides(gameState)),
    ),
  );
}

type Ablage = {
  gameState: GameState;
  json: string | null;
};

const ablagen = new WeakMap<object, Map<string, Ablage>>();
const zaehler = { treffer: 0, fehlgriffe: 0 };

export type FoundationBrowserStateInput = {
  /** Der Stand aus der Persistenz (dasselbe Objekt, das der Sitzungs-Cache liefert). Es dient als Schluessel der Ablage. */
  quelle: GameState;
  saveId: string;
  name: string;
  updatedAt?: string | null;
  /** Aufrufer, deren Stand mehr als `quelle` + Betrachter bestimmt, hängen das hier an den Schluessel. */
  zusatz?: string;
  ownerId: string | null;
  /** `saves.created_by`, nur mit `ownerId` gesetzt (wie bisher in route.ts). */
  erstellerId: string | null;
};

function schluessel(input: FoundationBrowserStateInput): string {
  return [
    input.saveId,
    input.name,
    input.updatedAt ?? "",
    String(input.quelle.saveVersion ?? ""),
    input.ownerId ?? "",
    input.erstellerId ?? "",
    input.zusatz ?? "",
  ].join("\u0001");
}

function ablageFuer(input: FoundationBrowserStateInput): Ablage {
  const key = schluessel(input);
  let jeBetrachter = ablagen.get(input.quelle);
  if (!jeBetrachter) {
    jeBetrachter = new Map();
    ablagen.set(input.quelle, jeBetrachter);
  }
  const vorhanden = jeBetrachter.get(key);
  if (vorhanden) {
    zaehler.treffer += 1;
    return vorhanden;
  }
  zaehler.fehlgriffe += 1;
  const gebaut: Ablage = {
    gameState: marktwertFuerBrowser(
      input.quelle,
      nebelKasseFuerBrowser(
        spielstandFuerBrowser(compactFoundationInitialGameState(withNormalizedLocalTeamSettings(input.quelle)), input.ownerId),
        input.ownerId,
        input.erstellerId,
      ),
      input.ownerId,
      input.erstellerId,
    ),
    json: null,
  };
  if (jeBetrachter.size >= MAX_BETRACHTER) {
    const aeltester = jeBetrachter.keys().next().value;
    if (aeltester !== undefined) jeBetrachter.delete(aeltester);
  }
  jeBetrachter.set(key, gebaut);
  return gebaut;
}

/** Der kompakte, fuer diesen Betrachter gefilterte Stand (Objekt). Nicht veraendern. */
export function foundationBrowserGameState(input: FoundationBrowserStateInput): GameState {
  return ablageFuer(input).gameState;
}

/** Derselbe Stand als fertiger JSON-Text (einmal je Stand und Betrachter gebaut). */
export function foundationBrowserGameStateJson(input: FoundationBrowserStateInput): string {
  const ablage = ablageFuer(input);
  ablage.json ??= JSON.stringify(ablage.gameState);
  return ablage.json;
}

/** Nur fuer Tests und Messungen. */
export function foundationBrowserStateCacheStats() {
  return { ...zaehler };
}
