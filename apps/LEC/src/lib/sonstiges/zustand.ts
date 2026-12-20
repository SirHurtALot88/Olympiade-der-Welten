import type { PrismaClient } from "@prisma/client";

/** Eigener Zustand der Sonstigen Artikel (je eBay-Angebotsnummer): gesetzter Anzeigensatz und zuletzt gesehener Preis. */
export interface SatzEintrag {
  satz: number;
  since: string;
  vorher: number | null;
  grund: string;
}
export interface PreisEintrag {
  preis: number;
  seit: string;
}
export interface SonstigesZustand {
  saetze: Record<string, SatzEintrag>;
  preise: Record<string, PreisEintrag>;
}

export const ZUSTAND_KEY = "sonstiges.zustand";

export async function ladeZustand(prisma: PrismaClient): Promise<SonstigesZustand> {
  const row = await prisma.appSetting.findUnique({ where: { key: ZUSTAND_KEY } });
  if (!row) return { saetze: {}, preise: {} };
  try {
    const j = JSON.parse(row.value) as Partial<SonstigesZustand>;
    return { saetze: j.saetze ?? {}, preise: j.preise ?? {} };
  } catch {
    return { saetze: {}, preise: {} };
  }
}

export async function speichereZustand(prisma: PrismaClient, z: SonstigesZustand): Promise<void> {
  const value = JSON.stringify(z);
  await prisma.appSetting.upsert({ where: { key: ZUSTAND_KEY }, create: { key: ZUSTAND_KEY, value }, update: { value } });
}
