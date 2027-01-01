/**
 * LEIHE, KI-SEITE (KM6, Doku `docs/regeln/leihe.md`): wann ein KI-Klub verleiht oder leiht, was er auf eine Anfrage antwortet, und der
 * Durchgang je Fenster. Eigene, einfache Regel. ANSCHLUSSSTELLE FUER DEN SAISONPLAN (`lib/ai/klub-plan.ts`, PR #3401): `kiLeihPlan` ist die
 * einzige Stelle, die sagt, wen ein Klub abgeben und was er suchen will; der Plan ersetzt ihren Inhalt (Eintrag „verleihen“).
 */
import { pronomen } from "@/lib/text/pronomen";
import { istKlamm } from "@/lib/ai/gehalts-falle";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { AUSLAND_LEIHE_KADER_MAX, auslandLeiheMoeglich, leiheSicht, spielStufe } from "@/lib/leihe/leihe-ausland";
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
  /** Mit dem Ausland je Fenster: höchstens so viele Leihen dorthin und so viele von dort. */
  auslandJeRichtung: 4,
} as const;
const K = LEIHE_KI;

/** GEHALTSFALLE: ein klammer Klub traegt beim Leihen nur den Mindestanteil, der reichere Verleiher den Rest. */
const anteilFuer = (gameState: GameState, ausleiher: string) => (istKlamm(gameState, ausleiher) ? LEIHE_ZAHLEN.anteilMin : K.anteil);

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
  if (!spielerWill(gameState, ausleiher, playerId) || rangImKader(gameState, ausleiher, playerId) > 8) return `${pronomen(gameState.players.find((p) => p.id === playerId)).Er} hilft uns nicht genug.`;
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
        const b: LeiheBedingungen = { verleiherTeamId: verleiher, ausleiherTeamId: t, playerId, dauer: "saisonende", gehaltsAnteil: anteilFuer(stand, t), einsatzVersprechen: false, kaufOption: null, rueckruf: false };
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
  return kiAuslandLeihRunde(stand, ki);
}

/**
 * Derselbe Durchgang mit dem Ausland: unsere KI-Klubs verleihen junge Spieler hinaus und holen sich junge von dort. Gleiche Prüfungen und
 * gleiches Urteil wie in der Liga; der Ausleiher zahlt `anteil` vom Gehalt, Listenpreis, bis Saisonende.
 */
function kiAuslandLeihRunde(gameState: GameState, ki: string[]): GameState {
  if (!auslandLeiheMoeglich(gameState)) return gameState;
  let stand = gameState;
  const angebot = (verleiher: string, ausleiher: string, playerId: string): LeiheBedingungen => ({ verleiherTeamId: verleiher, ausleiherTeamId: ausleiher, playerId, dauer: "saisonende", gehaltsAnteil: anteilFuer(stand, ausleiher), einsatzVersprechen: false, kaufOption: null, rueckruf: false });
  const mw = new Map(stand.players.map((p) => [p.id, marktwertFuerId(stand, p.id)] as const));
  const nachWert = (ids: string[]) => ids.map((id) => mw.get(id) ?? 0).sort((a, b) => b - a);

  // Hinaus: zu dem Auslandsklub, bei dem er am weitesten vorn stünde.
  const genommen = new Set<string>();
  let hinaus = 0;
  const klubs = stand.schattenWelt!.teams.map((t) => ({ id: t.id, liga: t.liga, anzahl: t.spieler.length, werte: nachWert(t.spieler.map((v) => v.p)) }));
  for (const verleiher of ki) {
    if (hinaus >= K.auslandJeRichtung) break;
    const playerId = kiLeihPlan(stand, verleiher).verleiht[0];
    if (!playerId) continue;
    const wert = mw.get(playerId) ?? 0;
    const ziele = klubs
      .filter((k) => !genommen.has(k.id) && k.anzahl < AUSLAND_LEIHE_KADER_MAX && k.liga >= spielStufe(stand, verleiher))
      .map((k) => ({ id: k.id, rang: 1 + k.werte.filter((w) => w > wert).length }))
      .filter((z) => z.rang <= 8)
      .sort((a, b) => a.rang - b.rang || (a.id < b.id ? -1 : 1))
      .slice(0, 3);
    for (const { id } of ziele) {
      const sicht = leiheSicht(stand, id);
      const b = angebot(verleiher, id, playerId);
      if (pruefeLeihe(sicht, b) || !kiNimmt(sicht, b)) continue;
      stand = fuehreLeiheAus(stand, b);
      genommen.add(id);
      hinaus += 1;
      break;
    }
  }

  // Herein: junge Spieler, die bei ihrem Auslandsklub hinten stehen und bei uns unter die besten 8 kämen.
  const kandidaten = stand.schattenWelt!.teams
    .flatMap((klub) => {
      const werte = nachWert(klub.spieler.map((v) => v.p));
      return klub.spieler
        .filter((v) => !v.lh && (alterVonSpieler(stand, v.p) ?? 99) <= K.verleihAlter && 1 + werte.filter((w) => w > (mw.get(v.p) ?? 0)).length > K.unverkaeuflich)
        .map((v) => ({ klubId: klub.id, playerId: v.p, wert: mw.get(v.p) ?? 0 }));
    })
    .sort((a, b) => b.wert - a.wert || (a.playerId < b.playerId ? -1 : 1));
  let herein = 0;
  const geber = new Set<string>();
  // GEHALTSFALLE: klamme Klubs kommen zuerst dran und zaehlen gegen ein eigenes Kontingent.
  const klamme = new Set(ki.filter((t) => istKlamm(stand, t)));
  let klammHerein = 0;
  for (const ausleiher of [...klamme, ...ki.filter((t) => !klamme.has(t))]) {
    const klamm = klamme.has(ausleiher);
    if ((klamm ? klammHerein : herein) >= K.auslandJeRichtung) continue;
    if (geliehene(stand, ausleiher).length > 0) continue;
    const eigene = nachWert(stand.rosters.filter((r) => r.teamId === ausleiher).map((r) => r.playerId));
    const schwelle = eigene[7] ?? 0;
    let versuche = 0;
    // GEHALTSFALLE: die Teuersten kann sich ein klammer Klub nie leisten. Er fragt von unten (guenstigstes Gehalt, das ihn noch verstaerkt),
    // und der Stammklub verzichtet auf die Gebuehr, damit der Junge spielt.
    for (const k of klamm ? [...kandidaten].reverse() : kandidaten) {
      if (geber.has(k.klubId) || k.wert <= schwelle || spielStufe(stand, k.klubId) > spielStufe(stand, ausleiher)) continue;
      const sicht = leiheSicht(stand, k.klubId);
      const b: LeiheBedingungen = { ...angebot(k.klubId, ausleiher, k.playerId), ...(klamm ? { gebuehr: 0 } : {}) };
      versuche += 1;
      if (!pruefeLeihe(sicht, b) && kiNimmt(sicht, b)) {
        stand = fuehreLeiheAus(stand, b);
        geber.add(k.klubId);
        if (klamm) klammHerein += 1;
        else herein += 1;
        break;
      }
      if (versuche >= 12) break;
    }
  }
  return stand;
}
