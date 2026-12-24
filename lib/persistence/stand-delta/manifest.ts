/**
 * NUR ÄNDERUNGEN NACHLADEN (Umbauplan Schritt 3), Server-Seite. Der Server merkt sich zu jedem ausgelieferten Stand nur kurze
 * Prüfsummen (das „Manifest“), keine alten Stände. Nennt der Browser die Kennung seines Standes, vergleicht der Server das
 * Manifest mit dem des heutigen Standes und schickt nur die Teile mit anderer Prüfsumme (`patch.ts`).
 *
 * Die Kennung ist die Prüfsumme des Inhalts. Es gibt also keine Kette von Änderungen, in der eine verloren gehen könnte: verpasste
 * Änderungen, zweiter Tab oder Mitspieler sind automatisch enthalten. Kennt der Server die Kennung nicht (Neustart, verdrängt),
 * liefert er den ganzen Stand.
 *
 * Server-Schalter zurück auf das alte Laden: `OLY_SPIELSTAND_DELTA=aus`.
 */
import { createHash } from "node:crypto";

import type { StandPatch } from "@/lib/persistence/stand-delta/patch";

export function standDeltaAktiv(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.OLY_SPIELSTAND_DELTA?.trim().toLowerCase() !== "aus";
}

/** Blatt = Prüfsumme; `k`/`c` = Objekt je Schlüssel; `a` = Liste, Prüfsummen der Einträge aneinandergehängt. */
export type ManifestKnoten = string | { h: string; k: string[]; c: ManifestKnoten[] } | { h: string; a: string };

const PRUEFSUMME_LAENGE = 12;
/** So tief wird aufgeteilt: Stand → seasonState → Liste/Verzeichnis → Eintrag (z. B. `ligaDraft.picks`). */
const TEIL_TIEFE = 4;
/** Kleinere Teile gehen als Ganzes: eine Aufteilung kostet mehr Prüfsummen als sie spart. */
const KLEIN_ZEICHEN = 512;
/** So viele Manifeste (je rund 0,2 MB) bleiben liegen: drei Menschen, je Seite, zweiter Tab. */
const MAX_MANIFESTE = 12;

const pruefsumme = (text: string) => createHash("sha1").update(text).digest("base64").slice(0, PRUEFSUMME_LAENGE);

const mitToJson = (wert: unknown): unknown =>
  wert !== null && typeof wert === "object" && typeof (wert as { toJSON?: unknown }).toJSON === "function"
    ? (wert as { toJSON: () => unknown }).toJSON()
    : wert;

type Gebaut = { json: string; knoten: () => ManifestKnoten };

/** `undefined` wie bei `JSON.stringify` (Schlüssel fällt weg). Die Prüfsummen entstehen erst, wenn sie gebraucht werden. */
function baue(roh: unknown, tiefe: number): Gebaut | undefined {
  const wert = mitToJson(roh);
  if (tiefe < TEIL_TIEFE && Array.isArray(wert)) {
    const eintraege = wert.map((eintrag) => JSON.stringify(eintrag) ?? "null");
    const json = `[${eintraege.join(",")}]`;
    return {
      json,
      knoten: () => {
        if (json.length <= KLEIN_ZEICHEN) return pruefsumme(json);
        const a = eintraege.map(pruefsumme).join("");
        return { h: pruefsumme(`a${a}`), a };
      },
    };
  }
  if (tiefe < TEIL_TIEFE && wert !== null && typeof wert === "object") {
    const schluessel: string[] = [];
    const kinder: Gebaut[] = [];
    const teile: string[] = [];
    for (const name of Object.keys(wert)) {
      const kind = baue((wert as Record<string, unknown>)[name], tiefe + 1);
      if (!kind) continue;
      schluessel.push(name);
      kinder.push(kind);
      teile.push(`${JSON.stringify(name)}:${kind.json}`);
    }
    const json = `{${teile.join(",")}}`;
    return {
      json,
      knoten: () => {
        if (json.length <= KLEIN_ZEICHEN && tiefe > 0) return pruefsumme(json);
        const c = kinder.map((kind) => kind.knoten());
        const h = pruefsumme(`o${schluessel.map((name, i) => `${JSON.stringify(name)}:${kennungVon(c[i])}`).join(",")}`);
        return { h, k: schluessel, c };
      },
    };
  }
  const json = JSON.stringify(wert) as string | undefined;
  return json === undefined ? undefined : { json, knoten: () => pruefsumme(json) };
}

export const kennungVon = (knoten: ManifestKnoten): string => (typeof knoten === "string" ? knoten : knoten.h);

/** `json` ist zeichengleich mit `JSON.stringify(stand)` (Test `stand-delta.test.ts`). */
export function baueStandManifest(stand: unknown): { json: string; kennung: string; knoten: ManifestKnoten } {
  const gebaut = baue(stand, 0);
  if (!gebaut) throw new Error("stand_ohne_inhalt");
  const knoten = gebaut.knoten();
  return { json: gebaut.json, kennung: kennungVon(knoten), knoten };
}

function listenPatch(alt: string, neu: string, wert: unknown[]): StandPatch {
  const altAnzahl = alt.length / PRUEFSUMME_LAENGE;
  const eintrag = (liste: string, i: number) => liste.slice(i * PRUEFSUMME_LAENGE, (i + 1) * PRUEFSUMME_LAENGE);
  const stelle = new Map<string, number>();
  for (let i = altAnzahl - 1; i >= 0; i -= 1) stelle.set(eintrag(alt, i), i);
  const laeufe: Array<[number, number] | { w: unknown[] }> = [];
  let naechste = -1;
  const anzahl = neu.length / PRUEFSUMME_LAENGE;
  for (let i = 0; i < anzahl; i += 1) {
    const h = eintrag(neu, i);
    const von = naechste >= 0 && naechste < altAnzahl && eintrag(alt, naechste) === h ? naechste : stelle.get(h);
    const letzter = laeufe[laeufe.length - 1];
    if (von === undefined) {
      if (letzter && !Array.isArray(letzter)) letzter.w.push(wert[i]);
      else laeufe.push({ w: [wert[i]] });
      naechste = -1;
      continue;
    }
    if (letzter && Array.isArray(letzter) && letzter[0] + letzter[1] === von) letzter[1] += 1;
    else laeufe.push([von, 1]);
    naechste = von + 1;
  }
  return { a: laeufe, n: anzahl };
}

/** `null` = unverändert. `neu` muss das Manifest von `wert` sein. */
export function baueStandPatch(alt: ManifestKnoten, neu: ManifestKnoten, roh: unknown): StandPatch | null {
  if (kennungVon(alt) === kennungVon(neu)) return null;
  const wert = mitToJson(roh);
  if (typeof alt !== "string" && typeof neu !== "string") {
    if ("a" in alt && "a" in neu) return listenPatch(alt.a, neu.a, wert as unknown[]);
    if ("k" in alt && "k" in neu) {
      const altKinder = new Map(alt.k.map((name, i) => [name, alt.c[i]] as const));
      const neuNamen = new Set(neu.k);
      const o: Record<string, StandPatch> = {};
      for (let i = 0; i < neu.k.length; i += 1) {
        const name = neu.k[i];
        const vorher = altKinder.get(name);
        const kind = (wert as Record<string, unknown>)[name];
        const patch = vorher === undefined ? { w: kind } : baueStandPatch(vorher, neu.c[i], kind);
        if (patch) o[name] = patch;
      }
      const x = alt.k.filter((name) => !neuNamen.has(name));
      const erwartet = [...alt.k.filter((name) => neuNamen.has(name)), ...neu.k.filter((name) => !altKinder.has(name))];
      const gleicheReihenfolge = erwartet.length === neu.k.length && erwartet.every((name, i) => name === neu.k[i]);
      return { o, ...(x.length ? { x } : {}), ...(gleicheReihenfolge ? {} : { r: neu.k }) };
    }
  }
  return { w: wert };
}

type ManifestSpeicher = Map<string, ManifestKnoten>;

/** Auf `globalThis`: Seite (`page.tsx`) und API-Routen sind im Next-Bau getrennte Module und müssen dieselbe Ablage sehen. */
function speicher(): ManifestSpeicher {
  const global = globalThis as typeof globalThis & { __olyStandManifeste?: ManifestSpeicher };
  return (global.__olyStandManifeste ??= new Map());
}

export function merkeStandManifest(kennung: string, knoten: ManifestKnoten): void {
  const ablage = speicher();
  ablage.delete(kennung);
  ablage.set(kennung, knoten);
  while (ablage.size > MAX_MANIFESTE) {
    const aeltester = ablage.keys().next().value;
    if (aeltester === undefined) break;
    ablage.delete(aeltester);
  }
}

export function holeStandManifest(kennung: string): ManifestKnoten | null {
  return speicher().get(kennung) ?? null;
}

/** Nur für Tests (Server-Neustart nachstellen). */
export function vergissStandManifeste(): void {
  speicher().clear();
}
