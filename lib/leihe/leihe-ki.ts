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
  listenGebuehr,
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
const geldZahl = (wert: number) => new Intl.NumberFormat("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(wert);

/** Zwischen KI-Klubs gilt der Listenpreis: nimmt der Ausleiher ihn so? */
function kiNimmt(gameState: GameState, b: LeiheBedingungen): boolean {
  return kiLeihUrteil(gameState, b.verleiherTeamId, b).art === "ja" && ausleiherKannZahlen(gameState, b);
}

function ausleiherKannZahlen(gameState: GameState, b: LeiheBedingungen): boolean {
  const sofort = leiheKosten(gameState, b).sofort;
  return sofort <= 0 || (kasseFreiFuerKauf(gameState, b.ausleiherTeamId) >= sofort && vorstandGibtAbloeseFrei(gameState, b.ausleiherTeamId, sofort));
}

/** Antwort des KI-Managers auf ein Angebot: ja, ein Gegenvorschlag (mit den Werten, die er nimmt) oder ein Nein mit Grund. */
export type LeihUrteil = { art: "ja"; spruch: string } | { art: "gegen"; spruch: string; vorschlag: LeiheBedingungen } | { art: "nein"; spruch: string };

const auf = (wert: number) => Math.ceil(wert * 10 - 1e-9) / 10;
const ab = (wert: number) => Math.floor(wert * 10 + 1e-9) / 10;
const prozent = (anteil: number) => `${Math.round(anteil * 100)} %`;

/** Woran keine Zahl etwas aendert. `null` = man kann reden. */
export function kiLeihHartesNein(gameState: GameState, menschTeamId: string, b: LeiheBedingungen): string | null {
  const { verleiherTeamId: verleiher, ausleiherTeamId: ausleiher, playerId } = b;
  if (menschTeamId === ausleiher) {
    if (klubStufe(klubWert(gameState, verleiher, ausleiher)) === "verfeindet") return "An euch verleihen wir niemanden.";
    if (rangImKader(gameState, verleiher, playerId) <= K.unverkaeuflich) return `${spielerName(gameState, playerId)} brauchen wir selbst.`;
    if (verliehene(gameState, verleiher).length >= LEIHE_ZAHLEN.plaetze) return "Wir haben schon genug verliehen.";
    return null;
  }
  if (!spielerWill(gameState, ausleiher, playerId) || rangImKader(gameState, ausleiher, playerId) > 8) return "Er hilft uns nicht genug.";
  return null;
}

/**
 * Was der KI-Manager zu Gebuehr, Gehaltsanteil, Einsatz-Versprechen und Kaufoption sagt. Als Verleiher hat er eine Untergrenze (ein Versprechen
 * senkt sie), als Ausleiher eine Obergrenze. Sein Gegenvorschlag kommt euch in der Gebuehr halb entgegen, nie ueber seine Grenze hinaus.
 */
export function kiLeihUrteil(gameState: GameState, menschTeamId: string, b: LeiheBedingungen): LeihUrteil {
  const hart = kiLeihHartesNein(gameState, menschTeamId, b);
  if (hart) return { art: "nein", spruch: hart };
  const freund = befreundet(gameState, b.verleiherTeamId, b.ausleiherTeamId);
  const liste = listenGebuehr(gameState, b.playerId, b.dauer);
  const gebuehr = leiheKosten(gameState, b).gebuehr;
  const vorschlag: LeiheBedingungen = { ...b, gebuehr };
  const punkte: string[] = [];
  if (menschTeamId === b.ausleiherTeamId) {
    const boden = auf(Math.max(0, liste * (freund ? 0.7 : 0.9) - (b.einsatzVersprechen ? 0.2 * liste : 0)));
    const anteil = Math.max(LEIHE_ZAHLEN.anteilMin, (freund ? K.anteilFreunde : K.anteil) - (b.einsatzVersprechen ? 0.1 : 0));
    const option = Math.ceil(marktwertFuerId(gameState, b.playerId) * K.optionAufschlag);
    if (gebuehr < boden - 1e-9) {
      vorschlag.gebuehr = Math.max(boden, auf((liste + gebuehr) / 2));
      punkte.push(`${geldZahl(vorschlag.gebuehr)} C Leihgebühr`);
    }
    if (b.gehaltsAnteil < anteil - 1e-9) {
      vorschlag.gehaltsAnteil = Math.round(anteil * 10) / 10;
      punkte.push(`ihr tragt ${prozent(vorschlag.gehaltsAnteil)} vom Gehalt`);
    }
    if (b.kaufOption != null && b.kaufOption < option) {
      vorschlag.kaufOption = option;
      punkte.push(`die Kaufoption liegt bei ${option} C`);
    }
  } else {
    const rang = rangImKader(gameState, b.ausleiherTeamId, b.playerId);
    if (b.einsatzVersprechen && rang > 6) {
      vorschlag.einsatzVersprechen = false;
      punkte.push("versprechen kann ich euch keine Einsätze");
    }
    const deckel = ab(liste * (freund ? 1.2 : 1.05) - (vorschlag.einsatzVersprechen ? 0.2 * liste : 0));
    const option = Math.floor(kaufOptionMindestens(gameState, b.playerId) * 1.6);
    if (gebuehr > deckel + 1e-9) {
      vorschlag.gebuehr = Math.min(deckel, ab((liste + gebuehr) / 2));
      punkte.push(`mehr als ${geldZahl(vorschlag.gebuehr)} C Gebühr zahlen wir nicht`);
    }
    if (b.gehaltsAnteil > 0.8 + 1e-9) {
      vorschlag.gehaltsAnteil = 0.8;
      punkte.push(`wir tragen höchstens ${prozent(0.8)} vom Gehalt`);
    }
    if (b.kaufOption != null && b.kaufOption > option) {
      vorschlag.kaufOption = option;
      punkte.push(`die Kaufoption höchstens ${option} C`);
    }
    if (!ausleiherKannZahlen(gameState, vorschlag)) return { art: "nein", spruch: "Dafür ist gerade kein Geld da." };
  }
  if (punkte.length === 0) return { art: "ja", spruch: "So machen wir das." };
  return { art: "gegen", spruch: `So noch nicht. ${punkte.join(", ").replace(/^./, (c) => c.toUpperCase())}, dann ja.`, vorschlag };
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
        if (pruefeLeihe(stand, b) || !kiNimmt(stand, b)) continue;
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
