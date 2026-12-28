/**
 * VORGERECHNETE MOTORLÄUFE (28.12., Arena schon beim Bestätigen vorrechnen). Sitzt direkt vor dem Motor-Worker
 * (`arena-node-runner.ts`): Schlüssel ist der VOLLE Auftrag, den der Motor bekommt (Kader, Aufstellung, Saat, Mutatoren, Format).
 * Damit ist ein veraltetes Ergebnis ausgeschlossen: Wer umstellt, erzeugt einen anderen Auftrag und bekommt eine frische Rechnung.
 *
 * Nur im Arbeitsspeicher dieses Prozesses, nie gespeichert und von keiner Route lesbar. Es liegen höchstens die Läufe der letzten
 * Vorrechnung bereit (eine Disziplin, je Liga ein Auftrag).
 */
import { AsyncLocalStorage } from "node:async_hooks";
import { createHash } from "node:crypto";

const HALTBAR_MS = 10 * 60_000;

type Eintrag = { platz: string; zusage: Promise<unknown[]>; abbruch: AbortController; fertig: boolean; genutzt: boolean; uhr?: NodeJS.Timeout };

// Auf `globalThis` wie die Schreibsperre: `server.ts` und die Next-Routen laden Module getrennt.
const geteilt = globalThis as typeof globalThis & {
  __olyArenaVorrechnen?: { eintraege: Map<string, Eintrag>; kontext: AsyncLocalStorage<AbortSignal>; treffer: number };
};
const zustand = (geteilt.__olyArenaVorrechnen ??= { eintraege: new Map(), kontext: new AsyncLocalStorage<AbortSignal>(), treffer: 0 });

/** Alles, was `ablauf` rechnet, wird für den echten Vorlauf aufgehoben. `abbruch` beendet noch laufende Worker. */
export function alsVorrechnung<T>(abbruch: AbortSignal, ablauf: () => Promise<T>): Promise<T> {
  return zustand.kontext.run(abbruch, ablauf);
}

/** Welche Liga-Stufe welcher Disziplin: gleicher Platz mit anderem Auftrag heißt, das Vorgerechnete ist überholt. */
function platzVon(auftrag: object): string {
  const a = auftrag as { art: string; disziplin?: string; fixtures?: { seed: number }[]; pods?: { seed: number }[] };
  return `${a.art}|${a.disziplin ?? ""}|${(a.fixtures ?? a.pods ?? []).map((e) => e.seed).join(",")}`;
}

/**
 * Nach Inhalt, nicht nach Speicherform: `v8.serialize` gab für denselben Kader je nach Herkunft andere Bytes. Maps, Sets und Zahlen wie
 * `NaN` werden sichtbar gemacht, damit zwei verschiedene Aufträge nie gleich aussehen; fehlender und `undefined`-Wert gelten als gleich.
 */
export function auftragsSchluessel(auftrag: object): string {
  const text = JSON.stringify(auftrag, (_name, wert: unknown) => {
    if (wert instanceof Map) return { $map: [...wert] };
    if (wert instanceof Set) return { $set: [...wert] };
    if (typeof wert === "number" && (!Number.isFinite(wert) || Object.is(wert, -0))) return { $zahl: Object.is(wert, -0) ? "-0" : String(wert) };
    return wert;
  });
  return createHash("sha256").update(text).digest("hex");
}

function entferne(schluessel: string) {
  const eintrag = zustand.eintraege.get(schluessel);
  if (!eintrag) return;
  clearTimeout(eintrag.uhr);
  zustand.eintraege.delete(schluessel);
}

export function verwerfeVorgerechnetes(): void {
  for (const schluessel of [...zustand.eintraege.keys()]) entferne(schluessel);
}

export function zahlDerVorrechnungsTreffer(): number {
  return zustand.treffer;
}

export async function mitVorrechnung(auftrag: object, rechne: (abbruch?: AbortSignal) => Promise<unknown[]>): Promise<unknown[]> {
  const vorrechnung = zustand.kontext.getStore();
  if (!vorrechnung && zustand.eintraege.size === 0) return rechne();

  const schluessel = auftragsSchluessel(auftrag);
  const vorhanden = zustand.eintraege.get(schluessel);
  if (vorhanden) {
    if (!vorrechnung) vorhanden.genutzt = true;
    try {
      const ergebnisse = structuredClone(await vorhanden.zusage);
      if (!vorrechnung) {
        zustand.treffer += 1;
        console.info(`[arena-vorrechnen] Ergebnis übernommen (${platzVon(auftrag).split("|").slice(0, 2).join(" ")}).`);
      }
      return ergebnisse;
    } catch {
      // Die Vorrechnung ist gescheitert: ganz normal selbst rechnen.
      entferne(schluessel);
      return rechne(vorrechnung);
    }
  }

  const platz = platzVon(auftrag);
  if (!vorrechnung) {
    // Ein echter Lauf mit anderem Auftrag auf demselben Platz: die überholte Rechnung darf ihm keine Kerne wegnehmen.
    for (const [alt, eintrag] of zustand.eintraege) {
      if (eintrag.platz !== platz || eintrag.genutzt) continue;
      eintrag.abbruch.abort();
      entferne(alt);
    }
    return rechne();
  }

  const abbruch = new AbortController();
  const weiterreichen = () => {
    // Was ein echter Lauf schon übernommen hat, wird nicht mehr abgebrochen.
    if (!eintrag.genutzt && !eintrag.fertig) {
      abbruch.abort();
      if (zustand.eintraege.get(schluessel) === eintrag) entferne(schluessel);
    }
  };
  if (vorrechnung.aborted) throw new Error("arena-vorrechnen: verworfen.");
  const eintrag: Eintrag = { platz, zusage: rechne(abbruch.signal), abbruch, fertig: false, genutzt: false };
  vorrechnung.addEventListener("abort", weiterreichen, { once: true });
  zustand.eintraege.set(schluessel, eintrag);
  eintrag.zusage.then(
    () => {
      eintrag.fertig = true;
      eintrag.uhr = setTimeout(() => {
        if (zustand.eintraege.get(schluessel) === eintrag) entferne(schluessel);
      }, HALTBAR_MS);
      eintrag.uhr.unref();
    },
    () => {
      if (zustand.eintraege.get(schluessel) === eintrag) entferne(schluessel);
    },
  );
  return structuredClone(await eintrag.zusage);
}
