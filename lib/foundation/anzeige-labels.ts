/**
 * Zentrale deutsche Anzeigenamen fuer interne Codes (Nacharbeit 29.11.): GM-Titel samt Profil-Vorsatz und Kapitaensstil.
 * Eine Tabelle fuer alle Seiten; die Archetyp-Namen kommen aus `formatGmArchetypeLabel` (Verkaufsfenster), nicht doppelt gepflegt.
 */
import { formatGmArchetypeLabel } from "@/app/foundation/transfermarkt-v2/transfer-sell-view-labels";

/** Profil-Vorsatz der GM-Varianten (`variantTilt` in `team-general-managers.ts`). */
const GM_PROFIL: Record<string, string> = {
  Prime: "Klassisch",
  Wild: "Wild",
  Patient: "Geduldig",
  Clinical: "Nüchtern",
  Popular: "Beliebt",
  Hardline: "Hart",
  Agile: "Flink",
  Builder: "Aufbauend",
  Showcase: "Schaufenster",
  Lean: "Schlank",
};

export function gmProfilLabel(profil: string | null | undefined): string {
  return profil ? (GM_PROFIL[profil] ?? profil) : "";
}

/** „Wild Culture Keeper GM“ -> „Wild · Kulturbewahrer“. Der Archetyp kommt aus dem Profil, sonst aus dem Titel. */
export function gmTitelDeutsch(gm: { title: string; archetype?: string | null }): string {
  const ohneGm = gm.title.replace(/ GM$/, "");
  const erstes = ohneGm.split(" ")[0];
  const hatVorsatz = Boolean(GM_PROFIL[erstes]) && ohneGm.length > erstes.length;
  const wurzel = hatVorsatz ? ohneGm.slice(erstes.length + 1) : ohneGm;
  const archetyp = gm.archetype ?? wurzel.toLowerCase().replace(/\s+/g, "_");
  const arch = formatGmArchetypeLabel(archetyp);
  const profil = hatVorsatz && erstes !== "Prime" ? GM_PROFIL[erstes] : "";
  return profil ? `${profil} · ${arch}` : arch;
}

const KAPITAENS_STIL: Record<string, string> = {
  leader: "Anführer",
  inspirer: "Antreiber",
  enforcer: "Zuchtmeister",
  operator: "Taktiker",
  wildcard: "Wildcard",
};

export function kapitaensStilLabel(stil: string | null | undefined): string {
  if (!stil) return "—";
  return KAPITAENS_STIL[stil] ?? stil;
}
