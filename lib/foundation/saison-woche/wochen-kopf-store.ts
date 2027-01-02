/**
 * Kleiner Speicher (Muster `besten-kopf-store.ts`): solange eine Seite für eine Woche ohne Spiel offen ist, trägt die eine Kopfzeile
 * der App ihren Titel, ihre Woche und ihren Knopf. So gibt es nur einen Weiter-Weg und die Leertaste führt genau dorthin.
 */
import type { WochenKopfDaten } from "@/lib/foundation/saison-woche/wochen-modell";

export type WochenKopf = WochenKopfDaten & {
  takt: { label: string; title: string; onClick: () => void; busy: boolean; gesperrt: boolean; status?: string; art?: string };
};

let aktuell: WochenKopf | null = null;
const hoerer = new Set<() => void>();

export function getWochenKopf(): WochenKopf | null {
  return aktuell;
}

export function setWochenKopf(wert: WochenKopf | null): void {
  aktuell = wert;
  hoerer.forEach((fn) => fn());
}

export function abonniereWochenKopf(fn: () => void): () => void {
  hoerer.add(fn);
  return () => {
    hoerer.delete(fn);
  };
}
