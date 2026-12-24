/**
 * Browser-Seite des Teil-Speicherns (`teil-speichern.ts`): merkt sich, was der Server weiß (`basis`), und schickt die Differenz.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import {
  ermittleListenOps,
  ermittleTeilAenderung,
  mitAltenListen,
  teilDerOp,
  TEIL_SPEICHERN_AUS_CODE,
  wendeTeilAenderungAn,
  type TeilAenderung,
  type TeilErgebnis,
} from "@/lib/foundation/teil-speichern";
import { buildTeamControlSettingsMap } from "@/lib/foundation/team-control-settings";
import { normalisiereMerklistenBesitzer } from "@/lib/merkliste/merkliste-service";

export const TEIL_SPEICHERN_PFAD = "/api/singleplayer-state/teil";
/** Kurz genug, dass ein Neuladen direkt nach dem Klick nichts verliert; lang genug, um schnelle Klicks zu bündeln. */
export const TEIL_SPEICHERN_VERZOEGERUNG_MS = 300;
/** Server weg (Neustart, Funkloch): 2, 4, 8, 16, dann alle 30 Sekunden erneut. */
export const teilWartezeitMs = (fehlversuche: number) => Math.min(30_000, 2_000 * 2 ** Math.max(0, fehlversuche - 1));

export class TeilSpeicherStand {
  private basis: GameState | null = null;
  private serverAus = false;
  private ganzNoetig = false;

  get bekannt() {
    return this.basis;
  }

  /** Der Server hat genau diesen Stand (geladen oder ganz gespeichert). */
  uebernimm(stand: GameState) {
    this.basis = stand;
    this.ganzNoetig = false;
  }

  /** Der Server hat diesen Stand, offene Listen-Klicks ausgenommen (im Raum: anderes wurde gezielt gespeichert). */
  uebernimmOhneListen(stand: GameState) {
    if (this.basis) this.basis = mitAltenListen(stand, this.basis);
  }

  /** Eine Änderung, die der Server über einen eigenen Weg bekommt (Postfach, Karten, Aufstellung): nicht noch einmal schicken. */
  vermerke(aenderung: (stand: GameState) => GameState) {
    if (this.basis) this.basis = aenderung(this.basis);
  }

  /** Der eigene Weg ist fehlgeschlagen oder der Teilweg nicht erlaubt: bis zum nächsten ganzen Speichern gilt der alte Weg. */
  erzwingeGanz() {
    this.ganzNoetig = true;
  }

  schalteAus() {
    this.serverAus = true;
  }

  /** `null`: Teilweg nicht verfügbar, alter Weg. */
  pruefe(aktuell: GameState): TeilErgebnis | null {
    if (this.serverAus || !this.basis) return null;
    if (this.ganzNoetig) return { art: "ganz" };
    return ermittleTeilAenderung(this.basis, aktuell);
  }

  /**
   * Ein frisch geladener Stand ersetzt den Browser-Stand. Noch nicht gespeicherte Listen-Klicks werden darauf neu angewendet,
   * statt still zu verschwinden (Konflikt, Abgleich, Neuladen nach einem Kauf).
   */
  uebernimmGeladenen(geladen: GameState, bisher: GameState): { stand: GameState; offen: boolean } {
    const basis = this.basis;
    this.uebernimm(geladen);
    if (this.serverAus || !basis || basis.season.id !== geladen.season.id || bisher.season.id !== geladen.season.id) {
      return { stand: geladen, offen: false };
    }
    const ops = ermittleListenOps(basis, bisher);
    if (ops.length === 0) return { stand: geladen, offen: false };
    const stand = wendeTeilAenderungAn(geladen, { saisonId: geladen.season.id, ops });
    return { stand, offen: stand !== geladen };
  }

  /** Nach dem Erfolg: dieselbe Änderung, die der Server angewendet hat. */
  bestaetige(teil: TeilAenderung) {
    this.vermerke((basis) => wendeTeilAenderungAn(basis, teil));
  }
}

/** Ein eigenes Team für die Besitzprüfung: das der Änderung, sonst eines des Lesezeichen-Besitzers. */
export function teamFuerTeil(stand: GameState, teil: TeilAenderung): string | null {
  const team = teil.ops.find((op) => op.liste !== "merkliste");
  if (team) return teilDerOp(team) || null;
  const besitzer = teil.ops[0] ? teilDerOp(teil.ops[0]) : "";
  const einstellungen = buildTeamControlSettingsMap(stand.teams, stand.seasonState.teamControlSettings);
  return (
    stand.teams.find((t) => {
      const e = einstellungen[t.teamId];
      return e?.controlMode === "manual" && normalisiereMerklistenBesitzer(e.ownerId) === besitzer;
    })?.teamId ?? null
  );
}

export type TeilRaum = { roomCode?: string | null; participantId?: string | null; seatToken?: string | null; userId?: string | null } | null;

export type TeilSendeErgebnis =
  | { art: "gespeichert"; saveVersion: number | null; vorherigeVersion: number | null }
  /** Der alte Weg soll ran (Schalter aus, Saison gewechselt, Route lehnt ab). */
  | { art: "ganz"; aus: boolean; meldung: string | null }
  /** Erneut versuchen (Server weg, Spielstand gesperrt, gleichzeitiger Schreibvorgang). */
  | { art: "spaeter"; sperrMeldung: string | null };

export async function sendeTeilAenderung(input: {
  saveId: string;
  teamId: string;
  teil: TeilAenderung;
  raum: TeilRaum;
  keepalive?: boolean;
  fetchImpl?: typeof fetch;
}): Promise<TeilSendeErgebnis> {
  const raum = input.raum
    ? { roomCode: input.raum.roomCode, participantId: input.raum.participantId, seatToken: input.raum.seatToken, userId: input.raum.userId }
    : {};
  let antwort: Response;
  try {
    antwort = await (input.fetchImpl ?? fetch)(TEIL_SPEICHERN_PFAD, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ saveId: input.saveId, teamId: input.teamId, teil: input.teil, ...raum }),
      ...(input.keepalive ? { keepalive: true } : {}),
    });
  } catch {
    return { art: "spaeter", sperrMeldung: null };
  }
  const payload = (await antwort.json().catch(() => null)) as {
    success?: boolean;
    code?: string;
    error?: string;
    message?: string;
    saveVersion?: number;
    vorherigeVersion?: number;
  } | null;
  if (antwort.ok && payload?.success) {
    return { art: "gespeichert", saveVersion: payload.saveVersion ?? null, vorherigeVersion: payload.vorherigeVersion ?? null };
  }
  if (payload?.code === TEIL_SPEICHERN_AUS_CODE) return { art: "ganz", aus: true, meldung: null };
  if (payload?.code === "save_locked") return { art: "spaeter", sperrMeldung: payload.message ?? null };
  if (payload?.code === "saison_gewechselt") return { art: "ganz", aus: false, meldung: null };
  // 409 ohne Code: gleichzeitiger Schreibvorgang (Koop) bzw. Raum gerade nicht zuordenbar. 5xx/kein JSON: Server startet neu.
  if (antwort.status === 409 || antwort.status >= 500 || payload == null) return { art: "spaeter", sperrMeldung: null };
  return { art: "ganz", aus: false, meldung: payload.error ?? null };
}
