/**
 * Was der Browser von Angeboten, Geboten und Vermittler-Anfragen bekommt: alles, was er anzeigt, ohne die Rechengrößen der KI-Klubs
 * (Muster `ausruestung-sicht.ts`). Beim Zurückschreiben eines Browser-Stands gelten dafür immer die Werte des Servers.
 * `kiZahlung` wird zu 0 statt entfernt: die Anzeige erkennt daran weiter, dass ein KI-Klub am Tisch sitzt.
 */
import type { AngebotVorgangRecord, GameState, KiGebot } from "@/lib/data/olyDataTypes";

type MitSeasonState = Pick<GameState, "seasonState">;
type Vormerkungen = NonNullable<GameState["seasonState"]["verkaufVormerkungen"]>;

export function angebotFuerBrowser<T extends AngebotVorgangRecord>(angebot: T): T {
  if (angebot.kiZahlung == null && angebot.kiLernGrenze == null && angebot.kiGrenze == null) return angebot;
  const { kiLernGrenze: _lern, kiGrenze: _grenze, ...rest } = angebot;
  return { ...rest, ...(angebot.kiZahlung != null ? { kiZahlung: 0 } : {}) } as T;
}

/** Positivliste: nur, was Konkurrenz- und Interesse-Anzeige lesen. Alles andere (Grenzen, Deckel, Schätzwerte) bleibt am Server. */
function gebotFuerBrowser(gebot: KiGebot): KiGebot {
  return {
    teamId: gebot.teamId,
    playerId: gebot.playerId,
    besitzerTeamId: gebot.besitzerTeamId,
    betrag: gebot.betrag,
    mitbieter: gebot.mitbieter,
    richtpreis: gebot.betrag,
    marktwert: 0,
    zahlungsbereitschaft: gebot.betrag,
    wissensgrad: 1,
    zweitesGebot: null,
    stufe: null,
    disziplinId: null,
    stand: gebot.stand,
  };
}

/** Die Angebote eines Vermittlers ohne die Grenze des Klubs. */
export function vermittlerAngeboteFuerBrowser<T extends { zb?: number }>(angebote: readonly T[]): Array<Omit<T, "zb">> {
  return angebote.map(({ zb: _zb, ...rest }) => rest);
}

export function angeboteStandFuerBrowser<T extends MitSeasonState>(gameState: T): T {
  const s = gameState.seasonState;
  if (!s?.angebote?.length && !s?.kiGebote && !s?.verkaufVormerkungen?.length) return gameState;
  return {
    ...gameState,
    seasonState: {
      ...s,
      ...(s.angebote ? { angebote: s.angebote.map(angebotFuerBrowser) } : {}),
      ...(s.kiGebote ? { kiGebote: { ...s.kiGebote, gebote: s.kiGebote.gebote.map(gebotFuerBrowser) } } : {}),
      ...(s.verkaufVormerkungen
        ? { verkaufVormerkungen: s.verkaufVormerkungen.map((v) => (v.vermittler?.angebote ? { ...v, vermittler: { ...v.vermittler, angebote: vermittlerAngeboteFuerBrowser(v.vermittler.angebote) } } : v)) }
        : {}),
    },
  };
}

/** Beim Speichern eines Browser-Stands: die Rechengrößen der KI kommen aus dem Server-Stand, nie vom Client. */
export function uebernehmeServerAngebotsWerte<T extends MitSeasonState>(vomClient: T, vomServer: MitSeasonState): T {
  const client = vomClient.seasonState;
  const server = vomServer.seasonState;
  const angebote = new Map((server.angebote ?? []).map((a) => [a.id, a]));
  const vormerkungen = new Map((server.verkaufVormerkungen ?? []).map((v) => [`${v.teamId}|${v.activePlayerId}`, v]));
  const mitGrenzen = (v: Vormerkungen[number]): Vormerkungen[number] => {
    const alt = vormerkungen.get(`${v.teamId}|${v.activePlayerId}`)?.vermittler?.angebote;
    if (!v.vermittler?.angebote || !alt) return v;
    const zb = new Map(alt.map((a) => [a.teamId, a.zb]));
    return { ...v, vermittler: { ...v.vermittler, angebote: v.vermittler.angebote.map((a) => (zb.get(a.teamId) != null ? { ...a, zb: zb.get(a.teamId) } : a)) } };
  };
  return {
    ...vomClient,
    seasonState: {
      ...client,
      ...(client.angebote
        ? {
            angebote: client.angebote.map((a) => {
              const alt = angebote.get(a.id);
              if (!alt) return a;
              const { kiZahlung: _z, kiLernGrenze: _l, kiGrenze: _g, ...rest } = a;
              return {
                ...rest,
                ...(alt.kiZahlung !== undefined ? { kiZahlung: alt.kiZahlung } : {}),
                ...(alt.kiLernGrenze !== undefined ? { kiLernGrenze: alt.kiLernGrenze } : {}),
                ...(alt.kiGrenze !== undefined ? { kiGrenze: alt.kiGrenze } : {}),
              };
            }),
          }
        : {}),
      ...(server.kiGebote !== undefined ? { kiGebote: server.kiGebote } : {}),
      ...(client.verkaufVormerkungen ? { verkaufVormerkungen: client.verkaufVormerkungen.map(mitGrenzen) } : {}),
    },
  };
}
