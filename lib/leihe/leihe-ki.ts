/**
 * LEIHE, KI-SEITE (KM6, Doku `docs/regeln/leihe.md`): wann ein KI-Klub verleiht oder leiht, was er auf eine Anfrage antwortet, und der
 * Durchgang je Fenster. Eigene, einfache Regel. ANSCHLUSSSTELLE FUER DEN SAISONPLAN (`lib/ai/klub-plan.ts`, PR #3401): `kiLeihPlan` ist die
 * einzige Stelle, die sagt, wen ein Klub abgeben und was er suchen will; der Plan ersetzt ihren Inhalt (Eintrag „verleihen“).
 */
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import type { GameState } from "@/lib/data/olyDataTypes";
import { istKiTeam, klubStufe, klubWert } from "@/lib/klub/klub-beziehung";
import { spielerName } from "@/lib/klub/klub-handel-lesen";
import {
  befreundet,
  fuehreLeiheAus,
  geliehene,
  leihBuchVon,
  leiheFenster,
  leiheKosten,
  kaufOptionMindestens,
  LEIHE_ZAHLEN,
  leihbarSperre,
  mitLeihBuch,
  pruefeLeihe,
  rangImKader,
  spielerWill,
  verliehene,
  type LeiheBedingungen,
} from "@/lib/leihe/leihe";
import { kasseFreiFuerKauf, vorstandGibtAbloeseFrei } from "@/lib/market/angebot-vorgang";
import { marktwertFuerId, potenzialKarte } from "@/lib/marktwert/marktwert-spielstand";
import { leiheAktivFuer } from "@/lib/resolve/leihe";

export const LEIHE_KI = {
  /** Junge Spieler bis zu diesem Alter gibt die KI von sich aus her. */
  verleihAlter: 23,
  /** Hoechstens so viele KI-Leihen je Fenster in der ganzen Liga, je Klub eine als Verleiher und eine als Ausleiher. */
  jeFenster: 6,
  /** Wunschanteil am Gehalt beim Ausleiher; Freunde geben sich mit weniger zufrieden. */
  anteil: 0.6,
  anteilFreunde: 0.5,
  /** Die eigenen besten so vielen gibt die KI nie her. */
  unverkaeuflich: 8,
  /** Aufschlag auf den Marktwert fuer die Kaufoption. */
  optionAufschlag: 1.15,
} as const;
const K = LEIHE_KI;

/** Wen ein KI-Klub verleihen will (beste Anlagen zuerst). Ersetzt spaeter der Saisonplan. */
export function kiLeihPlan(gameState: GameState, teamId: string): { verleiht: string[] } {
  const potenzial = potenzialKarte(gameState);
  const verleiht = gameState.rosters
    .filter((r) => r.teamId === teamId && !leihbarSperre(gameState, teamId, r.playerId))
    .filter((r) => (alterVonSpieler(gameState, r.playerId) ?? 99) <= K.verleihAlter && rangImKader(gameState, teamId, r.playerId) > K.unverkaeuflich)
    .map((r) => r.playerId)
    .sort((a, b) => (potenzial.get(b) ?? 0) - (potenzial.get(a) ?? 0) || (a < b ? -1 : 1));
  return { verleiht };
}

/** Was der Ausleiher sofort zahlt, muss er locker haben. */
function ausleiherKannZahlen(gameState: GameState, b: LeiheBedingungen): boolean {
  const sofort = leiheKosten(gameState, b).sofort;
  return sofort <= 0 || (kasseFreiFuerKauf(gameState, b.ausleiherTeamId) >= sofort && vorstandGibtAbloeseFrei(gameState, b.ausleiherTeamId, sofort));
}

function kiLeihtAus(gameState: GameState, b: LeiheBedingungen): string | null {
  const { verleiherTeamId: verleiher, ausleiherTeamId: ausleiher, playerId } = b;
  if (klubStufe(klubWert(gameState, verleiher, ausleiher)) === "verfeindet") return "An euch verleihen wir niemanden.";
  if (rangImKader(gameState, verleiher, playerId) <= K.unverkaeuflich) return `${spielerName(gameState, playerId)} brauchen wir selbst.`;
  const anteil = befreundet(gameState, verleiher, ausleiher) ? K.anteilFreunde : K.anteil;
  if (b.gehaltsAnteil < anteil - 1e-9) return `Beim Gehalt müsst ihr mehr tragen, mindestens ${Math.round(anteil * 100)} %.`;
  if (b.kaufOption != null) {
    const min = Math.ceil(marktwertFuerId(gameState, playerId) * K.optionAufschlag);
    if (b.kaufOption < min) return `Eine Kaufoption gibt es ab ${min} C.`;
  }
  const verliehen = verliehene(gameState, verleiher).length;
  if (verliehen >= LEIHE_ZAHLEN.plaetze) return "Wir haben schon genug verliehen.";
  return null;
}

function kiNimmt(gameState: GameState, b: LeiheBedingungen): string | null {
  if (!spielerWill(gameState, b.ausleiherTeamId, b.playerId) || rangImKader(gameState, b.ausleiherTeamId, b.playerId) > 8) return "Er hilft uns nicht genug.";
  if (b.gehaltsAnteil > 0.8) return "Vom Gehalt müsst ihr mehr selbst tragen.";
  if (b.kaufOption != null && b.kaufOption > kaufOptionMindestens(gameState, b.playerId) * 1.6) return "So eine Kaufoption nutzt uns nichts.";
  if (!ausleiherKannZahlen(gameState, b)) return "Dafür ist gerade kein Geld da.";
  return null;
}

/** Antwort des KI-Klubs auf die Anfrage eines Menschen. `null` = einverstanden. */
export function kiLeihAntwort(gameState: GameState, menschTeamId: string, b: LeiheBedingungen): string | null {
  return menschTeamId === b.ausleiherTeamId ? kiLeihtAus(gameState, b) : kiNimmt(gameState, b);
}

/** Der Durchgang der KI-Klubs untereinander, je Saison und Fenster einmal. Rein. */
export function kiLeihRunde(gameState: GameState): GameState {
  if (!leiheAktivFuer(gameState)) return gameState;
  const fenster = leiheFenster(gameState);
  if (!fenster) return gameState;
  const lauf = `${gameState.season.id}:${fenster}`;
  const buch = leihBuchVon(gameState);
  if (buch.kiLauf.includes(lauf)) return gameState;
  let stand = mitLeihBuch(gameState, { ...buch, kiLauf: [...buch.kiLauf, lauf].slice(-20) });
  const ki = stand.teams.filter((t) => istKiTeam(stand, t.teamId)).map((t) => t.teamId).sort();
  const genommen = new Set<string>();
  let anzahl = 0;
  for (const verleiher of ki) {
    if (anzahl >= K.jeFenster) break;
    let erledigt = false;
    for (const playerId of kiLeihPlan(stand, verleiher).verleiht.slice(0, 2)) {
      // Am meisten hilft er dort, wo er im Kader am weitesten vorn stuende.
      const ziele = ki
        .filter((t) => t !== verleiher && !genommen.has(t) && geliehene(stand, t).length === 0)
        .map((t) => ({ t, rang: rangImKader(stand, t, playerId) }))
        .filter((z) => z.rang <= 8)
        .sort((a, b) => a.rang - b.rang || (a.t < b.t ? -1 : 1));
      for (const { t } of ziele) {
        const b: LeiheBedingungen = { verleiherTeamId: verleiher, ausleiherTeamId: t, playerId, dauer: "saisonende", gehaltsAnteil: K.anteil, einsatzVersprechen: false, kaufOption: null, rueckruf: false };
        if (pruefeLeihe(stand, b) || kiNimmt(stand, b)) continue;
        stand = fuehreLeiheAus(stand, b);
        genommen.add(t);
        anzahl += 1;
        erledigt = true;
        break;
      }
      if (erledigt) break;
    }
  }
  return stand;
}
