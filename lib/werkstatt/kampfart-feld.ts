/**
 * Kampfart einer neuen Figur, wie sie über die Schnittstelle kommt (Vorlage: `docs/regeln/figur-vorlage.md`).
 * Die erlaubten Wörter stehen in `data/generated/kampfrollen.json`, keine zweite Liste.
 */
import kampfrollenJson from "@/data/generated/kampfrollen.json";

export const KAMPFART_FELDER = ["rolle", "waffe", "ruestung", "element"] as const;
export type WerkstattKampfart = { rolle: string; waffe: string; ruestung: string; element?: string };

const LISTEN = kampfrollenJson as unknown as { rollen: string[]; waffen: string[]; ruestungen: string[]; elemente: string[] };

export function istKampfart(x: unknown): boolean {
  if (!x || typeof x !== "object" || Array.isArray(x)) return false;
  const k = x as Record<string, unknown>;
  const aus = (liste: string[], wert: unknown) => typeof wert === "string" && liste.includes(wert);
  return (
    Object.keys(k).every((f) => (KAMPFART_FELDER as readonly string[]).includes(f)) &&
    aus(LISTEN.rollen, k.rolle) && aus(LISTEN.waffen, k.waffe) && aus(LISTEN.ruestungen, k.ruestung) &&
    (k.element === undefined || aus(LISTEN.elemente, k.element))
  );
}
