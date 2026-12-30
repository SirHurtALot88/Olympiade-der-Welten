/** Hat die Figur einen Eintrag (von Hand oder nachgetragen) in `data/generated/kampfrollen.json`? */
import kampfrollenJson from "@/data/generated/kampfrollen.json";

const DATEI = kampfrollenJson as unknown as { figuren: Record<string, unknown>; nachtrag?: Record<string, unknown> };

export function hatKampfartEintrag(name: string): boolean {
  return Object.prototype.hasOwnProperty.call(DATEI.figuren, name) || Object.prototype.hasOwnProperty.call(DATEI.nachtrag ?? {}, name);
}
