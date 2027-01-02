/**
 * DIE EINE FILTERLOGIK FÜR SPIELERLISTEN (Chris, 01.01.: „überlege mal was für filter relevant sein könnten und füge die an den
 * entsprechenden stellen hinzu“): Suchprofil, Scout-Mappe und Transfermarkt fragen dieselben Dinge mit denselben Namen.
 *
 * Nur offene Angaben (Verein, Alter, Geschlecht, Rasse): kein Filter hier liest etwas, das im Scouting-Nebel liegt.
 */
import { geschlechtSchluessel, type GeschlechtKey } from "@/lib/market/transfermarkt-weitere-filter";
import type { ScoutProfilAlter } from "@/lib/data/olyDataTypes";

export const ALTER_STUFEN: ReadonlyArray<{ id: ScoutProfilAlter; label: string; von: number; bis: number }> = [
  { id: "u21", label: "U21", von: 0, bis: 20 },
  { id: "21-23", label: "21–23", von: 21, bis: 23 },
  { id: "24-27", label: "24–27", von: 24, bis: 27 },
  { id: "28-31", label: "28–31", von: 28, bis: 31 },
  { id: "ue32", label: "Ü32", von: 32, bis: 999 },
];

export type VertragFilter = "vereinslos" | "vertrag";

export const VERTRAG_STUFEN: ReadonlyArray<[VertragFilter, string]> = [
  ["vereinslos", "vereinslos"],
  ["vertrag", "unter Vertrag"],
];

/** Fehlendes oder leeres Feld heißt „Alle“. */
export type StammFilter = {
  vertrag?: VertragFilter | null;
  alter?: ScoutProfilAlter[];
  geschlecht?: GeschlechtKey[];
  rassen?: string[];
};

export type StammAngaben = {
  alter: number | null;
  geschlecht: string | null | undefined;
  rasse: string;
  vereinslos: boolean;
};

export function passtAlter(alter: number | null, stufen: readonly ScoutProfilAlter[] | undefined): boolean {
  if (!stufen || stufen.length === 0) return true;
  return alter != null && ALTER_STUFEN.some((s) => stufen.includes(s.id) && alter >= s.von && alter <= s.bis);
}

export function passtStamm(a: StammAngaben, f: StammFilter): boolean {
  if (f.vertrag === "vereinslos" && !a.vereinslos) return false;
  if (f.vertrag === "vertrag" && a.vereinslos) return false;
  if (!passtAlter(a.alter, f.alter)) return false;
  if (f.geschlecht?.length && !f.geschlecht.includes(geschlechtSchluessel(a.geschlecht))) return false;
  return !f.rassen?.length || f.rassen.includes(a.rasse);
}
