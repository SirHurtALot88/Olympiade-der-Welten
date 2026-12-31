/**
 * Kompakte Ablage des Entwicklungsverlaufs (`playerProgressionEvents`, 31.12.). Er waechst jede Saison und bestand zu zwei Dritteln aus
 * zwei vollen Abzuegen je Spieler und Saison (Vorher/Nachher). Hier steht nur, was sich geaendert hat; beim Laden entsteht wieder genau
 * dieselbe Liste (gleiche Werte, gleiche Schluesselreihenfolge, also auch gleicher JSON-Text). Es wird nichts gekuerzt.
 *
 * - Nur die Ablage in `game_metadata` aendert sich; `GameState`, Browser und Wertung sehen die volle Liste.
 * - Objekt: `{s, v}` (alle Werte in der Reihenfolge der Schluesselliste `formen[s]`) oder `{s, c}` (nur Abweichungen als Platz/Wert-Paare
 *   gegenueber einer Vorlage). Vorlage fuer `Nachher` ist `Vorher` desselben Eintrags, fuer `Vorher` das `Nachher` des naechstaelteren
 *   Eintrags desselben Spielers. Listen liegen einmal in `listen`, im Eintrag steht `{i}`.
 * - Lesen versteht immer beides (volle Liste und kompakt). Schreiben: Standard kompakt, `OLY_VERLAUF_ABLAGE=voll` schreibt wieder die volle
 *   Liste (der naechste Speichervorgang stellt den Stand zurueck). Nie auf ein Programm von vor dieser Ablage zurueckgehen, ohne vorher
 *   `voll` zu setzen und einmal speichern zu lassen.
 */

const VORHER = "progressionSnapshotBefore";
const NACHHER = "progressionSnapshotAfter";

export type KompakterVerlauf = { kompakt: 1; formen: string[][]; listen: unknown[]; eintraege: unknown[] };

type Obj = Record<string, unknown>;
type Gepackt = { s: number; v?: unknown[]; c?: unknown[] } | { i: number };

export function verlaufAblageModus(env: Record<string, string | undefined> = process.env): "kompakt" | "voll" {
  return env.OLY_VERLAUF_ABLAGE?.trim().toLowerCase() === "voll" ? "voll" : "kompakt";
}

export function istKompakterVerlauf(wert: unknown): wert is KompakterVerlauf {
  return !!wert && !Array.isArray(wert) && (wert as KompakterVerlauf).kompakt === 1;
}

const istObjekt = (w: unknown): w is Obj => !!w && typeof w === "object" && !Array.isArray(w);

/** Gleich im Sinne des JSON-Texts: auch die Reihenfolge der Schluessel zaehlt. */
function gleich(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object" || Array.isArray(a) !== Array.isArray(b)) return false;
  const links = Object.keys(a);
  const rechts = Object.keys(b);
  if (links.length !== rechts.length) return false;
  for (let n = 0; n < links.length; n += 1) {
    const k = links[n]!;
    if (rechts[n] !== k || !gleich((a as Obj)[k], (b as Obj)[k])) return false;
  }
  return true;
}

function kopie(w: unknown): unknown {
  if (!w || typeof w !== "object") return w;
  if (Array.isArray(w)) return w.map(kopie);
  const ergebnis: Obj = {};
  for (const k of Object.keys(w)) ergebnis[k] = kopie((w as Obj)[k]);
  return ergebnis;
}

/** Fuer jeden Eintrag das `Nachher` des naechstaelteren Eintrags desselben Spielers (neue Eintraege stehen vorn). */
function baueWeg<T>(anzahl: number, bearbeite: (index: number, vorgaenger: unknown) => { playerId: unknown; nachher: unknown; ergebnis: T }): T[] {
  const letztesNachher = new Map<unknown, unknown>();
  const ergebnisse = new Array<T>(anzahl);
  for (let index = anzahl - 1; index >= 0; index -= 1) {
    const { playerId, nachher, ergebnis } = bearbeite(index, letztesNachher);
    ergebnisse[index] = ergebnis;
    if (nachher !== undefined) letztesNachher.set(playerId, nachher);
  }
  return ergebnisse;
}

export function packeVerlauf(verlauf: ReadonlyArray<unknown>): KompakterVerlauf {
  const formen: string[][] = [];
  const formNummer = new Map<string, number>();
  const listen: unknown[] = [];
  const listenNummer = new Map<string, number>();

  const form = (schluessel: string[]) => {
    const kennung = schluessel.join("\u0000");
    let nummer = formNummer.get(kennung);
    if (nummer === undefined) {
      nummer = formen.push(schluessel) - 1;
      formNummer.set(kennung, nummer);
    }
    return nummer;
  };

  const packe = (wert: unknown, vorlage: unknown): unknown => {
    if (Array.isArray(wert)) {
      const text = JSON.stringify(wert);
      let i = listenNummer.get(text);
      if (i === undefined) {
        i = listen.push(wert) - 1;
        listenNummer.set(text, i);
      }
      return { i };
    }
    if (!istObjekt(wert)) return wert === undefined ? null : wert;
    const schluessel = Object.keys(wert).filter((k) => wert[k] !== undefined);
    const s = form(schluessel);
    if (istObjekt(vorlage)) {
      const c: unknown[] = [];
      let geaendert = 0;
      schluessel.forEach((k, platz) => {
        if (gleich(wert[k], vorlage[k])) return;
        geaendert += 1;
        c.push(platz, packe(wert[k], vorlage[k]));
      });
      // Nur wenn wirklich kuerzer: Platz/Wert-Paare sind sonst groesser als die volle Werteliste.
      if (geaendert * 2 < schluessel.length) return { s, c };
    }
    return { s, v: schluessel.map((k) => packe(wert[k], istObjekt(vorlage) ? vorlage[k] : undefined)) };
  };

  const eintraege = baueWeg(verlauf.length, (index, letzte) => {
    const eintrag = verlauf[index];
    if (!istObjekt(eintrag)) return { playerId: undefined, nachher: undefined, ergebnis: packe(eintrag, undefined) };
    const schluessel = Object.keys(eintrag).filter((k) => eintrag[k] !== undefined);
    const vorgaenger = (letzte as Map<unknown, unknown>).get(eintrag.playerId);
    const v = schluessel.map((k) =>
      packe(eintrag[k], k === VORHER ? vorgaenger : k === NACHHER ? eintrag[VORHER] : undefined),
    );
    return { playerId: eintrag.playerId, nachher: eintrag[NACHHER], ergebnis: { s: form(schluessel), v } };
  });

  return { kompakt: 1, formen, listen, eintraege };
}

export function entpackeVerlauf<T = unknown>(wert: KompakterVerlauf | T[]): T[] {
  if (!istKompakterVerlauf(wert)) return wert as T[];
  const { formen, listen, eintraege } = wert;

  const entpacke = (w: unknown, vorlage: unknown): unknown => {
    if (!istObjekt(w)) return w;
    const gepackt = w as Gepackt;
    // Jede Liste und jede unveraenderte Vorlage wird kopiert: kein Eintrag teilt sich ein Objekt mit einem anderen.
    if ("i" in gepackt) return kopie(listen[gepackt.i]);
    const schluessel = formen[gepackt.s]!;
    const ergebnis: Obj = {};
    const alt = istObjekt(vorlage) ? vorlage : undefined;
    if (gepackt.v) {
      schluessel.forEach((k, platz) => {
        ergebnis[k] = entpacke(gepackt.v![platz], alt?.[k]);
      });
      return ergebnis;
    }
    const geaendert = new Map<number, unknown>();
    for (let n = 0; n < gepackt.c!.length; n += 2) geaendert.set(gepackt.c![n] as number, gepackt.c![n + 1]);
    schluessel.forEach((k, platz) => {
      const unveraendert = alt?.[k];
      ergebnis[k] = geaendert.has(platz)
        ? entpacke(geaendert.get(platz), unveraendert)
        : kopie(unveraendert);
    });
    return ergebnis;
  };

  return baueWeg(eintraege.length, (index, letzte) => {
    const gepackt = eintraege[index];
    if (!istObjekt(gepackt) || !("v" in gepackt)) return { playerId: undefined, nachher: undefined, ergebnis: entpacke(gepackt, undefined) as T };
    const { s, v } = gepackt as { s: number; v: unknown[] };
    const schluessel = formen[s]!;
    const eintrag: Obj = {};
    const playerId = v[schluessel.indexOf("playerId")];
    const vorgaenger = (letzte as Map<unknown, unknown>).get(playerId);
    // Erst alles ausser Nachher: es braucht das fertige Vorher als Vorlage, die Schluesselreihenfolge bleibt.
    schluessel.forEach((k, platz) => {
      eintrag[k] = k === NACHHER ? null : entpacke(v[platz], k === VORHER ? vorgaenger : undefined);
    });
    const platzNachher = schluessel.indexOf(NACHHER);
    if (platzNachher >= 0) eintrag[NACHHER] = entpacke(v[platzNachher], eintrag[VORHER]);
    return { playerId, nachher: eintrag[NACHHER], ergebnis: eintrag as T };
  });
}

/** Wert, wie er in `game_metadata` abgelegt wird. */
export function verlaufFuerAblage<T>(verlauf: T[] | undefined, modus = verlaufAblageModus()): T[] | KompakterVerlauf | undefined {
  if (modus !== "kompakt" || !verlauf || verlauf.length === 0) return verlauf;
  return packeVerlauf(verlauf);
}
