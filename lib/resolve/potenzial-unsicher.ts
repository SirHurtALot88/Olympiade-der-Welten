/**
 * UNSICHERES POTENZIAL (29.12., Stempel `potenzialUnsicher`, docs/regeln/wertung-spieler.md „Unsicheres Potenzial").
 *
 * Chris, 29.12.: „wir haben keine Ueberraschung, dass sich Potenzial nochmal nach oben oder nach unten schiebt … weil sonst ist es ja
 * sehr vorhersehbar."
 *
 * ZWEI WERTE JE SPIELER:
 *   `hiddenPotentialScore` = SCHAETZUNG. Alles liest sie wie bisher (Akte, Scouting, KI, Marktwert, Forderung, Prognose).
 *   `wahresPotenzial`      = wahrer Wert. NUR die gebuchte Wachstumsrechnung liest ihn, und zwar ueber `mitWahremPotenzial`:
 *                            sie rechnet auf einer Sicht des Spielstands, in der Potenzial, Attribut-Decken und Verlauf die wahren
 *                            sind, und gibt danach die Schaetzungen unveraendert zurueck. So kann keine neue Anzeige versehentlich
 *                            den wahren Wert zeigen.
 *
 * STEMPEL: NUR NEUE SPIELE (ab Saison 1); laufende Spiele bleiben unveraendert. Rueckweg `OLY_POTENZIAL_UNSICHER=alt`
 * (greift beim naechsten Laden: es wird wieder mit der Schaetzung gerechnet; die wahren Werte bleiben liegen).
 */
import type { GameState, PlayerLifecycleRecord, PlayerPotentialRecord } from "@/lib/data/olyDataTypes";
import { mindestSpanne, verschiebeNachBereich, zieheVerteilung, zieheWahresPotenzial, VERLAUF_JE_FALL } from "@/lib/progression/potenzial-unsicher-modell";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { reconcilePlayerPotentialRecordsForGameState } from "@/lib/scouting/player-potential-ceiling-service";
import { attributSkalaFaktorFuer, gesamtwertAufAlteSkala } from "@/lib/resolve/attribut-skala";
import { gesamtwertAusAttributen } from "@/lib/training/entwicklung-alter";

export type PotenzialUnsicher = "alt" | "neu";

/** Der Wert, den der Schalter verlangt (leer = neu). */
export function potenzialUnsicherSchalter(): PotenzialUnsicher {
  const wert = (process.env.OLY_POTENZIAL_UNSICHER ?? "").trim().toLowerCase();
  return ["alt", "aus", "0", "false", "nein", "off", "standard", "aus-sofort"].includes(wert) ? "alt" : "neu";
}

type Quelle = { seasonState?: Pick<GameState["seasonState"], "potenzialUnsicher"> | null } | null | undefined;

/** Die Regel des Spielstands. */
export function potenzialUnsicherFuer(gameState: Quelle): PotenzialUnsicher {
  const stempel = gameState?.seasonState?.potenzialUnsicher;
  return stempel && stempel.ursprung === "neu" && !stempel.aus ? "neu" : "alt";
}

/** Gesamtwert heute auf der Skala des Potenzials; `null` ohne Attributbogen. */
function staerkeHeute(gameState: GameState, spieler: GameState["players"][number]): number | null {
  const bogen = spieler.attributeSheetStats;
  return bogen ? gesamtwertAufAlteSkala(gameState, gesamtwertAusAttributen(bogen as never)) : null;
}

/** Zieht den wahren Wert fuer jeden Eintrag, der noch keinen hat (fest je Spielstand und Spieler, also wiederholbar). */
export function zieheFehlendeWahrePotenziale<T extends GameState>(gameState: T, saveId: string): T {
  if (potenzialUnsicherFuer(gameState) !== "neu" || !gameState.playerPotential?.length) return gameState;
  const spielerVon = new Map(gameState.players.map((p) => [p.id, p] as const));
  let geaendert = false;
  const playerPotential = gameState.playerPotential.map((r) => {
    if (r.wahresPotenzial != null) {
      if (r.potenzialVerteilung) return r;
      geaendert = true;
      return { ...r, potenzialVerteilung: zieheVerteilung(`${saveId}:${r.playerId}`) };
    }
    if (r.hiddenPotentialScore == null) return r;
    const spieler = spielerVon.get(r.playerId);
    if (!spieler) return r;
    const alter = alterVonSpieler(gameState, r.playerId);
    if (alter == null) return r;
    const zug = zieheWahresPotenzial({ saat: `${saveId}:${r.playerId}`, schaetzung: r.hiddenPotentialScore, alter, staerke: staerkeHeute(gameState, spieler) });
    geaendert = true;
    return { ...r, wahresPotenzial: zug.wahr, potenzialFall: zug.fall, potenzialKlarheit: zug.klarheit, potenzialVerteilung: zieheVerteilung(`${saveId}:${r.playerId}`) };
  });
  return geaendert ? { ...gameState, playerPotential } : gameState;
}

/** NEUES SPIEL (einziger Weg nach `neu`): Regel setzen (falls der Schalter es will) und die wahren Werte ziehen. */
export function stemplePotenzialUnsicherNeuesSpiel<T extends GameState>(gameState: T, saveId: string): T {
  if (potenzialUnsicherSchalter() === "alt") return gameState;
  const seit = gameState.seasonState.potenzialUnsicher?.seit ?? gameState.season.id;
  return zieheFehlendeWahrePotenziale({ ...gameState, seasonState: { ...gameState.seasonState, potenzialUnsicher: { seit, ursprung: "neu" as const } } }, saveId);
}

/** SAISONWECHSEL: nur ein als neu angelegtes Spiel; ein laufendes bleibt unveraendert. Neue Spieler bekommen ihren wahren Wert. */
export function stemplePotenzialUnsicher<T extends GameState>(gameState: T, saveId: string): T {
  return stemplePotenzialUnsicherNachLaden(gameState, saveId);
}

/** LADEN: schaltet nie neu ein. Ein vorhandener Stempel folgt dem Schalter; neue Spieler bekommen ihren wahren Wert. */
export function stemplePotenzialUnsicherNachLaden<T extends GameState>(gameState: T, saveId: string): T {
  const stempel = gameState.seasonState?.potenzialUnsicher;
  if (!stempel || stempel.ursprung !== "neu") return gameState;
  const aus = potenzialUnsicherSchalter() === "alt";
  const gestempelt = Boolean(stempel.aus) === aus ? gameState : { ...gameState, seasonState: { ...gameState.seasonState, potenzialUnsicher: aus ? { ...stempel, aus: true as const } : { seit: stempel.seit, ursprung: stempel.ursprung } } };
  return zieheFehlendeWahrePotenziale(gestempelt, saveId);
}

/**
 * Mindestbreite der gezeigten Potenzial-Spanne eines Spielers (auch bei vollem Scouting); `0` ohne die Regel. Liest nur, was jeder wissen
 * darf (Klarheit, Alter, Einsaetze, Schaetzung, Staerke), nie den wahren Wert.
 */
export function mindestSpanneFuer(gameState: GameState | null | undefined, spielerId: string): number {
  if (!gameState || potenzialUnsicherFuer(gameState) !== "neu") return 0;
  let index = spannenIndex.get(gameState);
  if (!index) {
    index = {
      potenzial: new Map((gameState.playerPotential ?? []).map((r) => [r.playerId, r] as const)),
      spieler: new Map(gameState.players.map((p) => [p.id, p] as const)),
      einsaetze: new Map((gameState.playerFormState ?? []).map((f) => [f.playerId, f.appearances] as const)),
    };
    spannenIndex.set(gameState, index);
  }
  const r = index.potenzial.get(spielerId);
  const spieler = index.spieler.get(spielerId);
  if (!r?.potenzialKlarheit || r.hiddenPotentialScore == null || !spieler) return 0;
  const alter = alterVonSpieler(gameState, spielerId);
  if (alter == null) return 0;
  return mindestSpanne({ klarheit: r.potenzialKlarheit, alter, einsaetze: index.einsaetze.get(spielerId) ?? 0, schaetzung: r.hiddenPotentialScore, staerke: staerkeHeute(gameState, spieler) });
}

const spannenIndex = new WeakMap<object, { potenzial: Map<string, PlayerPotentialRecord>; spieler: Map<string, GameState["players"][number]>; einsaetze: Map<string, number> }>();
const sichtCache = new WeakMap<object, GameState>();

/**
 * Der Spielstand, wie die Wachstumsrechnung ihn sieht: `hiddenPotentialScore` = wahrer Wert, Attribut-Decken um den Abstand
 * verschoben (je Bereich nach `potenzialVerteilung`, nie unter dem heutigen Wert), Verlauf und Lerntempo nach der Ziehung. Ohne Regel: derselbe Spielstand.
 * NIE speichern und nie anzeigen.
 */
export function wahreSicht<T extends GameState>(gameState: T): T {
  if (potenzialUnsicherFuer(gameState) !== "neu" || !gameState.playerPotential?.some((r) => r.wahresPotenzial != null)) return gameState;
  const gemerkt = sichtCache.get(gameState);
  if (gemerkt) return gemerkt as T;
  const spielerVon = new Map(gameState.players.map((p) => [p.id, p] as const));
  const skala = attributSkalaFaktorFuer(gameState);
  const faelle = new Map<string, PlayerPotentialRecord["potenzialFall"]>();
  const playerPotential = gameState.playerPotential.map((r) => {
    if (r.wahresPotenzial == null || r.hiddenPotentialScore == null) return r;
    if (r.potenzialFall) faelle.set(r.playerId, r.potenzialFall);
    const abstand = (r.wahresPotenzial - r.hiddenPotentialScore) * skala;
    let decken = r.hiddenAttributeCeiling;
    if (decken && abstand !== 0) {
      const bogen = spielerVon.get(r.playerId)?.attributeSheetStats as unknown as Record<string, number> | undefined;
      decken = verschiebeNachBereich(decken, abstand, bogen, r.potenzialVerteilung);
    }
    return { ...r, hiddenPotentialScore: r.wahresPotenzial, hiddenAttributeCeiling: decken };
  });
  const playerLifecycle = gameState.playerLifecycle?.map((l): PlayerLifecycleRecord => {
    const verlauf = VERLAUF_JE_FALL(faelle.get(l.playerId), l);
    return verlauf ? { ...l, ...verlauf } : l;
  });
  const sicht = { ...gameState, playerPotential, ...(playerLifecycle ? { playerLifecycle } : {}) } as T;
  sichtCache.set(gameState, sicht);
  return sicht;
}

/** Nimmt die Sicht wieder heraus: Potenzial und Lebenslauf sind die des Ausgangsstands (neue Eintraege bleiben). */
export function zurueckAufSchaetzung<T extends GameState>(ergebnis: T, ausgang: GameState, sicht: GameState): T {
  if (sicht === ausgang) return ergebnis;
  let zurueck: T = ergebnis;
  if (ergebnis.playerPotential === sicht.playerPotential) zurueck = { ...zurueck, playerPotential: ausgang.playerPotential };
  else {
    // Die Rechnung hat Eintraege angefasst (Obergrenzen ziehen mit den neuen Werten nach, 28.12.): dasselbe auf den Schaetzungen tun.
    const bekannt = new Set((ausgang.playerPotential ?? []).map((r) => r.playerId));
    const neu = (ergebnis.playerPotential ?? []).filter((r) => !bekannt.has(r.playerId));
    const basis: T = { ...zurueck, playerPotential: [...(ausgang.playerPotential ?? []), ...neu] };
    zurueck = { ...basis, playerPotential: reconcilePlayerPotentialRecordsForGameState({ gameState: basis }) };
  }
  if (sicht.playerLifecycle !== ausgang.playerLifecycle && zurueck.playerLifecycle) {
    // Verlauf und Lerntempo der Sicht duerfen nie im Spielstand landen.
    const echt = new Map((ausgang.playerLifecycle ?? []).map((l) => [l.playerId, l] as const));
    const gesehen = new Map((sicht.playerLifecycle ?? []).map((l) => [l.playerId, l] as const));
    zurueck = {
      ...zurueck,
      playerLifecycle:
        zurueck.playerLifecycle === sicht.playerLifecycle
          ? ausgang.playerLifecycle
          : zurueck.playerLifecycle.map((l) => {
              const e = echt.get(l.playerId);
              const s = gesehen.get(l.playerId);
              return e && s && e !== s ? { ...l, verlauf: e.verlauf, entwicklung: e.entwicklung } : l;
            }),
    };
  }
  return zurueck;
}

/** EINE Buchungsklammer: `rechne` sieht die wahren Werte, zurueck kommen die Schaetzungen. */
export function mitWahremPotenzial<T extends GameState>(gameState: T, rechne: (sicht: T) => T): T {
  const sicht = wahreSicht(gameState);
  const ergebnis = rechne(sicht);
  return ergebnis === sicht ? gameState : zurueckAufSchaetzung(ergebnis, gameState, sicht);
}
