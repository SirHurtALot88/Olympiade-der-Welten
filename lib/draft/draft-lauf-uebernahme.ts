/**
 * FERTIG VORGERECHNETEN KI-LAUF ÜBERNEHMEN (24.12.). Das Vorrechnen merkt sich H' (Stand direkt nach dem angenommenen Pick) und F' (Stand
 * nach dem letzten vorgerechneten KI-Zug). Ist der frisch gelesene Stand H nach dem echten Pick inhaltlich gleich H', tritt F' an die Stelle
 * des Neubuchens, mit den echten Kennungen des Menschen-Picks aus H.
 *
 * PRÜFUNG STATT ANNAHME: H und H' werden vollständig tief verglichen (gleiche Referenz als Abkürzung). Abweichen dürfen nur die Felder der
 * Maske unten; hat der KI-Lauf eines davon selbst verändert, wird nicht übernommen (außer `aktualisiertAm`, das jeder Zug setzt).
 * Die Signatur der Saison-Ableitungen enthält die `saveVersion` (jede Preisfrage und Verhandlungsrunde zählt sie hoch): abweichen darf darin
 * nur sie. Die Reihenfolge von Transfers und Kadern zählt nicht (`geordnetWie`).
 */
import type { GameState, LigaDraftZustand } from "@/lib/data/olyDataTypes";

export type VorgerechneterLauf = {
  /** H': Stand direkt nach dem angenommenen Pick. */
  hNach: GameState;
  /** F': Stand nach dem letzten vorgerechneten KI-Zug (Draft läuft noch); `null`, solange keiner fertig ist. */
  fNach: GameState | null;
  zuege: number;
  /** Buchungen, die der Laufkontext nach diesen Zügen noch zu schreiben hat. */
  deferredWrites: number;
  pendingDerivationPlayerIds: string[];
  /** Fürs Protokoll: was beim echten Lauf daraus wurde. */
  bericht?: string;
};

export function laufUebernahmeAktiv(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.OLY_DRAFT_LAUF_UEBERNEHMEN?.trim().toLowerCase() !== "aus";
}

/** `true`: Feld samt Unterbaum wird nicht verglichen. */
type Maske = true | { [feld: string]: Maske };

/** Erste Abweichung als Feldpfad, sonst `null`. `undefined` und fehlendes Feld gelten als gleich (so speichert JSON). */
export function ersteAbweichung(a: unknown, b: unknown, maske?: Maske, pfad = "gameState"): string | null {
  if (maske === true || a === b) return null;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) {
    return Number.isNaN(a) && Number.isNaN(b) ? null : pfad;
  }
  if (Array.isArray(a)) {
    if (!Array.isArray(b) || a.length !== b.length) return `${pfad}.length`;
    for (let i = 0; i < a.length; i += 1) {
      if (a[i] === b[i]) continue;
      const hier = ersteAbweichung(a[i], b[i], maske?.[i], `${pfad}.${i}`);
      if (hier) return hier;
    }
    return null;
  }
  // Nur schlichte Objekte lassen sich Feld für Feld vergleichen (Map, Set, Date hätten scheinbar keine Felder).
  const art = Object.getPrototypeOf(a);
  if (Array.isArray(b) || art !== Object.getPrototypeOf(b) || (art !== Object.prototype && art !== null)) return pfad;
  const links = a as Record<string, unknown>;
  const rechts = b as Record<string, unknown>;
  for (const feld in links) {
    if (links[feld] === rechts[feld]) continue;
    const hier = ersteAbweichung(links[feld], rechts[feld], maske?.[feld], `${pfad}.${feld}`);
    if (hier) return hier;
  }
  for (const feld in rechts) {
    if (feld in links || rechts[feld] === undefined || maske?.[feld] === true) continue;
    return `${pfad}.${feld}`;
  }
  return null;
}

/** Die Signatur ohne ihren dritten Teil, die `saveVersion` (`buildSaveContentSignature`). */
const ohneVersion = (signatur: string | null | undefined) => signatur?.split("|").filter((_, teil) => teil !== 2).join("|") ?? null;

/** Feld aus `quelle` in eine Kopie von `ziel` übernehmen (fehlt es dort, fehlt es auch in der Kopie). */
function mitFeldAus<T extends object>(ziel: T, quelle: T, feld: keyof T): T {
  const kopie = { ...ziel };
  if (quelle[feld] === undefined) delete kopie[feld];
  else kopie[feld] = quelle[feld];
  return kopie;
}

/**
 * `liste` in der Reihenfolge von `vorbild`. Aus der Datenbank frisch gelesen (Zwischenspeicher verdrängt) stehen Transfers und Kader nach
 * Kennung sortiert, im laufenden Stand steht der neue Eintrag vorn bzw. hinten: gleicher Inhalt. `null`: nicht dieselben Einträge.
 */
function geordnetWie<T>(liste: T[], vorbild: T[], schluessel: (eintrag: T) => string): T[] | null {
  if (liste.length !== vorbild.length) return null;
  if (liste.every((eintrag, i) => schluessel(eintrag) === schluessel(vorbild[i]!))) return liste;
  const nach = new Map(liste.map((eintrag) => [schluessel(eintrag), eintrag] as const));
  const geordnet = vorbild.map((eintrag) => nach.get(schluessel(eintrag)));
  return nach.size === liste.length && geordnet.every((eintrag) => eintrag !== undefined) ? (geordnet as T[]) : null;
}

export type UebernahmeErgebnis =
  | { ok: true; gameState: GameState; eintraege: LigaDraftZustand["verlauf"] }
  | { ok: false; grund: string };

/** H = frisch gelesener Stand nach dem echten Pick. Ändert keinen der drei Stände. */
export function uebernehmeVorgerechnetenLauf(gelesen: GameState, lauf: VorgerechneterLauf, jetzt: string): UebernahmeErgebnis {
  const { hNach, fNach } = lauf;
  if (!fNach || lauf.zuege === 0) return { ok: false, grund: "noch_nichts_vorgerechnet" };
  const draftH = gelesen.seasonState.ligaDraft;
  const draftV = hNach.seasonState.ligaDraft;
  const draftF = fNach.seasonState.ligaDraft;
  if (!draftH || !draftV || !draftF) return { ok: false, grund: "liga_draft_fehlt" };
  if (draftH.verlauf.length !== draftV.verlauf.length) return { ok: false, grund: "gameState.seasonState.ligaDraft.verlauf.length" };

  // Die Einträge des Menschen-Picks: letzter Verlaufseintrag, sein Transfer und sein Kaderplatz.
  const stelle = draftH.verlauf.length - 1;
  const echt = draftH.verlauf[stelle];
  const probe = draftV.verlauf[stelle];
  if (!echt || !probe || echt.art !== "pick" || echt.teamId !== probe.teamId || echt.playerId !== probe.playerId || draftH.teams[echt.teamId]?.art !== "mensch") {
    return { ok: false, grund: "kein_menschen_pick" };
  }
  const transfers = geordnetWie(gelesen.transferHistory, hNach.transferHistory, (eintrag) =>
    eintrag.id === echt.transferId || eintrag.id === probe.transferId ? "menschen-pick" : eintrag.id,
  );
  const kaderListe = geordnetWie(gelesen.rosters, hNach.rosters, (eintrag) => `${eintrag.teamId}|${eintrag.playerId}`);
  if (!transfers || !kaderListe) return { ok: false, grund: "andere_transfers_oder_kader" };
  const h: GameState = { ...gelesen, transferHistory: transfers, rosters: kaderListe };
  const transfer = h.transferHistory.findIndex((eintrag) => eintrag.id === echt.transferId);
  const transferProbe = hNach.transferHistory.findIndex((eintrag) => eintrag.id === probe.transferId);
  const kader = h.rosters.findIndex((eintrag) => eintrag.teamId === echt.teamId && eintrag.playerId === echt.playerId);
  if (transfer < 0 || transfer !== transferProbe || kader < 0) return { ok: false, grund: "eintrag_des_picks_fehlt" };

  const signaturVon = (stand: GameState) => (stand.seasonState.persistedSeasonDerivations as { contentSignature?: string } | null | undefined)?.contentSignature;
  const signaturEcht = signaturVon(h);
  const signaturProbe = signaturVon(hNach);
  if (ohneVersion(signaturEcht) !== ohneVersion(signaturProbe)) return { ok: false, grund: "gameState.seasonState.persistedSeasonDerivations.contentSignature" };

  const grund = ersteAbweichung(h, hNach, {
    saveVersion: true,
    seasonState: {
      contractNegotiationDrafts: true,
      persistedSeasonDerivations: { updatedAt: true, contentSignature: true },
      ligaDraft: {
        aktualisiertAm: true,
        teams: { [echt.teamId]: { preisAuskunft: true } },
        verlauf: { [stelle]: { transferId: true, zeit: true } },
      },
    },
    transferHistory: { [transfer]: { id: true, happenedAt: true } },
    rosters: { [kader]: { id: true } },
  });
  if (grund) return { ok: false, grund };

  // Hat der KI-Lauf selbst eines der erlaubten Felder verändert, ließe sich der echte Wert nicht einfach einsetzen.
  const transferF = fNach.transferHistory.findIndex((eintrag) => eintrag.id === probe.transferId);
  const kaderF = fNach.rosters.findIndex((eintrag) => eintrag.teamId === echt.teamId && eintrag.playerId === echt.playerId);
  const geprueft: Array<[string, unknown, unknown]> = [
    ["saveVersion", fNach.saveVersion, hNach.saveVersion],
    ["seasonState.contractNegotiationDrafts", fNach.seasonState.contractNegotiationDrafts, hNach.seasonState.contractNegotiationDrafts],
    ["seasonState.persistedSeasonDerivations", fNach.seasonState.persistedSeasonDerivations, hNach.seasonState.persistedSeasonDerivations],
    ["seasonState.ligaDraft.teams.preisAuskunft", draftF.teams[echt.teamId]?.preisAuskunft, draftV.teams[echt.teamId]?.preisAuskunft],
    ["seasonState.ligaDraft.verlauf", draftF.verlauf[stelle], probe],
    ["transferHistory", fNach.transferHistory[transferF], hNach.transferHistory[transferProbe]],
    ["rosters", fNach.rosters[kaderF], hNach.rosters[kader]],
  ];
  for (const [feld, nachher, vorher] of geprueft) {
    const abweichung = ersteAbweichung(nachher, vorher, undefined, `ki_lauf_aendert.${feld}`);
    if (abweichung) return { ok: false, grund: abweichung };
  }

  // Die Züge gelten ab jetzt, nicht seit dem Vorrechnen.
  const verlauf = draftF.verlauf.map((eintrag, i) => (i > stelle ? { ...eintrag, zeit: jetzt } : i === stelle ? echt : eintrag));
  const schonDa = new Set(hNach.transferHistory.map((eintrag) => eintrag.id));
  const transferHistory = fNach.transferHistory.map((eintrag, i) =>
    i === transferF ? h.transferHistory[transfer]! : schonDa.has(eintrag.id) ? eintrag : { ...eintrag, happenedAt: jetzt },
  );
  const rosters = fNach.rosters.map((eintrag, i) => (i === kaderF ? h.rosters[kader]! : eintrag));
  const teamF = draftF.teams[echt.teamId]!;
  const ligaDraft: LigaDraftZustand = {
    ...draftF,
    verlauf,
    aktualisiertAm: jetzt,
    teams: { ...draftF.teams, [echt.teamId]: mitFeldAus(teamF, draftH.teams[echt.teamId]!, "preisAuskunft") },
  };
  let seasonState = mitFeldAus(fNach.seasonState, h.seasonState, "contractNegotiationDrafts");
  seasonState = { ...mitFeldAus(seasonState, h.seasonState, "persistedSeasonDerivations"), ligaDraft };
  const gameState = mitFeldAus({ ...fNach, seasonState, rosters, transferHistory }, h, "saveVersion");
  return { ok: true, gameState, eintraege: verlauf.slice(stelle + 1) };
}
