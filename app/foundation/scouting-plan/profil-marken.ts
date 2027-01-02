/** Die Wörter der Suchkriterien: dieselben in den Suchprofilen (Auswahl) und in der Mappe (Marken je Profil-Reiter). */
import { VERTRAG_STUFEN } from "@/lib/market/spieler-filter";
import { GESCHLECHTER } from "@/lib/market/transfermarkt-weitere-filter";
import type { ScoutAuftragAchse, ScoutProfilAlter, ScoutProfilArt, ScoutProfilSuche } from "@/lib/data/olyDataTypes";

export const ALTER: Array<[ScoutProfilAlter, string]> = [["u21", "U21"], ["21-23", "21–23"], ["24-27", "24–27"], ["28-31", "28–31"], ["ue32", "Ü32"]];
export const ART: Array<[ScoutProfilArt, string]> = [["sofort", "Sofort stark"], ["talent", "Hohes Potenzial"], ["schnaeppchen", "Schnäppchen"], ["soeldner", "Söldner"]];
export const ACHSEN: Array<[ScoutAuftragAchse, string]> = [["pow", "POW"], ["spe", "SPE"], ["men", "MEN"], ["soc", "SOC"]];
export const WECHSEL: Array<[number | null, string]> = [[0, "Fit ab 0"], [3, "Fit ab +3"], [6, "Fit ab +6"], [null, "Alle, auch Unwillige"]];

const zahl = (x: number) => x.toLocaleString("de-DE", { maximumFractionDigits: 1 });
const namen = <T,>(liste: T[] | undefined, woerter: Array<[T, string]>) => woerter.filter(([w]) => liste?.includes(w)).map(([, t]) => t);

/** Nur die gesetzten Kriterien eines Profils, kurz. Der Standard „Fit ab 0“ zählt nicht als gesetzt. */
export function profilMarken(profil: ScoutProfilSuche, disziplinen: ReadonlyArray<{ id: string; name: string }>): string[] {
  const { mwVon, mwBis, gehaltBis, fitAb } = profil;
  const marken = [
    ...namen(profil.art, ART),
    ...namen(profil.alter, ALTER),
    ...namen(profil.bereiche, ACHSEN).map((a) => `Stark in ${a}`),
    ...(profil.disziplinen ?? []).map((id) => disziplinen.find((d) => d.id === id)?.name ?? id),
    ...(profil.klassen ?? []),
    ...(profil.vertrag ? namen([profil.vertrag], [...VERTRAG_STUFEN]) : []),
    ...GESCHLECHTER.filter((g) => profil.geschlecht?.includes(g.key)).map((g) => g.label),
    ...(profil.rassen ?? []),
  ];
  if (mwVon != null && mwBis != null) marken.push(`Marktwert ${zahl(mwVon)}–${zahl(mwBis)} C`);
  else if (mwVon != null) marken.push(`Marktwert ab ${zahl(mwVon)} C`);
  else if (mwBis != null) marken.push(`Marktwert bis ${zahl(mwBis)} C`);
  if (gehaltBis != null) marken.push(`Gehalt bis ${zahl(gehaltBis)} C`);
  if (fitAb !== undefined && fitAb !== 0) marken.push(WECHSEL.find(([w]) => w === fitAb)?.[1] ?? `Fit ab ${fitAb}`);
  return marken.length > 0 ? marken : ["alle Spieler, ohne Einschränkung"];
}
