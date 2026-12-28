/**
 * ARENA-BILD ZUERST (28.12.): Führt die Abgabe gleich in die Arena, warten Tabellen und Team-Übersicht, bis das Arena-Bild steht.
 * Vorher holte der Browser sie zweimal (vor und nach dem Spielstand), während der Server noch die erste Disziplin rechnete.
 * Nur der Browser, nur Anzeige-Listen: Spielstand, Aufstellungen und Arena-Daten laden wie bisher.
 *
 * Aufgehoben wird die Sperre, sobald die Arena bereit ist, beim Verlassen der Arena oder spätestens nach `HOECHSTENS_MS`.
 */
import { useRef, useSyncExternalStore } from "react";

const HOECHSTENS_MS = 20_000;

let zeitgeber: ReturnType<typeof setTimeout> | null = null;
const hoerer = new Set<() => void>();
let wartende: Array<() => void> = [];

const melde = () => hoerer.forEach((h) => h());

export function arenaBildKommt(): void {
  if (zeitgeber != null) clearTimeout(zeitgeber);
  zeitgeber = setTimeout(arenaBildSteht, HOECHSTENS_MS);
  melde();
}

export function arenaBildSteht(): void {
  if (zeitgeber == null) return;
  clearTimeout(zeitgeber);
  zeitgeber = null;
  const weiter = wartende;
  wartende = [];
  melde();
  weiter.forEach((w) => w());
}

export const arenaBildHatVorrang = (): boolean => zeitgeber != null;

/** Sofort erfüllt, wenn gerade kein Arena-Bild aussteht. */
export function nachArenaBild(): Promise<void> {
  if (zeitgeber == null) return Promise.resolve();
  return new Promise((weiter) => wartende.push(weiter));
}

const abonniere = (h: () => void) => {
  hoerer.add(h);
  return () => void hoerer.delete(h);
};

/** Gibt `wert` weiter; solange das Arena-Bild aussteht, bleibt es beim letzten davor. */
export function useBisArenaBild<T>(wert: T): T {
  const haelt = useSyncExternalStore(abonniere, arenaBildHatVorrang, () => false);
  const zuletzt = useRef(wert);
  if (!haelt) zuletzt.current = wert;
  return zuletzt.current;
}
